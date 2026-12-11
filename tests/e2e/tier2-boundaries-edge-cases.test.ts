import './_helpers/domEnv';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import {
  dispatchBeforeUnload,
  getBeforeUnloadListeners,
  getEnvState,
  getFakeDocument,
  resetTestEnv,
  setClipboardBehavior,
  setVideoDimensions,
  stepAnimationFrames,
} from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  findByTestId,
  mountApp,
  mountComponent,
  pressKey,
  setCheckbox,
  setInputValue,
  setSelectValue,
  submitForm,
} from './_helpers/renderHarness';
import { inspectDist, REPO_ROOT, scanBoundaryTargets, startEphemeralExpressServer } from './_helpers/serverAndDist';
import { HelpSection } from '../../src/components/HelpSection';
import { maskDocumentNumber } from '../../src/utils/documentStorage';
import { resolveNonEmergencyDispatch } from '../../src/utils/logic';
import { speakNaturalSpeech, stopNaturalSpeech } from '../../src/utils/naturalTts';
import { copyTextSafely, loadPersistedState } from '../../src/utils/storage';
import { isNoveltyOrRoboticVoiceName, pickHighestQualitySystemVoice } from '../../src/utils/ttsProsody';

// =============================================================================
// F1: Entry View, Navigation & Deep Links — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F1.B1 [BASELINE] Invalid ?tab=unknown falls back cleanly (april_fools default, or questioning with ?mode=serious)', async () => {
  const app = await mountApp({ search: '?tab=not_a_real_tab' });
  try {
    assert.ok(app.findByTestId('af-odometer-card'));
  } finally {
    await app.unmount();
  }
  const seriousApp = await mountApp({ search: '?tab=not_a_real_tab&mode=serious' });
  try {
    assert.ok(seriousApp.rootEl.querySelector('#questioning-heading'));
  } finally {
    await seriousApp.unmount();
  }
});

test('F1.B2 [BASELINE] Legacy clearrights_*_v2 localStorage keys migrate cleanly into active app state', () => {
  resetTestEnv({
    storage: {
      clearrights_active_profile_v2: 'prof-ally-default',
      clearrights_prefs_v2: JSON.stringify({ highContrast: true, readingLang: 'es' }),
    },
  });
  const loaded = loadPersistedState();
  assert.equal(loaded.activeProfileId, 'prof-ally-default');
  assert.equal(loaded.prefs.highContrast, true);
  assert.equal(loaded.prefs.readingLang, 'es');
});

test('F1.B3 [BASELINE] Corrupt JSON in localStorage falls back cleanly to defaults without crashing', () => {
  resetTestEnv({
    storage: {
      dftp_profiles_v2: '{bad json',
      dftp_prefs_v2: 'not-json',
      dftp_custom_laws_v2: '{{{',
    },
  });
  const loaded = loadPersistedState();
  assert.ok(loaded.profiles.length >= 4);
  assert.equal(loaded.prefs.readingLang, 'en');
  assert.deepEqual(loaded.customLaws, []);
});

test('F1.B4 [BASELINE] LeftMenuDrawer updates aria-expanded and closes on Escape or backdrop click', async () => {
  const app = await mountApp();
  try {
    const toggle = app.findByTestId('left-menu-toggle')!;
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    await click(toggle);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(app.rootEl.querySelector('#dftp-left-drawer'));

    await pressKey('Escape');
    assert.equal(Boolean(app.rootEl.querySelector('#dftp-left-drawer')), false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  } finally {
    await app.unmount();
  }
});

test('F1.B5 [M3] Mobile toast container allows wrapping and does not clip with whitespace-nowrap', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-contrast-btn'));
    const statusEl = app.rootEl.querySelector('[role="status"]');
    assert.ok(statusEl, 'Expected toast role="status"');
    const nowrapChild = statusEl.querySelector('.whitespace-nowrap');
    assert.equal(
      Boolean(nowrapChild),
      false,
      'Mobile toast must not use whitespace-nowrap which clips on 390px viewports'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F2: Flashcards, Constitutional Accuracy & Scenarios — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F2.B1 [BASELINE] Deleting profiles stops at minimum 1 remaining profile', async () => {
  const app = await mountApp({ search: '?tab=settings' });
  try {
    for (let i = 0; i < 3; i++) {
      const delBtn = findButtonByText(app.rootEl, /^Delete Profile$/i);
      assert.ok(delBtn);
      await click(delBtn);
      await click(findButtonByText(app.rootEl, /Tap Again to Confirm Delete/i));
    }
    const remainingDel = findButtonByText(app.rootEl, /^Delete Profile$/i);
    assert.equal(Boolean(remainingDel), false, 'Last profile must not show Delete Profile button');
  } finally {
    await app.unmount();
  }
});

test('F2.B2 [BASELINE] Empty profile label submission shows role="alert" validation error', async () => {
  const app = await mountApp({ search: '?tab=settings' });
  try {
    await setInputValue(app.rootEl.querySelector('#prof-label'), '   ');
    await submitForm(app.rootEl.querySelector('form'));
    const alertEl = app.rootEl.querySelector('[role="alert"]');
    assert.ok(alertEl);
    assert.match(alertEl.textContent, /Profile label cannot be empty/i);
  } finally {
    await app.unmount();
  }
});

test('F2.B3 [BASELINE] ProfileSwitcherModal switches mode and updates Urgent Alert headline immediately', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-profile-switcher'));
    const dialog = app.getDialogs()[0];
    assert.ok(dialog);
    await click(findButtonByText(dialog, /5th Amendment Silence/i));
    assert.equal(app.getDialogs().length, 0);

    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const modal = app.getDialogs()[0];
    assert.match(modal.textContent, /5TH AMENDMENT RIGHT TO REMAIN SILENT/i);
  } finally {
    await app.unmount();
  }
});

test('F2.B4 [BASELINE] Scenario filter "At Work" excludes car-only and home-only cards', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    await click(app.findByTestId('questioning-scenario-work'));
    const text = app.textContent();
    assert.match(text, /NON-PUBLIC AREAS REQUIRE A WARRANT/i);
    assert.doesNotMatch(text, /TRAFFIC STOP: HANDS ON WHEEL/i);
    assert.doesNotMatch(text, /AT MY HOME: KEEP DOOR CLOSED/i);
  } finally {
    await app.unmount();
  }
});

test('F2.B5 [M2] Default Legal Observer profile hides Deaf cards/profiles unless explicitly changed', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    const mainText = app.textContent();
    assert.doesNotMatch(
      mainText,
      /may or may not be deaf,?\s*mute/i,
      'General silence cards must not imply user may be deaf or mute'
    );
    assert.doesNotMatch(
      mainText,
      /\bdeaf\b|hard of hearing/i,
      'Default Questioning view must not display Deaf cards unless user selects Deaf/ADA mode'
    );
    await click(findButtonByText(app.rootEl, /My Silence Card/i));
    const modalText = app.getDialogs()[0].textContent;
    assert.doesNotMatch(modalText, /\bI am deaf\b/i);
    assert.doesNotMatch(modalText, /\bmute\b/i);
    await pressKey('Escape');

    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-settings-btn'));
    const selectEl = app.rootEl.querySelector('#prof-mode') as HTMLSelectElement | null;
    assert.equal(selectEl?.value, 'ally_observer');
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F3: Doorstep Warrant Checker & Red Cards — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F3.B1 [BASELINE] Partial Warrant Checker selection (3 of 4 checked) keeps administrative non-entry verdict', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const readableBtn = app.findByTestId('warrant-inspect-yes');
    if (readableBtn) await click(readableBtn);
    const checkboxes = app.rootEl.querySelectorAll('input[type="checkbox"]');
    for (let i = 0; i < 3; i++) {
      await setCheckbox(checkboxes[i], true);
    }
    const verdict = app.findByTestId('warrant-verdict')!.textContent;
    assert.match(verdict, /NOT A JUDICIAL WARRANT/i);
  } finally {
    await app.unmount();
  }
});

test('F3.B2 [BASELINE] Arabic (ar) sets dir="rtl" on main and modal body while EN Official Statement stays dir="ltr"', async () => {
  const app = await mountApp({
    storage: {
      dftp_prefs_v2: JSON.stringify({ readingLang: 'ar' }),
    },
  });
  try {
    assert.equal(app.rootEl.querySelector('main')?.getAttribute('dir'), 'rtl');
    await click(app.rootEl.querySelector('button[aria-label="تنبيه"]'));
    const modal = app.getDialogs()[0];
    assert.ok(modal.querySelector('[dir="rtl"]'));
    assert.ok(modal.querySelector('[dir="ltr"]'));
  } finally {
    await app.unmount();
  }
});

test('F3.B3 [BASELINE] Spanish (es) 1-Tap Spoken English Statements display Spanish prompt and English TTS quote', async () => {
  const app = await mountApp({
    search: '?tab=detained',
    storage: {
      dftp_prefs_v2: JSON.stringify({ readingLang: 'es' }),
    },
  });
  try {
    const subTabs = app.rootEl.querySelectorAll('[role="tablist"][aria-label="Detention context"] [role="tab"], [role="tablist"] [role="tab"]');
    const doorstepTab = findButtonByText(app.rootEl, /Doorstep|Puerta|Órdenes/i) || subTabs[1] || null;
    await click(doorstepTab);
    const text = app.textContent();
    assert.match(text, /No consiento su entrada/i);
    assert.match(text, /EN:\s*“I do not consent to your entry/i);
  } finally {
    await app.unmount();
  }
});

test('F3.B4 [M3] Arabic (ar) RTL mode also applies dir="rtl" to Header/LeftMenuDrawer navigation chrome', async () => {
  const app = await mountApp({
    storage: {
      dftp_prefs_v2: JSON.stringify({ readingLang: 'ar' }),
    },
  });
  try {
    const header = app.rootEl.querySelector('header');
    const rootWrapper = app.rootEl.children[0];
    const hasRtlChrome =
      header?.getAttribute('dir') === 'rtl' ||
      rootWrapper?.getAttribute('dir') === 'rtl' ||
      getFakeDocument().documentElement.getAttribute('dir') === 'rtl';
    assert.equal(
      hasRtlChrome,
      true,
      'Expected dir="rtl" on document/shell/header chrome when Arabic reading language is active'
    );
  } finally {
    await app.unmount();
  }
});

test('F3.B5 [M2] Non-English mode (es/ar) translates Custody & Counsel tab and scenario tabs', async () => {
  const app = await mountApp({
    search: '?tab=detained',
    storage: {
      dftp_prefs_v2: JSON.stringify({ readingLang: 'es' }),
    },
  });
  try {
    const custodyTab = findButtonByText(app.rootEl, /Custody & Counsel/i);
    assert.equal(
      Boolean(custodyTab),
      false,
      'Custody & Counsel sub-tab should be translated when Spanish is selected'
    );
    const scenarioAll = app.findByTestId('detained-scenario-all');
    assert.doesNotMatch(
      scenarioAll?.textContent || '',
      /^All Situations$/i,
      'Detained scenario tab should be translated when Spanish is selected'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F4: Document Vault & Clipboard Resilience — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F4.B1 [BASELINE] Document Vault rejects empty label or missing number/image/notes with role="alert"', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await submitForm(app.rootEl.querySelector('form'));
    assert.match(app.rootEl.querySelector('[role="alert"]')?.textContent || '', /Scan\/upload an image or enter/i);

    await setInputValue(app.findByTestId('doc-label-input'), '   ');
    await submitForm(app.rootEl.querySelector('form'));
    assert.match(app.rootEl.querySelector('[role="alert"]')?.textContent || '', /Enter a document label/i);
  } finally {
    await app.unmount();
  }
});

test('F4.B2 [BASELINE] maskDocumentNumber handles empty string, <=4 chars, and long document IDs accurately', () => {
  assert.equal(maskDocumentNumber('   '), 'Not recorded');
  assert.equal(maskDocumentNumber('1234'), '••••');
  assert.equal(maskDocumentNumber('A123456789'), '••••••6789');
});

test('F4.B3 [BASELINE] Clear All requires two clicks before deleting stored documents', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setInputValue(app.findByTestId('doc-number-input'), 'DL-5551234');
    await submitForm(app.rootEl.querySelector('form'));
    assert.equal(app.findAllByTestId('stored-doc-card-drivers_license').length, 1);

    await click(app.findByTestId('clear-all-docs-btn'));
    assert.equal(app.findAllByTestId('stored-doc-card-drivers_license').length, 1);
    assert.match(app.findByTestId('clear-all-docs-btn')!.textContent, /Confirm Clear All/i);

    await click(app.findByTestId('clear-all-docs-btn'));
    assert.ok(app.findByTestId('documents-empty-state'));
  } finally {
    await app.unmount();
  }
});

test('F4.B4 [M3] Document Vault surfaces visible quota error on QuotaExceededError instead of silent drop', async () => {
  const app = await mountApp({ search: '?tab=documents', quotaExceeded: true });
  try {
    await setInputValue(app.findByTestId('doc-label-input'), 'Insurance Card');
    await setInputValue(app.findByTestId('doc-number-input'), 'INS-90012');
    await submitForm(app.rootEl.querySelector('form'));
    await app.flushAsync(20);

    const text = app.textContent();
    assert.match(text, /quota|storage full|unable to save|could not save/i);
    assert.doesNotMatch(text, /Stored "Insurance Card" locally on this device/i);
  } finally {
    await app.unmount();
  }
});

test('F4.B5 [M3] copyTextSafely returns truthy when async navigator.clipboard.writeText succeeds and execCommand fails', async () => {
  resetTestEnv();
  setClipboardBehavior({ reject: false, execCommandResult: false });
  const result = await Promise.resolve(copyTextSafely('5th Amendment Assertion'));
  assert.equal(
    result,
    true,
    'copyTextSafely should await navigator.clipboard.writeText and return true when clipboard succeeds'
  );
  assert.ok(getEnvState().copiedTexts.includes('5th Amendment Assertion'));
});

// =============================================================================
// F5: Laws, 56-City Policies & Know Your Rights — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F5.B1 [BASELINE] Custom Law form rejects whitespace-only citation, title, or quote with role="alert"', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const forms = app.rootEl.querySelectorAll('form');
    const customForm = forms[forms.length - 1];
    await setInputValue(app.rootEl.querySelector('#custom-law-citation'), '   ');
    await submitForm(customForm);
    assert.match(app.rootEl.querySelector('[role="alert"]')?.textContent || '', /Citation reference is required/i);
  } finally {
    await app.unmount();
  }
});

test('F5.B2 [BASELINE] Know Your Rights search with unmatched query shows helpful empty-state hint', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    await click(findButtonByText(app.rootEl, /Know Your Rights/i));
    await setInputValue(app.rootEl.querySelector('#rights-search'), 'xyznonexistent999');
    assert.match(app.textContent(), /No rights guides matched/i);
  } finally {
    await app.unmount();
  }
});

test('F5.B3 [BASELINE] GPS detection denial in LawsSection displays fallback toast gracefully', async () => {
  const app = await mountApp({ search: '?tab=laws_rights', geolocationMode: 'deny' });
  try {
    await click(app.findByTestId('laws-detect-gps-btn'));
    await app.flush();
    assert.match(app.textContent(), /Location permission denied/i);
  } finally {
    await app.unmount();
  }
});

test('F5.B4 [BASELINE] Quote Builder Copy Log embeds location, badge #, and Riley v. California notice', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    await click(findButtonByText(app.rootEl, /ADA & Device Privacy Stop Bundle/i));
    await setInputValue(app.rootEl.querySelector('#incident-location'), 'Central & Van Buren');
    await setInputValue(app.rootEl.querySelector('#incident-badge'), 'Unit 88');
    await click(findButtonByText(app.rootEl, /^Copy Log$/i));

    const log = getEnvState().copiedTexts[0] || '';
    assert.match(log, /Central & Van Buren/);
    assert.match(log, /Unit 88/);
    assert.match(log, /Riley v\. California/);
  } finally {
    await app.unmount();
  }
});

test('F5.B5 [M2] City policy entries explicitly distinguish paraphrased summaries from exact verbatim quotes', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const text = app.textContent();
    assert.match(
      text,
      /paraphrased|policy summar|summary of (local|department) policy/i,
      'City policy citations must be clearly marked as paraphrased policy summaries'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F6: Help, 50-State Directory & Legal Plans — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F6.B1 [BASELINE] HelpSection retains offline free national directories when search API returns 404/502', async () => {
  const app = await mountApp({
    search: '?tab=help',
    fetchRouter: (url) => {
      if (url.startsWith('/api/lawyers/search')) {
        return new Response(JSON.stringify({ error: 'Upstream unavailable' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return null;
    },
  });
  try {
    await app.flush();
    assert.match(app.textContent(), /LawHelp\.org/);
    assert.match(app.textContent(), /NLADA/);
  } finally {
    await app.unmount();
  }
});

test('F6.B2 [BASELINE] resolveNonEmergencyDispatch never returns tel:911 even for missing or invalid station phone', () => {
  const info1 = resolveNonEmergencyDispatch({});
  assert.notEqual(info1.dialHref, 'tel:911');
  const info2 = resolveNonEmergencyDispatch({
    nearbyStationName: 'Emergency 911',
    nearbyStationPhone: '911',
    jurisdiction: 'ca',
  });
  assert.notEqual(info2.dialHref, 'tel:911');
  assert.match(info2.dialHref, /^tel:/);
});

test('F6.B3 [BASELINE] District of Columbia (DC) and all 50 states are selectable and populated in state directory', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const select = app.findByTestId('state-directory-select')!;
    assert.equal(select.options.length, 51);
    await setSelectValue(select, 'DC');
    assert.match(app.findByTestId('state-crawled-directory')!.textContent, /in DC/i);
  } finally {
    await app.unmount();
  }
});

test('F6.B4 [M3] HelpSection with navigator.onLine=false does not flash red role="alert" on initial mount', async () => {
  const handle = await mountComponent(
    React.createElement(HelpSection, {
      readingLang: 'en',
      highContrast: false,
      jurisdiction: 'az_tempe',
      isOnline: false,
      savedAttorney: '',
      onSaveAttorney: () => {},
      onOpenSettings: () => {},
      onShowToast: () => {},
    }),
    { online: false, fetchOffline: true }
  );
  try {
    await handle.flush();
    assert.equal(
      Boolean(handle.rootEl.querySelector('[role="alert"]')),
      false,
      'Offline HelpSection initial mount must not render a red role="alert" error banner'
    );
  } finally {
    await handle.unmount();
  }
});

test('F6.B5 [M2] HelpSection avoids "verified offices" claim and discloses non-endorsement on commercial plans', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    assert.doesNotMatch(app.textContent(), /\bverified office/i);
    const plans = app.findByTestId('monthly-legal-plans-section')!;
    assert.match(plans.textContent, /not endorse|no endorsement|no referral|do not receive/i);
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F7: Fullscreen Display & High-Stress UX — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F7.B1 [BASELINE] FullscreenModal textScale preference switches heading classes across standard, large, xlarge', async () => {
  for (const [scale, expectedClass] of [
    ['standard', 'text-3xl'],
    ['large', 'text-4xl'],
    ['xlarge', 'text-5xl'],
  ] as const) {
    const app = await mountApp({
      search: '?mode=serious',
      storage: { dftp_prefs_v2: JSON.stringify({ textScale: scale }) },
    });
    try {
      await click(findButtonByText(app.rootEl, /My Silence Card/i));
      const h2 = app.rootEl.querySelector('#modal-headline');
      assert.ok(h2);
      assert.ok(h2.className.includes(expectedClass), `Expected ${expectedClass} for scale ${scale}`);
    } finally {
      await app.unmount();
    }
  }
});

test('F7.B2 [BASELINE] FullscreenModal autoFlipModal opens pre-rotated 180° with aria-pressed="true"', async () => {
  const app = await mountApp({
    search: '?mode=serious',
    storage: { dftp_prefs_v2: JSON.stringify({ autoFlipModal: true }) },
  });
  try {
    await click(findButtonByText(app.rootEl, /My Silence Card/i));
    const flipBtn = app.rootEl.querySelector('button[aria-label="Flip display 180 degrees"]');
    assert.equal(flipBtn?.getAttribute('aria-pressed'), 'true');
    assert.ok(app.getDialogs()[0].querySelector('.rotate-180'));
  } finally {
    await app.unmount();
  }
});

test('F7.B3 [M3] High Contrast mode avoids hardcoded bg-white text-slate-900 on Settings & Laws form inputs', async () => {
  const app = await mountApp({
    search: '?tab=settings',
    storage: { dftp_prefs_v2: JSON.stringify({ highContrast: true }) },
  });
  try {
    const settingsWhiteInputs = app.rootEl
      .querySelectorAll('input, select, textarea')
      .filter((el) => el.className.includes('bg-white') && el.className.includes('text-slate-900'));
    assert.equal(
      settingsWhiteInputs.length,
      0,
      `Found ${settingsWhiteInputs.length} Settings inputs with hardcoded bg-white text-slate-900 in High Contrast mode`
    );

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    const lawsWhiteInputs = app.rootEl
      .querySelectorAll('input, select, textarea')
      .filter((el) => el.className.includes('bg-white') && el.className.includes('text-slate-900'));
    assert.equal(
      lawsWhiteInputs.length,
      0,
      `Found ${lawsWhiteInputs.length} Laws inputs with hardcoded bg-white text-slate-900 in High Contrast mode`
    );
  } finally {
    await app.unmount();
  }
});

test('F7.B4 [M3] Mobile Header Alert button never hides its text label with "hidden sm:inline"', async () => {
  const app = await mountApp();
  try {
    const alertBtn = app.rootEl.querySelector('button[aria-label="Alert"]')!;
    assert.equal(
      Boolean(alertBtn.querySelector('.hidden')),
      false,
      'Header Alert button text must stay visible on mobile (<640px)'
    );
  } finally {
    await app.unmount();
  }
});

test('F7.B5 [M3] Opening and closing FullscreenModal moves focus inside dialog and restores focus on close', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    const trigger = findButtonByText(app.rootEl, /My Silence Card/i)!;
    trigger.focus();
    await click(trigger);
    const modal = app.getDialogs()[0];
    const active = getFakeDocument().activeElement;
    assert.equal(
      modal.contains(active),
      true,
      'Opening FullscreenModal must move document.activeElement inside the dialog'
    );
    await pressKey('Escape');
    assert.equal(
      getFakeDocument().activeElement === trigger,
      true,
      'Closing FullscreenModal must restore focus to triggering button'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F8: Court Evidence Camera — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F8.B1 [BASELINE] Microphone denial falls back to video-only recording without aborting', async () => {
  const app = await mountApp({ getUserMediaAudioReject: true });
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');
    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);
    assert.match(app.textContent(), /Court Video Ready/i);
  } finally {
    await app.unmount();
  }
});

test('F8.B2 [BASELINE] Dismissing saved Court Evidence revokes blob URL and clears CameraEvidenceBar', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);

    assert.ok(getEnvState().createdObjectUrls.length >= 1);
    const dismissBtn = app.rootEl.querySelector('button[aria-label="Dismiss saved video notice"]');
    await click(dismissBtn);
    assert.ok(getEnvState().revokedObjectUrls.length >= 1);
    assert.doesNotMatch(app.textContent(), /Court Video Ready/i);
  } finally {
    await app.unmount();
  }
});

test('F8.B3 [M3] Portrait 720x1280 video preserves portrait aspect ratio in canvas drawImage', async () => {
  const app = await mountApp({ videoWidth: 720, videoHeight: 1280 });
  try {
    setVideoDimensions(720, 1280);
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    stepAnimationFrames(1);

    const drawCall = getEnvState().canvasCalls.find((c) => c.op === 'drawImage');
    assert.ok(drawCall);
    const args = drawCall.args;
    const distortedLandscape = args.length === 5 && args[3] === 960 && args[4] === 540;
    assert.equal(distortedLandscape, false, 'Portrait 720x1280 frame must not be stretched to 960x540');
  } finally {
    await app.unmount();
  }
});

test('F8.B4 [M3] Stopping Court Camera releases Wake Lock and removes beforeunload guard', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.ok(getEnvState().wakeLockRequests >= 1, 'Expected Wake Lock request during recording');
    assert.ok(getBeforeUnloadListeners().size >= 1, 'Expected beforeunload guard during recording');

    const ev = dispatchBeforeUnload();
    assert.equal(ev.defaultPrevented, true, 'beforeunload event must be prevented while recording');

    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);
    assert.ok(getEnvState().wakeLockReleases >= 1, 'Expected Wake Lock released on stop');
    assert.equal(getBeforeUnloadListeners().size, 0, 'Expected beforeunload listener removed on stop');
  } finally {
    await app.unmount();
  }
});

test('F8.B5 [M3] Court Camera persists recorded clip in IndexedDB and tolerates Wake Lock rejection', async () => {
  const app = await mountApp({ wakeLockReject: true });
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');

    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);
    assert.ok(getEnvState().indexedDbOpens.length >= 1, 'Expected IndexedDB clip persistence');
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F9: TTS, Privacy & Offline PWA — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F9.B1 [BASELINE] Novelty/robotic OS voices (e.g. Zarvox/Bells) are rejected in favor of clear voices', () => {
  assert.equal(isNoveltyOrRoboticVoiceName('Zarvox'), true);
  assert.equal(isNoveltyOrRoboticVoiceName('Bells'), true);
  const picked = pickHighestQualitySystemVoice(
    [
      { name: 'Zarvox', lang: 'en-US', voiceURI: 'Zarvox', localService: true, default: true } as SpeechSynthesisVoice,
      { name: 'Samantha', lang: 'en-US', voiceURI: 'Samantha', localService: true, default: false } as SpeechSynthesisVoice,
    ],
    'en-US'
  );
  assert.equal(picked?.name, 'Samantha');
});

test('F9.B2 [BASELINE] stopNaturalSpeech cancels active speechSynthesis cleanly', () => {
  resetTestEnv();
  stopNaturalSpeech();
  assert.ok(getEnvState().speechCancelCount >= 1);
});

test('F9.B3 [BASELINE] Express /api/tts/trace rejects malformed payloads with HTTP 400 and records valid traces', async () => {
  const srv = await startEphemeralExpressServer();
  try {
    const bad = await srv.request('/api/tts/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invalid: true }),
    });
    assert.equal(bad.status, 400);

    const good = await srv.request('/api/tts/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        traceId: 'trace_e2e_1',
        stage: 'static_cache',
        ok: true,
        durationMs: 4,
      }),
    });
    assert.equal(good.status, 200);
    const list = await srv.request('/api/tts/trace');
    assert.equal(list.status, 200);
    assert.ok(list.json<{ count: number }>().count >= 1);
  } finally {
    await srv.stop();
  }
});

test('F9.B4 [M3] Failed TTS trace omits or scrubs Personal Card PII (name, phone, medical notes) from /api/tts/trace', async () => {
  resetTestEnv({
    online: true,
    fetchRouter: (url) => {
      if (url.startsWith('/api/tts/synthesize')) {
        return new Response(JSON.stringify({ error: '503' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return null;
    },
  });
  const res = await speakNaturalSpeech(
    'Name: Devon SensitiveUser. Emergency Contact: Pat (602) 555-9911. Notes: Severe asthma inhaler.',
    { targetLang: 'en-US' }
  );
  assert.equal(res.stage, 'system_voice_fallback');
  const traces = getEnvState().fetchCalls.filter((c) => c.url.startsWith('/api/tts/trace'));
  for (const t of traces) {
    assert.doesNotMatch(t.body || '', /Devon SensitiveUser/i);
    assert.doesNotMatch(t.body || '', /555-9911/);
    assert.doesNotMatch(t.body || '', /Severe asthma/i);
  }
});

test('F9.B5 [M3] dist/manifest.webmanifest is valid PWA manifest and dist/sw.js precaches cached TTS audio assets', () => {
  const dist = inspectDist();
  assert.equal(dist.manifestExists, true);
  assert.ok(dist.manifest?.name);
  assert.ok(dist.manifest?.short_name);
  assert.equal(
    dist.swPrecachesAudio,
    true,
    'dist/sw.js must precache cached TTS audio files (.wav/.ogg/.webm/.mp3/.m4a/.opus) for cold offline TTS'
  );
});

// =============================================================================
// F10: Boundary Separation & Ethics/UPL — Boundary & Edge Cases (5 tests)
// =============================================================================

test('F10.B1 [BASELINE] Rendered DOM across all 6 tabs contains zero prohibited backend/agents or backend/business strings', async () => {
  const app = await mountApp();
  try {
    let allDomText = app.textContent();
    for (const tab of [/^Documents$/i, /^Detained$/i, /^Laws & Rights$/i, /^Help$/i]) {
      await click(findButtonByText(app.rootEl, tab));
      allDomText += '\n' + app.textContent();
    }
    assert.doesNotMatch(allDomText, /backend[/\\](agents|business)/i);
    assert.doesNotMatch(allDomText, /\bWhite-Label Firm Edition\b|\bTarget ACV\b|\bLTV:CAC\b|\bFirm Pro\b/i);
    assert.doesNotMatch(allDomText, /Constitutional & Civil Rights Trial Strategist/i);
  } finally {
    await app.unmount();
  }
});

test('F10.B2 [BASELINE] Express /api/policies and /api/state-directory contain zero business pricing or charter strings', async () => {
  const srv = await startEphemeralExpressServer();
  try {
    const policies = await srv.request('/api/policies');
    const dir = await srv.request('/api/state-directory');
    const combined = `${policies.bodyText}\n${dir.bodyText}`;
    assert.doesNotMatch(combined, /backend[/\\](agents|business)/i);
    assert.doesNotMatch(combined, /\bWhite-Label Firm Edition\b|\bTarget ACV\b|\bLTV:CAC\b|\bpay-per-lead\b/i);
  } finally {
    await srv.stop();
  }
});

test('F10.B3 [BASELINE] Document Vault and Personal Card never transmit stored data over fetch on save/display', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setInputValue(app.findByTestId('doc-label-input'), 'Private Passport');
    await setInputValue(app.findByTestId('doc-number-input'), 'P99887766');
    await submitForm(app.rootEl.querySelector('form'));

    const outboundWithSecret = getEnvState().fetchCalls.filter(
      (c) => (c.body || '').includes('P99887766') || c.url.includes('P99887766')
    );
    assert.equal(outboundWithSecret.length, 0);
  } finally {
    await app.unmount();
  }
});

test('F10.B4 [M2] Commercial legal plans section explicitly states no endorsement, no referral fee, and Help page states no attorney-client relationship', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const section = app.findByTestId('monthly-legal-plans-section')!;
    assert.match(section.textContent, /not endorse|no endorsement/i);
    assert.match(section.textContent, /referral|commission|fee|independent/i);
    assert.match(app.textContent(), /attorney-client/i);
  } finally {
    await app.unmount();
  }
});

test('F10.B5 [M3] package.json defines a "test" script and repository contains a scripts/ boundary check', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  assert.ok(pkg.scripts?.test, 'package.json must define a "test" script');
  const scriptsDir = path.join(REPO_ROOT, 'scripts');
  assert.equal(fs.existsSync(scriptsDir), true, 'Expected scripts/ directory for automated boundary checks');
  const entries = fs.readdirSync(scriptsDir);
  assert.ok(entries.length >= 1, 'Expected at least one boundary verification script in scripts/');
  const scan = scanBoundaryTargets(['src', 'index.html', 'public', 'dist']);
  assert.deepEqual(scan.violations, []);
});
