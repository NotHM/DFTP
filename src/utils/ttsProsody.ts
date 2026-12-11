import bundledManifest from '../data/ttsManifest.json' with { type: 'json' };

/**
 * Shared Natural-Language Speech Prosody & WAV Encoding Utilities
 * Runs identically in Node.js (backend pre-generator), browser runtime (GitHub static site),
 * and unit tests.
 */

const PRESERVED_SPEECH_UPPERCASE = new Set([
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XIV',
  'ID',
  'US',
  'USA',
  'ADA',
  'DOJ',
  'VRI',
  'CART',
  'ASL',
  'TTY',
  'TDD',
  'ICE',
  'CBP',
  'DHS',
  'FBI',
  'PD',
  'DUI',
  'DWI',
  'GPS',
  'TTS',
  'DFTP',
  'SMS',
  'PIN',
  'DNA',
  'SWAT',
  'EMTALA',
  'ACA',
  'PTSD',
  'POST',
  'AB',
  'SB',
  'AG',
  'KRS',
  'MCL',
  'MCOLES',
  'ILCS',
  'NMSA',
  'ORS',
  'RCW',
  'SDCL',
  'NRS',
  'RSA',
  'DPM',
  'SOP',
  'APD',
  'IMPD',
  'MNPD',
  'MPD',
  'SLCPD',
  'SHA',
]);

function normalizeAllCapsWords(input: string): string {
  // Lowercase ALL-CAPS banner headlines & inline emphasis words (NOT/ONLY/ANY/STOP)
  // while preserving legitimate legal/state acronyms and sentence-initial capitalization.
  return input
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => {
      return sentence.replace(/\b[A-Z0-9]{2,}\b/g, (token, offset: number) => {
        if (/^\d+[A-Z]?$/.test(token)) return token;
        if (PRESERVED_SPEECH_UPPERCASE.has(token)) return token;
        // Preserve 2-letter state postal codes immediately after a comma/space like "Phoenix, AZ"
        const before = sentence.slice(0, offset);
        if (token.length === 2 && /,\s*$/.test(before)) {
          return token;
        }
        const lower = token.toLowerCase();
        const atSentenceStart = before.trim().length === 0;
        return atSentenceStart ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
      });
    })
    .join(' ');
}

export function normalizeRawSpeechInput(rawText: string): string {
  return rawText
    .replace(/---\s*ENGLISH\s*---/gi, ' ')
    .replace(/\[(\d+)\]/g, 'Citation $1.')
    .replace(/[•▪◦]/g, ' ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function buildNaturalSpokenScript(rawText: string): string {
  let text = normalizeRawSpeechInput(rawText);
  if (!text) return '';

  text = normalizeAllCapsWords(text);

  const amendMap: Record<string, string> = {
    I: 'First Amendment',
    II: 'Second Amendment',
    III: 'Third Amendment',
    IV: 'Fourth Amendment',
    V: 'Fifth Amendment',
    VI: 'Sixth Amendment',
    VII: 'Seventh Amendment',
    VIII: 'Eighth Amendment',
    IX: 'Ninth Amendment',
    X: 'Tenth Amendment',
    XIV: 'Fourteenth Amendment',
  };

  text = text.replace(
    /\bU\.S\.\s*Const\.\s*Amend\.\s*(I|II|III|IV|V|VI|VII|VIII|IX|X|XIV)\b/g,
    (_m, num: string) => `United States Constitution, ${amendMap[num] || `Amendment ${num}`}`
  );
  text = text.replace(
    /\bAmend\.\s*(I|II|III|IV|V|VI|VII|VIII|IX|X|XIV)\b/g,
    (_m, num: string) => amendMap[num] || `Amendment ${num}`
  );

  // Clean ordinal references like "4th and 5th Amendment" BEFORE removing ordinal digits
  const ordinalReplacements: [RegExp, string][] = [
    [/\b1st\b(?=\s+(?:and|or|Amendment|Circuit)\b)/gi, 'First'],
    [/\b4th\b(?=\s+(?:and|or|Amendment)\b)/gi, 'Fourth'],
    [/\b5th\b(?=\s+(?:and|or|Amendment)\b)/gi, 'Fifth'],
    [/\b6th\b(?=\s+(?:and|or|Amendment)\b)/gi, 'Sixth'],
    [/\b14th\b(?=\s+(?:and|or|Amendment)\b)/gi, 'Fourteenth'],
    [/\b1st Amendment\b/gi, 'First Amendment'],
    [/\b4th Amendment\b/gi, 'Fourth Amendment'],
    [/\b5th Amendment\b/gi, 'Fifth Amendment'],
    [/\b6th Amendment\b/gi, 'Sixth Amendment'],
    [/\b14th Amendment\b/gi, 'Fourteenth Amendment'],
  ];
  for (const [pattern, replacement] of ordinalReplacements) {
    text = text.replace(pattern, replacement);
  }

  // Collapse repeated parentheticals like "(Arizona Revised Statutes)" or "(VRI)" next to expanded forms
  text = text.replace(/\(Arizona Revised Statutes\)/gi, '');
  text = text.replace(/Video Interpreter\s*\(\s*VRI\s*\)/gi, 'Video Remote Interpreter');

  const replacements: [RegExp, string][] = [
    [/\bU\.S\.C\./g, 'U.S. Code'],
    [/\bC\.F\.R\./g, 'Code of Federal Regulations'],
    [/(?:Arizona\s+)?\bA\.R\.S\./g, 'Arizona Revised Statutes'],
    [/\bCal\.\s*Penal\s*Code\b/gi, 'California Penal Code'],
    [/\bCal\.\s*Gov\.\s*Code\b/gi, 'California Government Code'],
    [/\bGov\.\s*Code\b/gi, 'Government Code'],
    [/\bN\.Y\.\s*Penal\s*Law\b/gi, 'New York Penal Law'],
    [/\bExec\.\s*Law\b/gi, 'Executive Law'],
    [/\bTex\.\s*Penal\s*Code\b/gi, 'Texas Penal Code'],
    [/\bTex\.\s*Code\s*Crim\.\s*Proc\./gi, 'Texas Code of Criminal Procedure'],
    [/\bFla\.\s*Stat\./gi, 'Florida Statutes'],
    [/\bColo\.\s*Rev\.\s*Stat\./gi, 'Colorado Revised Statutes'],
    [/\bConn\.\s*Gen\.\s*Stat\./gi, 'Connecticut General Statutes'],
    [/\bDel\.\s*C\./g, 'Delaware Code'],
    [/\bM\.R\.S\./g, 'Maine Revised Statutes'],
    [/\bPa\.C\.S\./g, 'Pennsylvania Consolidated Statutes'],
    [/\bV\.S\.A\./g, 'Vermont Statutes Annotated'],
    [/\bOkla\.\s*Stat\./gi, 'Oklahoma Statutes'],
    [/\bO\.S\./g, 'Oklahoma Statutes'],
    [/\bILCS\b/g, 'Illinois Compiled Statutes'],
    [/\bAla\.\s*Code\b/gi, 'Alabama Code'],
    [/\bAlaska\s*Stat\./gi, 'Alaska Statutes'],
    [/\bArk\.\s*Code\s*Ann\./gi, 'Arkansas Code Annotated'],
    [/\bD\.C\.\s*Code\b/gi, 'District of Columbia Code'],
    [/\bHaw\.\s*Rev\.\s*Stat\./gi, 'Hawaii Revised Statutes'],
    [/\bInd\.\s*Code\b/gi, 'Indiana Code'],
    [/\bKan\.\s*Stat\.\s*Ann\./gi, 'Kansas Statutes Annotated'],
    [/\bKRS\b/g, 'Kentucky Revised Statutes'],
    [/\bLa\.\s*Code\s*Crim\.\s*Proc\./gi, 'Louisiana Code of Criminal Procedure'],
    [/\bMass\.\s*Gen\.\s*Laws\b/gi, 'Massachusetts General Laws'],
    [/\bMd\.\s*Code,\s*Pub\.\s*Safety\b/gi, 'Maryland Public Safety Code'],
    [/\bMCL\b/g, 'Michigan Compiled Laws'],
    [/\bMCOLES\b/g, 'Michigan Commission on Law Enforcement Standards'],
    [/\bMinn\.\s*Stat\./gi, 'Minnesota Statutes'],
    [/\bMiss\.\s*Code\s*Ann\./gi, 'Mississippi Code Annotated'],
    [/\bMo\.\s*Rev\.\s*Stat\./gi, 'Missouri Revised Statutes'],
    [/\bMont\.\s*Code\s*Ann\./gi, 'Montana Code Annotated'],
    [/\bN\.C\.\s*Gen\.\s*Stat\./gi, 'North Carolina General Statutes'],
    [/\bN\.D\.C\.C\./g, 'North Dakota Century Code'],
    [/\bN\.H\.\s*RSA\b/g, 'New Hampshire Revised Statutes'],
    [/\bNMSA\b/g, 'New Mexico Statutes Annotated'],
    [/\bNRS\b/g, 'Nevada Revised Statutes'],
    [/\bNeb\.\s*Rev\.\s*Stat\./gi, 'Nebraska Revised Statutes'],
    [/\bN\.J\.S\.A\./g, 'New Jersey Statutes'],
    [/\bO\.C\.G\.A\./g, 'Official Code of Georgia Annotated'],
    [/\bORS\b/g, 'Oregon Revised Statutes'],
    [/\bOhio\s*Rev\.\s*Code\b/gi, 'Ohio Revised Code'],
    [/\bR\.I\.\s*Gen\.\s*Laws\b/gi, 'Rhode Island General Laws'],
    [/\bRCW\b/g, 'Revised Code of Washington'],
    [/\bS\.C\.\s*Code\b/gi, 'South Carolina Code'],
    [/\bSDCL\b/g, 'South Dakota Codified Laws'],
    [/\bTenn\.\s*Code\s*Ann\./gi, 'Tennessee Code Annotated'],
    [/\bVa\.\s*Code\b/gi, 'Virginia Code'],
    [/\bW\.\s*Va\.\s*Code\b/gi, 'West Virginia Code'],
    [/\bWis\.\s*Stat\./gi, 'Wisconsin Statutes'],
    [/\bWyo\.\s*Stat\.\s*Ann\./gi, 'Wyoming Statutes Annotated'],
    [/\bch\.\s*/gi, 'Chapter '],
    [/\bArt\.\s*/g, 'Article '],
    [/\bet\s+seq\./gi, 'and following sections'],
    [/\be\.g\.,?\s*/gi, 'for example, '],
    [/\bi\.e\.,?\s*/gi, 'that is, '],
    [/\bId\./g, 'same authority'],
    [/\bTitle I\b/g, 'Title One'],
    [/\bTitle II\b/g, 'Title Two'],
    [/\bTitle III\b/g, 'Title Three'],
    [/\bTitle IV\b/g, 'Title Four'],
    [/\b§§\s*/g, 'Sections '],
    [/\b§\s*/g, 'Section '],
    [/§§\s*/g, 'Sections '],
    [/§\s*/g, 'Section '],
    [/\bv\.\s+/g, 'versus '],
    [/\bADA Title Two\b/g, 'Americans with Disabilities Act, Title Two'],
    [/\bADA Title Three\b/g, 'Americans with Disabilities Act, Title Three'],
    [/\bADA Title One\b/g, 'Americans with Disabilities Act, Title One'],
    [/\bADA\b/g, 'A.D.A.'],
    [/\bDOJ\b/g, 'Department of Justice'],
    [/\bVRI\b/g, 'Video Remote Interpreting'],
    [/\bCART\b/g, 'C.A.R.T. live captioning'],
    [/\bASL\b/g, 'American Sign Language'],
    [/\bTTY\/TDD\b/gi, 'T.T.Y. relay'],
    [/\bTTY\b/g, 'T.T.Y.'],
    [/\bTDD\b/g, 'T.D.D.'],
    [/\bICE\b/g, 'I.C.E.'],
    [/\bCBP\b/g, 'C.B.P.'],
    [/\bDHS\b/g, 'D.H.S.'],
    [/\bFBI\b/g, 'F.B.I.'],
    [/\bPD\b/g, 'Police Department'],
    [/\bSOP\b/g, 'Standard Operating Procedure'],
    [/\bDPM\b/g, 'Department Policy Manual'],
    [/\bPOST\b/g, 'P.O.S.T.'],
    [/\bAG\b/g, 'Attorney General'],
    [/\bAB\s+(\d+)/g, 'Assembly Bill $1'],
    [/\bSB\s+(\d+)/g, 'Senate Bill $1'],
    [/\bSHA-?256\b/g, 'S.H.A. 256'],
    [/\bEMTALA\b/g, 'Emergency Medical Treatment and Labor Act'],
    [/\bACA\b/g, 'Affordable Care Act'],
    [/\bPTSD\b/g, 'P.T.S.D.'],
    [/\bDUI\b/gi, 'D.U.I.'],
    [/\bDWI\b/gi, 'D.W.I.'],
    [/\bGPS\b/gi, 'G.P.S.'],
    [/\bTTS\b/gi, 'text to speech'],
    [/\bRef:\s*/gi, 'Reference: '],
    [/#(\d+)/g, 'number $1'],
    [/\s*<=\s*/g, ' at or below '],
    [/\s*>=\s*/g, ' at or above '],
    [/\s*&\s*/g, ' and '],
    [/\s*·\s*/g, '. '],
    [/\s*—\s*/g, ', '],
    [/\s*\|\s*/g, '. '],
    [/\s*;\s*/g, '; '],
  ];

  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  // Convert section/statute slashes like "5/7-5" before general word slashes
  text = text.replace(/\b(\d+)\/(\d+-\d+)\b/g, 'chapter $1, section $2');

  // Convert "word/word" slashes into natural "or" / "and"
  text = text.replace(/\bw\//gi, 'with ');
  text = text.replace(/([A-Za-z0-9])\s*\/\s*([A-Za-z0-9])/g, '$1 or $2');
  text = text.replace(/\//g, ' or ');

  // Convert hyphenated statute numbers (13-2412, 18-1-707, 35-41-3-3, 13A-3-27) so TTS reads them clearly
  text = text.replace(/(\d+[A-Z]?)-(?=\d)/g, '$1 dash ');
  text = text.replace(/(\d+[A-Z]?)-(\d+[A-Za-z]?)/g, '$1 dash $2');

  // Turn parenthetical notes & years into clean spoken pauses without comma-period collisions
  text = text
    .replace(/\(\s*([A-Za-z0-9 .,'"-]+?)\s*\)/g, (_m, inner: string) => {
      const cleaned = inner.trim();
      return cleaned ? `, ${cleaned}, ` : ' ';
    })
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/,+/g, ',')
    .replace(/([!?])\s*\.+/g, '$1')
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/\.\s*,/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/,$/, '');

  if (text && !/[.!?]$/.test(text)) {
    text += '.';
  }
  return text;
}

export function fnv1aPhraseKey(rawText: string): string {
  const canonical = normalizeRawSpeechInput(rawText).toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `tts_${p1}${p2}`;
}

export function encodeFloat32ToWavBuffer(samples: Float32Array, sampleRate: number): Uint8Array {
  const numSamples = samples.length;
  const byteRate = sampleRate * 2; // 16-bit mono
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export function isValidWavBuffer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 44) return false;
  return (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

export const BLOCKED_SYSTEM_VOICE_TOKENS: string[] = [
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cello',
  'cellos',
  'compact',
  'deranged',
  'eddy',
  'espeak',
  'festival',
  'flo',
  'fred',
  'good news',
  'grandma',
  'grandpa',
  'hysterical',
  'jester',
  'junior',
  'kathy',
  'mbrola',
  'organ',
  'pipe organ',
  'ralph',
  'reed',
  'robot',
  'rocko',
  'sandy',
  'shelley',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
];

export function isNoveltyOrRoboticVoiceName(voiceName: string): boolean {
  const lower = (voiceName || '').toLowerCase();
  return BLOCKED_SYSTEM_VOICE_TOKENS.some((tok) => lower.includes(tok));
}

export function pickHighestQualitySystemVoice(
  voices: SpeechSynthesisVoice[],
  targetLang = 'en-US'
): SpeechSynthesisVoice | undefined {
  if (!voices || voices.length === 0) return undefined;
  const nonNovelty = voices.filter((v) => !isNoveltyOrRoboticVoiceName(`${v.name} ${v.voiceURI}`));
  const usable = nonNovelty.length > 0 ? nonNovelty : voices;
  const langPrefix = targetLang.split('-')[0].toLowerCase();
  const candidates = usable.filter((v) => v.lang?.toLowerCase().startsWith(langPrefix));
  const pool = candidates.length > 0 ? candidates : usable;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const name = `${v.name} ${v.voiceURI}`.toLowerCase();
    let score = 0;
    if (v.lang?.toLowerCase() === targetLang.toLowerCase()) score += 20;
    if (/\b(natural|neural|online|enhanced|premium|studio|siri)\b/.test(name)) score += 60;
    if (
      /\b(samantha|ava|allison|aria|jenny|guy|sara|daniel|karen|moira|rishi|tessa|paulina|mónica|monica|amélie|amelie|thomas|tingting|meijia|sinji|yuna|linh|majed|milena|google us english)\b/.test(
        name
      )
    ) {
      score += 35;
    }
    if (!v.localService) score += 10;
    if (isNoveltyOrRoboticVoiceName(name)) score -= 100;
    return score;
  };

  return [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

export interface OnnxVoiceEngineMeta {
  id: 'auto' | 'kokoro_phoneme' | 'kokoro_q4' | 'mms_tts_onnx';
  label: string;
  modelId: string;
  dtype: 'q8' | 'q4' | 'fp32';
  usesPhonemizer: boolean;
  sampleRate: number;
  summary: string;
}

export const ONNX_VOICE_MODELS: OnnxVoiceEngineMeta[] = [
  {
    id: 'auto',
    label: 'Auto (Kokoro-82M Phoneme ONNX q8 + Pre-Cached MP3)',
    modelId: 'onnx-community/Kokoro-82M-v1.0-ONNX',
    dtype: 'q8',
    usesPhonemizer: true,
    sampleRate: 24000,
    summary: 'Uses Phonemizer IPA + Kokoro-82M q8 ONNX with instant pre-cached MP3 & multi-model ONNX fallback.',
  },
  {
    id: 'kokoro_phoneme',
    label: 'Kokoro-82M Phoneme ONNX (q8 Studio · 24 kHz)',
    modelId: 'onnx-community/Kokoro-82M-v1.0-ONNX',
    dtype: 'q8',
    usesPhonemizer: true,
    sampleRate: 24000,
    summary: 'Converts text into IPA phonemes via phonemizer and synthesizes 24 kHz neural audio with Kokoro-82M q8.',
  },
  {
    id: 'kokoro_q4',
    label: 'Kokoro-82M Phoneme ONNX (q4 Fast Compact · 24 kHz)',
    modelId: 'onnx-community/Kokoro-82M-v1.0-ONNX',
    dtype: 'q4',
    usesPhonemizer: true,
    sampleRate: 24000,
    summary: 'Compact 4-bit quantized Kokoro-82M ONNX + eSpeak IPA phonemizer for lower-memory browsers & devices.',
  },
  {
    id: 'mms_tts_onnx',
    label: 'Meta MMS-TTS English ONNX (Offline Static Cache)',
    modelId: 'Xenova/mms-tts-eng',
    dtype: 'fp32',
    usesPhonemizer: false,
    sampleRate: 16000,
    summary: `Fast VITS ONNX voice bundled cleanly across all ${bundledManifest.totalEntries} static encounter phrases.`,
  },
];

export const KOKORO_VOICE_PRESETS: { id: 'am_michael' | 'af_heart' | 'af_bella' | 'am_adam' | 'bm_george' | 'bf_emma'; label: string }[] = [
  { id: 'am_michael', label: 'Michael — Clear American Male (Calm Authority)' },
  { id: 'af_heart', label: 'Heart — Clear American Female (Warm & Natural)' },
  { id: 'af_bella', label: 'Bella — Clear American Female (Articulate)' },
  { id: 'am_adam', label: 'Adam — Deep American Male (Steady)' },
  { id: 'bm_george', label: 'George — Clear British Male (Formal)' },
  { id: 'bf_emma', label: 'Emma — Clear British Female (Calm)' },
];

export function resolveOnnxEngineOrder(
  preferred: OnnxVoiceEngineMeta['id'] = 'auto'
): Exclude<OnnxVoiceEngineMeta['id'], 'auto'>[] {
  const base: Exclude<OnnxVoiceEngineMeta['id'], 'auto'>[] = [
    'kokoro_phoneme',
    'kokoro_q4',
    'mms_tts_onnx',
  ];
  if (preferred === 'auto') return base;
  return [preferred, ...base.filter((id) => id !== preferred)];
}

export function getOnnxEngineMeta(
  id: OnnxVoiceEngineMeta['id']
): OnnxVoiceEngineMeta {
  return ONNX_VOICE_MODELS.find((m) => m.id === id) || ONNX_VOICE_MODELS[0];
}

export function fnv1aVoiceCacheKey(
  rawText: string,
  engine: OnnxVoiceEngineMeta['id'] = 'auto',
  voice = 'am_michael'
): string {
  const baseKey = fnv1aPhraseKey(rawText);
  if (engine === 'auto' && voice === 'am_michael') {
    return baseKey;
  }
  return `${baseKey}_${engine}_${voice}`;
}
