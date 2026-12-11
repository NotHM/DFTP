import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { QUICK_PHRASE_ITEMS } from '../data/flashcards';
import bundledManifestRaw from '../data/ttsManifest.json';
import type { LawCitation, TtsManifest } from '../types';
import { doesLawModalContainPii } from '../App';
import { collectRequiredTtsCorpus, collectTtsCorpusReport } from './ttsCorpus';
import {
  buildSanitizedNetworkTrace,
  clearTtsPlaybackNotice,
  getTtsPlaybackSnapshot,
  getTtsTraceHistory,
  inferAudioMimeType,
  isValidAudioBuffer,
  isValidMp3Buffer,
  looksLikePersonalPii,
  prewarmStaticTtsCache,
  speakNaturalSpeech,
  speakNaturalSpeechSequence,
  stopNaturalSpeech,
} from './naturalTts';
import { fnv1aPhraseKey, fnv1aVoiceCacheKey, normalizeRawSpeechInput } from './ttsProsody';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');

test('isValidMp3Buffer and isValidAudioBuffer validate MP3/M4A/OGG/WAV headers', () => {
  const id3Mp3 = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const mpegMp3 = new Uint8Array([0xff, 0xfb, 0x90, 0x00, 1, 2, 3, 4, 5, 6]);
  const invalidMp3 = new Uint8Array([0x00, 0x01, 0x02, 0x03, 4, 5, 6, 7, 8, 9]);

  assert.equal(isValidMp3Buffer(id3Mp3), true);
  assert.equal(isValidMp3Buffer(mpegMp3), true);
  assert.equal(isValidMp3Buffer(invalidMp3), false);
  assert.equal(inferAudioMimeType('tts-cache/foo.mp3'), 'audio/mpeg');
  assert.equal(isValidAudioBuffer(id3Mp3, 'tts-cache/foo.mp3'), true);
  assert.equal(isValidAudioBuffer(invalidMp3, 'tts-cache/foo.mp3'), false);
});

test('buildSanitizedNetworkTrace and speakNaturalSpeech never leak PII over network or sessionStorage', async () => {
  const scrubbed = buildSanitizedNetworkTrace({
    traceId: 't1',
    timestampIso: '2026-11-28T00:00:00Z',
    key: 'tts_abc',
    rawPreview: 'Secret Name',
    naturalText: 'Secret Natural Text',
    phonemes: 's i k r ə t',
    engine: 'kokoro',
    stage: 'backend_ai',
    ok: false,
    durationMs: 12,
    detail: 'offline',
    error: '500',
  });
  assert.equal('rawPreview' in scrubbed, false);
  assert.equal('naturalText' in scrubbed, false);
  assert.equal('phonemes' in scrubbed, false);
  assert.equal(looksLikePersonalPii('Name: Jordan Privacy. Attorney: Jane (480) 555-1212.'), true);

  const g = globalThis as Record<string, unknown>;
  const origFetch = g.fetch;
  const origNav = g.navigator;
  const origSession = g.sessionStorage;
  const origWin = g.window;

  const fetchCalls: Array<{ url: string; body: string | null }> = [];
  const sessionMap = new Map<string, string>();
  const spoken: string[] = [];

  try {
    g.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : String(input);
      fetchCalls.push({ url, body: typeof init?.body === 'string' ? init.body : null });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: true },
    });
    g.sessionStorage = {
      getItem: (k: string) => sessionMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionMap.set(k, v),
      removeItem: (k: string) => sessionMap.delete(k),
      clear: () => sessionMap.clear(),
    };
    g.SpeechSynthesisUtterance = class {
      text: string;
      lang = 'en-US';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    };
    g.window = {
      setTimeout,
      clearTimeout,
      speechSynthesis: {
        getVoices: () => [],
        cancel() {},
        speak(utt: { text: string }) {
          spoken.push(utt.text);
        },
      },
    };

    const piiText = 'Name: Alex Confidential. Notes: Severe insulin dependency (480) 555-9900.';
    const res = await speakNaturalSpeech(piiText, {
      targetLang: 'en-US',
      containsPii: true,
      ftpMode: true,
    });
    assert.equal(res.stage, 'system_voice_fallback');
    assert.equal(spoken.length, 1);
    assert.equal(
      fetchCalls.some((c) => c.url.includes('/api/tts/synthesize')),
      false,
      'PII must never be sent to /api/tts/synthesize'
    );
    assert.equal(
      fetchCalls.some((c) => c.url.includes('/api/tts/trace')),
      false,
      'PII failures must not transmit remote traces'
    );

    const traces = getTtsTraceHistory();
    assert.ok(traces.length >= 1);
    assert.equal(traces[0].rawPreview, '[REDACTED_PII]');
    assert.equal(traces[0].naturalText, '[REDACTED_PII]');
  } finally {
    g.fetch = origFetch;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
    g.sessionStorage = origSession;
    g.window = origWin;
  }
});

test('ttsManifest.json and public/tts-cache contain valid compressed MP3 audio for all spoken phrases with zero stale entries', () => {
  const manifest = bundledManifestRaw as unknown as TtsManifest;
  const keys = Object.keys(manifest.entries);
  assert.equal(manifest.totalEntries, keys.length);
  assert.ok(keys.length >= 90, `Expected >=90 pre-cached phrases, got ${keys.length}`);

  const publicCacheDir = path.join(REPO_ROOT, 'public/tts-cache');
  const diskFiles = fs.readdirSync(publicCacheDir).filter((f) => f !== 'manifest.json');
  const wavFiles = diskFiles.filter((f) => f.endsWith('.wav'));
  assert.equal(wavFiles.length, 0, `Expected 0 .wav files remaining in public/tts-cache, found ${wavFiles.length}`);

  const manifestFiles = new Set<string>();
  for (const entry of Object.values(manifest.entries)) {
    assert.doesNotMatch(
      entry.rawText,
      /may or may not be deaf/i,
      `Found stale phrase in manifest: ${entry.key}`
    );
    assert.match(entry.model, /Studio Voice/i, `Expected neutral non-AI voice label for ${entry.key}: ${entry.model}`);
    assert.doesNotMatch(entry.model, /kokoro|onnx|macos-say|ai/i, `AI/robot model label must not leak in manifest: ${entry.key}`);
    assert.match(entry.file, /^tts-cache\/.+\.mp3$/);
    const relName = path.basename(entry.file);
    manifestFiles.add(relName);
    const fullPath = path.join(REPO_ROOT, 'public', entry.file);
    assert.equal(fs.existsSync(fullPath), true, `Missing MP3 asset on disk: ${entry.file}`);
    const bytes = new Uint8Array(fs.readFileSync(fullPath));
    assert.ok(bytes.byteLength >= 128, `Empty MP3 file: ${entry.file}`);
    assert.equal(isValidMp3Buffer(bytes), true, `Invalid MP3 header: ${entry.file}`);
    assert.ok(
      entry.durationSec > 0.2,
      `Expected accurate durationSec > 0.2s for ${entry.key} (${entry.model}), got ${entry.durationSec}`
    );
  }

  for (const diskFile of diskFiles) {
    assert.equal(
      manifestFiles.has(diskFile),
      true,
      `Orphan file found in public/tts-cache/: ${diskFile}`
    );
  }

  const assertPhraseCached = (raw: string) => {
    const clean = normalizeRawSpeechInput(raw);
    const key = fnv1aVoiceCacheKey(clean, 'auto', 'am_michael');
    const baseKey = fnv1aPhraseKey(clean);
    assert.ok(
      manifest.entries[key] || manifest.entries[baseKey],
      `Missing pre-cached MP3 entry for spoken phrase: "${clean.slice(0, 70)}..."`
    );
  };

  for (const item of collectRequiredTtsCorpus()) {
    assertPhraseCached(item.rawText);
  }

  const distSwPath = path.join(REPO_ROOT, 'dist/sw.js');
  if (fs.existsSync(distSwPath)) {
    const swContent = fs.readFileSync(distSwPath, 'utf8');
    const precacheMatch = swContent.match(/precacheAndRoute\(\[([\s\S]*?)\]\s*,/);
    const precacheSection = precacheMatch ? precacheMatch[1] : '';
    assert.match(precacheSection, /\.mp3/i, 'dist/sw.js must precache compressed .mp3 audio');
    assert.doesNotMatch(precacheSection, /aistudio/i, 'dist/sw.js must exclude assets/aistudio');
    assert.match(swContent, /tts-cache.*CacheFirst|CacheFirst.*tts-cache/s);
    assert.doesNotMatch(swContent, /onnx|huggingface/i, 'dist/sw.js must not carry heavy ONNX/HF runtime caching');
  }
});

test('doesLawModalContainPii detects custom laws even inside generic city Summary Builder payloads', () => {
  const customLaw: LawCitation = {
    id: 'custom-law-1',
    jurisdiction: 'custom',
    topic: 'force',
    citation: 'My Custom Precinct Note',
    title: 'Sensitive Encounter Note',
    quote: 'Officer badge #4412 at Oak & Main stated local curfew order.',
  };

  assert.equal(
    doesLawModalContainPii(
      {
        badge: 'Phoenix, AZ · Statutory & Policy Summary (Verify Official Manual)',
        headline: 'LEGAL NOTICE (2 APPLICABLE LAWS / POLICY SUMMARIES)',
        body: '• Phoenix PD Operations Order 1.5 (Summary):\n...\n\n• My Custom Precinct Note:\n"Officer badge #4412 at Oak & Main stated local curfew order."',
      },
      [customLaw]
    ),
    true
  );

  assert.equal(
    doesLawModalContainPii(
      {
        badge: 'Phoenix, AZ · Statutory & Policy Summary (Verify Official Manual)',
        headline: 'LEGAL NOTICE (2 APPLICABLE LAWS / POLICY SUMMARIES)',
        body: '• Phoenix PD Operations Order 1.5 (Summary):\nStandard summary text.',
      },
      [customLaw]
    ),
    false
  );
});

test('T5-10: speakNaturalSpeech short-circuits uncached Tier 4 HuggingFace downloads when offline', async () => {
  const g = globalThis as Record<string, unknown>;
  const origFetch = g.fetch;
  const origNav = g.navigator;
  const origSession = g.sessionStorage;
  const origWin = g.window;
  const origCaches = g.caches;

  const fetchUrls: string[] = [];
  const sessionMap = new Map<string, string>();
  const spoken: string[] = [];

  try {
    g.fetch = async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : String(input);
      fetchUrls.push(url);
      throw new Error(`Unexpected network fetch while offline: ${url}`);
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: false },
    });
    g.caches = {
      async keys() {
        return ['workbox-precache-v2'];
      },
      async open() {
        return {
          async match() {
            return undefined;
          },
          async put() {},
          async delete() {
            return false;
          },
          async keys() {
            return [];
          },
        };
      },
      async delete() {
        return false;
      },
    };
    g.sessionStorage = {
      getItem: (k: string) => sessionMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionMap.set(k, v),
      removeItem: (k: string) => sessionMap.delete(k),
      clear: () => sessionMap.clear(),
    };
    g.SpeechSynthesisUtterance = class {
      text: string;
      lang = 'en-US';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    };
    g.window = {
      setTimeout,
      clearTimeout,
      speechSynthesis: {
        getVoices: () => [],
        cancel() {},
        speak(utt: { text: string }) {
          spoken.push(utt.text);
        },
      },
    };

    const uniqueUncachedPhrase = `Uncached offline test phrase ${Date.now()}.`;
    const blockedRes = await speakNaturalSpeech(uniqueUncachedPhrase, {
      targetLang: 'en-US',
      ftpMode: false,
    });
    assert.equal(blockedRes.stage, 'system_voice_fallback');
    assert.equal(spoken.length, 0, 'Robot/device speechSynthesis must stay blocked when FTP Mode is off');

    const res = await speakNaturalSpeech(uniqueUncachedPhrase, {
      targetLang: 'en-US',
      ftpMode: true,
    });

    assert.equal(res.stage, 'system_voice_fallback');
    assert.equal(spoken.length, 1);
    assert.equal(fetchUrls.length, 0, 'Offline uncached playback must not initiate remote fetches');

    const recentForKey = getTtsTraceHistory().filter((t) => t.key === res.key);
    assert.equal(
      recentForKey.some(
        (t) =>
          (t.stage === 'browser_kokoro_phoneme' || t.stage === 'browser_transformers') && !t.ok
      ),
      false,
      'Offline uncached playback must not emit failed Tier 4 HuggingFace trace errors'
    );
  } finally {
    g.fetch = origFetch;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
    g.sessionStorage = origSession;
    g.window = origWin;
    g.caches = origCaches;
  }
});

test('speakNaturalSpeechSequence plays multi-law segments sequentially from pre-cached MP3s', async () => {
  const g = globalThis as Record<string, unknown>;
  const origFetch = g.fetch;
  const origAudio = g.Audio;
  const origUrl = g.URL;
  const origWin = g.window;

  const playedSrcs: string[] = [];
  class FakeSeqAudio {
    src = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    preservesPitch = true;
    onplay: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    pause() {}
    load() {}
    removeAttribute() {}
    async play() {
      playedSrcs.push(this.src);
      this.onplay?.();
      setTimeout(() => {
        this.onended?.();
      }, 5);
    }
  }

  try {
    const manifest = bundledManifestRaw as unknown as TtsManifest;
    g.Audio = FakeSeqAudio;
    g.URL = {
      ...(typeof origUrl === 'object' && origUrl !== null ? origUrl : {}),
      createObjectURL: () => `blob:seq-${playedSrcs.length + 1}`,
      revokeObjectURL: () => {},
    };
    g.window = { setTimeout, clearTimeout };
    g.fetch = async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : String(input);
      const filePart = Object.values(manifest.entries).find((e) => url.includes(e.file));
      if (filePart) {
        const bytes = fs.readFileSync(path.join(REPO_ROOT, 'public', filePart.file));
        return new Response(bytes, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      return new Response('Not found', { status: 404 });
    };

    const seg1 = QUICK_PHRASE_ITEMS[0].en;
    const seg2 = QUICK_PHRASE_ITEMS[1].en;
    const results = await speakNaturalSpeechSequence([seg1, seg2], {
      targetLang: 'en-US',
      playbackId: 'seq-test',
    });

    assert.equal(results.length, 2);
    assert.equal(results[0].stage, 'static_cache');
    assert.equal(results[1].stage, 'static_cache');
    assert.equal(playedSrcs.length, 2);
  } finally {
    g.fetch = origFetch;
    g.Audio = origAudio;
    g.URL = origUrl;
    g.window = origWin;
  }
});

test('collectTtsCorpusReport eliminates all duplicate phrases and prewarmStaticTtsCache enables zero-network instant cached playback', async () => {
  const report = collectTtsCorpusReport();
  assert.ok(report.rawCandidateCount > report.uniqueCount);
  assert.equal(
    report.duplicatesRemoved,
    report.rawCandidateCount - report.uniqueCount,
    'Corpus report must accurately track eliminated duplicate statements'
  );
  assert.equal(new Set(report.items.map((i) => i.key)).size, report.items.length);
  assert.equal(new Set(report.items.map((i) => i.rawText)).size, report.items.length);

  const g = globalThis as Record<string, unknown>;
  const origFetch = g.fetch;
  const origNav = g.navigator;
  const origCaches = g.caches;
  const origAudio = g.Audio;
  const origUrl = g.URL;
  const origWin = g.window;

  const store = new Map<string, Response>();
  const fetchedUrls: string[] = [];
  const manifest = bundledManifestRaw as unknown as TtsManifest;
  const samplePhrase = QUICK_PHRASE_ITEMS[0].en;

  class FakeAudioInstant {
    src = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    preservesPitch = true;
    onplay: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    pause() {}
    load() {}
    removeAttribute() {}
    async play() {
      this.onplay?.();
    }
  }

  try {
    g.Audio = FakeAudioInstant;
    g.URL = {
      ...(typeof origUrl === 'object' && origUrl !== null ? origUrl : {}),
      createObjectURL: () => 'blob:instant-cache',
      revokeObjectURL: () => {},
    };
    g.window = { setTimeout, clearTimeout };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: true },
    });
    g.caches = {
      async keys() {
        return ['dftp-tts-audio-v3'];
      },
      async open() {
        return {
          async match(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : String(req);
            return store.get(key)?.clone();
          },
          async put(req: RequestInfo | URL, res: Response) {
            const key = typeof req === 'string' ? req : String(req);
            const buf = new Uint8Array(await res.arrayBuffer());
            store.set(
              key,
              new Response(buf, {
                status: 200,
                headers: { 'Content-Type': res.headers.get('content-type') || 'audio/mpeg' },
              })
            );
          },
          async delete(req: RequestInfo | URL) {
            return store.delete(typeof req === 'string' ? req : String(req));
          },
          async keys() {
            return Array.from(store.keys()).map((url) => ({ url } as Request));
          },
        };
      },
      async delete() {
        return false;
      },
    };
    g.fetch = async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : String(input);
      fetchedUrls.push(url);
      const entry = Object.values(manifest.entries).find((e) => url.includes(e.file));
      if (entry) {
        const bytes = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 1, 2, 3, 4]);
        return new Response(bytes, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      return new Response('Not found', { status: 404 });
    };

    const warmSnap = await prewarmStaticTtsCache({ force: true, concurrency: 4 });
    assert.equal(warmSnap.status, 'ready');
    assert.equal(warmSnap.cachedCount, Object.keys(manifest.entries).length);

    fetchedUrls.length = 0;
    const playRes = await speakNaturalSpeech(samplePhrase, { targetLang: 'en-US' });
    assert.equal(playRes.stage, 'static_cache');
    assert.equal(
      fetchedUrls.length,
      0,
      'Pre-warmed cache playback must require zero network requests'
    );
    const snap = getTtsPlaybackSnapshot();
    assert.equal(snap.outcome, 'cached_static');
    assert.equal(snap.isFallback, false);
    assert.equal(snap.isLastResortRobot, false);
  } finally {
    stopNaturalSpeech();
    clearTtsPlaybackNotice();
    g.fetch = origFetch;
    g.Audio = origAudio;
    g.URL = origUrl;
    g.window = origWin;
    g.caches = origCaches;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
  }
});

test('speakNaturalSpeech uses robot TTS strictly as an absolute last resort and updates snapshot outcome', async () => {
  const g = globalThis as Record<string, unknown>;
  const origFetch = g.fetch;
  const origNav = g.navigator;
  const origCaches = g.caches;
  const origWin = g.window;
  const origUtterance = g.SpeechSynthesisUtterance;
  const spokenVoices: string[] = [];

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: false },
    });
    g.caches = {
      async keys() {
        return [];
      },
      async open() {
        return {
          async match() {
            return undefined;
          },
          async put() {},
          async delete() {
            return false;
          },
          async keys() {
            return [];
          },
        };
      },
      async delete() {
        return false;
      },
    };
    g.fetch = async () => new Response('offline', { status: 503 });
    g.SpeechSynthesisUtterance = class {
      text: string;
      lang = 'en-US';
      rate = 1;
      pitch = 1;
      voice: { name?: string } | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    };
    g.window = {
      setTimeout,
      clearTimeout,
      speechSynthesis: {
        getVoices: () => [
          { name: 'Zarvox', lang: 'en-US', voiceURI: 'zarvox', localService: true, default: true },
        ],
        cancel() {},
        speak(utt: { text: string; voice?: { name?: string } | null; onend?: (() => void) | null }) {
          spokenVoices.push(utt.voice?.name || 'default');
          utt.onend?.();
        },
      },
    };

    const statuses: string[] = [];
    const blocked = await speakNaturalSpeech(`Unique uncached blocked phrase ${Date.now()}`, {
      targetLang: 'en-US',
      ftpMode: false,
      onStatus: (msg) => statuses.push(msg),
    });
    assert.equal(blocked.stage, 'system_voice_fallback');
    assert.deepEqual(spokenVoices, [], 'Robot voice must NOT play when FTP Mode is off');

    const res = await speakNaturalSpeech(`Unique uncached ftp mode phrase ${Date.now()}`, {
      targetLang: 'en-US',
      ftpMode: true,
      onStatus: (msg) => statuses.push(msg),
    });

    assert.equal(res.stage, 'system_voice_fallback');
    assert.deepEqual(spokenVoices, ['Zarvox']);
    assert.equal(statuses.some((m) => /FTP Mode/i.test(m)), true);
    const snap = getTtsPlaybackSnapshot();
    assert.equal(snap.outcome, 'fallback_robot_tts');
    assert.equal(snap.isFallback, true);
    assert.equal(snap.isLastResortRobot, true);
    assert.match(snap.statusDetail || '', /FTP Mode/i);
  } finally {
    stopNaturalSpeech();
    clearTtsPlaybackNotice();
    g.fetch = origFetch;
    g.caches = origCaches;
    g.window = origWin;
    g.SpeechSynthesisUtterance = origUtterance;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
  }
});
