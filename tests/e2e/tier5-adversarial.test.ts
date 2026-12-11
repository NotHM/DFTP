import './_helpers/domEnv';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { act } from 'react';
import test, { describe } from 'node:test';
import {
  FakeEvent,
  FakeMouseEvent,
  getEnvState,
  getFakeDocument,
} from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  findByTestId,
  mountApp,
  setCheckbox,
  setInputValue,
  setSelectValue,
} from './_helpers/renderHarness';
import { PROHIBITED_BOUNDARY_PATTERNS, REPO_ROOT } from './_helpers/serverAndDist';
import bundledManifest from '../../src/data/ttsManifest.json';
import { resetDocumentsDbCacheForTests } from '../../src/utils/documentStorage';
import {
  loadPersistedEvidenceClips,
  resetEvidenceDbCacheForTests,
} from '../../src/utils/evidenceStorage';
import { getTtsTraceHistory } from '../../src/utils/naturalTts';

describe('Tier 5 Adversarial Regression Suite', () => {
  test('T5-1: LawsSection GPS detection and Incident Log location input never lock out law-city-select', async () => {
    const app = await mountApp({
      search: '?tab=laws_rights',
      geolocationCoords: { latitude: 33.4255, longitude: -111.94 }, // Tempe, AZ
    });
    try {
      await click(app.findByTestId('laws-detect-gps-btn'));
      await app.flushAsync(40);
      assert.equal(app.findByTestId('law-city-select')?.value, 'az_tempe');

      await setSelectValue(app.findByTestId('law-city-select'), 'ca_sacramento');
      assert.equal(app.findByTestId('law-city-select')?.value, 'ca_sacramento');
      assert.match(
        app.findByTestId('active-city-policy-banner')?.textContent || '',
        /Sacramento,\s*California/i
      );

      const incidentLocationInput = app.rootEl.querySelector('#incident-location');
      assert.ok(incidentLocationInput, 'Expected #incident-location input');
      await setInputValue(incidentLocationInput, 'Phoenix & Mill Ave');
      assert.equal(
        app.findByTestId('law-city-select')?.value,
        'ca_sacramento',
        'Typing in Incident Log location must not override selectedCityKey'
      );
      assert.match(
        app.findByTestId('active-city-policy-banner')?.textContent || '',
        /Sacramento,\s*California/i
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-4: LeftMenuDrawer deduplicates overlapping Workbox precache and dftp-tts-audio-v3 entries', async () => {
    const g = globalThis as Record<string, unknown>;
    const origCaches = g.caches;
    const manifestEntries = Object.values(
      (bundledManifest as unknown as { entries: Record<string, { file: string }> }).entries
    );
    const workboxUrls = manifestEntries.map(
      (e) => `https://localhost:5173/${e.file}?__WB_REVISION__=abc123`
    );
    const runtimeUrls = manifestEntries
      .slice(0, 10)
      .map((e) => `https://localhost:5173/${e.file}`);

    g.caches = {
      async keys() {
        return ['workbox-precache-v2', 'dftp-tts-audio-v3'];
      },
      async open(name: string) {
        const urls = name === 'workbox-precache-v2' ? workboxUrls : runtimeUrls;
        return {
          async keys() {
            return urls.map((url) => ({ url }));
          },
          async match() {
            return undefined;
          },
          async put() {},
          async delete() {
            return false;
          },
        };
      },
      async delete() {
        return false;
      },
    };

    const app = await mountApp({ online: false });
    try {
      await click(app.findByTestId('left-menu-toggle'));
      await app.flushAsync(40);
      const drawerText = app.rootEl.querySelector('#dftp-left-drawer')?.textContent || '';
      const expectedTotal = manifestEntries.length;
      assert.match(
        drawerText,
        new RegExp(`Cached Audio \\(${expectedTotal}/${expectedTotal}\\)`),
        `Expected deduplicated count ${expectedTotal}/${expectedTotal}, got: ${drawerText}`
      );
    } finally {
      g.caches = origCaches;
      await app.unmount();
    }
  });

  test('T5-5: useCourtCamera revokes evicted object URLs when >8 clips are recorded', async () => {
    const app = await mountApp();
    try {
      for (let i = 0; i < 9; i++) {
        await click(app.findByTestId('court-camera-btn'));
        await app.flush();
        const stopBtn = findButtonByText(app.rootEl, /Stop & Save Clip/i);
        assert.ok(stopBtn, `Expected Stop & Save Clip button on recording ${i + 1}`);
        await click(stopBtn);
        await app.flushAsync(40);
      }

      const state = getEnvState();
      const savedSection = app.findByTestId('saved-evidence-clips');
      assert.ok(savedSection, 'Expected saved-evidence-clips section');
      const renderedCards = savedSection.querySelectorAll('button[aria-label^="Delete "]');
      assert.equal(renderedCards.length, 8, 'Saved evidence clips list must be capped at 8');
      assert.ok(
        state.revokedObjectUrls.length >= 9,
        `Expected >= 9 revoked object URLs (8 latestEvidence previews + >=1 evicted saved clip), got ${state.revokedObjectUrls.length}`
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-6: HelpSection preserves user-searched location when jumped from Urgent Alert', async () => {
    const app = await mountApp({ search: '?tab=help', online: true });
    try {
      await app.flushAsync(40);
      const locInput = app.rootEl.querySelector('#help-location-input');
      assert.ok(locInput, 'Expected #help-location-input');
      await setInputValue(locInput, 'Austin, TX');
      await click(findButtonByText(app.rootEl, /^Search$/i));
      await app.flushAsync(40);

      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      const modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected Urgent Alert FullscreenModal');
      await click(findButtonByText(modal, /More Free Defenders & Legal Aid/i));
      await click(findButtonByText(modal, /Search Local Lawyers & Defenders/i));
      await app.flushAsync(40);

      assert.equal(app.rootEl.querySelector('#help-location-input')?.value, 'Austin, TX');
      const searchCalls = getEnvState().fetchCalls.filter((c) =>
        c.url.startsWith('/api/lawyers/search')
      );
      const lastCall = searchCalls[searchCalls.length - 1];
      assert.ok(lastCall, 'Expected /api/lawyers/search call after jumping from Urgent Alert');
      assert.match(lastCall.url, /location=Austin%2C\+TX|location=Austin%2C%20TX/);
      assert.match(lastCall.url, /category=public_defender/);
    } finally {
      await app.unmount();
    }
  });

  test('T5-7: DocumentsSection & SettingsSection style alerts conditionally for High Contrast', async () => {
    const docsApp = await mountApp({
      search: '?tab=documents',
      storage: { dftp_prefs_v2: JSON.stringify({ highContrast: true }) },
    });
    try {
      await click(docsApp.findByTestId('doc-store-submit-btn'));
      const docsAlert = docsApp.rootEl.querySelector('[role="alert"]');
      assert.ok(docsAlert, 'Expected DocumentsSection formError [role="alert"]');
      assert.doesNotMatch(docsAlert.className, /\bbg-red-50\b/);
      assert.match(docsAlert.className, /\bbg-black\b/);
      assert.match(docsAlert.className, /\btext-yellow-300\b/);
    } finally {
      await docsApp.unmount();
    }

    const settingsApp = await mountApp({
      search: '?tab=settings',
      storage: { dftp_prefs_v2: JSON.stringify({ highContrast: true }) },
    });
    try {
      await setInputValue(settingsApp.rootEl.querySelector('#prof-label'), '   ');
      await click(findButtonByText(settingsApp.rootEl, /Save Active Profile/i));
      const settingsAlert = settingsApp.rootEl.querySelector('[role="alert"]');
      assert.ok(settingsAlert, 'Expected SettingsSection labelError [role="alert"]');
      assert.doesNotMatch(settingsAlert.className, /\bbg-red-50\b/);
      assert.match(settingsAlert.className, /\bbg-black\b/);
      assert.match(settingsAlert.className, /\btext-yellow-300\b/);
    } finally {
      await settingsApp.unmount();
    }
  });

  test('T5-8a: FullscreenModal Touch Lock moves focus to touch-unlock-pill and unlocks reliably after pointer abort', async () => {
    const app = await mountApp();
    try {
      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      const modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected FullscreenModal');

      await click(findByTestId(modal, 'touch-lock-btn'));
      const unlockPill = findByTestId(modal, 'touch-unlock-pill');
      assert.ok(unlockPill, 'Expected touch-unlock-pill after locking');
      assert.equal(
        getFakeDocument().activeElement,
        unlockPill,
        'Focus must move to touch-unlock-pill when Touch Lock engages'
      );

      // Simulate pointerdown followed by pointercancel/pointerleave abort without click
      await act(async () => {
        unlockPill.dispatchEvent(new FakeEvent('pointerdown', { bubbles: true }));
        unlockPill.dispatchEvent(new FakeEvent('pointercancel', { bubbles: true }));
        await Promise.resolve();
      });

      // Subsequent keyboard/click activation must NOT be swallowed
      await click(unlockPill);
      assert.equal(findByTestId(modal, 'touch-unlock-pill'), null, 'Touch Lock must unlock cleanly');
      const relockBtn = findByTestId(modal, 'touch-lock-btn');
      assert.ok(relockBtn, 'Expected touch-lock-btn restored after unlock');
      assert.equal(
        getFakeDocument().activeElement,
        relockBtn,
        'Focus must return to touch-lock-btn after unlocking'
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-8b: Single-law Quote Builder Show Full Screen -> Speak hits pre-cached MP3 in ttsManifest.json', async () => {
    const app = await mountApp({
      search: '?tab=laws_rights',
      storage: { dftp_selected_city_v1: 'az_phoenix' },
    });
    try {
      const firstLawCheckbox = app.rootEl.querySelector('article input[type="checkbox"]');
      assert.ok(firstLawCheckbox, 'Expected first law checkbox');
      await setCheckbox(firstLawCheckbox, true);
      assert.equal(app.findByTestId('selected-law-count')?.textContent, '1');

      const builderShowBtn = findButtonByText(app.rootEl, /^Show Full Screen$/i);
      await click(builderShowBtn);

      const modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected FullscreenModal for single-law Quote Builder');
      const speakBtn = modal.querySelector('button[aria-label^="Speak aloud"]');
      assert.ok(speakBtn, 'Expected Speak button in FullscreenModal');
      await click(speakBtn);
      await app.flushAsync(40);

      const state = getEnvState();
      const ttsMp3Fetches = state.fetchCalls.filter((c) => /\/tts-cache\/tts_.*\.mp3$/i.test(c.url));
      assert.ok(
        ttsMp3Fetches.length >= 1,
        `Expected single-law Quote Builder Speak to fetch pre-cached .mp3 from ttsManifest.json, fetchCalls=${JSON.stringify(state.fetchCalls.map((c) => c.url))}`
      );
      assert.ok(state.audioPlayCount >= 1, 'Expected pre-cached MP3 audio playback');
      assert.equal(
        state.spokenUtterances.length,
        0,
        'Single-law Quote Builder Speak should not fall back to speechSynthesis when MP3 is cached'
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-9: scripts/verify-boundary.mjs stays synchronized with all 25 prohibited R3 patterns and scans full content', () => {
    const scriptPath = path.join(REPO_ROOT, 'scripts/verify-boundary.mjs');
    const scriptSrc = fs.readFileSync(scriptPath, 'utf8');

    for (const pattern of PROHIBITED_BOUNDARY_PATTERNS) {
      assert.ok(
        scriptSrc.includes(pattern.regex.source),
        `scripts/verify-boundary.mjs is missing R3 pattern "${pattern.label}" (${pattern.regex.source})`
      );
    }
    assert.match(scriptSrc, /regex\.exec\(content\)/, 'verify-boundary.mjs should scan full file content');
  });

  test('T5-10: Offline English Speak of uncached custom/PII phrase short-circuits Tier 4 directly to Tier 5 speechSynthesis', async () => {
    const app = await mountApp({
      search: '?tab=settings',
      online: false,
      storage: {
        dftp_profiles_v2: JSON.stringify([
          {
            id: 'pii-offline-test',
            label: 'Offline PII Profile',
            mode: 'rights_silence',
            name: 'Jordan Offline',
            attorney: 'Legal Aid (480) 555-0199',
            methods: ['I am exercising my 5th Amendment right to remain silent.'],
            contactName: 'Sam',
            contactPhone: '480-555-0100',
            notes: 'Diabetic emergency card',
          },
        ]),
        dftp_active_profile_v2: 'pii-offline-test',
      },
    });
    try {
      await click(findButtonByText(app.rootEl, /Preview Full-Screen Card/i));
      await app.flushAsync(20);
      const modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected Personal Card FullscreenModal');
      const fetchesBeforeSpeak = getEnvState().fetchCalls.length;
      const speakBtn = modal.querySelector('button[aria-label^="Speak aloud"]');
      await click(speakBtn);
      await app.flushAsync(50);

      const state = getEnvState();
      const speakFetches = state.fetchCalls.slice(fetchesBeforeSpeak);
      assert.equal(speakFetches.length, 0, 'Offline uncached PII Speak must make 0 network fetches');
      assert.ok(state.spokenUtterances.length >= 1, 'Expected Tier 5 speechSynthesis fallback');

      const traces = getTtsTraceHistory();
      assert.equal(
        traces[0]?.stage,
        'system_voice_fallback',
        `Expected latest trace stage to be system_voice_fallback, got ${traces[0]?.stage}`
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-11: Rapid back-to-back Clear clicks on Documents never resurrect deleted docs in UI or IndexedDB', async () => {
    const doc1 = {
      id: 'doc-1',
      type: 'insurance',
      label: 'Doc One',
      docNumber: 'POL-1001',
      issuer: 'AZ',
      expiresAt: '12/2028',
      notes: '',
      createdAtIso: '2026-11-28T10:00:00.000Z',
    };
    const doc2 = {
      id: 'doc-2',
      type: 'registration',
      label: 'Doc Two',
      docNumber: 'REG-2002',
      issuer: 'AZ',
      expiresAt: '12/2028',
      notes: '',
      createdAtIso: '2026-11-28T11:00:00.000Z',
    };

    const g = globalThis as Record<string, unknown>;
    resetDocumentsDbCacheForTests();
    const app = await mountApp({
      search: '?tab=documents',
      storage: {
        dftp_documents_vault_v1: JSON.stringify([doc1, doc2]),
      },
    });

    try {
      await app.flushAsync(40);
      assert.ok(app.findByTestId('clear-doc-btn-doc-1'), 'Expected doc-1 clear button');
      assert.ok(app.findByTestId('clear-doc-btn-doc-2'), 'Expected doc-2 clear button');

      // Wrap IndexedDB db.transaction in place (via cached/new open) so readwrite commits take 15ms
      const idb = g.indexedDB as IDBFactory;
      const origOpen = idb.open.bind(idb);
      idb.open = ((name: string, version?: number) => {
        const req = origOpen(name, version);
        const origSetOnSuccess = Object.getOwnPropertyDescriptor(req, 'onsuccess');
        void origSetOnSuccess;
        const wrapped: Record<string, unknown> = {
          get result() {
            const db = req.result;
            return {
              ...db,
              transaction(storeNames: string | string[], mode?: IDBTransactionMode) {
                const tx = db.transaction(storeNames, mode);
                if (mode !== 'readwrite') return tx;
                return {
                  ...tx,
                  set oncomplete(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                    tx.oncomplete = fn ? (ev: Event) => setTimeout(() => fn.call(tx, ev), 15) : null;
                  },
                  get oncomplete() {
                    return tx.oncomplete;
                  },
                  set onerror(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                    tx.onerror = fn;
                  },
                  get onerror() {
                    return tx.onerror;
                  },
                  objectStore: (sName: string) => tx.objectStore(sName),
                };
              },
            };
          },
          get error() {
            return req.error;
          },
          set onupgradeneeded(fn: ((e: unknown) => void) | null) {
            req.onupgradeneeded = fn as typeof req.onupgradeneeded;
          },
          set onsuccess(fn: ((e: unknown) => void) | null) {
            req.onsuccess = fn ? () => fn({ target: wrapped }) : null;
          },
          set onerror(fn: ((e: unknown) => void) | null) {
            req.onerror = fn as typeof req.onerror;
          },
        };
        return wrapped as unknown as IDBOpenDBRequest;
      }) as IDBFactory['open'];
      resetDocumentsDbCacheForTests();

      // Click clear-doc-btn-doc-1 and clear-doc-btn-doc-2 back-to-back without awaiting IDB commit
      const btn1 = app.findByTestId('clear-doc-btn-doc-1');
      const btn2 = app.findByTestId('clear-doc-btn-doc-2');
      await act(async () => {
        btn1?.click();
        btn2?.click();
        await Promise.resolve();
      });

      // Drain delayed IDB commits and React state updates
      await app.flushAsync(120);

      assert.equal(app.findByTestId('clear-doc-btn-doc-1'), null, 'doc-1 must stay deleted in UI');
      assert.equal(app.findByTestId('clear-doc-btn-doc-2'), null, 'doc-2 must stay deleted in UI');
      assert.ok(app.findByTestId('documents-empty-state'), 'Expected empty state after deleting both docs');
      const idbStore = getEnvState().indexedDbData.get('dftp_documents_db_v1')?.get('documents');
      assert.equal(idbStore?.size || 0, 0, 'Neither doc-1 nor doc-2 may remain in IndexedDB');
    } finally {
      resetDocumentsDbCacheForTests();
      await app.unmount();
    }
  });

  test('T5-12: FullscreenModal Touch Lock rejects quick pointer taps across macrotasks and unlocks only on keyboard detail=0', async () => {
    const app = await mountApp();
    try {
      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      const modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected FullscreenModal');

      await click(findByTestId(modal, 'touch-lock-btn'));
      const unlockPill = findByTestId(modal, 'touch-unlock-pill');
      assert.ok(unlockPill, 'Expected touch-unlock-pill');

      // Quick pointer tap (pointerdown -> pointerup), then cross a 10ms macrotask boundary before pointer click (detail: 1)
      await act(async () => {
        unlockPill.dispatchEvent(new FakeEvent('pointerdown', { bubbles: true }));
        unlockPill.dispatchEvent(new FakeEvent('pointerup', { bubbles: true }));
        await Promise.resolve();
      });
      await app.flushAsync(10);
      await act(async () => {
        unlockPill.dispatchEvent(
          new FakeMouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
        );
        await Promise.resolve();
      });

      assert.ok(
        findByTestId(modal, 'touch-unlock-pill'),
        'Quick pointer tap (detail=1) across macrotasks must NOT unlock Touch Lock'
      );

      // Keyboard activation (detail: 0) unlocks cleanly
      await act(async () => {
        unlockPill.dispatchEvent(
          new FakeMouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
        );
        await Promise.resolve();
      });
      assert.equal(
        findByTestId(modal, 'touch-unlock-pill'),
        null,
        'Keyboard activation (detail=0) must unlock Touch Lock'
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-13: Repeated Urgent Alert -> Search Local Lawyers & Defenders always re-selects Public Defenders', async () => {
    const app = await mountApp({ online: true });
    try {
      // First Urgent Alert jump
      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      let modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected first Urgent Alert modal');
      await click(findButtonByText(modal, /More Free Defenders & Legal Aid/i));
      await click(findButtonByText(modal, /Search Local Lawyers & Defenders/i));
      await app.flushAsync(40);

      const pdTabFirst = findButtonByText(app.rootEl, /^Public Defenders$/i);
      assert.equal(pdTabFirst?.getAttribute('aria-selected'), 'true');

      // Switch manually to "All Lawyers"
      const allTab = findButtonByText(app.rootEl, /^All Lawyers$/i);
      await click(allTab);
      await app.flushAsync(40);
      assert.equal(allTab?.getAttribute('aria-selected'), 'true');
      assert.equal(
        findButtonByText(app.rootEl, /^Public Defenders$/i)?.getAttribute('aria-selected'),
        'false'
      );

      // Second Urgent Alert jump must restore Public Defenders & trigger search
      const fetchesBefore = getEnvState().fetchCalls.length;
      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      modal = app.getDialogs()[0];
      assert.ok(modal, 'Expected second Urgent Alert modal');
      await click(findButtonByText(modal, /More Free Defenders & Legal Aid/i));
      await click(findButtonByText(modal, /Search Local Lawyers & Defenders/i));
      await app.flushAsync(40);

      assert.equal(
        findButtonByText(app.rootEl, /^Public Defenders$/i)?.getAttribute('aria-selected'),
        'true',
        'Second Urgent Alert jump must re-select Public Defenders tab'
      );
      const newSearchCalls = getEnvState()
        .fetchCalls.slice(fetchesBefore)
        .filter((c) => c.url.startsWith('/api/lawyers/search'));
      assert.ok(
        newSearchCalls.some((c) => c.url.includes('category=public_defender')),
        'Second Urgent Alert jump must trigger /api/lawyers/search with category=public_defender'
      );
    } finally {
      await app.unmount();
    }
  });

  test('T5-15: LeftMenuDrawer ignores extra non-manifest runtime audio keys and 1-law Quote Builder Speak hits cached MP3', async () => {
    const g = globalThis as Record<string, unknown>;
    const origCaches = g.caches;
    const manifestEntries = Object.values(
      (bundledManifest as unknown as { entries: Record<string, { file: string }> }).entries
    );
    const workboxUrls = manifestEntries.map(
      (e) => `https://localhost:5173/${e.file}?__WB_REVISION__=abc123`
    );
    const runtimeUrls = [
      ...manifestEntries.slice(0, 10).map((e) => `https://localhost:5173/${e.file}`),
      'https://localhost:5173/tts-cache/tts_extra_runtime_1.mp3',
      'https://localhost:5173/tts-cache/tts_extra_runtime_2.mp3',
    ];

    g.caches = {
      async keys() {
        return ['workbox-precache-v2', 'dftp-tts-audio-v3'];
      },
      async open(name: string) {
        const urls = name === 'workbox-precache-v2' ? workboxUrls : runtimeUrls;
        return {
          async keys() {
            return urls.map((url) => ({ url }));
          },
          async match() {
            return undefined;
          },
          async put() {},
          async delete() {
            return false;
          },
        };
      },
      async delete() {
        return false;
      },
    };

    const drawerApp = await mountApp({ online: false });
    try {
      await click(drawerApp.findByTestId('left-menu-toggle'));
      await drawerApp.flushAsync(40);
      const drawerText = drawerApp.rootEl.querySelector('#dftp-left-drawer')?.textContent || '';
      const expectedTotal = manifestEntries.length;
      assert.match(
        drawerText,
        new RegExp(`Cached Audio \\(${expectedTotal}/${expectedTotal}\\)`),
        `Expected count capped to manifest entries (${expectedTotal}/${expectedTotal}), got: ${drawerText}`
      );
    } finally {
      g.caches = origCaches;
      await drawerApp.unmount();
    }

    const lawsApp = await mountApp({
      search: '?tab=laws_rights',
      storage: { dftp_selected_city_v1: 'az_phoenix' },
    });
    try {
      const firstLawCheckbox = lawsApp.rootEl.querySelector('article input[type="checkbox"]');
      assert.ok(firstLawCheckbox, 'Expected first law checkbox');
      await setCheckbox(firstLawCheckbox, true);
      assert.equal(lawsApp.findByTestId('selected-law-count')?.textContent, '1');

      const speakBtn = findButtonByText(lawsApp.rootEl, /^Speak$/i);
      assert.ok(speakBtn, 'Expected Quote Builder Speak button');
      await click(speakBtn);
      await lawsApp.flushAsync(40);

      const state = getEnvState();
      const ttsMp3Fetches = state.fetchCalls.filter((c) => /\/tts-cache\/tts_.*\.mp3$/i.test(c.url));
      assert.ok(
        ttsMp3Fetches.length >= 1,
        `Expected 1-law Quote Builder direct Speak to fetch pre-cached .mp3, got ${JSON.stringify(state.fetchCalls.map((c) => c.url))}`
      );
      assert.ok(state.audioPlayCount >= 1, 'Expected pre-cached MP3 audio playback');
      assert.equal(
        state.spokenUtterances.length,
        0,
        '1-law Quote Builder direct Speak should not fall back to speechSynthesis when MP3 is cached'
      );
    } finally {
      await lawsApp.unmount();
    }
  });

  test('T5-16b: Stop & Save Clip followed immediately by Clear All Clips never resurrects clip in UI or IndexedDB', async () => {
    const g = globalThis as Record<string, unknown>;
    resetEvidenceDbCacheForTests();
    const app = await mountApp();

    try {
      // Record & save Clip 1 normally so Clear All Clips is visible as soon as Clip 2 stops
      await click(app.findByTestId('court-camera-btn'));
      await app.flush();
      const stopBtn1 = findButtonByText(app.rootEl, /Stop & Save Clip/i);
      assert.ok(stopBtn1, 'Expected Stop & Save Clip button for Clip 1');
      await click(stopBtn1);
      await app.flushAsync(40);

      assert.ok(app.findByTestId('saved-evidence-clips'), 'Expected saved-evidence-clips after Clip 1');
      assert.ok(findButtonByText(app.rootEl, /Clear All Clips/i), 'Expected Clear All Clips button');

      // Wrap IndexedDB readwrite tx.oncomplete with a 40ms commit delay
      const idb = g.indexedDB as IDBFactory;
      const origOpen = idb.open.bind(idb);
      idb.open = ((name: string, version?: number) => {
        const req = origOpen(name, version);
        const wrapped: Record<string, unknown> = {
          get result() {
            const db = req.result;
            return {
              ...db,
              transaction(storeNames: string | string[], mode?: IDBTransactionMode) {
                const tx = db.transaction(storeNames, mode);
                if (mode !== 'readwrite') return tx;
                return {
                  ...tx,
                  set oncomplete(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                    tx.oncomplete = fn ? (ev: Event) => setTimeout(() => fn.call(tx, ev), 40) : null;
                  },
                  get oncomplete() {
                    return tx.oncomplete;
                  },
                  set onerror(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                    tx.onerror = fn;
                  },
                  get onerror() {
                    return tx.onerror;
                  },
                  set onabort(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                    tx.onabort = fn;
                  },
                  get onabort() {
                    return tx.onabort;
                  },
                  objectStore: (sName: string) => tx.objectStore(sName),
                };
              },
            };
          },
          get error() {
            return req.error;
          },
          set onupgradeneeded(fn: ((e: unknown) => void) | null) {
            req.onupgradeneeded = fn as typeof req.onupgradeneeded;
          },
          set onsuccess(fn: ((e: unknown) => void) | null) {
            req.onsuccess = fn ? () => fn({ target: wrapped }) : null;
          },
          set onerror(fn: ((e: unknown) => void) | null) {
            req.onerror = fn as typeof req.onerror;
          },
        };
        return wrapped as unknown as IDBOpenDBRequest;
      }) as IDBFactory['open'];
      resetEvidenceDbCacheForTests();

      // Record & tap Stop & Save Clip for Clip 2
      await click(app.findByTestId('court-camera-btn'));
      await app.flush();
      const stopBtn2 = findButtonByText(app.rootEl, /Stop & Save Clip/i);
      assert.ok(stopBtn2, 'Expected Stop & Save Clip button for Clip 2');
      await click(stopBtn2);
      // Let onstop finish SHA-256 & setIsRecording(false) and initiate Clip 2's 40ms IDB write
      await app.flushAsync(5);

      // Immediately tap Clear All Clips while Clip 2's IDB write is still in flight
      const clearAllBtn = findButtonByText(app.rootEl, /Clear All Clips/i);
      assert.ok(clearAllBtn, 'Expected Clear All Clips button immediately after Stop & Save Clip');
      await click(clearAllBtn);

      // Drain all delayed IDB commits and React updates
      await app.flushAsync(150);

      assert.equal(
        app.findByTestId('saved-evidence-clips'),
        null,
        'saved-evidence-clips must render 0 clips in UI after Clear All Clips'
      );
      const persisted = await loadPersistedEvidenceClips();
      assert.equal(persisted.length, 0, 'loadPersistedEvidenceClips() must return []');
    } finally {
      resetEvidenceDbCacheForTests();
      await app.unmount();
    }
  });
});
