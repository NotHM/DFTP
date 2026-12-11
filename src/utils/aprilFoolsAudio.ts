/**
 * Zero-dependency Web Audio API comedy soundboard synthesizer for April Fools mode.
 *
 * Gracefully no-ops (returns `false`) in SSR, Node test environments, muted mode,
 * or browsers without Web Audio support.
 */

export type AprilFoolsSfxId = 'kaching' | 'trombone' | 'whistle' | 'stamp' | 'airhorn';

export interface SoundboardItem {
  id: AprilFoolsSfxId;
  label: string;
  emoji: string;
  blurb: string;
}

export const SOUNDBOARD_ITEMS: SoundboardItem[] = [
  {
    id: 'kaching',
    label: 'Budget Reallocated',
    emoji: '💸',
    blurb: 'Liability payout shifted to Valley heat-relief cooling centers.',
  },
  {
    id: 'trombone',
    label: 'City Hall Spin',
    emoji: '🎺',
    blurb: 'When an overtime overrun memo gets decoded at council.',
  },
  {
    id: 'whistle',
    label: 'Overtime Cut',
    emoji: '📉',
    blurb: 'Live audio of Phoenix/Mesa/Tempe/Chandler overtime trimmed.',
  },
  {
    id: 'stamp',
    label: 'AUDITED Stamp',
    emoji: '🛑',
    blurb: 'Heavy municipal rubber stamp for the East Valley ledger.',
  },
  {
    id: 'airhorn',
    label: 'Full Audit Horn',
    emoji: '📣',
    blurb: 'Triple-blast fanfare for 100% East Valley accountability.',
  },
];

type WindowWithWebkitAudio = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioCtx: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const win = window as unknown as WindowWithWebkitAudio;
  const AudioCtxCtor = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtxCtor) return null;

  let ctx = sharedAudioCtx;
  if (!ctx || ctx.state === 'closed') {
    ctx = new AudioCtxCtor();
    sharedAudioCtx = ctx;
  }

  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    void ctx.resume().catch(() => {});
  }

  return ctx;
}

interface ToneOptions {
  type: OscillatorType;
  startTime: number;
  duration: number;
  freqStart: number;
  freqEnd?: number;
  gainPeak: number;
  attack?: number;
  detune?: number;
  filterFreqStart?: number;
  filterFreqEnd?: number;
}

function scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const attack = Math.min(opts.attack ?? 0.008, opts.duration * 0.4);
  const endTime = opts.startTime + opts.duration;

  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), opts.startTime);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), endTime);
  }
  if (opts.detune !== undefined && osc.detune) {
    osc.detune.setValueAtTime(opts.detune, opts.startTime);
  }

  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, opts.startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  if (opts.filterFreqStart !== undefined && typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreqStart, opts.startTime);
    if (opts.filterFreqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, opts.filterFreqEnd),
        endTime
      );
    }
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(opts.startTime);
  osc.stop(endTime + 0.015);
}

function playKaching(ctx: AudioContext, now: number): void {
  // Cash-drawer mechanical click
  scheduleTone(ctx, {
    type: 'triangle',
    startTime: now,
    duration: 0.05,
    freqStart: 1750,
    freqEnd: 720,
    gainPeak: 0.16,
    attack: 0.004,
  });
  // Bright twin bell chimes + harmonic sparkle
  scheduleTone(ctx, {
    type: 'sine',
    startTime: now + 0.03,
    duration: 0.24,
    freqStart: 987.77,
    gainPeak: 0.22,
    attack: 0.005,
  });
  scheduleTone(ctx, {
    type: 'sine',
    startTime: now + 0.095,
    duration: 0.38,
    freqStart: 1318.51,
    gainPeak: 0.24,
    attack: 0.005,
  });
  scheduleTone(ctx, {
    type: 'sine',
    startTime: now + 0.095,
    duration: 0.26,
    freqStart: 2637.02,
    gainPeak: 0.07,
    attack: 0.005,
  });
}

function playSadTrombone(ctx: AudioContext, now: number): void {
  const notes = [
    { freq: 277.18, offset: 0.0, duration: 0.21, endFreq: 271.0 },
    { freq: 261.63, offset: 0.24, duration: 0.21, endFreq: 255.0 },
    { freq: 246.94, offset: 0.48, duration: 0.21, endFreq: 240.0 },
    { freq: 233.08, offset: 0.72, duration: 0.62, endFreq: 214.0 },
  ];

  for (const note of notes) {
    scheduleTone(ctx, {
      type: 'sawtooth',
      startTime: now + note.offset,
      duration: note.duration,
      freqStart: note.freq,
      freqEnd: note.endFreq,
      gainPeak: 0.16,
      attack: 0.02,
      filterFreqStart: 1050,
      filterFreqEnd: 420,
    });
  }
}

function playSlideWhistle(ctx: AudioContext, now: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(1360, now + 0.1);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.48);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
  gain.gain.setValueAtTime(0.2, now + 0.14);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.52);
}

function playRubberStamp(ctx: AudioContext, now: number): void {
  // Heavy rubber desk thump
  scheduleTone(ctx, {
    type: 'sine',
    startTime: now,
    duration: 0.12,
    freqStart: 165,
    freqEnd: 42,
    gainPeak: 0.4,
    attack: 0.003,
  });
  // Wooden handle clack
  scheduleTone(ctx, {
    type: 'triangle',
    startTime: now,
    duration: 0.055,
    freqStart: 540,
    freqEnd: 130,
    gainPeak: 0.2,
    attack: 0.002,
  });

  // Short ink-pad snap burst when createBuffer is available
  if (typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * 0.045));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    if (typeof ctx.createBiquadFilter === 'function') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150, now);
      noise.connect(bp);
      bp.connect(noiseGain);
    } else {
      noise.connect(noiseGain);
    }

    noiseGain.connect(ctx.destination);
    noise.start(now);
  }
}

function playAirhorn(ctx: AudioContext, now: number): void {
  const blasts = [
    { offset: 0.0, duration: 0.095 },
    { offset: 0.13, duration: 0.095 },
    { offset: 0.26, duration: 0.36 },
  ];
  const chordVoices = [
    { freq: 349.23, detune: -6 },
    { freq: 440.0, detune: 5 },
    { freq: 523.25, detune: -3 },
  ];

  for (const blast of blasts) {
    for (const voice of chordVoices) {
      scheduleTone(ctx, {
        type: 'sawtooth',
        startTime: now + blast.offset,
        duration: blast.duration,
        freqStart: voice.freq,
        detune: voice.detune,
        gainPeak: 0.095,
        attack: 0.008,
        filterFreqStart: 2600,
        filterFreqEnd: 1800,
      });
    }
  }
}

/**
 * Synthesizes and plays one of five April Fools comedy sound effects using Web Audio API.
 * Returns `true` when scheduled, or `false` if muted or Web Audio is unavailable.
 */
export function playAprilFoolsSfx(id: AprilFoolsSfxId, muted = false): boolean {
  if (muted) return false;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    switch (id) {
      case 'kaching':
        playKaching(ctx, now);
        return true;
      case 'trombone':
        playSadTrombone(ctx, now);
        return true;
      case 'whistle':
        playSlideWhistle(ctx, now);
        return true;
      case 'stamp':
        playRubberStamp(ctx, now);
        return true;
      case 'airhorn':
        playAirhorn(ctx, now);
        return true;
      default:
        return false;
    }
  } catch {
    return false;
  }
}
