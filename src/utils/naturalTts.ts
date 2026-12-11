import type {
  KokoroVoiceId,
  OnnxVoiceEngineId,
  TtsManifest,
  TtsManifestEntry,
  TtsTraceEntry,
  TtsTraceStage,
} from '../types';
import bundledManifest from '../data/ttsManifest.json';
import { markBackendApiUnavailable, shouldSkipBackendApi } from './staticHost';
import {
  buildNaturalSpokenScript,
  fnv1aPhraseKey,
  isNoveltyOrRoboticVoiceName,
  isValidWavBuffer,
  normalizeRawSpeechInput,
  pickHighestQualitySystemVoice,
} from './ttsProsody';

const CACHE_NAME = 'dftp-tts-audio-v4';
const LEGACY_CACHE_NAMES = [
  'dftp-tts-audio-v1',
  'dftp-tts-audio-v2',
  'dftp-tts-audio-v3',
  'dftp-tts-audio-sw-v3',
  'dftp-onnx-wasm-v1',
  'dftp-hf-models-v1',
];
const TRACE_STORAGE_KEY = 'dftp_tts_traces_v1';
const MAX_TRACES = 60;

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

const memoryAudioCache = new Map<string, Blob>();
const prewarmedStaticKeys = new Set<string>();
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
 * Inspect local browser CacheStorage (plus Workbox precache) against bundled pre-recorded MP3 clips.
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
 * Download and store all unique pre-recorded English MP3 voice clips into browser CacheStorage
 * for instant offline playback.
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

function lookupStaticManifestEntry(
  manifest: TtsManifest,
  cleanRaw: string,
  fallbackStandardText?: string,
  allowFallbackClip = true
): TtsManifestEntry | undefined {
  const entries = manifest.entries || {};
  const exact = entries[fnv1aPhraseKey(cleanRaw)];
  if (exact) return exact;

  if (allowFallbackClip && fallbackStandardText) {
    const cleanFallback = normalizeRawSpeechInput(fallbackStandardText);
    if (cleanFallback) {
      const fallbackHit = entries[fnv1aPhraseKey(cleanFallback)];
      if (fallbackHit) return fallbackHit;
    }
  }
  return undefined;
}

export interface NaturalSpeechOptions {
  targetLang: string;
  speechRate?: number;
  engine?: OnnxVoiceEngineId;
  voice?: KokoroVoiceId;
  ftpMode?: boolean;
  fallbackStandardText?: string;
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
  const ftpMode = Boolean(options.ftpMode);
  const naturalText = buildNaturalSpokenScript(cleanRaw);
  const baseKey = fnv1aPhraseKey(cleanRaw);
  const playbackId = options.playbackId || baseKey;
  const rawPreview = cleanRaw.slice(0, 72);
  const rate = options.speechRate || 0.98;
  const manifest = bundledManifest as unknown as TtsManifest;

  if (!cleanRaw) {
    return { traceId, stage: 'static_cache', naturalText: '', key: baseKey };
  }

  if (internalOpts.preserveToken === undefined) {
    emitPlaybackSnapshot({
      status: 'loading',
      activeId: playbackId,
      rawText: cleanRaw,
      stage: undefined,
      outcome: undefined,
      statusDetail: 'Loading voice clip...',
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
    error?: string
  ) => {
    recordTrace(
      {
        traceId,
        timestampIso: new Date().toISOString(),
        key: baseKey,
        rawPreview,
        naturalText,
        stage,
        ok,
        durationMs: Math.round(performance.now() - startedAt),
        detail,
        error,
      },
      isPii
    );
  };

  // Tier 1: Pre-recorded static English MP3 audio (0ms instant playback, works offline & statically, zero runtime weight)
  // Always look up local in-memory manifest first (never transmits PII over the network).
  const manifestEntry = lookupStaticManifestEntry(
    manifest,
    cleanRaw,
    options.fallbackStandardText,
    !ftpMode
  );

  if (manifestEntry) {
    const t0 = performance.now();
    try {
      const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      const shouldPreferLocalCache =
        offlineNow || prewarmedStaticKeys.has(manifestEntry.key) || prewarmedStaticKeys.has(baseKey);
      let prewarmedBlob = shouldPreferLocalCache
        ? await readFromBrowserCache(manifestEntry.key, manifestEntry.file)
        : null;
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'static_cache', naturalText, key: manifestEntry.key };
      }

      let blob = prewarmedBlob;
      if (!blob) {
        const url = resolveStaticAssetUrl(manifestEntry.file);
        try {
          const res = await fetch(url);
          if (token !== activePlaybackToken) {
            return { traceId, stage: 'static_cache', naturalText, key: manifestEntry.key };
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
          await writeToBrowserCache(manifestEntry.key, blob, manifestEntry.file);
        } catch (fetchErr) {
          prewarmedBlob = await readFromBrowserCache(manifestEntry.key, manifestEntry.file);
          if (!prewarmedBlob) {
            throw fetchErr;
          }
          blob = prewarmedBlob;
        }
      }

      setPlaybackOutcomeForToken(token, {
        stage: 'static_cache',
        outcome: 'cached_static',
        engineLabel: undefined,
        statusDetail: 'Pre-recorded English voice clip ready offline.',
        isFallback: false,
        isLastResortRobot: false,
      });
      const outcome = await playAudioBlob(blob, rate, token, playbackId, cleanRaw, playOpts);
      if (outcome === 'cancelled') {
        return { traceId, stage: 'static_cache', naturalText, key: manifestEntry.key };
      }
      logStage(
        'static_cache',
        t0,
        true,
        `Played pre-recorded English MP3 (${manifestEntry.durationSec}s)`
      );
      options.onStatus?.('Playing English voice clip');
      return {
        traceId,
        stage: 'static_cache',
        naturalText,
        key: manifestEntry.key,
      };
    } catch (err) {
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'static_cache', naturalText, key: baseKey };
      }
      logStage(
        'static_cache',
        t0,
        false,
        'Static audio clip unavailable',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Tier 2: Browser Cache Storage & In-Memory Cache
  {
    const t0 = performance.now();
    try {
      const cachedBlob = await readFromBrowserCache(baseKey, manifestEntry?.file);
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_cache', naturalText, key: baseKey };
      }
      if (cachedBlob) {
        setPlaybackOutcomeForToken(token, {
          stage: 'browser_cache',
          outcome: 'cached_browser',
          engineLabel: undefined,
          statusDetail: 'Instant locally cached English voice clip.',
          isFallback: false,
          isLastResortRobot: false,
        });
        const outcome = await playAudioBlob(cachedBlob, rate, token, playbackId, cleanRaw, playOpts);
        if (outcome === 'cancelled') {
          return { traceId, stage: 'browser_cache', naturalText, key: baseKey };
        }
        logStage('browser_cache', t0, true, 'Played cached English voice clip');
        options.onStatus?.('Playing English voice clip');
        return { traceId, stage: 'browser_cache', naturalText, key: baseKey };
      }
    } catch (err) {
      if (token !== activePlaybackToken) {
        return { traceId, stage: 'browser_cache', naturalText, key: baseKey };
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

  // Tier 3: Robot / Device Speech Synthesis — ONLY allowed when Settings -> FTP Mode is enabled.
  if (token !== activePlaybackToken) {
    return { traceId, stage: 'system_voice_fallback', naturalText, key: baseKey };
  }

  if (!ftpMode) {
    const t0 = performance.now();
    activePlaybackMode = 'none';
    emitPlaybackSnapshot({
      status: 'idle',
      activeId: null,
      rawText: '',
      stage: 'system_voice_fallback',
      outcome: 'error',
      engineLabel: undefined,
      statusDetail:
        'No pre-recorded voice clip for custom text. Enable FTP Mode in Settings to allow robot/device TTS.',
      isFallback: true,
      isLastResortRobot: false,
    });
    logStage(
      'system_voice_fallback',
      t0,
      false,
      'Robot/device TTS blocked because FTP Mode is disabled'
    );
    options.onStatus?.('Enable FTP Mode in Settings to speak custom text.');
    return { traceId, stage: 'system_voice_fallback', naturalText, key: baseKey };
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
        return { traceId, stage: 'system_voice_fallback', naturalText, key: baseKey };
      }

      const bestVoice = pickHighestQualitySystemVoice(voices, 'en-US');
      const isRobotVoice =
        Boolean(bestVoice && isNoveltyOrRoboticVoiceName(`${bestVoice.name} ${bestVoice.voiceURI}`)) ||
        voices.length === 0;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(naturalText);
      utterance.lang = 'en-US';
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
        ? 'FTP Mode enabled — speaking via device robot TTS.'
        : `FTP Mode enabled — speaking via device voice (${bestVoice?.name || 'English'}).`;
      setPlaybackOutcomeForToken(token, {
        stage: 'system_voice_fallback',
        outcome: isRobotVoice ? 'fallback_robot_tts' : 'fallback_device_voice',
        engineLabel: bestVoice?.name || 'Device TTS',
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
        `FTP Mode device speechSynthesis used (${bestVoice?.name || 'default'})`
      );
      options.onStatus?.(statusText);
      return { traceId, stage: 'system_voice_fallback', naturalText, key: baseKey };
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
      'Voice playback unavailable',
      err instanceof Error ? err.message : String(err)
    );
    options.onStatus?.('Unable to play audio on this device.');
    return { traceId, stage: 'system_voice_fallback', naturalText, key: baseKey };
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
    statusDetail: 'Loading voice sequence...',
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
