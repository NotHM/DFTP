import './_helpers/domEnv';
import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import {
  FakeEvent,
  getEnvState,
  getFakeDocument,
  setFetchRouter,
  stepAnimationFrames,
} from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  findByTestId,
  isSub40pxTapTargetButton,
  mountApp,
  pressKey,
  setCheckbox,
  setInputValue,
  setRadio,
  setSelectValue,
} from './_helpers/renderHarness';
import { startEphemeralExpressServer } from './_helpers/serverAndDist';

// =============================================================================
// Tier 6: 1-Click Speak/Pause, Stages Guide, Checklists & Arrested Protocol
// =============================================================================

test('T6-1: Every card section exposes >=40px 1-click Speak/Pause button alongside Fullscreen display', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    // Questioning flashcards have 1-click Speak button AND still open modal on showcase click
    const cardSpeakBtn = app.findByTestId('card-speak-btn-silence-interpreter-stop');
    assert.ok(cardSpeakBtn, 'Expected card-speak-btn-silence-interpreter-stop on Questioning card');
    await click(cardSpeakBtn);
    await app.flushAsync(40);
    assert.ok(
      getEnvState().audioPlayCount >= 1 || getEnvState().spokenUtterances.length >= 1,
      'Clicking card Speak button must immediately trigger audio playback'
    );

    // Quick Phrases + Prompts also trigger 1-click speech cleanly
    await click(app.findByTestId('quick-phrase-btn-qp-detained'));
    await app.flushAsync(40);
    await click(app.findByTestId('prompt-speak-btn-acc-terry-basis'));
    await app.flushAsync(40);
    assert.ok(getEnvState().audioPlayCount >= 3);

    // Showcase click still opens FullscreenModal
    await click(findButtonByText(app.rootEl, /I AM EXERCISING MY 5TH AMENDMENT RIGHT TO REMAIN SILENT/i));
    assert.equal(app.getDialogs().length, 1);
    const modalSpeak = findByTestId(app.getDialogs()[0], 'modal-speak-btn');
    assert.ok(modalSpeak, 'Expected modal-speak-btn in FullscreenModal');
    await pressKey('Escape');

    // Detained cards & Doorstep Red Cards have 1-click Speak buttons
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    assert.ok(app.findByTestId('card-speak-btn-detained-invoke-counsel'));
    await click(app.findByTestId('card-speak-btn-detained-invoke-counsel'));
    await app.flushAsync(40);

    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    assert.ok(app.findByTestId('card-speak-btn-imm-doorstep'));
    await click(app.findByTestId('card-speak-btn-imm-doorstep'));
    await app.flushAsync(40);

    // Laws & Rights law cards
    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    assert.ok(app.findByTestId('law-builder-speak-btn'));

    // Ensure every rendered button meets >=40px tap target rule across all tabs
    const allTabs = [/^Questioning$/i, /^Detained$/i, /^Documents$/i, /^Laws & Rights$/i, /^Help$/i];
    for (const tabRegex of allTabs) {
      await click(findButtonByText(app.rootEl, tabRegex));
      const undersized = app.rootEl
        .querySelectorAll('button')
        .filter((b) => isSub40pxTapTargetButton(b));
      assert.equal(
        undersized.length,
        0,
        `Sub-40px button(s) on ${tabRegex}: ${undersized.map((b) => b.textContent.trim()).join(', ')}`
      );
    }
  } finally {
    await app.unmount();
  }
});

test('T6-2: 5 Encounter Stages Guide explains stages (Questioning, Investigated, Detained, Arrested, Charged) and Checklists persist without colliding with Warrant Checker', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    // Questioning stage guide pills
    for (const stageId of ['questioning', 'investigated', 'detained', 'arrested', 'charged'] as const) {
      await click(app.findByTestId(`stage-pill-${stageId}`));
      const detail = app.findByTestId(`stage-detail-${stageId}`);
      assert.ok(detail, `Expected stage detail card for ${stageId}`);
      await click(app.findByTestId(`stage-speak-btn-${stageId}`));
      await app.flushAsync(20);
    }

    // Questioning checklist persists & resets
    const qChecklist = app.findByTestId('questioning-checklist');
    assert.ok(qChecklist, 'Expected questioning-checklist');
    const qFirstCheck = app.findByTestId('checklist-item-q-chk-hands');
    assert.ok(qFirstCheck);
    await setCheckbox(qFirstCheck, true);
    assert.match(qChecklist.textContent, /1\/6 Done/);

    // Switch to Detained -> Custody & Counsel -> Detention checklist + Arrested Panel
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    const dChecklist = app.findByTestId('detained-checklist');
    assert.ok(dChecklist, 'Expected detained-checklist in Custody & Counsel');
    const dFirstCheck = app.findByTestId('checklist-item-d-chk-edwards');
    assert.ok(dFirstCheck);
    await setCheckbox(dFirstCheck, true);
    assert.match(dChecklist.textContent, /1\/6 Done/);

    // Doorstep & Warrants sub-tab must keep only the 4 Warrant Checker checkboxes cleanly
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const doorbellCheckboxes = app.rootEl.querySelectorAll('input[type="checkbox"]');
    assert.equal(doorbellCheckboxes.length, 4, 'Doorstep & Warrants must isolate 4 warrant checkboxes');
  } finally {
    await app.unmount();
  }
});

test('T6-3: Arrested Protocol texts Lawyer & Family with resolved Street Address + City, monitors Battery <=15%, auto-stops recording, encrypts Vault, and decrypts in Documents', async () => {
  // Mock navigator.getBattery() before mounting app
  const batteryListeners = new Map<string, Set<() => void>>();
  const mockBattery = {
    level: 0.42,
    charging: false,
    addEventListener(type: string, fn: () => void) {
      if (!batteryListeners.has(type)) batteryListeners.set(type, new Set());
      batteryListeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      batteryListeners.get(type)?.delete(fn);
    },
  };

  const g = globalThis as Record<string, unknown>;
  const nav = g.navigator as Record<string, unknown>;
  const origGetBattery = nav.getBattery;
  nav.getBattery = async () => mockBattery;

  const app = await mountApp({ search: '?tab=settings' });
  // Mock /api/reverse-geocode response after mountApp (since mountApp calls resetTestEnv)
  setFetchRouter((url) => {
    if (url.includes('/api/reverse-geocode')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            lat: 33.4255,
            lon: -111.94,
            streetAddress: '31 E 5th St',
            city: 'Tempe',
            state: 'Arizona',
            stateCode: 'AZ',
            formattedAddress: '31 E 5th St, Tempe, AZ',
            mapsUrl: 'https://maps.google.com/?q=33.42550,-111.94000',
            source: 'OpenStreetMap Nominatim',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    }
    return null;
  });

  try {
    // 1. Configure Lawyer, Family Emergency Contacts & Pre-Set Encryption Password
    await setInputValue(app.rootEl.querySelector('#prof-attorney'), 'Phoenix Defender (480) 555-8800');
    await setInputValue(app.rootEl.querySelector('#prof-contact-phone'), '(602) 555-1212');
    await setInputValue(app.findByTestId('prof-family-contacts-input'), '(602) 555-3434');
    await click(findButtonByText(app.rootEl, /Save Active Profile/i));

    await setInputValue(app.findByTestId('settings-vault-password-input'), 'ArrestVault!2026');
    await click(app.findByTestId('save-vault-password-btn'));
    await app.flushAsync(120);
    assert.match(app.findByTestId('settings-vault-password-section')?.textContent || '', /Key Configured/i);

    // High contrast compliance check on Settings inputs
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-contrast-btn'));
    await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));
    const whiteInputs = app.rootEl
      .querySelectorAll('input, select, textarea')
      .filter((el) => el.className.includes('bg-white') && el.className.includes('text-slate-900'));
    assert.equal(whiteInputs.length, 0);

    // 2. Store a sensitive ID document in Documents Vault
    await click(findButtonByText(app.rootEl, /^Documents$/i));
    await setInputValue(app.findByTestId('doc-number-input'), 'AZ-DL-998877');
    await click(app.findByTestId('doc-store-submit-btn'));
    await app.flushAsync(60);
    assert.match(app.textContent(), /998877|••8877/);

    // 3. Open Detained -> Activate Arrested Protocol
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    await click(app.findByTestId('activate-arrested-btn'));
    stepAnimationFrames(2);
    await app.flushAsync(100);

    assert.ok(app.findByTestId('arrested-active-banner'), 'Expected Arrested active banner');
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');
    assert.match(app.findByTestId('arrested-resolved-address')?.textContent || '', /31 E 5th St, Tempe, AZ/);

    const lawyerLink = app.findByTestId('arrested-text-lawyer-link');
    assert.ok(lawyerLink);
    assert.match(decodeURIComponent(lawyerLink.getAttribute('href') || ''), /4805558800.*31 E 5th St, Tempe, AZ/);

    const familyLink = app.findByTestId('arrested-text-family-link');
    assert.ok(familyLink);
    assert.match(
      decodeURIComponent(familyLink.getAttribute('href') || ''),
      /6025551212,6025553434.*31 E 5th St, Tempe, AZ/
    );

    // Lock Display Overlay button immediately opens touch-locked custody overlay
    await click(app.findByTestId('arrested-touch-lock-btn'));
    assert.equal(app.getDialogs().length, 1);
    assert.ok(findByTestId(app.getDialogs()[0], 'touch-unlock-pill'), 'Touch-Lock must engage immediately');
    await pressKey('Escape'); // Unlock/close flow check via unlock button click fallback in keyboard mode:
    const pill = findByTestId(app.getDialogs()[0], 'touch-unlock-pill');
    if (pill) {
      await click(pill); // detail: 0 keyboard unlock works
      await pressKey('Escape');
    }

    // 4. Simulate battery dropping to 14% (<= 15%, not charging) -> auto-stops & encrypts!
    await act(async () => {
      mockBattery.level = 0.14;
      for (const cb of batteryListeners.get('levelchange') || []) {
        cb();
      }
      await Promise.resolve();
    });
    await app.flushAsync(260);

    assert.match(
      app.findByTestId('arrested-completion-status')?.textContent || '',
      /Battery hit <= 15%.*encrypted with your Pre-Set Password/i
    );
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'false');

    // 5. Documents Vault is now Locked & Encrypted; wrong password fails, Pre-Set Password decrypts clip & restores doc!
    await click(findButtonByText(app.rootEl, /^Documents$/i));
    assert.ok(app.findByTestId('vault-locked-panel'), 'Documents Vault must be locked after Arrested encryption');
    assert.doesNotMatch(app.textContent(), /My Driver's License/i, 'Plain docs must be hidden while locked');

    await setInputValue(app.findByTestId('vault-unlock-password-input'), 'wrong-pass');
    await click(app.findByTestId('vault-unlock-submit-btn'));
    await app.flushAsync(120);
    assert.match(app.rootEl.querySelector('[role="alert"]')?.textContent || '', /Incorrect Pre-Set Emergency Password/i);

    await setInputValue(app.findByTestId('vault-unlock-password-input'), 'ArrestVault!2026');
    await click(app.findByTestId('vault-unlock-submit-btn'));
    await app.flushAsync(180);

    assert.equal(app.findByTestId('vault-locked-panel'), null, 'Vault must unlock after valid password');
    assert.match(app.textContent(), /My Driver's License/i, 'Stored document must decrypt & restore');
    assert.match(app.findByTestId('decrypted-clips-panel')?.textContent || '', /SHA-256 Verified/i);
  } finally {
    nav.getBattery = origGetBattery;
    setFetchRouter(null);
    await app.unmount();
  }
});

test('T6-4: Express /api/reverse-geocode validates coordinates and handles request cleanly', async () => {
  const srv = await startEphemeralExpressServer();
  try {
    const badRes = await srv.request('/api/reverse-geocode?lat=abc&lon=10');
    assert.equal(badRes.status, 400);
    assert.ok(getFakeDocument());
    assert.ok(FakeEvent);
  } finally {
    await srv.stop();
  }
});

test('T6-5: Stages, Checklists, Know Your Rights, Non-Phoenix Cities & Multi-Law Bundles hit Kokoro MP3 cache with zero robot speechSynthesis fallback', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    // 1. Stage Phrase + Stage Explanation + Checklist Item Speak on Questioning
    await click(app.findByTestId('stage-pill-questioning'));
    await click(app.findByTestId('stage-speak-btn-questioning'));
    await app.flushAsync(40);
    await click(app.findByTestId('stage-explain-btn-questioning'));
    await app.flushAsync(40);
    await click(app.findByTestId('checklist-speak-btn-q-chk-hands'));
    await app.flushAsync(40);

    // 2. Know Your Rights Guide card Speak
    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    await click(findButtonByText(app.rootEl, /Know Your Rights/i));
    const guideSpeakBtn = app.findByTestId('rights-speak-btn-device-privacy');
    assert.ok(guideSpeakBtn, 'Expected Speak Guide button on Rights guide card');
    await click(guideSpeakBtn);
    await app.flushAsync(40);

    // 3. Switch to Non-Phoenix city (az_tempe) & speak single card + 2-law Quote Builder + 2-law Modal Speak
    await click(findButtonByText(app.rootEl, /Use of Force Laws/i));
    const citySelect = app.findByTestId('law-city-select');
    assert.ok(citySelect);
    await setSelectValue(citySelect, 'az_tempe');
    await app.flushAsync(40);

    const cityCardSpeak = app.rootEl.querySelector('[data-testid^="law-speak-btn-"]');
    assert.ok(cityCardSpeak, 'Expected city law Speak button');
    await click(cityCardSpeak);
    await app.flushAsync(40);

    const checkboxes = app.rootEl.querySelectorAll('article input[type="checkbox"]');
    assert.ok(checkboxes.length >= 2, 'Expected at least 2 laws for multi-law bundle');
    await setCheckbox(checkboxes[0], true);
    await setCheckbox(checkboxes[1], true);
    assert.equal(app.findByTestId('selected-law-count')?.textContent, '2');

    await click(app.findByTestId('law-builder-speak-btn'));
    await app.flushAsync(40);

    await click(findButtonByText(app.rootEl, /^Show Full Screen$/i));
    const modal = app.getDialogs()[0];
    assert.ok(modal, 'Expected 2-law FullscreenModal');
    await click(findByTestId(modal, 'modal-speak-btn'));
    await app.flushAsync(40);

    const state = getEnvState();
    const mp3Fetches = state.fetchCalls.filter((c) => /\/tts-cache\/tts_.*\.mp3$/i.test(c.url));
    assert.ok(
      mp3Fetches.length >= 7,
      `Expected >=7 pre-cached .mp3 hits across stages/checklist/rights/Tempe/bundle, got ${mp3Fetches.length}`
    );
    assert.equal(
      state.spokenUtterances.length,
      0,
      'No static encounter card, checklist, rights guide, or multi-city bundle may fall back to robot speechSynthesis'
    );
    assert.equal(
      state.fetchCalls.some((c) => c.url.includes('/api/tts/synthesize')),
      false,
      'Static pre-cached UI cards must not require runtime /api/tts/synthesize'
    );
  } finally {
    await app.unmount();
  }
});

test('T6-6: 1-tap Court Audio Recorder captures microphone-only evidence, preserves audio during lens toggle, encrypts & restores via Vault', async () => {
  const app = await mountApp();
  try {
    const audioBtn = app.findByTestId('court-audio-btn');
    const videoBtn = app.findByTestId('court-camera-btn');
    assert.ok(audioBtn, 'Expected court-audio-btn in Header');
    assert.ok(videoBtn, 'Expected court-camera-btn in Header');
    assert.equal(isSub40pxTapTargetButton(audioBtn), false, 'court-audio-btn must meet >=40px tap height');
    assert.equal(audioBtn.getAttribute('aria-pressed'), 'false');

    // Start 1-tap audio-only recording
    await click(audioBtn);
    await app.flushAsync(40);
    assert.equal(audioBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(videoBtn.getAttribute('aria-pressed'), 'false');
    assert.ok(app.findByTestId('live-audio-recording-badge'), 'Expected live audio badge');

    const tracksDuringAudio = getEnvState().mediaTracks;
    assert.equal(tracksDuringAudio.length, 1, 'Audio-only recording must request only 1 track');
    assert.equal(tracksDuringAudio[0].kind, 'audio');

    // Toggling Front/Rear lens while audio recording must NOT trigger camera video stream
    await setRadio(app.rootEl.querySelector('input[type="radio"][name="camera-facing"][value="user"]'));
    await app.flushAsync(30);
    assert.equal(
      getEnvState().mediaTracks.some((t) => t.kind === 'video'),
      false,
      'Switching camera lens during audio-only mode must not open camera video hardware'
    );

    // Stop & save timestamped audio clip
    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(60);

    assert.equal(audioBtn.getAttribute('aria-pressed'), 'false');
    assert.match(app.textContent(), /Court Audio Ready · Microphone Only/i);
    assert.match(app.textContent(), /Download Audio/i);
    assert.ok(app.rootEl.querySelector('audio'), 'Expected <audio controls> playback element');

    await click(findButtonByText(app.rootEl, /Copy Hash/i));
    assert.match(getEnvState().copiedTexts[0] || '', /DFTP COURT AUDIO EVIDENCE RECORD/);

    // Configure Vault password, trigger Arrested -> Encrypt Now -> Unlock & verify audio restored
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    await setInputValue(app.findByTestId('arrested-preset-password-input'), 'AudioVault!2026');
    await click(app.findByTestId('arrested-save-password-btn'));
    await app.flushAsync(120);

    await click(app.findByTestId('activate-arrested-btn'));
    stepAnimationFrames(1);
    await app.flushAsync(80);
    await click(app.findByTestId('arrested-encrypt-now-btn'));
    await app.flushAsync(180);

    await click(findButtonByText(app.rootEl, /^Documents$/i));
    await setInputValue(app.findByTestId('vault-unlock-password-input'), 'AudioVault!2026');
    await click(app.findByTestId('vault-unlock-submit-btn'));
    await app.flushAsync(180);

    const panel = app.findByTestId('decrypted-clips-panel');
    assert.ok(panel, 'Expected decrypted-clips-panel');
    assert.match(panel.textContent || '', /Download Audio/i);
    assert.ok(panel.querySelector('audio'), 'Expected restored <audio> player in Vault');
  } finally {
    await app.unmount();
  }

  // Verify graceful microphone denial state
  const deniedApp = await mountApp({ getUserMediaReject: true });
  try {
    await click(deniedApp.findByTestId('court-audio-btn'));
    await deniedApp.flushAsync(40);
    assert.equal(deniedApp.findByTestId('court-audio-btn')?.getAttribute('aria-pressed'), 'false');
    assert.match(deniedApp.textContent(), /Microphone stream unavailable/i);
  } finally {
    await deniedApp.unmount();
  }
});

test('T6-7: Default Legal Observer hides Deaf unless changed; Immigrant mode prioritizes Interpreter, Consulate & Lawyer', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    // 1. Default view is Legal Observer and hides Deaf cards & ADA scenario tab
    assert.match(app.textContent(), /I AM A PEACEFUL LEGAL OBSERVER \/ WITNESS/i);
    assert.equal(app.findByTestId('questioning-card-deaf-ada-stop'), null);
    assert.equal(app.findByTestId('questioning-scenario-ada'), null);
    assert.doesNotMatch(app.textContent(), /\bdeaf\b/i);

    await click(findButtonByText(app.rootEl, /^Detained$/i));
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    assert.doesNotMatch(app.textContent(), /\bdeaf\b/i);

    // 2. Settings defaults to Legal Observer and hides Deaf profile card unless changed
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-settings-btn'));
    const modeSelect = app.rootEl.querySelector('#prof-mode');
    assert.equal(modeSelect?.value, 'ally_observer');
    assert.equal(Boolean(findButtonByText(app.rootEl, /Deaf \/ Non-Verbal \(ADA Mode\)/i)), false);

    // 3. Explicitly switch to Deaf/ADA mode -> Deaf cards and ADA tab appear
    await setSelectValue(modeSelect, 'deaf_nonverbal');
    await click(findButtonByText(app.rootEl, /Save Active Profile/i));
    await click(findButtonByText(app.rootEl, /^Questioning$/i));
    assert.ok(app.findByTestId('questioning-scenario-ada'));
    assert.ok(app.findByTestId('questioning-card-deaf-ada-stop'));

    // 4. Switch to Immigrant Rights mode and save Interpreter Language + Consulate contact
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-profile-switcher'));
    const switcher = app.getDialogs()[0];
    await click(findButtonByText(switcher, /Immigrant Rights/i));

    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-settings-btn'));
    assert.ok(app.findByTestId('settings-immigrant-fields'));
    await setInputValue(app.findByTestId('prof-preferred-lang-input'), 'Spanish (Español)');
    await setInputValue(app.findByTestId('prof-consulate-contact-input'), 'Mexican Consulate Phoenix (520) 623-7874');
    await setInputValue(app.rootEl.querySelector('#prof-attorney'), 'Borderland Immigration Counsel (602) 555-7100');
    await click(findButtonByText(app.rootEl, /Save Active Profile/i));

    // Questioning focuses on Immigrant Interpreter, Consulate & Lawyer
    await click(findButtonByText(app.rootEl, /^Questioning$/i));
    const qFocus = app.findByTestId('questioning-immigrant-focus');
    assert.ok(qFocus, 'Expected questioning-immigrant-focus panel');
    assert.match(qFocus.textContent || '', /Consulate|Vienna Convention Art\. 36/i);
    assert.ok(app.findByTestId('quick-phrase-btn-qp-imm-consulate'));
    assert.ok(app.findByTestId('quick-phrase-btn-qp-imm-interpreter'));

    // Detained Custody & Doorstep surface Consulate dial link, EOIR/Lawyer jump & Red Card
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    const dPanel = app.findByTestId('detained-immigrant-consular-panel');
    assert.ok(dPanel, 'Expected detained-immigrant-consular-panel');
    assert.ok(dPanel.querySelector('a[href="tel:5206237874"]'));

    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const hub = app.findByTestId('imm-consular-hub');
    assert.ok(hub, 'Expected imm-consular-hub');
    assert.match(hub.textContent || '', /Spanish \(Español\)/);
    assert.match(hub.textContent || '', /Mexican Consulate Phoenix/);
    assert.ok(app.findByTestId('imm-card-imm-consulate-diplomat'));

    // Speak consulate Red Card -> hits Kokoro MP3 cache without robot fallback
    await click(app.findByTestId('card-speak-btn-imm-consulate-diplomat'));
    await app.flushAsync(40);
    const state = getEnvState();
    assert.equal(state.spokenUtterances.length, 0);
    assert.ok(state.fetchCalls.some((c) => /\/tts-cache\/tts_.*\.mp3$/i.test(c.url)));

    // Find Immigration Counsel jumps straight to Help with Consulate & EOIR directory
    await click(findButtonByText(hub, /Find Immigration Counsel/i));
    const helpCard = app.findByTestId('help-immigration-consular-card');
    assert.ok(helpCard, 'Expected help-immigration-consular-card');
    assert.match(helpCard.textContent || '', /EOIR/i);
    assert.ok(helpCard.querySelector('a[href="https://www.usembassy.gov/"]'));
    assert.ok(helpCard.querySelector('a[href="tel:5206237874"]'));
  } finally {
    await app.unmount();
  }
});
