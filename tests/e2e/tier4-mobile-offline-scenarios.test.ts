import './_helpers/domEnv';
import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import {
  type FakeNode,
  getBeforeUnloadListeners,
  getEnvState,
  getFakeDocument,
  stepAnimationFrames,
} from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  findByTestId,
  getKeyMobileActionButtons,
  hasAdequateTouchHeightClass,
  isSub40pxTapTargetButton,
  mountApp,
  pressKey,
  setCheckbox,
  setInputValue,
  setRadio,
  setSelectValue,
} from './_helpers/renderHarness';
import { inspectDist, scanBoundaryTargets, startEphemeralExpressServer } from './_helpers/serverAndDist';

// =============================================================================
// S1: Nighttime Arizona Traffic Stop (az_phoenix / az_tempe, High Contrast, Mobile)
// =============================================================================
describe('S1: Nighttime Arizona Traffic Stop', () => {
  test('S1.1 [BASELINE] High Contrast dark mode, car scenario, Tempe non-emergency dispatch, and Court Camera', async () => {
    const app = await mountApp({
      search: '?mode=serious',
      storage: { dftp_selected_city_v1: 'az_tempe' },
    });
    try {
      await click(app.findByTestId('left-menu-toggle'));
      await click(app.findByTestId('drawer-contrast-btn'));
      await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));
      assert.ok(getFakeDocument().documentElement.classList.contains('dark'));

      await click(app.findByTestId('questioning-scenario-car'));
      assert.match(app.textContent(), /TRAFFIC STOP: HANDS ON WHEEL/i);

      await click(app.findByTestId('court-camera-btn'));
      await app.flush();
      assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');

      await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
      const modal = app.getDialogs()[0];
      const nonEmerg = findByTestId(modal, 'non-emergency-call-btn')!;
      assert.match(nonEmerg.getAttribute('href') || '', /4803508311/);
      await pressKey('Escape');

      await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
      await app.flushAsync(50);
      assert.match(app.textContent(), /SHA-256: [0-9a-f]{64}/i);
    } finally {
      await app.unmount();
    }
  });

  test('S1.2 [M2] Physical license vs digital copy warning and AZ A.R.S. § 13-2412 Stop-and-Identify', async () => {
    const app = await mountApp({ search: '?mode=serious', storage: { dftp_selected_city_v1: 'az_phoenix' } });
    try {
      await click(app.findByTestId('questioning-scenario-car'));
      const carText = app.textContent();
      assert.match(
        carText,
        /physical.{0,30}(license|id)|digital.{0,30}not.{0,20}(replace|substitute|accepted)/i
      );
      await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
      assert.match(`${carText}\n${app.textContent()}`, /13-2412|stop[- ]and[- ]identify/i);
    } finally {
      await app.unmount();
    }
  });

  test('S1.3 [M3] Mobile UX: >=40px tap targets, visible Alert label, High Contrast form surfaces', async () => {
    const app = await mountApp({
      search: '?tab=settings',
      storage: { dftp_prefs_v2: JSON.stringify({ highContrast: true }) },
    });
    try {
      const alertBtn = app.rootEl.querySelector('button[aria-label="Alert"]')!;
      assert.equal(Boolean(alertBtn.querySelector('.hidden')), false);
      const undersized = app.rootEl
        .querySelectorAll('button')
        .filter((b) => isSub40pxTapTargetButton(b));
      assert.equal(
        undersized.length,
        0,
        `Found sub-40px button(s): ${undersized.map((b) => b.textContent.trim()).join(', ')}`
      );
      const keyButtons = getKeyMobileActionButtons(app.rootEl);
      assert.ok(keyButtons.length >= 3, 'Expected key mobile action buttons in Header/Nav');
      const missingMinHeight = keyButtons.filter((b) => !hasAdequateTouchHeightClass(b.className));
      assert.equal(
        missingMinHeight.length,
        0,
        `Key mobile action button(s) lack >=40px touch height class: ${missingMinHeight.map((b) => b.textContent.trim() || b.getAttribute('aria-label')).join(', ')}`
      );
      const whiteInputs = app.rootEl
        .querySelectorAll('input, select, textarea')
        .filter((el) => el.className.includes('bg-white') && el.className.includes('text-slate-900'));
      assert.equal(whiteInputs.length, 0);
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S2: 6 AM Doorstep Knock in Spanish (es) & Arabic (ar RTL)
// =============================================================================
describe('S2: 6 AM Doorstep Knock (Spanish & Arabic RTL)', () => {
  test('S2.1 [BASELINE] Bilingual Doorstep Red Card, Warrant Checker I-200 vs judicial, ar RTL & English TTS', async () => {
    const app = await mountApp({ search: '?tab=detained' });
    try {
      await click(app.findByTestId('left-menu-toggle'));
      await setSelectValue(app.rootEl.querySelector('#reading-lang-select'), 'ar');
      await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));
      assert.equal(app.rootEl.querySelector('main')?.getAttribute('dir'), 'rtl');

      const subTabs = app.rootEl.querySelectorAll('[role="tablist"] [role="tab"]');
      await click(findButtonByText(app.rootEl, /Doorstep|الأبواب|مذكرات/i) || subTabs[1] || null);
      assert.match(app.findByTestId('warrant-verdict')!.textContent, /يتعذر التحقق|تعذّر التحقق|UNABLE TO VERIFY|I-200|إداري/i);

      const readableBtn = app.findByTestId('warrant-inspect-yes');
      if (readableBtn) await click(readableBtn);
      const boxes = app.rootEl.querySelectorAll('input[type="checkbox"]');
      for (const b of boxes) await setCheckbox(b, true);
      assert.match(app.findByTestId('warrant-verdict')!.textContent, /قضائي|JUDICIAL/i);

      await click(findButtonByText(app.rootEl, /لا أوافق على دخولكم/));
      const modal = app.getDialogs()[0];
      assert.ok(modal.querySelector('[dir="rtl"]'));
      assert.ok(modal.querySelector('[dir="ltr"]'));
      await click(modal.querySelector('button[aria-label="Speak aloud in English"]'));
      await app.flushAsync(80);
      assert.ok(getEnvState().audioPlayCount >= 1 || getEnvState().spokenUtterances.length >= 1);
    } finally {
      await app.unmount();
    }
  });

  test('S2.2 [M2] Judicial arrest vs search warrant, unable-to-verify state, 1-tap CTA & Spanish UI coverage', async () => {
    const app = await mountApp({
      search: '?tab=detained',
      storage: { dftp_prefs_v2: JSON.stringify({ readingLang: 'es' }) },
    });
    try {
      const subTabs = app.rootEl.querySelectorAll('[role="tablist"] [role="tab"]');
      await click(findButtonByText(app.rootEl, /Doorstep|Puerta|Órdenes/i) || subTabs[1] || null);
      const text = app.textContent();
      assert.match(text, /arrest|search|payton|steagald|cateo|arresto|registro/i);
      assert.match(text, /unable to verify|no.*verific|sin verific/i);
      const verdict = app.findByTestId('warrant-verdict')!;
      const cta =
        app.findByTestId('warrant-verdict-display-btn') ||
        findButtonByText(verdict, /display|show|speak|mostrar|hablar|tarjeta/i);
      assert.ok(cta, 'Expected 1-tap Display/Speak Response CTA in Warrant Checker');
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S3: Legal Observer iPhone Portrait Recording
// =============================================================================
describe('S3: Legal Observer iPhone Portrait Recording', () => {
  test('S3.1 [BASELINE] Ally Observer mode records timestamped video and computes SHA-256', async () => {
    const app = await mountApp({
      storage: { dftp_active_profile_v2: 'prof-ally-default' },
      supportedMimeTypes: ['video/mp4'],
      videoWidth: 720,
      videoHeight: 1280,
    });
    try {
      await click(app.findByTestId('court-camera-btn'));
      await app.flush();
      assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');
      await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
      await app.flushAsync(50);
      assert.match(app.textContent(), /SHA-256: [0-9a-f]{64}/i);
    } finally {
      await app.unmount();
    }
  });

  test('S3.2 [M3] iOS video/mp4 (.mp4), portrait aspect, live lens audio continuity, Wake Lock, beforeunload, IndexedDB', async () => {
    const app = await mountApp({
      storage: { dftp_active_profile_v2: 'prof-ally-default' },
      supportedMimeTypes: ['video/mp4'],
      videoWidth: 720,
      videoHeight: 1280,
    });
    try {
      await click(app.findByTestId('court-camera-btn'));
      await app.flush();
      stepAnimationFrames(1);

      const drawCall = getEnvState().canvasCalls.find((c) => c.op === 'drawImage');
      assert.ok(drawCall);
      assert.equal(
        drawCall.args.length === 5 && drawCall.args[3] === 960 && drawCall.args[4] === 540,
        false,
        'Portrait iPhone stream must preserve portrait aspect ratio'
      );

      assert.ok(getEnvState().wakeLockRequests >= 1);
      assert.ok(getBeforeUnloadListeners().size >= 1);

      await setRadio(app.rootEl.querySelector('input[type="radio"][name="camera-facing"][value="user"]'));
      await app.flush();
      assert.equal(getEnvState().mediaTracks.filter((t) => t.kind === 'audio' && !t.stopped).length, 1);

      await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
      await app.flushAsync(40);
      assert.match(app.rootEl.querySelector('a[download]')?.getAttribute('download') || '', /\.mp4$/i);
      assert.ok(getEnvState().indexedDbOpens.length >= 1);
    } finally {
      await app.unmount();
    }
  });

  test('S3.3 [M2] De-escalated acc-1a-recording prompt wording on Questioning', async () => {
    const app = await mountApp({ storage: { dftp_active_profile_v2: 'prof-ally-default' } });
    try {
      assert.doesNotMatch(
        app.textContent(),
        /illegal threat of violence to arrest me or damage me or my property/i
      );
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S4: Custodial Waiver Pressure
// =============================================================================
describe('S4: Custodial Waiver Pressure', () => {
  test('S4.1 [BASELINE] Custody & Counsel, Edwards cutoff prompt, and No Waivers Red Card', async () => {
    const app = await mountApp({ search: '?tab=detained' });
    try {
      assert.match(app.textContent(), /Edwards v\. Arizona/i);
      assert.match(app.textContent(), /WILL NOT SIGN DOCUMENTS WITHOUT COUNSEL/i);
      await click(findButtonByText(app.rootEl, /I DO NOT WAIVE ANY RIGHTS/i));
      const modal = app.getDialogs()[0];
      assert.match(modal.textContent, /Moran v\. Burbine/i);
    } finally {
      await app.unmount();
    }
  });

  test('S4.2 [M3] Display-Only Touch-Lock mode and decluttered urgent-lawyer-bar in FullscreenModal', async () => {
    const app = await mountApp({ search: '?tab=detained' });
    try {
      await click(findButtonByText(app.rootEl, /I AM DETAINED\. I INVOKE SILENCE/i));
      const modal = app.getDialogs()[0];
      const bar = findByTestId(modal, 'urgent-lawyer-bar')!;
      const isInsideCollapsedDetails = (el: FakeNode, stopAt: FakeNode): boolean => {
        let cur = el.parentNode;
        while (cur && cur !== stopAt) {
          if (cur.tagName.toLowerCase() === 'details' && !cur.open && !cur.hasAttribute('open')) {
            return true;
          }
          cur = cur.parentNode;
        }
        return false;
      };
      const topControls = bar
        .querySelectorAll('a, button')
        .filter((el) => !isInsideCollapsedDetails(el, bar));
      assert.ok(
        topControls.length <= 4,
        `Expected simplified urgent-lawyer-bar (<=4 top-level visible actions), got ${topControls.length}`
      );

      const lockBtn = findButtonByText(modal, /lock|touch-lock/i);
      assert.ok(lockBtn, 'Expected Display-Only Touch-Lock button in FullscreenModal');
      await click(lockBtn);
      assert.match(modal.textContent, /unlock|locked/i);

      const lockedModal = app.getDialogs()[0];
      const flipBtn = lockedModal.querySelector('button[aria-label="Flip display 180 degrees"]');
      const initialFlip = flipBtn?.getAttribute('aria-pressed') || 'false';
      if (flipBtn) {
        await click(flipBtn);
        assert.equal(
          flipBtn.getAttribute('aria-pressed') || 'false',
          initialFlip,
          'Flip button must not toggle while Touch-Lock is active'
        );
      }
      const closeBtn =
        lockedModal.querySelector('button[aria-label="Close full-screen display"]') ||
        findButtonByText(lockedModal, /^Close$/i);
      if (closeBtn) {
        await click(closeBtn);
      }
      await pressKey('Escape');
      assert.equal(
        app.getDialogs().length,
        1,
        'Modal must stay open when Close or Escape is attempted while Touch-Lock is engaged'
      );

      const unlockBtn = findButtonByText(app.getDialogs()[0], /unlock|lock|touch-lock/i);
      assert.ok(unlockBtn, 'Expected Unlock button while Touch-Lock is active');
      await click(unlockBtn);
      const unlockedCloseBtn =
        app.getDialogs()[0]?.querySelector('button[aria-label="Close full-screen display"]') ||
        findButtonByText(app.getDialogs()[0], /^Close$/i);
      if (unlockedCloseBtn) {
        await click(unlockedCloseBtn);
      } else {
        await pressKey('Escape');
      }
      assert.equal(app.getDialogs().length, 0, 'Modal must close once Touch-Lock is unlocked');
    } finally {
      await app.unmount();
    }
  });

  test('S4.3 [M2] UPL non-legal-advice notice present on Detained & FullscreenModal', async () => {
    const app = await mountApp({ search: '?tab=detained' });
    try {
      assert.match(
        app.textContent(),
        /not legal advice|educational|informational(\s+\w+)?\s+only|attorney-client/i
      );
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S5: Zero-Signal Rural Deaf Commuter
// =============================================================================
describe('S5: Zero-Signal Rural Deaf Commuter', () => {
  test('S5.1 [BASELINE] Offline mode keeps deaf_nonverbal profile, 50-state directory, and personal card functional', async () => {
    const app = await mountApp({
      search: '?mode=serious',
      online: false,
      fetchOffline: true,
      storage: { dftp_active_profile_v2: 'prof-deaf-optional' },
    });
    try {
      await click(findButtonByText(app.rootEl, /My Silence Card/i));
      assert.match(app.getDialogs()[0].textContent, /DEAF \/ NON-VERBAL/i);
      await pressKey('Escape');

      await click(findButtonByText(app.rootEl, /^Help$/i));
      await app.flush();
      assert.match(app.findByTestId('state-crawled-directory')!.textContent, /Arizona Legal Aid Portal/i);
    } finally {
      await app.unmount();
    }
  });

  test('S5.2 [M3] Offline Help no-alert mount, Document Vault quota error & gallery upload, Workbox TTS audio precache', async () => {
    const app = await mountApp({
      search: '?tab=help',
      online: false,
      fetchOffline: true,
    });
    try {
      await app.flush();
      assert.equal(Boolean(app.rootEl.querySelector('[role="alert"]')), false);

      await click(findButtonByText(app.rootEl, /^Documents$/i));
      const fileInput = app.rootEl.querySelector('input[type="file"]');
      assert.equal(fileInput?.hasAttribute('capture'), false);
    } finally {
      await app.unmount();
    }

    const quotaApp = await mountApp({ search: '?tab=documents', quotaExceeded: true });
    try {
      await setInputValue(quotaApp.findByTestId('doc-number-input'), 'AZ-DL-123');
      await click(quotaApp.findByTestId('doc-store-submit-btn'));
      await quotaApp.flushAsync(20);
      assert.match(quotaApp.textContent(), /quota|storage full|unable to save/i);
    } finally {
      await quotaApp.unmount();
    }

    const dist = inspectDist();
    assert.ok(
      dist.audioCount >= 80,
      `Expected >=80 cached audio files in dist/tts-cache/, found ${dist.audioCount}`
    );
    assert.equal(
      dist.swPrecachesAudio,
      true,
      'dist/sw.js must precache cached TTS audio files (.wav/.ogg/.webm/.mp3/.m4a/.opus) for zero-signal TTS'
    );
  });
});

// =============================================================================
// S6: ER VRI Failure
// =============================================================================
describe('S6: ER VRI Failure', () => {
  test('S6.1 [BASELINE] ADA Title III & Section 504 VRI failure rights guide is searchable offline', async () => {
    const app = await mountApp({ search: '?tab=laws_rights', online: false, fetchOffline: true });
    try {
      await click(findButtonByText(app.rootEl, /Know Your Rights/i));
      await setInputValue(app.rootEl.querySelector('#rights-search'), 'VRI');
      assert.match(app.textContent(), /Hospitals, Clinics & Emergency Medical Care/i);
      assert.match(app.textContent(), /28 C\.F\.R\. § 36\.303\(f\)/i);
    } finally {
      await app.unmount();
    }
  });

  test('S6.2 [M2] Medical & VRI failure flashcards are directly reachable in UI for Fullscreen + English TTS', async () => {
    const app = await mountApp({ search: '?mode=serious' });
    try {
      let text = app.textContent();
      for (const tab of [/^Detained$/i, /^Laws & Rights$/i, /^Help$/i]) {
        await click(findButtonByText(app.rootEl, tab));
        text += '\n' + app.textContent();
      }
      assert.match(text, /I REQUIRE A QUALIFIED MEDICAL INTERPRETER/i);
      assert.match(text, /THIS VIDEO INTERPRETER \(VRI\) IS NOT EFFECTIVE/i);
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S7: Border/DUI Checkpoint & Minor/Neurodivergent Stop
// =============================================================================
describe('S7: Border/DUI Checkpoint & Minor/Neurodivergent Stop', () => {
  test('S7.1 [BASELINE] Adapted laws and Personal Card reflect profile mode and safety notes', async () => {
    const app = await mountApp({ search: '?tab=settings' });
    try {
      await setSelectValue(app.rootEl.querySelector('#prof-mode'), 'nonverbal');
      await setInputValue(app.rootEl.querySelector('#prof-notes'), 'Autistic; sensory overload from sirens.');
      await click(findButtonByText(app.rootEl, /Save Active Profile/i));

      await click(findButtonByText(app.rootEl, /Preview Full-Screen Card/i));
      assert.match(app.getDialogs()[0].textContent, /Autistic; sensory overload/i);
    } finally {
      await app.unmount();
    }
  });

  test('S7.2 [M2] Checkpoint, Minor/Juvenile, and Neurodivergent/Sensory cards are reachable in UI', async () => {
    const app = await mountApp({ search: '?mode=serious' });
    try {
      let text = app.textContent();
      await click(findButtonByText(app.rootEl, /^Detained$/i));
      text += '\n' + app.textContent();
      assert.match(text, /checkpoint/i);
      assert.match(text, /minor|juvenile/i);
      assert.match(text, /neurodivergent|autis|sensory/i);
    } finally {
      await app.unmount();
    }
  });
});

// =============================================================================
// S8: Ethics, White-Label Boundary & Express API Degradation
// =============================================================================
describe('S8: Ethics, White-Label Boundary & Express API Degradation', () => {
  test('S8.1 [BASELINE] Boundary audit (src/public/index.html/dist) and live Express API endpoints', async () => {
    const scan = scanBoundaryTargets(['src', 'index.html', 'public', 'dist']);
    assert.deepEqual(scan.violations, []);

    const srv = await startEphemeralExpressServer();
    try {
      assert.equal((await srv.request('/api/health')).status, 200);
      assert.equal((await srv.request('/api/policies?city=az_phoenix')).status, 200);
      assert.equal((await srv.request('/api/state-directory?state=AZ')).status, 200);
      assert.equal((await srv.request('/api/non-emergency?jurisdiction=az_tempe')).status, 200);
      assert.equal((await srv.request('/api/legal-plans')).status, 200);
    } finally {
      await srv.stop();
    }
  });

  test('S8.2 [M2] Truthful policy summaries, no "verified offices", commercial non-endorsement, UPL notices', async () => {
    const app = await mountApp({ search: '?tab=help' });
    try {
      assert.doesNotMatch(app.textContent(), /\bverified office/i);
      assert.match(app.findByTestId('monthly-legal-plans-section')!.textContent, /not endorse|no endorsement|no referral/i);
      assert.match(
        app.textContent(),
        /not legal advice|educational|informational(\s+\w+)?\s+only|attorney-client/i
      );

      await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
      assert.match(app.textContent(), /paraphrased|policy summar/i);
    } finally {
      await app.unmount();
    }
  });

  test('S8.3 [M3] PII-free /api/tts/trace payload (or trace suppression) when speaking Personal Card with sensitive info', async () => {
    const app = await mountApp({
      search: '?tab=settings',
      fetchRouter: (url) => {
        if (url.startsWith('/api/tts/synthesize')) {
          return new Response(JSON.stringify({ error: 'Disabled' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return null;
      },
    });
    try {
      await setInputValue(app.rootEl.querySelector('#prof-name'), 'Elena Confidential');
      await setInputValue(app.rootEl.querySelector('#prof-contact-phone'), '480-555-8822');
      await click(findButtonByText(app.rootEl, /Save Active Profile/i));
      await click(findButtonByText(app.rootEl, /Preview Full-Screen Card/i));
      const modal = app.getDialogs()[0];
      await click(modal.querySelector('button[aria-label^="Speak aloud"]'));
      await app.flushAsync(40);

      assert.ok(
        getEnvState().spokenUtterances.length >= 1 || getEnvState().audioPlayCount >= 1,
        'Expected TTS playback to execute for Personal Card'
      );
      const traces = getEnvState().fetchCalls.filter((c) => c.url.startsWith('/api/tts/trace'));
      for (const t of traces) {
        assert.doesNotMatch(t.body || '', /Elena Confidential/i);
        assert.doesNotMatch(t.body || '', /555-8822/);
      }
    } finally {
      await app.unmount();
    }
  });
});
