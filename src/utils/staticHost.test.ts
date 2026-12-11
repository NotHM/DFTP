import test from 'node:test';
import assert from 'node:assert/strict';
import crawledDirectoryRaw from '../data/crawledStateDirectory.json';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import bundledManifestRaw from '../data/ttsManifest.json';
import type { CityPolicyCache, StateDirectoryResponse, TtsManifest } from '../types';
import {
  isKnownStaticHost,
  mapUsZipToStateCode,
  markBackendApiUnavailable,
  resetBackendApiAvailabilityForTests,
  searchBundledLegalDirectory,
  shouldSkipBackendApi,
} from './staticHost';
import {
  inferAudioMimeType,
  inspectStaticTtsCacheState,
  isValidAudioBuffer,
} from './naturalTts';

const STATE_DIR = crawledDirectoryRaw as unknown as StateDirectoryResponse;
const CITY_CACHE = crawledCityPoliciesRaw as unknown as CityPolicyCache;

test('isKnownStaticHost detects GitHub Pages and static origins without affecting localhost', () => {
  const g = globalThis as Record<string, unknown>;
  const origWin = g.window;
  try {
    resetBackendApiAvailabilityForTests();
    g.window = { location: { hostname: 'nothm.github.io', protocol: 'https:' } };
    assert.equal(isKnownStaticHost(), true);
    assert.equal(shouldSkipBackendApi(), true);

    g.window = { location: { hostname: 'localhost', protocol: 'http:' } };
    assert.equal(isKnownStaticHost(), false);
    markBackendApiUnavailable();
    assert.equal(
      shouldSkipBackendApi(),
      false,
      'Localhost should stay eligible for /api/* dev & E2E endpoints'
    );

    g.window = { location: { hostname: 'custom-static.example.org', protocol: 'https:' } };
    assert.equal(isKnownStaticHost(), false);
    assert.equal(shouldSkipBackendApi(), false);
    markBackendApiUnavailable();
    assert.equal(shouldSkipBackendApi(), true);
  } finally {
    resetBackendApiAvailabilityForTests();
    g.window = origWin;
  }
});

test('mapUsZipToStateCode and searchBundledLegalDirectory return state listings for ZIP, city, and category', async () => {
  assert.equal(mapUsZipToStateCode('85281'), 'AZ');
  assert.equal(mapUsZipToStateCode('78701'), 'TX');
  assert.equal(mapUsZipToStateCode('10001'), 'NY');
  assert.equal(mapUsZipToStateCode('90012'), 'CA');

  const azZip = await searchBundledLegalDirectory({
    location: '85281',
    category: 'public_defender',
    query: '',
    isOnline: false,
    fallbackStateCode: 'CA',
    stateDirectory: STATE_DIR,
    cityPolicies: CITY_CACHE,
    freeDirectories: [],
  });
  assert.equal(azZip.resolvedStateCode, 'AZ');
  assert.ok(azZip.results.length >= 2, 'Expected bundled Arizona public defender / legal aid entries');
  assert.ok(azZip.results.some((r) => /Arizona/i.test(`${r.name} ${r.address}`)));

  const imm = await searchBundledLegalDirectory({
    location: 'Phoenix, AZ',
    category: 'immigration',
    query: '',
    isOnline: false,
    fallbackStateCode: 'AZ',
    stateDirectory: STATE_DIR,
    cityPolicies: CITY_CACHE,
    freeDirectories: [],
  });
  assert.equal(imm.resolvedStateCode, 'AZ');
  assert.ok(imm.results.some((r) => /EOIR|ImmigrationLawHelp/i.test(r.name)));
});

test('inferAudioMimeType handles GitHub Pages audio/mp3 and octet-stream headers with fallback path', () => {
  const id3Mp3 = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 1, 2, 3, 4]);
  assert.equal(inferAudioMimeType('audio/mp3'), 'audio/mpeg');
  assert.equal(inferAudioMimeType('audio/x-mp3'), 'audio/mpeg');
  assert.equal(inferAudioMimeType('application/octet-stream', 'tts-cache/clip.mp3'), 'audio/mpeg');
  assert.equal(isValidAudioBuffer(id3Mp3, inferAudioMimeType('audio/mp3')), true);
  assert.equal(
    isValidAudioBuffer(id3Mp3, inferAudioMimeType('application/octet-stream', 'tts-cache/clip.mp3')),
    true
  );
});

test('inspectStaticTtsCacheState recognizes Workbox precached MP3s with __WB_REVISION__ query strings', async () => {
  const g = globalThis as Record<string, unknown>;
  const origCaches = g.caches;
  const origNav = g.navigator;
  const manifest = bundledManifestRaw as unknown as TtsManifest;
  const entries = Object.values(manifest.entries);

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: true },
    });
    g.caches = {
      async keys() {
        return ['workbox-precache-v2-https://nothm.github.io/DFTP/'];
      },
      async open() {
        return {
          async keys() {
            return entries.map(
              (e) =>
                ({
                  url: `https://nothm.github.io/DFTP/${e.file}?__WB_REVISION__=abc123def456`,
                }) as Request
            );
          },
        };
      },
    };

    const snap = await inspectStaticTtsCacheState();
    assert.equal(snap.cachedCount, entries.length);
    assert.equal(snap.totalCount, entries.length);
    assert.equal(snap.status, 'ready');
  } finally {
    g.caches = origCaches;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
  }
});
