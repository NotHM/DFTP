import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type {
  KokoroVoiceId,
  OnnxVoiceEngineId,
  TtsManifest,
  TtsManifestEntry,
} from '../../src/types.ts';
import { collectRequiredTtsCorpus, collectTtsCorpusReport } from '../../src/utils/ttsCorpus.ts';
import {
  buildNaturalSpokenScript,
  encodeFloat32ToWavBuffer,
  fnv1aPhraseKey,
  fnv1aVoiceCacheKey,
  getOnnxEngineMeta,
  normalizeRawSpeechInput,
  isValidWavBuffer,
  resolveOnnxEngineOrder,
} from '../../src/utils/ttsProsody.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const TTS_MODEL_ID = KOKORO_MODEL_ID;
export const PUBLIC_CACHE_DIR = path.resolve(__dirname, '../../public/tts-cache');
const MANIFEST_PUBLIC_PATH = path.join(PUBLIC_CACHE_DIR, 'manifest.json');
const MANIFEST_BUNDLE_PATH = path.resolve(__dirname, '../../src/data/ttsManifest.json');
const TRANSFORMERS_CACHE_DIR = path.resolve(__dirname, '../../.cache/transformers');
const SHARD_TMP_DIR = path.resolve(__dirname, '../../.cache/tts-shards');
const KOKORO_Q8_MODEL_PATH = path.resolve(
  __dirname,
  '../../node_modules/kokoro-js/node_modules/@huggingface/transformers/.cache/onnx-community/Kokoro-82M-v1.0-ONNX/onnx/model_quantized.onnx'
);
const KOKORO_Q4_MODEL_PATH = path.resolve(
  __dirname,
  '../../node_modules/kokoro-js/node_modules/@huggingface/transformers/.cache/onnx-community/Kokoro-82M-v1.0-ONNX/onnx/model_q4.onnx'
);
const MMS_TTS_MODEL_PATH = path.resolve(
  TRANSFORMERS_CACHE_DIR,
  'Xenova/mms-tts-eng/onnx/model.onnx'
);

type TransformersTtsFn = (text: string) => Promise<{ audio: Float32Array; sampling_rate: number }>;
interface KokoroInstance {
  generate: (
    text: string,
    opts?: { voice?: KokoroVoiceId; speed?: number }
  ) => Promise<{ audio: Float32Array; sampling_rate: number }>;
}

const cachedKokoroPromises = new Map<string, Promise<KokoroInstance>>();
const cachedTransformersPromises = new Map<string, Promise<TransformersTtsFn>>();
const inFlightByKey = new Map<
  string,
  Promise<{ entry: TtsManifestEntry; wavBuffer: Uint8Array; mimeType: string }>
>();

export function isValidMp3Buffer(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 128) return false;
  const hasId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const hasMpegSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  return hasId3 || hasMpegSync;
}

function findFfmpegBinary(): string {
  const candidates = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'];
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return 'ffmpeg';
}

function findFfprobeBinary(): string {
  const candidates = ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe', '/usr/bin/ffprobe'];
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return 'ffprobe';
}

export function readWavDurationSec(
  wavBytes: Uint8Array,
  fallbackSampleRate = 24000
): { sampleRate: number; durationSec: number } {
  if (!wavBytes || wavBytes.byteLength < 44) {
    return { sampleRate: fallbackSampleRate, durationSec: 0 };
  }
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  let sampleRate = fallbackSampleRate;
  let numChannels = 1;
  let bitsPerSample = 16;
  let byteRate = 0;
  let dataSize: number | null = null;

  let offset = 12;
  while (offset + 8 <= wavBytes.byteLength) {
    const chunkId = String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;

    if (chunkId === 'fmt ' && dataStart + 16 <= wavBytes.byteLength) {
      numChannels = view.getUint16(dataStart + 2, true) || 1;
      sampleRate = view.getUint32(dataStart + 4, true) || fallbackSampleRate;
      byteRate = view.getUint32(dataStart + 8, true) || 0;
      bitsPerSample = view.getUint16(dataStart + 14, true) || 16;
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, Math.max(0, wavBytes.byteLength - dataStart));
      break;
    }

    const paddedSize = chunkSize + (chunkSize % 2);
    const nextOffset = dataStart + paddedSize;
    if (nextOffset <= offset) break;
    offset = nextOffset;
  }

  const effectiveDataSize = dataSize !== null ? dataSize : Math.max(0, wavBytes.byteLength - 44);
  const bytesPerSec = byteRate > 0 ? byteRate : sampleRate * numChannels * (bitsPerSample / 8);
  const durationSec =
    bytesPerSec > 0 ? Math.round((effectiveDataSize / bytesPerSec) * 100) / 100 : 0;
  return { sampleRate, durationSec };
}

async function getKokoroPipeline(dtype: 'q8' | 'q4' = 'q8'): Promise<KokoroInstance> {
  let existing = cachedKokoroPromises.get(dtype);
  if (!existing) {
    existing = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
        dtype,
      });
      return tts as unknown as KokoroInstance;
    })().catch((err) => {
      cachedKokoroPromises.delete(dtype);
      throw err;
    });
    cachedKokoroPromises.set(dtype, existing);
  }
  return existing;
}

async function getTransformersTtsPipeline(modelId: string): Promise<TransformersTtsFn> {
  let existing = cachedTransformersPromises.get(modelId);
  if (!existing) {
    existing = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      fs.mkdirSync(TRANSFORMERS_CACHE_DIR, { recursive: true });
      env.cacheDir = TRANSFORMERS_CACHE_DIR;
      env.allowLocalModels = true;
      const pipe = await pipeline('text-to-speech', modelId, { dtype: 'fp32' });
      return pipe as unknown as TransformersTtsFn;
    })().catch((err) => {
      cachedTransformersPromises.delete(modelId);
      throw err;
    });
    cachedTransformersPromises.set(modelId, existing);
  }
  return existing;
}

export async function generatePhonemesIpa(naturalText: string): Promise<string> {
  try {
    const { phonemize } = await import('phonemizer');
    const out = await phonemize(naturalText, 'en-us');
    if (Array.isArray(out)) {
      return out.join(' ').trim();
    }
    return String(out || '').trim();
  } catch {
    return '';
  }
}

function splitIntoSpeakableSentences(naturalText: string, maxLen = 380): string[] {
  const rawSentences = naturalText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  for (const s of rawSentences) {
    if (s.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      const subClauses = s.split(/(?<=[,;:])\s+/).filter(Boolean);
      let subBuf = '';
      for (const cl of subClauses) {
        if ((subBuf + ' ' + cl).trim().length > maxLen && subBuf) {
          chunks.push(subBuf.trim());
          subBuf = cl;
        } else {
          subBuf = (subBuf ? subBuf + ' ' : '') + cl;
        }
      }
      if (subBuf.trim()) chunks.push(subBuf.trim());
    } else if ((current + ' ' + s).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = s;
    } else {
      current = (current ? current + ' ' : '') + s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [naturalText];
}

function concatAudioWithPauses(
  segments: Float32Array[],
  sampleRate: number,
  pauseMs = 170
): Float32Array {
  if (segments.length === 1) return segments[0];
  const pauseSamples = Math.floor((sampleRate * pauseMs) / 1000);
  const totalLen =
    segments.reduce((sum, seg) => sum + seg.length, 0) +
    pauseSamples * Math.max(0, segments.length - 1);
  const out = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < segments.length; i++) {
    out.set(segments[i], offset);
    offset += segments[i].length;
    if (i < segments.length - 1) {
      offset += pauseSamples;
    }
  }
  return out;
}

const execFileAsync = promisify(execFile);

export async function readMp3DurationSec(mp3Path: string): Promise<number | null> {
  try {
    const ffprobeBin = findFfprobeBinary();
    const { stdout } = await execFileAsync(
      ffprobeBin,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=nw=1:nk=1',
        mp3Path,
      ],
      { timeout: 5000 }
    );
    const val = Number.parseFloat(stdout.trim());
    if (Number.isFinite(val) && val > 0) {
      return Math.round(val * 100) / 100;
    }
    return null;
  } catch {
    return null;
  }
}

export async function compressWavToMp3(wavPath: string, mp3Path: string): Promise<Uint8Array> {
  const ffmpegBin = findFfmpegBinary();
  await execFileAsync(
    ffmpegBin,
    [
      '-y',
      '-i',
      wavPath,
      '-ac',
      '1',
      '-ar',
      '24000',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '24k',
      '-map_metadata',
      '-1',
      mp3Path,
    ],
    { timeout: 20000 }
  );
  const mp3Bytes = new Uint8Array(fs.readFileSync(mp3Path));
  if (!isValidMp3Buffer(mp3Bytes)) {
    throw new Error(`Compressed MP3 failed validation: ${mp3Path}`);
  }
  return mp3Bytes;
}

const MAC_VOICE_PREFERENCES: Record<string, string[]> = {
  en: ['Samantha', 'Daniel', 'Karen', 'Moira', 'Rishi', 'Tessa'],
  es: ['Paulina', 'Mónica', 'Monica'],
  fr: ['Amélie', 'Thomas', 'Jacques'],
  ar: ['Majed'],
  zh: ['Tingting', 'Meijia', 'Sinji'],
  vi: ['Linh'],
  ko: ['Yuna'],
  ru: ['Milena'],
  tl: ['Samantha', 'Daniel'],
  ht: ['Amélie', 'Samantha'],
};

let cachedMacVoices: Array<{ name: string; locale: string }> | null = null;

async function getMacVoices(): Promise<Array<{ name: string; locale: string }>> {
  if (cachedMacVoices !== null) return cachedMacVoices;
  if (process.platform !== 'darwin' || !fs.existsSync('/usr/bin/say')) {
    cachedMacVoices = [];
    return [];
  }
  try {
    const { stdout } = await execFileAsync('/usr/bin/say', ['-v', '?'], {
      timeout: 5000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const list: Array<{ name: string; locale: string }> = [];
    for (const line of stdout.split('\n')) {
      const m = line.match(/^(.+?)\s+([a-z]{2}_[A-Za-z0-9]+)\s+#/);
      if (m) {
        list.push({ name: m[1].trim(), locale: m[2].trim() });
      }
    }
    cachedMacVoices = list;
    return list;
  } catch {
    cachedMacVoices = [];
    return [];
  }
}

async function synthesizeWithMacOsSay(
  text: string,
  lang = 'en-US'
): Promise<{ wavBytes: Uint8Array; sampleRate: number; modelUsed: string; voiceUsed: string }> {
  if (
    process.platform !== 'darwin' ||
    !fs.existsSync('/usr/bin/say') ||
    !fs.existsSync('/usr/bin/afconvert')
  ) {
    throw new Error('macOS speech synthesis unavailable on this host.');
  }

  const installed = await getMacVoices();
  const prefix = (lang || 'en').split('-')[0].toLowerCase();
  const preferredNames = MAC_VOICE_PREFERENCES[prefix] || MAC_VOICE_PREFERENCES.en;
  let chosen = preferredNames.find((p) =>
    installed.some((v) => v.name.toLowerCase() === p.toLowerCase())
  );
  if (!chosen) {
    const byLoc = installed.find((v) => v.locale.toLowerCase().startsWith(`${prefix}_`));
    chosen = byLoc?.name || 'Samantha';
  }

  const id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const aiffPath = path.join(os.tmpdir(), `dftp_tts_${id}.aiff`);
  const wavPath = path.join(os.tmpdir(), `dftp_tts_${id}.wav`);

  try {
    await execFileAsync(
      '/usr/bin/say',
      ['-v', chosen, '-r', '175', '-o', aiffPath, '--', text],
      { timeout: 15000 }
    );
    await execFileAsync(
      '/usr/bin/afconvert',
      ['-f', 'WAVE', '-d', 'LEI16@24000', aiffPath, wavPath],
      { timeout: 15000 }
    );
    const wavBytes = new Uint8Array(fs.readFileSync(wavPath));
    if (!isValidWavBuffer(wavBytes)) {
      throw new Error('macOS say produced invalid WAV buffer.');
    }
    return {
      wavBytes,
      sampleRate: 24000,
      modelUsed: `macos-say-${chosen.toLowerCase()}`,
      voiceUsed: chosen,
    };
  } finally {
    try {
      if (fs.existsSync(aiffPath)) fs.unlinkSync(aiffPath);
    } catch {
      // Ignore cleanup errors
    }
    try {
      if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export interface LocalTtsModelStatus {
  kokoroQ8Ready: boolean;
  kokoroQ4Ready: boolean;
  mmsFallbackReady: boolean;
  phonemizerReady: boolean;
  downloadedModels: string[];
}

/**
 * Inspect local ONNX model caches on disk without triggering network fetches unless requested.
 */
export function getLocalTtsModelStatus(): Omit<
  LocalTtsModelStatus,
  'phonemizerReady' | 'downloadedModels'
> {
  return {
    kokoroQ8Ready: fs.existsSync(KOKORO_Q8_MODEL_PATH),
    kokoroQ4Ready: fs.existsSync(KOKORO_Q4_MODEL_PATH),
    mmsFallbackReady: fs.existsSync(MMS_TTS_MODEL_PATH),
  };
}

/**
 * Ensure local ONNX voice models (Kokoro-82M primary + optional MMS-TTS fallback) and IPA phonemizer
 * are downloaded and ready on disk for build-time pre-synthesis and server generation fallback.
 */
export async function ensureLocalTtsModels(
  options: { forceDownload?: boolean; includeFallback?: boolean } = {}
): Promise<LocalTtsModelStatus> {
  const initial = getLocalTtsModelStatus();
  const downloadedModels: string[] = [];

  if (!initial.kokoroQ8Ready || options.forceDownload) {
    console.log(`[tts-builder] Downloading/warming primary local model ${KOKORO_MODEL_ID} (q8)...`);
    await getKokoroPipeline('q8');
    downloadedModels.push(`${KOKORO_MODEL_ID} (q8)`);
  }

  if (options.includeFallback && (!initial.mmsFallbackReady || options.forceDownload)) {
    console.log('[tts-builder] Downloading/warming fallback local model Xenova/mms-tts-eng...');
    await getTransformersTtsPipeline('Xenova/mms-tts-eng');
    downloadedModels.push('Xenova/mms-tts-eng (fp32)');
  }

  const ipaCheck = await generatePhonemesIpa('Fifth Amendment');
  const latest = getLocalTtsModelStatus();
  return {
    ...latest,
    phonemizerReady: ipaCheck.length > 0,
    downloadedModels,
  };
}

export async function warmLocalTtsModel(): Promise<void> {
  if (!fs.existsSync(KOKORO_Q8_MODEL_PATH)) return;
  try {
    await getKokoroPipeline('q8');
  } catch {
    // Non-fatal warmup failure
  }
}

export function loadExistingTtsManifest(options: { filterMissingFiles?: boolean } = {}): TtsManifest {
  let manifest: TtsManifest | null = null;
  for (const candidatePath of [MANIFEST_PUBLIC_PATH, MANIFEST_BUNDLE_PATH]) {
    if (fs.existsSync(candidatePath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(candidatePath, 'utf8')) as TtsManifest;
        break;
      } catch {
        // Try next candidate
      }
    }
  }
  if (!manifest) {
    return {
      version: 3,
      model: KOKORO_MODEL_ID,
      generatedAtIso: new Date().toISOString(),
      totalEntries: 0,
      entries: {},
    };
  }

  if (options.filterMissingFiles) {
    const validEntries: Record<string, TtsManifestEntry> = {};
    for (const [key, entry] of Object.entries(manifest.entries || {})) {
      const fileRel = (entry.file || '').replace(/^tts-cache\//, '');
      const filePath = path.resolve(PUBLIC_CACHE_DIR, fileRel);
      if (filePath.startsWith(PUBLIC_CACHE_DIR + path.sep) && fs.existsSync(filePath)) {
        validEntries[key] = entry;
      }
    }
    return {
      ...manifest,
      totalEntries: Object.keys(validEntries).length,
      entries: validEntries,
    };
  }

  return manifest;
}

export function writeManifestFiles(manifest: TtsManifest, updateBundleSrc = false): void {
  fs.mkdirSync(PUBLIC_CACHE_DIR, { recursive: true });
  manifest.generatedAtIso = new Date().toISOString();
  manifest.totalEntries = Object.keys(manifest.entries).length;
  const serialized = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(MANIFEST_PUBLIC_PATH, serialized, 'utf8');
  if (updateBundleSrc) {
    fs.mkdirSync(path.dirname(MANIFEST_BUNDLE_PATH), { recursive: true });
    fs.writeFileSync(MANIFEST_BUNDLE_PATH, serialized, 'utf8');
  }
}

async function synthesizeWithSelectedOnnxEngine(
  naturalText: string,
  preferredEngine: OnnxVoiceEngineId,
  voice: KokoroVoiceId,
  dtypeOverride?: 'q8' | 'q4'
): Promise<{ audio: Float32Array; sampleRate: number; modelUsed: string }> {
  const engineOrder = resolveOnnxEngineOrder(preferredEngine);
  const sentences = splitIntoSpeakableSentences(naturalText, 380);
  let lastError: unknown = null;

  for (const candidate of engineOrder) {
    const meta = getOnnxEngineMeta(candidate);
    try {
      const segments: Float32Array[] = [];
      let sampleRate = meta.sampleRate;

      if (candidate === 'kokoro_phoneme' || candidate === 'kokoro_q4') {
        const useDtype = dtypeOverride || (candidate === 'kokoro_q4' ? 'q4' : 'q8');
        const kokoro = await getKokoroPipeline(useDtype);
        for (const sentence of sentences) {
          const out = await kokoro.generate(sentence, { voice, speed: 1.0 });
          if (!out?.audio || out.audio.length === 0) {
            throw new Error(`Empty audio returned by ${meta.modelId} (${useDtype})`);
          }
          sampleRate = out.sampling_rate || 24000;
          segments.push(out.audio);
        }
        const combined = concatAudioWithPauses(segments, sampleRate, 170);
        return {
          audio: combined,
          sampleRate,
          modelUsed: `${meta.modelId} (${useDtype})`,
        };
      } else {
        const pipe = await getTransformersTtsPipeline(meta.modelId);
        for (const sentence of sentences) {
          const out = await pipe(sentence);
          if (!out?.audio || out.audio.length === 0) {
            throw new Error(`Empty audio returned by ${meta.modelId}`);
          }
          sampleRate = out.sampling_rate || meta.sampleRate;
          segments.push(out.audio);
        }
      }

      const combined = concatAudioWithPauses(segments, sampleRate, 170);
      return {
        audio: combined,
        sampleRate,
        modelUsed: `${meta.modelId} (${meta.dtype})`,
      };
    } catch (err) {
      lastError = err;
      console.warn(
        `[DFTP ONNX TTS fallback] engine=${candidate} (${meta.modelId}) failed: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All local ONNX TTS models failed to synthesize.');
}

export async function synthesizePhraseWithLocalAi(
  rawText: string,
  options: {
    force?: boolean;
    saveManifest?: boolean;
    saveManifestToSrc?: boolean;
    writeCacheFile?: boolean;
    engine?: OnnxVoiceEngineId;
    voice?: KokoroVoiceId;
    lang?: string;
    dtypeOverride?: 'q8' | 'q4';
  } = {}
): Promise<{ entry: TtsManifestEntry; wavBuffer: Uint8Array; cacheHit: boolean; mimeType?: string }> {
  const cleanRaw = normalizeRawSpeechInput(rawText);
  if (!cleanRaw) {
    throw new Error('Cannot synthesize empty speech text.');
  }

  const requestedLang = (options.lang || 'en-US').trim();
  const isEnglish = requestedLang.toLowerCase().startsWith('en');
  const engine: OnnxVoiceEngineId = options.engine || 'auto';
  const voice: KokoroVoiceId = options.voice || 'am_michael';
  const baseKey = fnv1aVoiceCacheKey(cleanRaw, engine, voice);
  const key = isEnglish
    ? baseKey
    : `${baseKey}_lang_${requestedLang.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const fileName = `${key}.wav`;
  const targetPath = path.resolve(PUBLIC_CACHE_DIR, fileName);

  // Path confinement check
  if (!targetPath.startsWith(PUBLIC_CACHE_DIR + path.sep)) {
    throw new Error('Invalid TTS cache path resolution.');
  }

  const shouldWriteCacheFile = options.writeCacheFile !== false;
  if (shouldWriteCacheFile) {
    fs.mkdirSync(PUBLIC_CACHE_DIR, { recursive: true });
  }
  const manifest = loadExistingTtsManifest();
  const saveBundleSrc = options.saveManifestToSrc === true;

  const candidateKeys = [key];
  if (isEnglish && engine === 'auto') {
    const kokoroAlias = fnv1aVoiceCacheKey(cleanRaw, 'kokoro_phoneme', voice);
    const baseAlias = fnv1aPhraseKey(cleanRaw);
    if (!candidateKeys.includes(kokoroAlias)) candidateKeys.push(kokoroAlias);
    if (voice === 'am_michael' && !candidateKeys.includes(baseAlias)) {
      candidateKeys.push(baseAlias);
    }
  }

  for (const candKey of candidateKeys) {
    const candMp3Path = path.resolve(PUBLIC_CACHE_DIR, `${candKey}.mp3`);
    if (
      !options.force &&
      candMp3Path.startsWith(PUBLIC_CACHE_DIR + path.sep) &&
      fs.existsSync(candMp3Path)
    ) {
      const existingMp3 = new Uint8Array(fs.readFileSync(candMp3Path));
      if (isValidMp3Buffer(existingMp3)) {
        const existingEntry = manifest.entries[candKey] || {
          key: candKey,
          file: `tts-cache/${candKey}.mp3`,
          rawText: cleanRaw,
          naturalText: isEnglish ? buildNaturalSpokenScript(cleanRaw) : cleanRaw,
          voice,
          sampleRate: 24000,
          durationSec: 0,
          bytes: existingMp3.byteLength,
          model: getOnnxEngineMeta(engine).modelId,
          generatedAtIso: new Date().toISOString(),
        };
        return {
          entry: existingEntry,
          wavBuffer: existingMp3,
          cacheHit: true,
          mimeType: 'audio/mpeg',
        };
      }
    }

    const candPath = path.resolve(PUBLIC_CACHE_DIR, `${candKey}.wav`);
    if (
      !options.force &&
      candPath.startsWith(PUBLIC_CACHE_DIR + path.sep) &&
      fs.existsSync(candPath)
    ) {
      const existingBytes = new Uint8Array(fs.readFileSync(candPath));
      if (isValidWavBuffer(existingBytes)) {
        let existingEntry = manifest.entries[candKey];
        if (!existingEntry) {
          const { sampleRate, durationSec } = readWavDurationSec(existingBytes, 24000);
          const naturalText = isEnglish ? buildNaturalSpokenScript(cleanRaw) : cleanRaw;
          const phonemes = isEnglish ? await generatePhonemesIpa(naturalText) : '';
          existingEntry = {
            key: candKey,
            file: `tts-cache/${candKey}.wav`,
            rawText: cleanRaw,
            naturalText,
            phonemes: phonemes || undefined,
            voice,
            sampleRate,
            durationSec,
            bytes: existingBytes.byteLength,
            model: getOnnxEngineMeta(engine).modelId,
            generatedAtIso: new Date().toISOString(),
          };
          if (options.saveManifest !== false) {
            manifest.entries[candKey] = existingEntry;
            writeManifestFiles(manifest, saveBundleSrc);
          }
        }
        return {
          entry: existingEntry,
          wavBuffer: existingBytes,
          cacheHit: true,
          mimeType: 'audio/wav',
        };
      }
    }
  }

  const existingInFlight = inFlightByKey.get(key);
  if (existingInFlight) {
    const out = await existingInFlight;
    return { entry: out.entry, wavBuffer: out.wavBuffer, cacheHit: true, mimeType: out.mimeType };
  }

  const work = (async () => {
    const naturalText = isEnglish ? buildNaturalSpokenScript(cleanRaw) : cleanRaw;
    const phonemes = isEnglish ? await generatePhonemesIpa(naturalText) : '';
    let wavBytes: Uint8Array;
    let sampleRate: number;
    let modelUsed: string;
    let durationSec: number;

    if (!isEnglish) {
      const mac = await synthesizeWithMacOsSay(naturalText, requestedLang);
      wavBytes = mac.wavBytes;
      const wavMeta = readWavDurationSec(wavBytes, mac.sampleRate);
      sampleRate = wavMeta.sampleRate;
      durationSec = wavMeta.durationSec;
      modelUsed = mac.modelUsed;
    } else {
      try {
        const onnxOut = await synthesizeWithSelectedOnnxEngine(
          naturalText,
          engine,
          voice,
          options.dtypeOverride
        );
        wavBytes = encodeFloat32ToWavBuffer(onnxOut.audio, onnxOut.sampleRate);
        sampleRate = onnxOut.sampleRate;
        modelUsed = onnxOut.modelUsed;
        durationSec = Math.round((onnxOut.audio.length / sampleRate) * 100) / 100;
      } catch (onnxErr) {
        if (process.platform === 'darwin') {
          const mac = await synthesizeWithMacOsSay(naturalText, 'en-US');
          wavBytes = mac.wavBytes;
          const wavMeta = readWavDurationSec(wavBytes, mac.sampleRate);
          sampleRate = wavMeta.sampleRate;
          durationSec = wavMeta.durationSec;
          modelUsed = mac.modelUsed;
        } else {
          throw onnxErr;
        }
      }
    }

    if (!isValidWavBuffer(wavBytes)) {
      throw new Error('Generated buffer failed RIFF/WAV header validation.');
    }

    if (shouldWriteCacheFile) {
      fs.writeFileSync(targetPath, wavBytes);
    }
    const entry: TtsManifestEntry = {
      key,
      file: `tts-cache/${fileName}`,
      rawText: cleanRaw,
      naturalText,
      phonemes: phonemes || undefined,
      voice,
      sampleRate,
      durationSec,
      bytes: wavBytes.byteLength,
      model: modelUsed,
      generatedAtIso: new Date().toISOString(),
    };

    if (options.saveManifest !== false && shouldWriteCacheFile) {
      const latest = loadExistingTtsManifest();
      latest.entries[key] = entry;
      writeManifestFiles(latest, saveBundleSrc);
    }

    return { entry, wavBuffer: wavBytes, mimeType: 'audio/wav' };
  })();

  inFlightByKey.set(key, work);
  try {
    const out = await work;
    return { entry: out.entry, wavBuffer: out.wavBuffer, cacheHit: false, mimeType: out.mimeType };
  } finally {
    inFlightByKey.delete(key);
  }
}

export function collectAllSpokenAppPhrases(): string[] {
  return collectRequiredTtsCorpus().map((item) => item.rawText);
}

export interface GenerateAllTtsCacheOptions {
  force?: boolean;
  compress?: 'mp3' | 'none';
  pruneStale?: boolean;
  ensureModels?: boolean;
  forceDownloadModels?: boolean;
  strict?: boolean;
  shardIndex?: number;
  shardTotal?: number;
  workers?: number;
  dtypeOverride?: 'q8' | 'q4';
}

function pruneAndSyncManifestFiles(
  manifest: TtsManifest,
  activeKeySet: Set<string>,
  compress: 'mp3' | 'none',
  pruneStale: boolean
): void {
  const validOnly: Record<string, TtsManifestEntry> = {};
  const referencedFiles = new Set<string>();
  for (const [k, v] of Object.entries(manifest.entries)) {
    if (pruneStale && !activeKeySet.has(k)) continue;
    const rel = (v.file || '').replace(/^tts-cache\//, '');
    const assetPath = path.resolve(PUBLIC_CACHE_DIR, rel);
    if (assetPath.startsWith(PUBLIC_CACHE_DIR + path.sep) && fs.existsSync(assetPath)) {
      validOnly[k] = v;
      referencedFiles.add(path.basename(assetPath));
    }
  }
  manifest.entries = validOnly;
  if (compress === 'mp3') {
    manifest.version = 3;
  }

  if (pruneStale && fs.existsSync(PUBLIC_CACHE_DIR)) {
    for (const fileName of fs.readdirSync(PUBLIC_CACHE_DIR)) {
      if (fileName === 'manifest.json') continue;
      if (compress === 'mp3' && fileName.endsWith('.wav')) {
        fs.unlinkSync(path.join(PUBLIC_CACHE_DIR, fileName));
        continue;
      }
      if (!referencedFiles.has(fileName)) {
        fs.unlinkSync(path.join(PUBLIC_CACHE_DIR, fileName));
      }
    }
  }

  writeManifestFiles(manifest, true);
}

function findMissingCorpusKeys(
  manifest: TtsManifest,
  keys: string[],
  compress: 'mp3' | 'none'
): string[] {
  const missing: string[] = [];
  for (const key of keys) {
    const entry = manifest.entries[key];
    if (!entry || !String(entry.model || '').includes('Kokoro')) {
      missing.push(key);
      continue;
    }
    const expectedFile = compress === 'mp3' ? `tts-cache/${key}.mp3` : `tts-cache/${key}.wav`;
    if (entry.file !== expectedFile) {
      missing.push(key);
      continue;
    }
    const diskPath = path.resolve(PUBLIC_CACHE_DIR, `${key}.${compress === 'mp3' ? 'mp3' : 'wav'}`);
    if (!diskPath.startsWith(PUBLIC_CACHE_DIR + path.sep) || !fs.existsSync(diskPath)) {
      missing.push(key);
      continue;
    }
    const bytes = new Uint8Array(fs.readFileSync(diskPath));
    const valid = compress === 'mp3' ? isValidMp3Buffer(bytes) : isValidWavBuffer(bytes);
    if (!valid || (entry.durationSec || 0) <= 0.2) {
      missing.push(key);
    }
  }
  return missing;
}

function runWorkerProcess(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, __filename, ...args], {
      stdio: 'inherit',
      env: {
        ...process.env,
        OMP_NUM_THREADS: '1',
        MKL_NUM_THREADS: '1',
        VECLIB_MAXIMUM_THREADS: '1',
        ONNXRUNTIME_INTRA_OP_NUM_THREADS: '1',
      },
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Worker exited with code ${code}`));
    });
  });
}

export async function generateAllTtsCache(
  forceOrOpts: boolean | GenerateAllTtsCacheOptions = false
): Promise<TtsManifest> {
  const opts: GenerateAllTtsCacheOptions =
    typeof forceOrOpts === 'boolean' ? { force: forceOrOpts } : forceOrOpts;
  const force = Boolean(opts.force);
  const compress = opts.compress || 'none';
  const pruneStale = opts.pruneStale !== false;
  const strict = Boolean(opts.strict);
  const shardTotal = Math.max(1, opts.shardTotal ?? 1);
  const shardIndex = Math.max(0, opts.shardIndex ?? 0);
  const workers = Math.max(1, opts.workers ?? 1);
  const dtypeOverride = opts.dtypeOverride;
  const isShardWorker = shardTotal > 1;

  const corpusReport = collectTtsCorpusReport();
  const corpusItems = corpusReport.items;
  const phrases = corpusItems.map((item) => item.rawText);
  const corpusKeys = corpusItems.map((item) => item.key);
  const activeKeySet = new Set(corpusKeys);
  const normalizedSet = new Set(phrases);
  if (activeKeySet.size !== corpusItems.length || normalizedSet.size !== corpusItems.length) {
    throw new Error('[tts-builder] Duplicate phrases detected after corpus deduplication.');
  }

  const manifest = loadExistingTtsManifest();

  if (!isShardWorker) {
    console.log(
      `[tts-builder] Corpus deduplicated: ${corpusReport.rawCandidateCount} raw statements -> ${corpusReport.uniqueCount} unique keys (${corpusReport.duplicatesRemoved} duplicates skipped).`
    );

    if (opts.ensureModels || opts.forceDownloadModels) {
      const modelStatus = await ensureLocalTtsModels({
        forceDownload: Boolean(opts.forceDownloadModels),
        includeFallback: Boolean(opts.forceDownloadModels),
      });
      console.log(
        `[tts-builder] Local models ready: kokoro-q8=${modelStatus.kokoroQ8Ready}, kokoro-q4=${modelStatus.kokoroQ4Ready}, mms-fallback=${modelStatus.mmsFallbackReady}, phonemizer=${modelStatus.phonemizerReady}`
      );
    }

    if (!force && !opts.forceDownloadModels) {
      const missingKeys = findMissingCorpusKeys(manifest, corpusKeys, compress);
      if (missingKeys.length === 0) {
        pruneAndSyncManifestFiles(manifest, activeKeySet, compress, pruneStale);
        console.log(
          `[tts-builder] Verified ${corpusKeys.length}/${corpusKeys.length} unique pre-cached ${compress.toUpperCase()} assets on disk (0 missing, 0 duplicates).`
        );
        return manifest;
      }
      console.log(
        `[tts-builder] Detected ${missingKeys.length} missing/stale pre-written statement(s); synthesizing missing entries...`
      );
    }
  }

  if (!isShardWorker && workers > 1) {
    fs.mkdirSync(SHARD_TMP_DIR, { recursive: true });
    console.log(
      `[tts-builder] Launching ${workers} parallel Kokoro-82M workers for ${phrases.length} unique phrases (compress=${compress}, force=${force}, dtype=${dtypeOverride || 'q8'})...`
    );
    await Promise.all(
      Array.from({ length: workers }, (_, idx) => {
        const shardArgs = [
          `--shard=${idx}/${workers}`,
          ...(force ? ['--force'] : []),
          ...(compress === 'mp3' ? ['--compress=mp3'] : []),
          ...(dtypeOverride ? [`--dtype=${dtypeOverride}`] : []),
        ];
        return runWorkerProcess(shardArgs);
      })
    );

    const mergedEntries: Record<string, TtsManifestEntry> = { ...manifest.entries };
    for (let idx = 0; idx < workers; idx++) {
      const shardFile = path.join(SHARD_TMP_DIR, `shard-${idx}.json`);
      if (fs.existsSync(shardFile)) {
        const shardMap = JSON.parse(fs.readFileSync(shardFile, 'utf8')) as Record<
          string,
          TtsManifestEntry
        >;
        Object.assign(mergedEntries, shardMap);
        fs.unlinkSync(shardFile);
      }
    }
    manifest.entries = mergedEntries;

    pruneAndSyncManifestFiles(manifest, activeKeySet, compress, pruneStale);
    if (strict) {
      const stillMissing = findMissingCorpusKeys(manifest, corpusKeys, compress);
      if (stillMissing.length > 0) {
        throw new Error(
          `[tts-builder] Strict build verification failed: ${stillMissing.length} missing audio asset(s): ${stillMissing.slice(0, 5).join(', ')}`
        );
      }
    }
    console.log(
      `[tts-builder] Parallel build complete: ${Object.keys(manifest.entries).length} cached Kokoro-82M entries.`
    );
    return manifest;
  }

  const shardEntries: Record<string, TtsManifestEntry> = {};
  let generatedCount = 0;
  let cachedCount = 0;
  let compressedCount = 0;
  let errorCount = 0;

  if (!isShardWorker) {
    console.log(
      `[tts-builder] Preparing Phoneme + ONNX voice cache for ${phrases.length} phrases (compress=${compress}, pruneStale=${pruneStale}, force=${force})...`
    );
  }

  for (let i = shardIndex; i < phrases.length; i += shardTotal) {
    const phrase = phrases[i];
    const key = fnv1aVoiceCacheKey(phrase, 'auto', 'am_michael');
    const mp3Path = path.resolve(PUBLIC_CACHE_DIR, `${key}.mp3`);
    const wavPath = path.resolve(PUBLIC_CACHE_DIR, `${key}.wav`);

    try {
      if (
        !force &&
        compress === 'mp3' &&
        fs.existsSync(mp3Path) &&
        manifest.entries[key]?.file === `tts-cache/${key}.mp3` &&
        String(manifest.entries[key]?.model || '').includes('Kokoro')
      ) {
        const mp3Bytes = new Uint8Array(fs.readFileSync(mp3Path));
        if (isValidMp3Buffer(mp3Bytes)) {
          if ((manifest.entries[key].durationSec || 0) <= 0.2) {
            const actualDur = await readMp3DurationSec(mp3Path);
            if (actualDur !== null) {
              manifest.entries[key].durationSec = actualDur;
            }
          }
          shardEntries[key] = manifest.entries[key];
          cachedCount++;
          continue;
        }
      }

      const { entry, cacheHit } = await synthesizePhraseWithLocalAi(phrase, {
        force: force || !String(manifest.entries[key]?.model || '').includes('Kokoro'),
        saveManifest: false,
        engine: 'auto',
        voice: 'am_michael',
        dtypeOverride,
      });

      if (compress === 'mp3') {
        const srcWav = path.resolve(PUBLIC_CACHE_DIR, `${entry.key}.wav`);
        const outMp3 = path.resolve(PUBLIC_CACHE_DIR, `${entry.key}.mp3`);
        const mp3Bytes = await compressWavToMp3(srcWav, outMp3);
        if (fs.existsSync(srcWav)) {
          fs.unlinkSync(srcWav);
        }
        entry.file = `tts-cache/${entry.key}.mp3`;
        entry.bytes = mp3Bytes.byteLength;
        compressedCount++;
      } else if (fs.existsSync(wavPath)) {
        entry.bytes = fs.statSync(wavPath).size;
      }

      shardEntries[entry.key] = entry;
      manifest.entries[entry.key] = entry;
      if (cacheHit) {
        cachedCount++;
      } else {
        generatedCount++;
        if (isShardWorker) {
          fs.mkdirSync(SHARD_TMP_DIR, { recursive: true });
          fs.writeFileSync(
            path.join(SHARD_TMP_DIR, `shard-${shardIndex}.json`),
            JSON.stringify(shardEntries, null, 2),
            'utf8'
          );
        } else {
          writeManifestFiles(manifest, false);
        }
        console.log(
          `[tts-builder${isShardWorker ? `#${shardIndex}` : ''}] (${i + 1}/${phrases.length}) ${entry.file} via ${entry.model} (${entry.durationSec}s, ${entry.bytes} bytes)`
        );
      }
    } catch (err) {
      errorCount++;
      console.error(
        `[tts-builder] ERROR on phrase ${i + 1} ("${phrase.slice(0, 60)}..."):`,
        err instanceof Error ? err.message : err
      );
    }
  }

  if (isShardWorker) {
    fs.mkdirSync(SHARD_TMP_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(SHARD_TMP_DIR, `shard-${shardIndex}.json`),
      JSON.stringify(shardEntries, null, 2),
      'utf8'
    );
    return manifest;
  }

  pruneAndSyncManifestFiles(manifest, activeKeySet, compress, pruneStale);
  if (strict) {
    if (errorCount > 0) {
      throw new Error(`[tts-builder] Strict build failed with ${errorCount} synthesis error(s).`);
    }
    const stillMissing = findMissingCorpusKeys(manifest, corpusKeys, compress);
    if (stillMissing.length > 0) {
      throw new Error(
        `[tts-builder] Strict build verification failed: ${stillMissing.length} missing audio asset(s): ${stillMissing.slice(0, 5).join(', ')}`
      );
    }
  }
  console.log(
    `[tts-builder] Complete: ${Object.keys(manifest.entries).length} cached entries (${generatedCount} new, ${cachedCount} reused, ${compressedCount} compressed, ${errorCount} errors).`
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const force = process.argv.includes('--force');
  const compress = process.argv.some((a) => a === '--compress=mp3') ? 'mp3' : 'none';
  const pruneStale = process.argv.includes('--prune-stale') || compress === 'mp3';
  const ensureModels = process.argv.includes('--ensure-models');
  const forceDownloadModels = process.argv.includes('--download-models');
  const strict = process.argv.includes('--strict');
  const shardArg = process.argv.find((a) => a.startsWith('--shard='));
  const workersArg = process.argv.find((a) => a.startsWith('--workers='));
  const dtypeArg = process.argv.find((a) => a.startsWith('--dtype='));
  const rawDtype = dtypeArg ? dtypeArg.replace('--dtype=', '') : '';
  const dtypeOverride = rawDtype === 'q4' || rawDtype === 'q8' ? rawDtype : undefined;
  let shardIndex = 0;
  let shardTotal = 1;
  if (shardArg) {
    const [a, b] = shardArg.replace('--shard=', '').split('/').map(Number);
    if (Number.isInteger(a) && Number.isInteger(b) && b > 1) {
      shardIndex = a;
      shardTotal = b;
    }
  }
  const workers = workersArg ? Math.max(1, Number.parseInt(workersArg.replace('--workers=', ''), 10) || 1) : 1;
  generateAllTtsCache({
    force,
    compress,
    pruneStale,
    ensureModels,
    forceDownloadModels,
    strict,
    shardIndex,
    shardTotal,
    workers,
    dtypeOverride,
  }).catch((err) => {
    console.error('[tts-builder] Fatal error:', err);
    process.exit(1);
  });
}
