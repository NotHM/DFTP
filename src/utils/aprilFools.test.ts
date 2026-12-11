import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCommunityYield,
  formatReceiptText,
  getMilestoneTier,
  INITIAL_BOONDOGGLES,
  NEWS_TICKER_HEADLINES,
  PRESS_TRANSLATIONS,
  WHEEL_OUTCOMES,
} from '../data/aprilFools';
import { playAprilFoolsSfx, SOUNDBOARD_ITEMS } from './aprilFoolsAudio';

test('INITIAL_BOONDOGGLES totals $1,200,000 and comedy collections are complete', () => {
  const total = INITIAL_BOONDOGGLES.reduce((sum, item) => sum + item.cost, 0);
  assert.equal(INITIAL_BOONDOGGLES.length, 6);
  assert.equal(total, 1_200_000);
  assert.ok(NEWS_TICKER_HEADLINES.length >= 8);
  assert.equal(PRESS_TRANSLATIONS.length, 4);
  assert.equal(WHEEL_OUTCOMES.length, 8);
  assert.equal(SOUNDBOARD_ITEMS.length, 5);
});

test('getMilestoneTier and computeCommunityYield scale liberated municipal funds', () => {
  assert.equal(getMilestoneTier(0).label, 'Too Polite');
  assert.equal(getMilestoneTier(24).label, 'Moderately Unruly Citizen');
  assert.equal(getMilestoneTier(50).label, 'Pothole Kevin Coalition');
  assert.equal(getMilestoneTier(100).label, 'COMPLETE TAXPAYER ENLIGHTENMENT');

  const y0 = computeCommunityYield(0);
  assert.equal(y0.birriaTacos, 0);

  const y1200k = computeCommunityYield(1_200_000);
  assert.equal(y1200k.birriaTacos, 100_000);
  assert.equal(y1200k.potholeKevins, 1_000);
  assert.equal(y1200k.workingPrinters, 2_000);
  assert.equal(y1200k.therapyRetrievers, Math.floor(1_200_000 / 3500));
});

test('formatReceiptText generates crisp offline thermal audit receipt', () => {
  const yieldSummary = computeCommunityYield(600_000);
  const receipt = formatReceiptText({
    alias: 'Commissioner Taco',
    savedDollars: 600_000,
    totalBudget: 1_200_000,
    unFundedCount: 3,
    yieldSummary,
    customItemsAdded: 1,
  });

  assert.match(receipt, /DE FUND THE POLICE™/);
  assert.match(receipt, /COMMISSIONER TACO/);
  assert.match(receipt, /\$600,000/);
  assert.match(receipt, /50%/);
  assert.match(receipt, /Pothole Kevin Coalition/);
});

test('playAprilFoolsSfx safely handles muted state, Node SSR, and mocked Web Audio API', () => {
  assert.equal(playAprilFoolsSfx('kaching', true), false);
  assert.equal(playAprilFoolsSfx('airhorn', false), false);

  const g = globalThis as Record<string, unknown>;
  const origWin = g.window;
  let oscCount = 0;

  class FakeGainParam {
    setValueAtTime() {}
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
  }

  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    async resume() {}
    createGain() {
      return {
        gain: new FakeGainParam(),
        connect() {
          return this;
        },
      };
    }
    createOscillator() {
      oscCount++;
      return {
        type: 'sine',
        frequency: new FakeGainParam(),
        connect() {
          return this;
        },
        start() {},
        stop() {},
      };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: new FakeGainParam(),
        connect() {
          return this;
        },
      };
    }
    createBuffer(_ch: number, len: number) {
      return {
        getChannelData: () => new Float32Array(len),
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        connect() {
          return this;
        },
        start() {},
        stop() {},
      };
    }
  }

  try {
    g.window = { AudioContext: FakeAudioContext };
    for (const item of SOUNDBOARD_ITEMS) {
      assert.equal(playAprilFoolsSfx(item.id, false), true);
    }
    assert.ok(oscCount >= 5, 'Expected oscillators scheduled for Web Audio SFX');
    assert.equal(playAprilFoolsSfx('stamp', true), false);
  } finally {
    g.window = origWin;
  }
});
