import type {
  KokoroVoiceId,
  OnnxVoiceEngineId,
  TtsManifest,
  TtsTraceEntry,
  TtsTraceStage,
} from '../types';
import bundledManifest from '../data/ttsManifest.json';
import { markBackendApiUnavailable, shouldSkipBackendApi } from './staticHost';
import {
  buildNaturalSpokenScript,
  encodeFloat32ToWavBuffer,
  fnv1aPhraseKey,
  fnv1aVoiceCacheKey,
  getOnnxEngineMeta,
  isNoveltyOrRoboticVoiceName,
  isValidWavBuffer,
  normalizeRawSpeechInput,
  pickHighestQualitySystemVoice,
  resolveOnnxEngineOrder,
} from './ttsProsody';

const CACHE_NAME = 'dftp-tts-audio-v3';
const LEGACY_CACHE_NAMES = ['dftp-tts-audio-v1', 'dftp-tts-audio-v2'];
const TRACE_STORAGE_KEY = 'dftp_tts_traces_v1';
const MAX_TRACES = 60;
const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

type BrowserTransformersFn = (
  text: string
) => Promise<{ audio: Float32Array; sampling_rate: number }>;

interface BrowserKokoroInstance {
  generate: (
    text: string,
    opts?: { voice?: KokoroVoiceId; speed?: number }
  ) => Promise<{ audio: Float32Array; sampling_rate: number }>;
}

export type TtsPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';

export type TtsPlaybackTierOutcome =
  | 'idle'
  | 'cached_static'
  | 'cached_browser'
  | 'generated_backend'
  | 'generated_browser'
  | 'fallback_device_voice'
  | 'fallback_robot_tts'
  | 'error';

export interface TtsPlaybackSnapshot {
  status: TtsPlaybackStatus;
  activeId: string | null;
  rawText: string;
  stage?: TtsTraceStage;
  outcome?: TtsPlaybackTierOutcome;
  statusDetail?: string;
  engineLabel?: string;
  isFallback?: boolean;
  isLastResortRobot?: boolean;
}

export interface TtsCacheSyncSnapshot {
  status: 'idle' | 'syncing' | 'ready' | 'offline_partial';
  cachedCount: number;
  totalCount: number;
  failedCount: number;
  lastSyncedAtIso: string | null;
}

let sharedAudioEl: HTMLAudioElement | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeObjectUrl: string | null = null;
let activePlaybackToken = 0;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activePlaybackMode: 'none' | 'html_audio' | 'audio_context' | 'speech_synthesis' = 'none';
let resolveCurrentTrackEnd: (() => void) | null = null;

function settleCurrentTrackEnd(): void {
  const fn = resolveCurrentTrackEnd;
  resolveCurrentTrackEnd = null;
  if (fn) {
    try {
      fn();
    } catch {
      // Ignore waiter errors
    }
  }
}
let legacyCachePurged = false;
let playbackSnapshot: TtsPlaybackSnapshot = { status: 'idle', activeId: null, rawText: '' };
const playbackListeners = new Set<(snap: TtsPlaybackSnapshot) => void>();

function emitPlaybackSnapshot(next: TtsPlaybackSnapshot): void {
  const preserveOutcome =
    next.status === 'idle' &&
    next.outcome === undefined &&
    playbackSnapshot.outcome !== undefined &&
    playbackSnapshot.outcome !== 'idle';

  playbackSnapshot = preserveOutcome
    ? {
        ...playbackSnapshot,
        status: 'idle',
        activeId: next.activeId,
        rawText: next.rawText,
      }
    : next.outcome === undefined &&
        next.status !== 'loading' &&
        playbackSnapshot.outcome !== undefined
      ? {
          stage: playbackSnapshot.stage,
          outcome: playbackSnapshot.outcome,
          statusDetail: playbackSnapshot.statusDetail,
          engineLabel: playbackSnapshot.engineLabel,
          isFallback: playbackSnapshot.isFallback,
          isLastResortRobot: playbackSnapshot.isLastResortRobot,
          ...next,
        }
      : next;

  for (const listener of playbackListeners) {
    try {
      listener(playbackSnapshot);
    } catch {
      // Ignore subscriber error
    }
  }
}

function setPlaybackOutcomeForToken(
  token: number,
  meta: Pick<
    TtsPlaybackSnapshot,
    'stage' | 'outcome' | 'statusDetail' | 'engineLabel' | 'isFallback' | 'isLastResortRobot'
  >
): void {
  if (token !== activePlaybackToken) return;
  emitPlaybackSnapshot({
    ...playbackSnapshot,
    ...meta,
  });
}

export function clearTtsPlaybackNotice(): void {
  if (playbackSnapshot.status !== 'idle') return;
  playbackSnapshot = {
    status: 'idle',
    activeId: null,
    rawText: '',
    outcome: 'idle',
    stage: undefined,
    statusDetail: undefined,
    engineLabel: undefined,
    isFallback: false,
    isLastResortRobot: false,
  };
  for (const listener of playbackListeners) {
    try {
      listener(playbackSnapshot);
    } catch {
      // Ignore subscriber error
    }
  }
}

export function getTtsPlaybackSnapshot(): TtsPlaybackSnapshot {
  return playbackSnapshot;
}

export function subscribeTtsPlayback(
  listener: (snap: TtsPlaybackSnapshot) => void
): () => void {
  playbackListeners.add(listener);
  return () => {
    playbackListeners.delete(listener);
  };
}

let cacheSyncSnapshot: TtsCacheSyncSnapshot = {
  status: 'idle',
  cachedCount: 0,
  totalCount: Object.keys((bundledManifest as unknown as TtsManifest)?.entries || {}).length,
  failedCount: 0,
  lastSyncedAtIso: null,
};
const cacheSyncListeners = new Set<(snap: TtsCacheSyncSnapshot) => void>();
let inFlightPrewarmPromise: Promise<TtsCacheSyncSnapshot> | null = null;

function emitCacheSyncSnapshot(next: TtsCacheSyncSnapshot): void {
  if (
    cacheSyncSnapshot.status === next.status &&
    cacheSyncSnapshot.cachedCount === next.cachedCount &&
    cacheSyncSnapshot.totalCount === next.totalCount &&
    cacheSyncSnapshot.failedCount === next.failedCount &&
    cacheSyncSnapshot.lastSyncedAtIso === next.lastSyncedAtIso
  ) {
    return;
  }
  cacheSyncSnapshot = next;
  for (const listener of cacheSyncListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber error
    }
  }
}

export function getTtsCacheSyncSnapshot(): TtsCacheSyncSnapshot {
  return cacheSyncSnapshot;
}

export function subscribeTtsCacheSync(
  listener: (snap: TtsCacheSyncSnapshot) => void
): () => void {
  cacheSyncListeners.add(listener);
  return () => {
    cacheSyncListeners.delete(listener);
  };
}

const browserKokoroPromises = new Map<string, Promise<BrowserKokoroInstance>>();
const browserTransformersPromises = new Map<string, Promise<BrowserTransformersFn>>();
const memoryAudioCache = new Map<string, Blob>();
const prewarmedStaticKeys = new Set<string>();
const inFlightBackendRequests = new Map<
  string,
  Promise<{ blob: Blob; phonemes?: string; model?: string } | null>
>();
const traceHistory: TtsTraceEntry[] = [];

export function isValidMp3Buffer(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 10) return false;
  const hasId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const hasMpegSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  return hasId3 || hasMpegSync;
}

export function inferAudioMimeType(fileOrContentType = '', fallbackPath = ''): string {
  const lower = `${fileOrContentType} ${fallbackPath}`.toLowerCase();
  if (
    lower.includes('.mp3') ||
    lower.includes('audio/mpeg') ||
    lower.includes('audio/mp3') ||
    lower.includes('audio/x-mp3') ||
    lower.includes('audio/x-mpeg')
  ) {
    return 'audio/mpeg';
  }
  if (lower.includes('.m4a') || lower.includes('audio/mp4') || lower.includes('audio/x-m4a')) {
    return 'audio/mp4';
  }
  if (lower.includes('.ogg') || lower.includes('audio/ogg')) return 'audio/ogg';
  if (lower.includes('.opus') || lower.includes('audio/opus')) return 'audio/opus';
  if (lower.includes('.webm') || lower.includes('audio/webm')) return 'audio/webm';
  return 'audio/wav';
}

export function isValidAudioBuffer(bytes: Uint8Array, mimeOrPath = ''): boolean {
  const mime = inferAudioMimeType(mimeOrPath);
  if (mime === 'audio/mpeg') return isValidMp3Buffer(bytes);
  if (mime === 'audio/mp4') {
    return (
      bytes.byteLength >= 12 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    );
  }
  if (mime === 'audio/ogg' || mime === 'audio/opus') {
    return (
      bytes.byteLength >= 12 &&
      bytes[0] === 0x4f &&
      bytes[1] === 0x67 &&
      bytes[2] === 0x67 &&
      bytes[3] === 0x53
    );
  }
  if (mime === 'audio/webm') {
    return (
      bytes.byteLength >= 12 &&
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  return isValidWavBuffer(bytes);
}

export function looksLikePersonalPii(text: string): boolean {
  if (!text) return false;
  if (
    /\b(Name:|Attorney\s*\/\s*Legal Aid:|Emergency Contact:|ID\s*\/\s*Policy\s*#:|Issued By:|\[User-Entered)/i.test(
      text
    )
  ) {
    return true;
  }
  if (/\bNotes:\s*/i.test(text) && text.length > 20) {
    return true;
  }
  return false;
}

export interface SanitizedNetworkTtsTrace {
  traceId: string;
  timestampIso: string;
  key: string;
  engine?: string;
  stage: TtsTraceStage;
  ok: boolean;
  durationMs: number;
  detail?: string;
  error?: string;
}

export function buildSanitizedNetworkTrace(entry: TtsTraceEntry): SanitizedNetworkTtsTrace {
  return {
    traceId: entry.traceId,
    timestampIso: entry.timestampIso,
    key: entry.key,
    engine: entry.engine,
    stage: entry.stage,
    ok: entry.ok,
    durationMs: entry.durationMs,
    detail: entry.detail,
    error: entry.error,
  };
}

function purgeLegacyAudioCachesOnce(): void {
  if (legacyCachePurged || typeof caches === 'undefined') return;
  legacyCachePurged = true;
  for (const name of LEGACY_CACHE_NAMES) {
    caches.delete(name).catch(() => {});
  }
}

function createTraceId(): string {
  return `tts_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function recordTrace(entry: TtsTraceEntry, isPii = false): void {
  const localEntry: TtsTraceEntry = isPii
    ? {
        ...entry,
        rawPreview: '[REDACTED_PII]',
        naturalText: '[REDACTED_PII]',
        phonemes: undefined,
      }
    : entry;

  traceHistory.unshift(localEntry);
  if (traceHistory.length > MAX_TRACES) {
    traceHistory.length = MAX_TRACES;
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(TRACE_STORAGE_KEY, JSON.stringify(traceHistory.slice(0, 25)));
    } catch {
      // Ignore storage quota errors
    }
  }

  if (!localEntry.ok) {
    console.warn(
      `[DFTP TTS Trace ${localEntry.traceId}] stage=${localEntry.stage} error=${localEntry.error || localEntry.detail}`
    );
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (!isPii && !isOffline && !shouldSkipBackendApi() && typeof fetch === 'function') {
      const networkPayload = buildSanitizedNetworkTrace(localEntry);
      fetch('/api/tts/trace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(networkPayload),
      })
        .then((res) => {
          if (res.status === 404 || res.status === 405) {
            markBackendApiUnavailable();
          }
        })
        .catch(() => {
          // Static/GitHub Pages or offline mode
        });
    }
  }
}

export function getTtsTraceHistory(): TtsTraceEntry[] {
  if (traceHistory.length > 0) return [...traceHistory];
  if (typeof sessionStorage === 'undefined') return [];
  try {
    const saved = sessionStorage.getItem(TRACE_STORAGE_KEY);
    if (saved) return JSON.parse(saved) as TtsTraceEntry[];
  } catch {
    // Ignore parse error
  }
  return [];
}

function resolveStaticAssetUrl(relPath: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relPath.replace(/^\/+/, '');
  return `${cleanBase}${cleanRel}`;
}

function primeAudioPlayback(): void {
  if (typeof window === 'undefined') return;
  purgeLegacyAudioCachesOnce();

  if (typeof Audio !== 'undefined' && !sharedAudioEl) {
    sharedAudioEl = new Audio();
  }

  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (AudioCtxCtor) {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtxCtor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
  }
}

export function stopNaturalSpeech(): void {
  activePlaybackToken++;
  activePlaybackMode = 'none';
  settleCurrentTrackEnd();
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.onplay = null;
      sharedAudioEl.onpause = null;
      sharedAudioEl.pause();
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    } catch {
      // Ignore pause/reset errors
    }
  }
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Ignore stop errors
    }
    activeBufferSource = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // Ignore revoke errors
    }
    activeObjectUrl = null;
  }
  activeUtterance = null;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore cancel errors
  }
  if (playbackSnapshot.status !== 'idle' || playbackSnapshot.activeId !== null) {
    emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
  }
}

export function pauseNaturalSpeech(): boolean {
  if (playbackSnapshot.status !== 'playing') return false;
  if (activePlaybackMode === 'html_audio' && sharedAudioEl) {
    try {
      if (typeof sharedAudioEl.pause === 'function') {
        sharedAudioEl.pause();
      }
    } catch {
      // Ignore pause errors
    }
    emitPlaybackSnapshot({ ...playbackSnapshot, status: 'paused' });
    return true;
  }
  if (activePlaybackMode === 'audio_context' && sharedAudioCtx) {
    try {
      const ctx = sharedAudioCtx as unknown as { suspend?: () => Promise<void> };
      if (typeof ctx.suspend === 'function') {
        void ctx.suspend().catch(() => {});
      }
    } catch {
      // Ignore suspend errors
    }
    emitPlaybackSnapshot({ ...playbackSnapshot, status: 'paused' });
    return true;
  }
  if (
    activePlaybackMode === 'speech_synthesis' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      const synth = window.speechSynthesis as unknown as { pause?: () => void };
      if (typeof synth.pause === 'function') {
        synth.pause();
      }
    } catch {
      // Ignore pause errors
    }
    emitPlaybackSnapshot({ ...playbackSnapshot, status: 'paused' });
    return true;
  }
  return false;
}

export async function resumeNaturalSpeech(): Promise<boolean> {
  if (playbackSnapshot.status !== 'paused') return false;
  if (activePlaybackMode === 'html_audio' && sharedAudioEl) {
    try {
      emitPlaybackSnapshot({ ...playbackSnapshot, status: 'playing' });
      if (typeof sharedAudioEl.play === 'function') {
        await sharedAudioEl.play();
      }
      return true;
    } catch {
      stopNaturalSpeech();
      return false;
    }
  }
  if (activePlaybackMode === 'audio_context' && sharedAudioCtx) {
    try {
      if (typeof sharedAudioCtx.resume === 'function') {
        await sharedAudioCtx.resume();
      }
      emitPlaybackSnapshot({ ...playbackSnapshot, status: 'playing' });
      return true;
    } catch {
      stopNaturalSpeech();
      return false;
    }
  }
  if (
    activePlaybackMode === 'speech_synthesis' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      const synth = window.speechSynthesis as unknown as { resume?: () => void };
      if (typeof synth.resume === 'function') {
        synth.resume();
      }
      emitPlaybackSnapshot({ ...playbackSnapshot, status: 'playing' });
      return true;
    } catch {
      stopNaturalSpeech();
      return false;
    }
  }
  return false;
}

function extractTtsCacheNormalizedPath(rawUrl: string): string | null {
  if (!rawUrl) return null;
  let pathname = rawUrl;
  try {
    pathname = new URL(
      rawUrl,
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://localhost'
    ).pathname;
  } catch {
    pathname = rawUrl.split(/[?#]/)[0];
  }
  const match = pathname.match(/(\/tts-cache\/[^?#]+)$/i);
  return match ? match[1] : null;
}

async function hasCachedUrlInCaches(
  cacheList: Cache[],
  relPath: string
): Promise<boolean> {
  const targetUrl = resolveStaticAssetUrl(relPath);
  const normalizedTarget = `/${relPath.replace(/^\/+/, '')}`.toLowerCase();
  for (const cache of cacheList) {
    try {
      const match =
        (await cache.match(targetUrl, { ignoreSearch: true })) ||
        (await cache.match(targetUrl));
      if (match) return true;
      if (typeof cache.keys === 'function') {
        const reqs = await cache.keys();
        if (
          reqs.some((r) => {
            const p = extractTtsCacheNormalizedPath(r.url);
            return p !== null && p.toLowerCase() === normalizedTarget;
          })
        ) {
          return true;
        }
      }
    } catch {
      // Ignore cache lookup failure
    }
  }
  return false;
}

/**
 * Inspect local browser CacheStorage (plus Workbox precache) against bundled pre-cached MP3 entries.
 */
export async function inspectStaticTtsCacheState(): Promise<TtsCacheSyncSnapshot> {
  const entries = Object.values((bundledManifest as unknown as TtsManifest)?.entries || {});
  const totalCount = entries.length;
  if (typeof caches === 'undefined' || totalCount === 0) {
    const snap: TtsCacheSyncSnapshot = {
      status: totalCount === 0 ? 'ready' : 'offline_partial',
      cachedCount: 0,
      totalCount,
      failedCount: 0,
      lastSyncedAtIso: cacheSyncSnapshot.lastSyncedAtIso,
    };
    emitCacheSyncSnapshot(snap);
    return snap;
  }

  try {
    const keys = await caches.keys();
    const relevantKeys = keys.filter(
      (k) => k === CACHE_NAME || k.includes('dftp-tts-audio') || k.includes('workbox-precache')
    );
    const openCaches = await Promise.all(relevantKeys.map((k) => caches.open(k)));
    const cachedPaths = new Set<string>();
    for (const cache of openCaches) {
      const reqs = await cache.keys();
      for (const req of reqs) {
        const normalized = extractTtsCacheNormalizedPath(req.url);
        if (normalized) {
          cachedPaths.add(normalized);
        }
      }
    }

    let cachedCount = 0;
    for (const entry of entries) {
      const normalizedPath = `/${entry.file.replace(/^\/+/, '')}`;
      if (cachedPaths.has(normalizedPath)) {
        cachedCount++;
        prewarmedStaticKeys.add(entry.key);
      }
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const snap: TtsCacheSyncSnapshot = {
      status:
        cachedCount >= totalCount
          ? 'ready'
          : isOffline
            ? 'offline_partial'
            : cacheSyncSnapshot.status === 'syncing'
              ? 'syncing'
              : 'idle',
      cachedCount,
      totalCount,
      failedCount: cacheSyncSnapshot.failedCount,
      lastSyncedAtIso: cacheSyncSnapshot.lastSyncedAtIso,
    };
    emitCacheSyncSnapshot(snap);
    return snap;
  } catch {
    return cacheSyncSnapshot;
  }
}

/**
 * Download and store all unique pre-generated MP3 voice clips into browser CacheStorage so
 * instant offline playback works without waiting for runtime requests.
 */
export async function prewarmStaticTtsCache(
  options: { force?: boolean; concurrency?: number } = {}
): Promise<TtsCacheSyncSnapshot> {
  if (inFlightPrewarmPromise && !options.force) {
    return inFlightPrewarmPromise;
  }

  const run = (async (): Promise<TtsCacheSyncSnapshot> => {
    const manifestEntries = Object.values(
      (bundledManifest as unknown as TtsManifest)?.entries || {}
    );
    const totalCount = manifestEntries.length;
    if (typeof caches === 'undefined' || typeof fetch !== 'function' || totalCount === 0) {
      return inspectStaticTtsCacheState();
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const current = await inspectStaticTtsCacheState();
    if (isOffline) {
      return current;
    }

    const primaryCache = await caches.open(CACHE_NAME);
    const cacheKeys = await caches.keys();
    const precaches = await Promise.all(
      cacheKeys
        .filter((k) => k === CACHE_NAME || k.includes('dftp-tts-audio') || k.includes('workbox-precache'))
        .map((k) => caches.open(k))
    );

    const missingEntries = options.force
      ? manifestEntries
      : (
          await Promise.all(
            manifestEntries.map(async (entry) =>
              (await hasCachedUrlInCaches(precaches, entry.file)) ? null : entry
            )
          )
        ).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    if (missingEntries.length === 0) {
      const readySnap: TtsCacheSyncSnapshot = {
        status: 'ready',
        cachedCount: totalCount,
        totalCount,
        failedCount: 0,
        lastSyncedAtIso: new Date().toISOString(),
      };
      emitCacheSyncSnapshot(readySnap);
      return readySnap;
    }

    let cachedCount = totalCount - missingEntries.length;
    let failedCount = 0;
    emitCacheSyncSnapshot({
      status: 'syncing',
      cachedCount,
      totalCount,
      failedCount: 0,
      lastSyncedAtIso: current.lastSyncedAtIso,
    });

    const concurrency = Math.max(1, Math.min(6, options.concurrency ?? 4));
    let cursor = 0;

    const worker = async () => {
      while (cursor < missingEntries.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
        const entry = missingEntries[cursor++];
        if (!entry) break;
        const url = resolveStaticAssetUrl(entry.file);
        try {
          const res = await fetch(url);
          if (!res.ok) {
            failedCount++;
            continue;
          }
          const bytes = new Uint8Array(await res.arrayBuffer());
          const mimeType = inferAudioMimeType(res.headers.get('content-type') || '', entry.file);
          if (!isValidAudioBuffer(bytes, mimeType)) {
            failedCount++;
            continue;
          }
          const blob = new Blob([bytes], { type: mimeType });
          await primaryCache.put(
            url,
            new Response(blob, {
              status: 200,
              headers: { 'Content-Type': mimeType },
            })
          );
          prewarmedStaticKeys.add(entry.key);
          cachedCount++;
          if (cachedCount % 15 === 0 || cachedCount >= totalCount) {
            emitCacheSyncSnapshot({
              status: cachedCount >= totalCount ? 'ready' : 'syncing',
              cachedCount: Math.min(totalCount, cachedCount),
              totalCount,
              failedCount,
              lastSyncedAtIso:
                cachedCount >= totalCount ? new Date().toISOString() : current.lastSyncedAtIso,
            });
          }
        } catch {
          failedCount++;
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    const offlineAfter = typeof navigator !== 'undefined' && navigator.onLine === false;
    const finalSnap: TtsCacheSyncSnapshot = {
      status:
        cachedCount >= totalCount
          ? 'ready'
          : offlineAfter
            ? 'offline_partial'
            : failedCount > 0
              ? 'offline_partial'
              : 'ready',
      cachedCount: Math.min(totalCount, cachedCount),
      totalCount,
      failedCount,
      lastSyncedAtIso: new Date().toISOString(),
    };
    emitCacheSyncSnapshot(finalSnap);
    return finalSnap;
  })().finally(() => {
    inFlightPrewarmPromise = null;
  });

  inFlightPrewarmPromise = run;
  return run;
}

async function readFromBrowserCache(key: string, preferredRelPath?: string): Promise<Blob | null> {
  const mem = memoryAudioCache.get(key);
  if (mem) return mem;

  if (typeof caches === 'undefined') return null;
  const candidateRelPaths = Array.from(
    new Set(
      [preferredRelPath, `tts-cache/${key}.mp3`, `tts-cache/${key}.m4a`, `tts-cache/${key}.wav`].filter(
        (v): v is string => Boolean(v)
      )
    )
  );

  try {
    const allKeys = typeof caches.keys === 'function' ? await caches.keys() : [CACHE_NAME];
    const targetCacheNames = Array.from(
      new Set([
        CACHE_NAME,
        ...allKeys.filter((k) => k.includes('dftp-tts-audio') || k.includes('workbox-precache')),
      ])
    );

    for (const cacheName of targetCacheNames) {
      const cache = await caches.open(cacheName);
      const isPrimary = cacheName === CACHE_NAME;
      for (const relPath of candidateRelPaths) {
        const cacheUrl = resolveStaticAssetUrl(relPath);
        const match =
          (await cache.match(cacheUrl, { ignoreSearch: true })) ||
          (await cache.match(cacheUrl));
        if (!match) continue;
        const contentType = (match.headers.get('content-type') || '').toLowerCase();
        if (contentType && !contentType.includes('audio') && !contentType.includes('octet-stream')) {
          if (isPrimary) await cache.delete(cacheUrl);
          continue;
        }
        const bytes = new Uint8Array(await match.arrayBuffer());
        const mimeType = inferAudioMimeType(contentType, relPath);
        if (!isValidAudioBuffer(bytes, mimeType)) {
          if (isPrimary) await cache.delete(cacheUrl);
          continue;
        }
        const blob = new Blob([bytes], { type: mimeType });
        memoryAudioCache.set(key, blob);
        return blob;
      }
    }
  } catch {
    // Cache Storage unavailable
  }
  return null;
}

async function writeToBrowserCache(
  key: string,
  blob: Blob,
  relPath?: string
): Promise<void> {
  memoryAudioCache.set(key, blob);
  if (typeof caches === 'undefined') return;
  const targetRelPath =
    relPath ||
    (blob.type.includes('mpeg')
      ? `tts-cache/${key}.mp3`
      : blob.type.includes('mp4')
        ? `tts-cache/${key}.m4a`
        : `tts-cache/${key}.wav`);
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = new Response(blob, {
      status: 200,
      headers: { 'Content-Type': blob.type || inferAudioMimeType(targetRelPath) },
    });
    await cache.put(resolveStaticAssetUrl(targetRelPath), res);
  } catch {
    // Ignore Cache Storage quota errors
  }
}

interface PlayBlobOptions {
  awaitEnded?: boolean;
  suppressIdleOnEnd?: boolean;
}

async function playViaAudioContext(
  blob: Blob,
  rate: number,
  token: number,
  playbackId: string,
  rawText: string,
  playOpts: PlayBlobOptions = {}
): Promise<boolean> {
  if (!sharedAudioCtx || token !== activePlaybackToken) return false;
  if (sharedAudioCtx.state === 'suspended') {
    await sharedAudioCtx.resume().catch(() => {});
  }
  const rawBuf = await blob.arrayBuffer();
  if (token !== activePlaybackToken) return false;
  const decoded = await sharedAudioCtx.decodeAudioData(rawBuf.slice(0));
  if (token !== activePlaybackToken) return false;

  const source = sharedAudioCtx.createBufferSource();
  source.buffer = decoded;
  source.playbackRate.value = Math.max(0.25, Math.min(2.0, rate || 1));
  source.connect(sharedAudioCtx.destination);
  activeBufferSource = source;
  activePlaybackMode = 'audio_context';
  const endedPromise = playOpts.awaitEnded
    ? new Promise<void>((resolve) => {
        resolveCurrentTrackEnd = resolve;
      })
    : null;
  source.onended = () => {
    if (activeBufferSource === source) {
      activeBufferSource = null;
    }
    settleCurrentTrackEnd();
    if (token === activePlaybackToken) {
      activePlaybackMode = 'none';
      if (!playOpts.suppressIdleOnEnd) {
        emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
      }
    }
  };
  emitPlaybackSnapshot({ status: 'playing', activeId: playbackId, rawText });
  source.start(0);
  if (endedPromise) {
    await endedPromise;
  }
  return token === activePlaybackToken;
}

async function playAudioBlob(
  blob: Blob,
  rate: number,
  token: number,
  playbackId: string,
  rawText: string,
  playOpts: PlayBlobOptions = {}
): Promise<'played' | 'cancelled'> {
  if (token !== activePlaybackToken) return 'cancelled';

  const clampedRate = Math.max(0.25, Math.min(2.0, rate || 1));
  const objectUrl = URL.createObjectURL(blob);
  const audio = sharedAudioEl || new Audio();
  sharedAudioEl = audio;

  if (activeObjectUrl && activeObjectUrl !== objectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // Ignore revoke errors
    }
  }
  activeObjectUrl = objectUrl;
  activePlaybackMode = 'html_audio';

  audio.pause();
  audio.src = objectUrl;
  audio.defaultPlaybackRate = clampedRate;
  audio.playbackRate = clampedRate;
  audio.preservesPitch = true;
  (audio as unknown as { mozPreservesPitch?: boolean }).mozPreservesPitch = true;
  (audio as unknown as { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;

  const endedPromise = playOpts.awaitEnded
    ? new Promise<void>((resolve) => {
        resolveCurrentTrackEnd = resolve;
      })
    : null;

  audio.onplay = () => {
    if (token === activePlaybackToken) {
      emitPlaybackSnapshot({ status: 'playing', activeId: playbackId, rawText });
    }
  };

  audio.onended = () => {
    if (activeObjectUrl === objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore revoke errors
      }
      activeObjectUrl = null;
    }
    settleCurrentTrackEnd();
    if (token === activePlaybackToken) {
      activePlaybackMode = 'none';
      if (!playOpts.suppressIdleOnEnd) {
        emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
      }
    }
  };

  audio.onerror = () => {
    settleCurrentTrackEnd();
    if (token === activePlaybackToken) {
      activePlaybackMode = 'none';
      if (!playOpts.suppressIdleOnEnd) {
        emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
      }
    }
  };

  try {
    await audio.play();
    if (endedPromise) {
      await endedPromise;
    }
    return token === activePlaybackToken ? 'played' : 'cancelled';
  } catch (err) {
    settleCurrentTrackEnd();
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'AbortError' || token !== activePlaybackToken) {
      return 'cancelled';
    }
    if (errName === 'NotAllowedError') {
      const ok = await playViaAudioContext(blob, clampedRate, token, playbackId, rawText, playOpts);
      if (ok) return 'played';
    }
    throw err;
  }
}

async function hasCachedBrowserOnnxModel(modelHint: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const keys = await caches.keys();
    const hintLower = modelHint.toLowerCase();
    for (const key of keys) {
      if (!key.includes('hf-models') && !key.includes('transformers')) continue;
      const cache = await caches.open(key);
      const reqs = await cache.keys();
      if (reqs.some((r) => r.url.toLowerCase().includes(hintLower))) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

async function phonemizeInBrowser(naturalText: string): Promise<string> {
  try {
    const { phonemize } = await import('phonemizer');
    const out = await phonemize(naturalText, 'en-us');
    return Array.isArray(out) ? out.join(' ').trim() : String(out || '').trim();
  } catch {
    return '';
  }
}

async function loadBrowserKokoroPipeline(
  dtype: 'q8' | 'q4' = 'q8'
): Promise<BrowserKokoroInstance> {
  let existing = browserKokoroPromises.get(dtype);
  if (!existing) {
    existing = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
      const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
        dtype,
        device: hasWebGpu ? 'webgpu' : 'wasm',
      });
      return tts as unknown as BrowserKokoroInstance;
    })().catch((err) => {
      browserKokoroPromises.delete(dtype);
      throw err;
    });
    browserKokoroPromises.set(dtype, existing);
  }
  return existing;
}

async function loadBrowserTransformersPipeline(modelId: string): Promise<BrowserTransformersFn> {
  let existing = browserTransformersPromises.get(modelId);
  if (!existing) {
    existing = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
      const pipe = await pipeline('text-to-speech', modelId, {
        dtype: 'fp32',
        device: hasWebGpu ? 'webgpu' : 'wasm',
      });
      return pipe as unknown as BrowserTransformersFn;
    })().catch((err) => {
      browserTransformersPromises.delete(modelId);
      throw err;
    });
    browserTransformersPromises.set(modelId, existing);
  }
  return existing;
}

function splitClausesForBrowserTts(naturalText: string, maxLen = 200): string[] {
  const sentences = naturalText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > maxLen && buf) {
      out.push(buf.trim());
      buf = s;
    } else {
      buf = (buf ? buf + ' ' : '') + s;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out.length > 0 ? out : [naturalText];
}

function mergeAudioSegments(segments: Float32Array[], sampleRate: number): Float32Array {
  if (segments.length === 1) return segments[0];
  const pauseSamples = Math.floor((sampleRate * 160) / 1000);
  const totalLen =
    segments.reduce((s, a) => s + a.length, 0) +
    pauseSamples * Math.max(0, segments.length - 1);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < segments.length; i++) {
    merged.set(segments[i], offset);
    offset += segments[i].length + (i < segments.length - 1 ? pauseSamples : 0);
  }
  return merged;
}

async function getSpeechSynthesisVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const synth = window.speechSynthesis;
  const initial = synth.getVoices ? synth.getVoices() : [];
  if (initial.length > 0) return initial;

  return await new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(synth.getVoices ? synth.getVoices() : []);
    };
    const prev = synth.onvoiceschanged;
    synth.onvoiceschanged = (ev) => {
      if (typeof prev === 'function') {
        prev.call(synth, ev);
      }
      finish();
    };
    setTimeout(finish, 350);
  });
}

export interface NaturalSpeechOptions {
  targetLang: string;
  speechRate?: number;
  engine?: OnnxVoiceEngineId;
  voice?: KokoroVoiceId;
  containsPii?: boolean;
  playbackId?: string;
  onStatus?: (message: string) => void;
}

export interface NaturalSpeechResult {
  traceId: string;
  stage: TtsTraceStage;
  naturalText: string;
  phonemes?: string;
  key: string;
}

interface InternalSegmentOptions {
  preserveToken?: number;
  playOpts?: PlayBlobOptions;
}

export async function speakNaturalSpeech(
  rawText: string,
  options: NaturalSpeechOptions,
  internalOpts: InternalSegmentOptions = {}
): Promise<NaturalSpeechResult> {
  if (internalOpts.preserveToken === undefined) {
    stopNaturalSpeech();
    primeAudioPlayback();
  }

  const token = internalOpts.preserveToken ?? activePlaybackToken;
  const playOpts = internalOpts.playOpts || {};
  const traceId = createTraceId();
  const cleanRaw = normalizeRawSpeechInput(rawText);
  const isPii = Boolean(options.containsPii) || looksLikePersonalPii(cleanRaw);
  const isEnglishTarget = options.targetLang.toLowerCase().startsWith('en');
  const naturalText = isEnglishTarget ? buildNaturalSpokenScript(cleanRaw) : cleanRaw;
  const engine: OnnxVoiceEngineId = options.engine || 'auto';
  const voice: KokoroVoiceId = options.voice || 'am_michael';
  const baseKey = fnv1aPhraseKey(cleanRaw);
  const voiceBaseKey = fnv1aVoiceCacheKey(cleanRaw, engine, voice);
  const voiceKey = isEnglishTarget
    ? voiceBaseKey
    : `${voiceBaseKey}_lang_${options.targetLang.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const playbackId = options.playbackId || baseKey;
  const rawPreview = cleanRaw.slice(0, 72);
  const rate = options.speechRate || 0.98;
  const manifest = bundledManifest as unknown as TtsManifest;

  if (!cleanRaw) {
    return { traceId, stage: 'static_cache', naturalText: '', key: voiceKey };
  }

  if (internalOpts.preserveToken === undefined) {
    emitPlaybackSnapshot({
      status: 'loading',
      activeId: playbackId,
      rawText: cleanRaw,
      stage: undefined,
      outcome: undefined,
      statusDetail: 'Preparing local natural voice...',
      engineLabel: undefined,
      isFallback: false,
      isLastResortRobot: false,
    });
  }

  const logStage = (
    stage: TtsTraceStage,
    startedAt: number,
    ok: boolean,
    detail?: string,
    error?: string,
    phonemes?: string,
    usedEngine?: string
  ) => {
    recordTrace(
      {
        traceId,
        timestampIso: new Date().toISOString(),
        key: voiceKey,
        rawPreview,
        naturalText,
        phonemes,
        engine: usedEngine,
        stage,
        ok,
        durationMs: Math.round(performance.now() - startedAt),
        detail,
        error,
      },
      isPii
    );
  };

  // Tier 1: Pre-generated static Local AI compressed audio cache (0ms startup, works offline & static)
  const useStaticDefault =
    isEnglishTarget &&
    ((voice === 'am_michael' &&
      (engine === 'auto' || engine === 'kokoro_phoneme' || engine === 'mms_tts_onnx')) ||
      engine === 'mms_tts_onnx');
  const kokoroAliasKey = fnv1aVoiceCacheKey(cleanRaw, 'kokoro_phoneme', voice);
  const manifestEntry =
    isEnglishTarget && !isPii
      ? manifest.entries?.[voiceKey] ||
        (engine === 'auto' ? manifest.entries?.[kokoroAliasKey] : undefined) ||
        (useStaticDefault ? manifest.entries?.[baseKey] : undefined)
      : undefined;

  if (manifestEntry) {
    const t0 = performance.now();
    try {
      const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      const shouldPreferLocalCache =
        offlineNow || prewarmedStaticKeys.has(manifestEntry.key) || prewarmedStaticKeys.has(voiceKey);
      let prewarmedBlob = shouldPreferLocalCache
        ? await readFromBrowserCache(voiceKey, manifestEntry.file)
        : null;
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'static_cache', naturalText, key: voiceKey };
      }

      let blob = prewarmedBlob;
      if (!blob) {
        const url = resolveStaticAssetUrl(manifestEntry.file);
        try {
          const res = await fetch(url);
          if (token !== activePlaybackToken) {
            return { traceId, stage: 'static_cache', naturalText, key: voiceKey };
          }
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
          if (contentType && !contentType.includes('audio') && !contentType.includes('octet-stream')) {
            throw new Error(`Unexpected content-type "${contentType}" for ${url}`);
          }
          const bytes = new Uint8Array(await res.arrayBuffer());
          const mimeType = inferAudioMimeType(contentType, manifestEntry.file);
          if (!isValidAudioBuffer(bytes, mimeType)) {
            throw new Error(`Invalid static audio header (${mimeType})`);
          }
          blob = new Blob([bytes], { type: mimeType });
          await writeToBrowserCache(voiceKey, blob, manifestEntry.file);
        } catch (fetchErr) {
          prewarmedBlob = await readFromBrowserCache(voiceKey, manifestEntry.file);
          if (!prewarmedBlob) {
            throw fetchErr;
          }
          blob = prewarmedBlob;
        }
      }

      setPlaybackOutcomeForToken(token, {
        stage: 'static_cache',
        outcome: 'cached_static',
        engineLabel: manifestEntry.model || 'Kokoro-82M Pre-Cached MP3',
        statusDetail: 'Instant pre-cached local AI voice ready offline.',
        isFallback: false,
        isLastResortRobot: false,
      });
      const outcome = await playAudioBlob(blob, rate, token, playbackId, cleanRaw, playOpts);
      if (outcome === 'cancelled') {
        return { traceId, stage: 'static_cache', naturalText, key: voiceKey };
      }
      logStage(
        'static_cache',
        t0,
        true,
        prewarmedBlob
          ? `Played pre-cached local MP3 from instant browser cache (${manifestEntry.durationSec}s)`
          : `Played pre-generated ONNX audio (${manifestEntry.durationSec}s)`,
        undefined,
        manifestEntry.phonemes,
        manifestEntry.model
      );
      options.onStatus?.('Instant pre-cached natural voice');
      return {
        traceId,
        stage: 'static_cache',
        naturalText,
        phonemes: manifestEntry.phonemes,
        key: voiceKey,
      };
    } catch (err) {
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'static_cache', naturalText, key: voiceKey };
      }
      logStage(
        'static_cache',
        t0,
        false,
        'Static audio cache fallback needed',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Tier 2: Browser Cache Storage & In-Memory Cache
  {
    const t0 = performance.now();
    try {
      const cachedBlob = await readFromBrowserCache(voiceKey, manifestEntry?.file);
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_cache', naturalText, key: voiceKey };
      }
      if (cachedBlob) {
        setPlaybackOutcomeForToken(token, {
          stage: 'browser_cache',
          outcome: 'cached_browser',
          engineLabel: 'Browser Cache (Local Neural Audio)',
          statusDetail: 'Instant locally cached voice (previously synthesized).',
          isFallback: false,
          isLastResortRobot: false,
        });
        const outcome = await playAudioBlob(cachedBlob, rate, token, playbackId, cleanRaw, playOpts);
        if (outcome === 'cancelled') {
          return { traceId, stage: 'browser_cache', naturalText, key: voiceKey };
        }
        logStage('browser_cache', t0, true, 'Played cached neural audio from browser cache');
        options.onStatus?.('Instant locally cached voice');
        return { traceId, stage: 'browser_cache', naturalText, key: voiceKey };
      }
    } catch (err) {
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_cache', naturalText, key: voiceKey };
      }
      logStage(
        'browser_cache',
        t0,
        false,
        undefined,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Tier 3: Backend Express Local AI / macOS Neural Audio API (POST /api/tts/synthesize)
  // Never transmit PII payloads to remote/backend APIs, and short-circuit immediately when offline or statically hosted.
  let backendUnavailable = false;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isPii || isOffline || shouldSkipBackendApi() || typeof fetch !== 'function') {
    backendUnavailable = true;
  } else {
    const t0 = performance.now();
    const slowStatusTimer = window.setTimeout(() => {
      if (token === activePlaybackToken) {
        options.onStatus?.('Generating natural voice...');
      }
    }, 300);

    try {
      let pending = inFlightBackendRequests.get(voiceKey);
      if (!pending) {
        pending = (async () => {
          const res = await fetch('/api/tts/synthesize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: cleanRaw,
              engine,
              voice,
              lang: options.targetLang,
            }),
            signal: AbortSignal.timeout(4500),
          });
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (
            !res.ok ||
            (!contentType.includes('audio/wav') &&
              !contentType.includes('audio/mpeg') &&
              !contentType.includes('audio/mp3') &&
              !contentType.includes('audio/mp4') &&
              !contentType.includes('audio/ogg'))
          ) {
            if (res.status === 404 || res.status === 405) {
              markBackendApiUnavailable();
            }
            const err = new Error(
              `No backend audio response (${res.status}, ${contentType || 'unknown'})`
            ) as Error & { status?: number };
            err.status = res.status;
            throw err;
          }
          const rawPhonemesHeader = res.headers.get('X-DFTP-Phonemes');
          let phonemesHeader: string | undefined;
          if (rawPhonemesHeader) {
            try {
              phonemesHeader = decodeURIComponent(rawPhonemesHeader);
            } catch {
              phonemesHeader = rawPhonemesHeader;
            }
          }
          const modelHeader = res.headers.get('X-DFTP-TTS-Model') || undefined;
          const bytes = new Uint8Array(await res.arrayBuffer());
          const mimeType = inferAudioMimeType(contentType || 'audio/wav');
          if (!isValidAudioBuffer(bytes, mimeType)) {
            throw new Error('Backend returned invalid audio payload');
          }
          const blob = new Blob([bytes], { type: mimeType });
          await writeToBrowserCache(voiceKey, blob);
          return { blob, phonemes: phonemesHeader, model: modelHeader };
        })().finally(() => {
          inFlightBackendRequests.delete(voiceKey);
        });
        inFlightBackendRequests.set(voiceKey, pending);
      }

      const result = await pending;
      window.clearTimeout(slowStatusTimer);
      if (token !== activePlaybackToken || !result) {
        return { traceId, stage: 'backend_ai', naturalText, key: voiceKey };
      }

      setPlaybackOutcomeForToken(token, {
        stage: 'backend_ai',
        outcome: 'generated_backend',
        engineLabel: result.model || engine,
        statusDetail:
          'Pre-cached clip unavailable — generated live via local AI fallback and saved for instant replay.',
        isFallback: true,
        isLastResortRobot: false,
      });
      const outcome = await playAudioBlob(result.blob, rate, token, playbackId, cleanRaw, playOpts);
      if (outcome === 'cancelled') {
        return { traceId, stage: 'backend_ai', naturalText, key: voiceKey };
      }

      logStage(
        'backend_ai',
        t0,
        true,
        `Synthesized & cached via backend (${result.model || engine})`,
        undefined,
        result.phonemes,
        result.model || engine
      );
      options.onStatus?.('Generated live AI voice fallback & cached for instant replay');
      return {
        traceId,
        stage: 'backend_ai',
        naturalText,
        phonemes: result.phonemes,
        key: voiceKey,
      };
    } catch (err) {
      window.clearTimeout(slowStatusTimer);
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'backend_ai', naturalText, key: voiceKey };
      }
      const status = (err as { status?: number } | null)?.status;
      backendUnavailable = status === 404 || status === 405 || status === undefined;
      logStage(
        'backend_ai',
        t0,
        false,
        'Backend AI unavailable (static/GitHub Pages or offline)',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Tier 4: Client-Side In-Browser ONNX (only when backend is unavailable; skip uncached downloads when offline)
  if (isEnglishTarget && backendUnavailable && token === activePlaybackToken) {
    const rawOrder = resolveOnnxEngineOrder(engine);
    const baseOrder =
      engine === 'auto' ? rawOrder.filter((id) => id !== 'kokoro_q4') : rawOrder;
    const eligibleOrder: OnnxVoiceEngineId[] = [];
    for (const candidate of baseOrder) {
      if (!isOffline) {
        eligibleOrder.push(candidate);
        continue;
      }
      if (candidate === 'kokoro_phoneme' || candidate === 'kokoro_q4') {
        const dtype = candidate === 'kokoro_q4' ? 'q4' : 'q8';
        if (browserKokoroPromises.has(dtype) || (await hasCachedBrowserOnnxModel(KOKORO_MODEL_ID))) {
          eligibleOrder.push(candidate);
        }
      } else {
        const meta = getOnnxEngineMeta(candidate);
        if (
          browserTransformersPromises.has(meta.modelId) ||
          (await hasCachedBrowserOnnxModel(meta.modelId))
        ) {
          eligibleOrder.push(candidate);
        }
      }
    }

    if (eligibleOrder.length > 0 && token === activePlaybackToken) {
      const clauses = splitClausesForBrowserTts(naturalText);
      const phonemes = await phonemizeInBrowser(naturalText);

      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_kokoro_phoneme', naturalText, key: voiceKey };
      }

      for (const candidate of eligibleOrder) {
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_kokoro_phoneme', naturalText, key: voiceKey };
      }
      const meta = getOnnxEngineMeta(candidate);
      const t0 = performance.now();
      const stage: TtsTraceStage =
        candidate === 'kokoro_phoneme' || candidate === 'kokoro_q4'
          ? 'browser_kokoro_phoneme'
          : 'browser_transformers';

      try {
        options.onStatus?.(`Synthesizing locally (${meta.label.split('(')[0].trim()})...`);
        const segments: Float32Array[] = [];
        let sampleRate = meta.sampleRate;

        if (candidate === 'kokoro_phoneme' || candidate === 'kokoro_q4') {
          const kokoro = await loadBrowserKokoroPipeline(candidate === 'kokoro_q4' ? 'q4' : 'q8');
          for (const clause of clauses) {
            if (token !== activePlaybackToken) {
              return { traceId, stage, naturalText, key: voiceKey };
            }
            const out = await kokoro.generate(clause, { voice, speed: 1.0 });
            if (!out?.audio || out.audio.length === 0) {
              throw new Error(`Kokoro ONNX (${meta.dtype}) returned empty audio`);
            }
            sampleRate = out.sampling_rate || 24000;
            segments.push(out.audio);
          }
        } else {
          const pipe = await loadBrowserTransformersPipeline(meta.modelId);
          for (const clause of clauses) {
            if (token !== activePlaybackToken) {
              return { traceId, stage, naturalText, key: voiceKey };
            }
            const out = await pipe(clause);
            if (!out?.audio || out.audio.length === 0) {
              throw new Error(`${meta.modelId} returned empty audio`);
            }
            sampleRate = out.sampling_rate || meta.sampleRate;
            segments.push(out.audio);
          }
        }

        if (token !== activePlaybackToken) {
          return { traceId, stage, naturalText, key: voiceKey };
        }
        const merged = mergeAudioSegments(segments, sampleRate);
        const wavBytes = encodeFloat32ToWavBuffer(merged, sampleRate);
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
        await writeToBrowserCache(voiceKey, blob);
        setPlaybackOutcomeForToken(token, {
          stage,
          outcome: 'generated_browser',
          engineLabel: meta.modelId,
          statusDetail:
            'Pre-cached audio & server unavailable — generated in-browser and saved for instant replay.',
          isFallback: true,
          isLastResortRobot: false,
        });
        const outcome = await playAudioBlob(blob, rate, token, playbackId, cleanRaw, playOpts);
        if (outcome === 'cancelled') {
          return { traceId, stage, naturalText, key: voiceKey };
        }
        logStage(
          stage,
          t0,
          true,
          `Synthesized in-browser via ${meta.modelId}`,
          undefined,
          phonemes || undefined,
          meta.modelId
        );
        options.onStatus?.(
          `Generated locally (${meta.label.split('(')[0].trim()}) & saved to cache`
        );
        return {
          traceId,
          stage,
          naturalText,
          phonemes: phonemes || undefined,
          key: voiceKey,
        };
      } catch (err) {
        if (token !== activePlaybackToken) {
          return { traceId, stage, naturalText, key: voiceKey };
        }
        logStage(
          stage,
          t0,
          false,
          `In-browser ${meta.modelId} fallback`,
          err instanceof Error ? err.message : String(err),
          phonemes || undefined,
          meta.modelId
        );
      }
    }
    }
  }

  // Tier 5: System / Robot TTS Fallback (strictly absolute last resort when cached & AI generation failed)
  if (token !== activePlaybackToken) {
    return { traceId, stage: 'system_voice_fallback', naturalText, key: voiceKey };
  }

  const t0 = performance.now();
  try {
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      const voices = await getSpeechSynthesisVoicesAsync();
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'system_voice_fallback', naturalText, key: voiceKey };
      }

      const bestVoice = pickHighestQualitySystemVoice(voices, options.targetLang);
      const isRobotVoice =
        Boolean(bestVoice && isNoveltyOrRoboticVoiceName(`${bestVoice.name} ${bestVoice.voiceURI}`)) ||
        voices.length === 0;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(naturalText);
      utterance.lang = bestVoice?.lang || options.targetLang;
      if (bestVoice) utterance.voice = bestVoice;
      utterance.rate = Math.max(0.5, Math.min(1.5, rate));
      utterance.pitch = 1.0;

      activeUtterance = utterance;
      activePlaybackMode = 'speech_synthesis';
      const endedPromise = playOpts.awaitEnded
        ? new Promise<void>((resolve) => {
            resolveCurrentTrackEnd = resolve;
          })
        : null;
      utterance.onend = () => {
        if (activeUtterance === utterance) activeUtterance = null;
        settleCurrentTrackEnd();
        if (token === activePlaybackToken) {
          activePlaybackMode = 'none';
          if (!playOpts.suppressIdleOnEnd) {
            emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
          }
        }
      };
      utterance.onerror = () => {
        if (activeUtterance === utterance) activeUtterance = null;
        settleCurrentTrackEnd();
        if (token === activePlaybackToken) {
          activePlaybackMode = 'none';
          if (!playOpts.suppressIdleOnEnd) {
            emitPlaybackSnapshot({ status: 'idle', activeId: null, rawText: '' });
          }
        }
      };

      const statusText = isRobotVoice
        ? 'Last-resort robot TTS used — pre-cached & local AI voices were unavailable.'
        : `Last-resort device voice (${bestVoice?.name || 'system'}) used — pre-cached & local AI voices were unavailable.`;
      setPlaybackOutcomeForToken(token, {
        stage: 'system_voice_fallback',
        outcome: isRobotVoice ? 'fallback_robot_tts' : 'fallback_device_voice',
        engineLabel: bestVoice?.name || 'Device Robot / Built-In TTS',
        statusDetail: statusText,
        isFallback: true,
        isLastResortRobot: isRobotVoice,
      });

      emitPlaybackSnapshot({ status: 'playing', activeId: playbackId, rawText: cleanRaw });
      window.speechSynthesis.speak(utterance);
      if (endedPromise) {
        await endedPromise;
      }
      logStage(
        'system_voice_fallback',
        t0,
        true,
        isRobotVoice
          ? `Last-resort robot/device speechSynthesis used (${bestVoice?.name || 'default'})`
          : `Last-resort OS voice used: ${bestVoice?.name || 'default'}`
      );
      options.onStatus?.(
        isRobotVoice
          ? 'Last-resort robot TTS used (cached & AI voices unavailable).'
          : `Last-resort device voice (${bestVoice?.name || 'system'}) used.`
      );
      return { traceId, stage: 'system_voice_fallback', naturalText, key: voiceKey };
    }
    throw new Error('Speech synthesis unavailable');
  } catch (err) {
    settleCurrentTrackEnd();
    if (token === activePlaybackToken) {
      activePlaybackMode = 'none';
      emitPlaybackSnapshot({
        status: 'idle',
        activeId: null,
        rawText: '',
        stage: 'system_voice_fallback',
        outcome: 'error',
        engineLabel: undefined,
        statusDetail:
          'Unable to play voice on this device — use Fullscreen display cards silently.',
        isFallback: true,
        isLastResortRobot: false,
      });
    }
    logStage(
      'system_voice_fallback',
      t0,
      false,
      'All speech engines failed',
      err instanceof Error ? err.message : String(err)
    );
    options.onStatus?.('Unable to play audio on this device.');
    return { traceId, stage: 'system_voice_fallback', naturalText, key: voiceKey };
  }
}

export async function speakNaturalSpeechSequence(
  rawSegments: string[],
  options: NaturalSpeechOptions
): Promise<NaturalSpeechResult[]> {
  const cleaned = rawSegments
    .map((seg) => normalizeRawSpeechInput(seg))
    .filter((seg) => seg.length > 0);
  if (cleaned.length === 0) return [];
  if (cleaned.length === 1) {
    return [await speakNaturalSpeech(cleaned[0], options)];
  }

  stopNaturalSpeech();
  primeAudioPlayback();
  const seqToken = activePlaybackToken;
  const playbackId = options.playbackId || fnv1aPhraseKey(cleaned.join(' '));
  emitPlaybackSnapshot({
    status: 'loading',
    activeId: playbackId,
    rawText: cleaned[0],
    stage: undefined,
    outcome: undefined,
    statusDetail: 'Preparing local natural voice sequence...',
    engineLabel: undefined,
    isFallback: false,
    isLastResortRobot: false,
  });

  const results: NaturalSpeechResult[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    if (seqToken !== activePlaybackToken) break;
    const isLast = i === cleaned.length - 1;
    const res = await speakNaturalSpeech(
      cleaned[i],
      { ...options, playbackId },
      {
        preserveToken: seqToken,
        playOpts: {
          awaitEnded: !isLast,
          suppressIdleOnEnd: !isLast,
        },
      }
    );
    results.push(res);
  }
  return results;
}

export async function toggleCardSpeech(
  cardId: string,
  rawTextOrSegments: string | string[],
  options: NaturalSpeechOptions
): Promise<{ action: 'started' | 'paused' | 'resumed' | 'stopped' }> {
  const segments = Array.isArray(rawTextOrSegments) ? rawTextOrSegments : [rawTextOrSegments];
  const firstClean = normalizeRawSpeechInput(segments[0] || '');
  const resolvedId = cardId || fnv1aPhraseKey(firstClean);

  if (playbackSnapshot.activeId === resolvedId) {
    if (playbackSnapshot.status === 'playing') {
      const paused = pauseNaturalSpeech();
      if (paused) {
        options.onStatus?.('Speech paused. Tap Resume to continue.');
        return { action: 'paused' };
      }
    }
    if (playbackSnapshot.status === 'paused') {
      const resumed = await resumeNaturalSpeech();
      if (resumed) {
        options.onStatus?.('Resuming speech...');
        return { action: 'resumed' };
      }
    }
    if (playbackSnapshot.status === 'loading') {
      stopNaturalSpeech();
      return { action: 'stopped' };
    }
  }

  if (segments.length > 1) {
    await speakNaturalSpeechSequence(segments, { ...options, playbackId: resolvedId });
  } else {
    await speakNaturalSpeech(segments[0] || '', { ...options, playbackId: resolvedId });
  }
  return { action: 'started' };
}
