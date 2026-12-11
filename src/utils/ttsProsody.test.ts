import test from 'node:test';
import assert from 'node:assert/strict';
import bundledManifestRaw from '../data/ttsManifest.json';
import type { TtsManifest } from '../types';
import { collectRequiredTtsCorpus } from './ttsCorpus';
import {
  buildNaturalSpokenScript,
  encodeFloat32ToWavBuffer,
  fnv1aPhraseKey,
  fnv1aVoiceCacheKey,
  getOnnxEngineMeta,
  isValidWavBuffer,
  KOKORO_VOICE_PRESETS,
  normalizeRawSpeechInput,
  ONNX_VOICE_MODELS,
  pickHighestQualitySystemVoice,
  resolveOnnxEngineOrder,
} from './ttsProsody';

test('normalizeRawSpeechInput strips markdown separators and newlines cleanly', () => {
  const input = 'First line\n\n--- ENGLISH ---\n• Second item [2]';
  const normalized = normalizeRawSpeechInput(input);
  assert.equal(normalized.includes('--- ENGLISH ---'), false);
  assert.equal(normalized.includes('•'), false);
  assert.match(normalized, /Citation 2\./);
});

test('buildNaturalSpokenScript expands legal abbreviations without distorting meaning', () => {
  const raw = 'Under 42 U.S.C. § 1983 and 5th Amendment, ADA Title II requires VRI or CART.';
  const natural = buildNaturalSpokenScript(raw);
  assert.match(natural, /U\.S\. Code Section 1983/);
  assert.match(natural, /Fifth Amendment/);
  assert.match(natural, /Americans with Disabilities Act, Title Two/);
  assert.match(natural, /Video Remote Interpreting/);
  assert.match(natural, /C\.A\.R\.T\. live captioning/);
  assert.equal(natural.endsWith('.'), true);
});

test('fnv1aPhraseKey is deterministic across whitespace differences', () => {
  const k1 = fnv1aPhraseKey('I invoke my 5th Amendment right to remain silent.');
  const k2 = fnv1aPhraseKey('  I invoke my 5th   Amendment right\tto remain silent. ');
  assert.equal(k1, k2);
  assert.match(k1, /^tts_[0-9a-f]{16}$/);
});

test('encodeFloat32ToWavBuffer writes valid RIFF/WAVE PCM16 header and passes validation', () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1.2, -1.2]);
  const wav = encodeFloat32ToWavBuffer(samples, 16000);
  assert.equal(wav.byteLength, 44 + samples.length * 2);
  assert.equal(isValidWavBuffer(wav), true);
  assert.equal(isValidWavBuffer(new Uint8Array([1, 2, 3, 4])), false);
});

test('pickHighestQualitySystemVoice prioritizes natural/neural English voices over novelty or robotic ones', () => {
  const mockVoices = [
    { name: 'eSpeak NG English', lang: 'en-US', voiceURI: 'espeak', localService: true, default: true },
    { name: 'Eddy (English (US))', lang: 'en-US', voiceURI: 'eddy', localService: true, default: false },
    { name: 'Zarvox', lang: 'en-US', voiceURI: 'zarvox', localService: true, default: false },
    { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', voiceURI: 'aria', localService: false, default: false },
    { name: 'Google español', lang: 'es-ES', voiceURI: 'es', localService: false, default: false },
  ] as unknown as SpeechSynthesisVoice[];

  const bestEn = pickHighestQualitySystemVoice(mockVoices, 'en-US');
  assert.equal(bestEn?.voiceURI, 'aria');

  const bestEs = pickHighestQualitySystemVoice(mockVoices, 'es-US');
  assert.equal(bestEs?.lang, 'es-ES');
});

test('ONNX voice registry prioritizes Phoneme + Kokoro ONNX and scopes custom voice cache keys', () => {
  assert.ok(ONNX_VOICE_MODELS.some((m) => m.id === 'kokoro_phoneme' && m.usesPhonemizer));
  assert.ok(KOKORO_VOICE_PRESETS.some((v) => v.id === 'am_michael'));

  assert.deepEqual(resolveOnnxEngineOrder('auto'), [
    'kokoro_phoneme',
    'kokoro_q4',
    'mms_tts_onnx',
  ]);
  assert.deepEqual(resolveOnnxEngineOrder('kokoro_q4'), [
    'kokoro_q4',
    'kokoro_phoneme',
    'mms_tts_onnx',
  ]);
  assert.equal(getOnnxEngineMeta('kokoro_phoneme').sampleRate, 24000);

  const defaultKey = fnv1aVoiceCacheKey('I remain silent.', 'auto', 'am_michael');
  const altKey = fnv1aVoiceCacheKey('I remain silent.', 'kokoro_phoneme', 'af_heart');
  assert.equal(defaultKey, fnv1aPhraseKey('I remain silent.'));
  assert.notEqual(defaultKey, altKey);
});

test('T5-17: ONNX_VOICE_MODELS reflects Pre-Cached MP3 and current manifest count with no stale WAV/68 copy', () => {
  const manifest = bundledManifestRaw as unknown as TtsManifest;
  const manifestCount = Object.keys(manifest.entries).length;
  for (const model of ONNX_VOICE_MODELS) {
    assert.doesNotMatch(model.label, /cached wav/i);
    assert.doesNotMatch(model.summary, /cached wav/i);
    assert.doesNotMatch(model.summary, /\b68 static encounter phrases\b/i);
  }

  const autoModel = getOnnxEngineMeta('auto');
  assert.match(autoModel.label, /Pre-Cached MP3/);
  assert.match(autoModel.summary, /pre-cached MP3/);

  const mmsModel = getOnnxEngineMeta('mms_tts_onnx');
  assert.ok(manifestCount >= 220, `Expected deduplicated multi-city manifest count >= 220, got ${manifestCount}`);
  assert.ok(
    mmsModel.summary.includes(`${manifestCount} static encounter phrases`),
    `Expected summary to match ${manifestCount} static encounter phrases, got: ${mmsModel.summary}`
  );
});

test('Natural language normalization converts every legal citation, symbol, and ALL-CAPS headline across all cards cleanly', () => {
  const allowedUpperTokens = new Set([
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XIV',
    'ID', 'US', 'USA', 'ADA', 'DOJ', 'VRI', 'CART', 'ASL', 'TTY', 'TDD',
    'ICE', 'CBP', 'DHS', 'FBI', 'PD', 'DUI', 'DWI', 'GPS', 'TTS', 'DFTP',
    'SMS', 'PIN', 'DNA', 'SWAT', 'EMTALA', 'ACA', 'PTSD', 'POST', 'AB',
    'SB', 'AG', 'KRS', 'MCL', 'MCOLES', 'ILCS', 'NMSA', 'ORS', 'RCW',
    'SDCL', 'NRS', 'RSA', 'DPM', 'SOP', 'APD', 'IMPD', 'MNPD', 'MPD',
    'SLCPD', 'SHA',
  ]);
  const corpus = collectRequiredTtsCorpus();
  assert.ok(corpus.length >= 220);

  for (const item of corpus) {
    const id = item.label;
    const natural = buildNaturalSpokenScript(item.rawText);
    assert.ok(natural.length > 0, `Empty natural script for ${id}`);
    assert.doesNotMatch(natural, /§/, `Raw section symbol remained in ${id}: ${natural}`);
    assert.doesNotMatch(natural, /Arizona\s+Arizona/i, `Duplicate Arizona in ${id}: ${natural}`);
    assert.doesNotMatch(natural, /,\s*\.|\.\s*,|,,|[?!]\./, `Punctuation glitch in ${id}: ${natural}`);
    assert.doesNotMatch(natural, /\//, `Raw slash remained in ${id}: ${natural}`);
    assert.doesNotMatch(natural, /&/, `Raw ampersand remained in ${id}: ${natural}`);
    assert.doesNotMatch(natural, /\d+-\d+/, `Unspoken hyphenated code number in ${id}: ${natural}`);
    assert.doesNotMatch(
      natural,
      /\b(?:U\.S\. Const\.|Amend\.|C\.F\.R\.|U\.S\.C\.|et seq\.|Cal\.|Tex\.|Fla\.|N\.Y\.|A\.R\.S\.)\b/i,
      `Unexpanded legal abbreviation in ${id}: ${natural}`
    );
    const badCaps = (natural.match(/(?<!,\s*)\b[A-Z]{2,}\b/g) || []).filter(
      (w) => !allowedUpperTokens.has(w)
    );
    assert.equal(
      badCaps.length,
      0,
      `Unexpected ALL-CAPS words in ${id} (${badCaps.join(', ')}): ${natural}`
    );
  }
});
