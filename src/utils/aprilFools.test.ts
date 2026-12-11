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

test('INITIAL_BOONDOGGLES covers Phoenix, Mesa, Tempe & Chandler and totals $65,000,000', () => {
  const total = INITIAL_BOONDOGGLES.reduce((sum, item) => sum + item.cost, 0);
  assert.equal(INITIAL_BOONDOGGLES.length, 6);
  assert.equal(total, 65_000_000);
  const cities = new Set(INITIAL_BOONDOGGLES.map((item) => item.city));
  assert.ok(cities.has('Phoenix'));
  assert.ok(cities.has('Mesa'));
  assert.ok(cities.has('Tempe'));
  assert.ok(cities.has('Chandler'));
  assert.ok(NEWS_TICKER_HEADLINES.length >= 8);
  assert.equal(PRESS_TRANSLATIONS.length, 4);
  assert.equal(WHEEL_OUTCOMES.length, 8);
  assert.equal(SOUNDBOARD_ITEMS.length, 5);
});

test('getMilestoneTier and computeCommunityYield scale East Valley community reinvestment', () => {
  assert.equal(getMilestoneTier(0).label, 'Unexamined Ledger');
  assert.equal(getMilestoneTier(24).label, 'East Valley Watchdog');
  assert.equal(getMilestoneTier(50).label, 'Maricopa Budget Hawk');
  assert.equal(getMilestoneTier(100).label, 'FULL EAST VALLEY ACCOUNTABILITY');

  const y0 = computeCommunityYield(0);
  assert.equal(y0.coolingCenters, 0);

  const y65m = computeCommunityYield(65_000_000);
  assert.equal(y65m.coolingCenters, Math.floor(65_000_000 / 150_000));
  assert.equal(y65m.valleyTeachers, 1_000);
  assert.equal(y65m.crisisTeams, 260);
  assert.equal(y65m.librarySeasons, Math.floor(65_000_000 / 12_000));
});

test('formatReceiptText generates crisp offline East Valley audit receipt with zero April 1 copy', () => {
  const yieldSummary = computeCommunityYield(32_500_000);
  const receipt = formatReceiptText({
    alias: 'Mesa Taxpayer',
    savedDollars: 32_500_000,
    totalBudget: 65_000_000,
    unFundedCount: 3,
    yieldSummary,
    customItemsAdded: 1,
  });

  assert.match(receipt, /EAST VALLEY CONDUCT & EXPENSE HQ/);
  assert.match(receipt, /PHOENIX · MESA · TEMPE · CHANDLER/);
  assert.match(receipt, /MESA TAXPAYER/);
  assert.match(receipt, /\$32,500,000/);
  assert.match(receipt, /50%/);
  assert.match(receipt, /Maricopa Budget Hawk/);
  assert.doesNotMatch(receipt, /APRIL 1/i);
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
