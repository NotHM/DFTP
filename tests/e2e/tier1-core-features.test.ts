import './_helpers/domEnv';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import {
  getBeforeUnloadListeners,
  getEnvState,
  getFakeDocument,
  resetTestEnv,
  setSupportedMimeTypes,
  setVideoDimensions,
  stepAnimationFrames,
} from './_helpers/domEnv';
import {
  click,
  findAllByTestId,
  findButtonByText,
  findByTestId,
  getDialogs,
  getKeyMobileActionButtons,
  hasAdequateTouchHeightClass,
  isSub40pxTapTargetButton,
  mountApp,
  mountComponent,
  pressKey,
  setCheckbox,
  setInputValue,
  setRadio,
  setSelectValue,
  setTextareaValue,
  submitForm,
} from './_helpers/renderHarness';
import { inspectDist, REPO_ROOT, scanBoundaryTargets, startEphemeralExpressServer } from './_helpers/serverAndDist';
import { HelpSection } from '../../src/components/HelpSection';
import { FLASHCARDS, IMMIGRANT_CARDS, OFFICER_ACCOUNTABILITY_PROMPTS, QUICK_PHRASES } from '../../src/data/flashcards';
import { speakNaturalSpeech } from '../../src/utils/naturalTts';

// =============================================================================
// F1: Entry View, Navigation & Deep Links (5 tests)
// =============================================================================

test('F1.1 [BASELINE] Default launch opens Questioning Know Your Rights cards and hidden ?tab=audit opens East Valley Audit', async () => {
  const app = await mountApp();
  try {
    const heading = app.rootEl.querySelector('#questioning-heading');
    assert.ok(heading, 'Expected #questioning-heading on default launch');
    assert.match(heading.textContent, /Questioning/i);
    assert.match(app.textContent(), /5TH AMENDMENT RIGHT TO REMAIN SILENT/i);
    assert.doesNotMatch(app.textContent(), /April 1|Apr 1/i);
  } finally {
    await app.unmount();
  }

  const hiddenApp = await mountApp({ search: '?tab=audit' });
  try {
    assert.ok(hiddenApp.findByTestId('af-odometer-card'), 'Expected hidden East Valley Conduct & Expense Audit via ?tab=audit');
    assert.match(hiddenApp.textContent(), /PHOENIX · MESA · TEMPE · CHANDLER/i);
    await click(hiddenApp.findByTestId('mode-switch-real-btn'));
    assert.ok(hiddenApp.rootEl.querySelector('#questioning-heading'), 'Expected return to Questioning cards');
  } finally {
    await hiddenApp.unmount();
  }
});

test('F1.2 [BASELINE] Deep links ?tab=documents, detained, laws_rights, help, settings open target tabs', async () => {
  const checks: Array<[string, string]> = [
    ['?tab=documents', '#documents-heading'],
    ['?tab=detained', '#detained-heading'],
    ['?tab=laws_rights', '#laws-heading'],
    ['?tab=help', '#help-heading'],
    ['?tab=settings', '#settings-heading'],
  ];
  for (const [search, selector] of checks) {
    const app = await mountApp({ search });
    try {
      const target = app.rootEl.querySelector(selector);
      assert.ok(target, `Expected ${selector} for search ${search}`);
    } finally {
      await app.unmount();
    }
  }
});

test('F1.3 [BASELINE] Deep link ?tab=cards opens Help directory and ?autostart=1 opens Questioning', async () => {
  const cardsApp = await mountApp({ search: '?tab=cards' });
  try {
    assert.ok(cardsApp.rootEl.querySelector('#help-heading'), '?tab=cards should open Help tab');
  } finally {
    await cardsApp.unmount();
  }

  const autoApp = await mountApp({ search: '?autostart=1' });
  try {
    assert.ok(autoApp.rootEl.querySelector('#questioning-heading'), '?autostart=1 should open Questioning');
  } finally {
    await autoApp.unmount();
  }
});

test('F1.4 [BASELINE] Primary nav and LeftMenuDrawer switch cleanly across all 6 tabs', async () => {
  const app = await mountApp();
  try {
    await click(findButtonByText(app.rootEl, /^Documents$/i));
    assert.ok(app.rootEl.querySelector('#documents-heading'));

    await click(findButtonByText(app.rootEl, /^Detained$/i));
    assert.ok(app.rootEl.querySelector('#detained-heading'));

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    assert.ok(app.rootEl.querySelector('#laws-heading'));

    await click(findButtonByText(app.rootEl, /^Help$/i));
    assert.ok(app.rootEl.querySelector('#help-heading'));

    await click(app.findByTestId('left-menu-toggle'));
    const drawer = app.rootEl.querySelector('#dftp-left-drawer');
    assert.ok(drawer, 'Expected LeftMenuDrawer dialog');
    await click(app.findByTestId('drawer-settings-btn'));
    assert.ok(app.rootEl.querySelector('#settings-heading'));
  } finally {
    await app.unmount();
  }
});

test('F1.5 [BASELINE] Urgent Alert button in Header opens red urgent FullscreenModal for active Legal Observer default profile', async () => {
  const app = await mountApp();
  try {
    const alertBtn = app.rootEl.querySelector('button[aria-label="Alert"]');
    assert.ok(alertBtn, 'Expected Alert button in Header');
    await click(alertBtn);
    const dialogs = app.getDialogs();
    assert.equal(dialogs.length, 1);
    assert.match(dialogs[0].className, /bg-red-950/);
    assert.match(dialogs[0].textContent, /PEACEFUL LEGAL OBSERVER/i);
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F2: Flashcards, Constitutional Accuracy & Scenarios (6 tests)
// =============================================================================

test('F2.1 [BASELINE] Questioning scenario tabs filter cards across car, street, home, work, and all', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    await click(app.findByTestId('questioning-scenario-car'));
    assert.match(app.textContent(), /TRAFFIC STOP: HANDS ON WHEEL/i);
    assert.doesNotMatch(app.textContent(), /AT MY HOME: KEEP DOOR CLOSED/i);

    await click(app.findByTestId('questioning-scenario-home'));
    assert.match(app.textContent(), /AT MY HOME: KEEP DOOR CLOSED/i);
    assert.doesNotMatch(app.textContent(), /TRAFFIC STOP: HANDS ON WHEEL/i);

    await click(app.findByTestId('questioning-scenario-work'));
    assert.match(app.textContent(), /NON-PUBLIC AREAS REQUIRE A WARRANT/i);

    await click(app.findByTestId('questioning-scenario-street'));
    assert.match(app.textContent(), /AM I BEING DETAINED, OR AM I FREE TO LEAVE/i);

    await click(app.findByTestId('questioning-scenario-all'));
    assert.match(app.textContent(), /TRAFFIC STOP: HANDS ON WHEEL/i);
    assert.match(app.textContent(), /AT MY HOME: KEEP DOOR CLOSED/i);
  } finally {
    await app.unmount();
  }
});

test('F2.2 [BASELINE] Detained Custody & Counsel scenario tabs filter detained cards and prompts', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(app.findByTestId('detained-scenario-car'));
    assert.match(app.textContent(), /DETAINED FROM VEHICLE/i);
    assert.doesNotMatch(app.textContent(), /DETAINED AT HOME \/ WORK/i);

    await click(app.findByTestId('detained-scenario-home'));
    assert.match(app.textContent(), /AT HOME OR WORK: I DO NOT CONSENT/i);
    assert.match(app.textContent(), /Edwards/i);
  } finally {
    await app.unmount();
  }
});

test('F2.3 [M2] Silence & interpreter cards avoid ambiguous "may or may not be deaf, mute" wording', async () => {
  const app = await mountApp();
  try {
    const qText = app.textContent();
    assert.doesNotMatch(qText, /may or may not be deaf,?\s*mute/i);
    for (const card of [...FLASHCARDS, ...IMMIGRANT_CARDS]) {
      assert.doesNotMatch(
        `${card.headline} ${card.body}`,
        /may or may not be deaf,?\s*mute/i,
        `Card ${card.id} still contains ambiguous "may or may not be deaf, mute"`
      );
      if (card.i18n) {
        for (const [lang, loc] of Object.entries(card.i18n)) {
          assert.doesNotMatch(
            `${loc.headline} ${loc.body}`,
            /may or may not be deaf,?\s*mute/i,
            `Card ${card.id} (${lang}) contains ambiguous phrasing`
          );
        }
      }
    }
  } finally {
    await app.unmount();
  }
});

test('F2.4 [M2] Driver traffic-stop guidance includes physical license warning and AZ A.R.S. § 13-2412', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    await click(app.findByTestId('questioning-scenario-car'));
    const carText = app.textContent();
    assert.match(
      carText,
      /physical.{0,30}(license|driver.?s license|id)|digital.{0,30}(copy|image|photo).{0,30}not.{0,20}(replace|substitute|accepted)/i,
      'Traffic stop cards must warn drivers to carry/produce physical license where required by state law'
    );

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    const lawsText = app.textContent();
    assert.match(
      `${carText}\n${lawsText}`,
      /13-2412|stop[- ]and[- ]identify/i,
      'Arizona default jurisdiction or traffic cards should include A.R.S. § 13-2412 Stop-and-Identify guidance'
    );
  } finally {
    await app.unmount();
  }
});

test('F2.5 [M2] Post-Miranda silence trap warning, checkpoint, minor, and neurodivergent cards are reachable', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    let combinedText = app.textContent();
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    combinedText += '\n' + app.textContent();
    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    await click(findButtonByText(app.rootEl, /Know Your Rights/i));
    combinedText += '\n' + app.textContent();

    assert.match(
      combinedText,
      /salinas|berghuis|stop talking to preserve|waive miranda|merely (stay|remain)ing silent|must (clearly|explicitly) (state|invoke|display)/i,
      'Expected post-Miranda / Berghuis / Salinas silence-invocation warning in UI'
    );
    assert.match(combinedText, /checkpoint/i, 'Expected checkpoint rights card in UI');
    assert.match(combinedText, /minor|juvenile/i, 'Expected minor/juvenile rights card in UI');
    assert.match(
      combinedText,
      /neurodivergent|autis|sensory/i,
      'Expected neurodivergent/sensory communication card in UI'
    );
  } finally {
    await app.unmount();
  }
});

test('F2.6 [M3] Medical / VRI failure cards and Quick Phrases are reachable in the rendered UI', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    let allViewsText = app.textContent();
    for (const tabLabel of [/^Documents$/i, /^Detained$/i, /^Laws & Rights$/i, /^Help$/i]) {
      await click(findButtonByText(app.rootEl, tabLabel));
      allViewsText += '\n' + app.textContent();
    }
    assert.match(
      allViewsText,
      /QUALIFIED MEDICAL INTERPRETER/i,
      'Expected medical-emergency card reachable in UI'
    );
    assert.match(
      allViewsText,
      /VIDEO INTERPRETER \(VRI\) IS NOT EFFECTIVE/i,
      'Expected vri-not-working card reachable in UI'
    );
    const anyQuickPhraseRendered = QUICK_PHRASES.some((phrase) =>
      allViewsText.toLowerCase().includes(phrase.toLowerCase())
    );
    assert.ok(anyQuickPhraseRendered, 'Expected QUICK_PHRASES to be wired into UI');
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F3: Doorstep Warrant Checker & Red Cards (5 tests)
// =============================================================================

test('F3.1 [BASELINE] Doorstep & Warrants sub-tab renders 4 Red Cards and opens FullscreenModal', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    assert.match(app.textContent(), /I DO NOT CONSENT TO YOUR ENTRY/i);
    assert.match(app.textContent(), /I WILL NOT SIGN ANY DOCUMENT/i);
    await click(findButtonByText(app.rootEl, /I DO NOT CONSENT TO YOUR ENTRY/i));
    const dialogs = app.getDialogs();
    assert.equal(dialogs.length, 1);
    assert.match(dialogs[0].textContent, /Form I-200/i);
  } finally {
    await app.unmount();
  }
});

test('F3.2 [BASELINE] Warrant Checker defaults to unverified/non-entry, flips to judicial when readable & all checked, and Reset clears', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const verdict = () => app.findByTestId('warrant-verdict')?.textContent || '';
    assert.match(verdict(), /UNABLE TO VERIFY|NOT A JUDICIAL WARRANT/i);

    const readableBtn = app.findByTestId('warrant-inspect-yes');
    if (readableBtn) {
      await click(readableBtn);
      assert.match(verdict(), /NOT A JUDICIAL WARRANT/i);
    }

    const checkboxes = app.rootEl.querySelectorAll('input[type="checkbox"]');
    assert.ok(checkboxes.length >= 4, 'Expected at least 4 warrant checkboxes');
    for (const cb of checkboxes) {
      await setCheckbox(cb, true);
    }
    assert.match(verdict(), /JUDICIAL.*WARRANT|APPEARS TO MEET JUDICIAL WARRANT CRITERIA/i);

    await click(findButtonByText(app.rootEl, /^Reset$/i));
    assert.match(verdict(), /UNABLE TO VERIFY|NOT A JUDICIAL WARRANT/i);
  } finally {
    await app.unmount();
  }
});

test('F3.3 [BASELINE] Arabic (ar) applies dir="rtl" on main and modal body while keeping EN box dir="ltr"', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    const select = app.rootEl.querySelector('#reading-lang-select');
    await setSelectValue(select, 'ar');

    const main = app.rootEl.querySelector('main');
    assert.equal(main?.getAttribute('dir'), 'rtl');

    await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));
    await click(app.rootEl.querySelector('button[aria-label="تنبيه"]'));
    const dialogs = app.getDialogs();
    const modal = dialogs[dialogs.length - 1];
    assert.ok(modal, 'Expected modal dialog');
    const rtlBody = modal.querySelector('[dir="rtl"]');
    const ltrBox = modal.querySelector('[dir="ltr"]');
    assert.ok(rtlBody, 'Expected RTL modal body for Arabic');
    assert.ok(ltrBox, 'Expected LTR English statement box inside RTL modal');
  } finally {
    await app.unmount();
  }
});

test('F3.4 [M2] Warrant Checker covers arrest vs search warrant (Payton/Steagald), unable-to-verify, and 1-tap CTA', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const text = app.textContent();
    assert.match(
      text,
      /arrest warrant|search warrant|payton|steagald/i,
      'Expected arrest vs search warrant distinction in Doorstep Warrant Checker'
    );
    assert.match(
      text,
      /unable to verify|cannot verify|unclear/i,
      'Expected unable-to-verify option in Warrant Checker'
    );
    const verdictBox = app.findByTestId('warrant-verdict');
    assert.ok(verdictBox);
    const ctaBtn =
      findButtonByText(verdictBox, /display|show|speak|card/i) ||
      findButtonByText(verdictBox.parentNode!, /display.*response|speak.*response|show.*doorstep/i);
    assert.ok(ctaBtn, 'Expected 1-tap Display/Speak Response CTA in Warrant Checker verdict area');
  } finally {
    await app.unmount();
  }
});

test('F3.5 [M2] Accountability prompts and scenario tabs translate when Spanish (es) is active', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await setSelectValue(app.rootEl.querySelector('#reading-lang-select'), 'es');
    await click(findButtonByText(app.rootEl, /Close left menu|Cerrar/i) || app.rootEl.querySelector('button[aria-label="Close left menu"]'));

    const carTab = app.findByTestId('questioning-scenario-car');
    assert.ok(carTab);
    assert.doesNotMatch(
      carTab.textContent,
      /^In a Car$/i,
      'Scenario tab should be localized in Spanish instead of hardcoded English'
    );

    const anyEsPrompt = OFFICER_ACCOUNTABILITY_PROMPTS.some((p) =>
      Boolean((p as unknown as { i18n?: Record<string, unknown> }).i18n?.es)
    );
    assert.ok(anyEsPrompt, 'Expected OFFICER_ACCOUNTABILITY_PROMPTS to include Spanish i18n');
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F4: Document Vault & Clipboard Resilience (5 tests)
// =============================================================================

test('F4.1 [BASELINE] Document Vault stores document locally, masks ID number, and toggles Reveal/Hide', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setInputValue(app.findByTestId('doc-label-input'), 'Arizona DL');
    await setInputValue(app.findByTestId('doc-number-input'), 'D98765432');
    await submitForm(app.rootEl.querySelector('form'));

    const card = app.findByTestId('stored-doc-card-drivers_license');
    assert.ok(card, 'Expected stored document card');
    assert.match(card.textContent, /•••••5432/);
    assert.doesNotMatch(card.textContent, /D98765432/);

    await click(findButtonByText(card, /Reveal/i));
    assert.match(card.textContent, /D98765432/);
    await click(findButtonByText(card, /Hide/i));
    assert.doesNotMatch(card.textContent, /D98765432/);
  } finally {
    await app.unmount();
  }
});

test('F4.2 [BASELINE] Stored document opens in FullscreenModal with Riley v. California possession notice', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setInputValue(app.findByTestId('doc-number-input'), 'POL-445566');
    await submitForm(app.rootEl.querySelector('form'));

    const card = app.findByTestId('stored-doc-card-drivers_license');
    await click(findButtonByText(card!, /Show Full Screen/i));
    const dialogs = app.getDialogs();
    assert.equal(dialogs.length, 1);
    assert.match(dialogs[0].textContent, /Riley v\. California/i);
    assert.match(dialogs[0].textContent, /POL-445566/);
  } finally {
    await app.unmount();
  }
});

test('F4.3 [BASELINE] Individual Clear and 2-tap Clear All remove documents from UI and localStorage', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setInputValue(app.findByTestId('doc-label-input'), 'Doc One');
    await setInputValue(app.findByTestId('doc-number-input'), '11112222');
    await submitForm(app.rootEl.querySelector('form'));

    await setInputValue(app.findByTestId('doc-label-input'), 'Doc Two');
    await setInputValue(app.findByTestId('doc-number-input'), '33334444');
    await submitForm(app.rootEl.querySelector('form'));

    assert.equal(app.findAllByTestId('stored-doc-card-drivers_license').length, 2);
    await click(findButtonByText(app.findByTestId('stored-doc-card-drivers_license')!, /^Clear$/i));
    assert.equal(app.findAllByTestId('stored-doc-card-drivers_license').length, 1);

    await click(app.findByTestId('clear-all-docs-btn'));
    assert.match(app.findByTestId('clear-all-docs-btn')!.textContent, /Confirm Clear All/i);
    await click(app.findByTestId('clear-all-docs-btn'));
    assert.ok(app.findByTestId('documents-empty-state'));
  } finally {
    await app.unmount();
  }
});

test('F4.4 [M3] Document Vault allows gallery upload (no capture="environment") and warns about physical ID', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    const fileInput = app.rootEl.querySelector('input[type="file"]');
    assert.ok(fileInput, 'Expected file input in DocumentsSection');
    assert.equal(
      fileInput.hasAttribute('capture'),
      false,
      'File input must not force capture="environment" so users can pick from gallery'
    );
    assert.match(
      app.textContent(),
      /physical.{0,30}(license|id|document)|not a legal substitute/i,
      'DocumentsSection must warn drivers that digital scans do not replace physical license where required'
    );
  } finally {
    await app.unmount();
  }
});

test('F4.5 [M3] Document Vault surfaces storage quota error instead of silently losing documents', async () => {
  const app = await mountApp({ search: '?tab=documents', quotaExceeded: true });
  try {
    await setInputValue(app.findByTestId('doc-label-input'), 'Quota Test ID');
    await setInputValue(app.findByTestId('doc-number-input'), 'Q99988877');
    await submitForm(app.rootEl.querySelector('form'));
    await app.flushAsync(20);

    const text = app.textContent();
    assert.match(
      text,
      /storage full|quota|unable to save|could not persist/i,
      'Expected visible quota/storage error warning when storage throws QuotaExceededError'
    );
    assert.doesNotMatch(
      text,
      /Stored "Quota Test ID" locally on this device/i,
      'Must not claim document was stored when storage failed'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F5: Laws, 56-City Policies, Quote Builder & Know Your Rights (5 tests)
// =============================================================================

test('F5.1 [BASELINE] Laws & Rights loads Phoenix, AZ by default and switches among 56 preloaded cities', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const banner = app.findByTestId('active-city-policy-banner');
    assert.ok(banner);
    assert.match(banner.textContent, /Phoenix, Arizona/i);

    const citySelect = app.findByTestId('law-city-select');
    assert.ok(citySelect);
    assert.equal(citySelect.options.length, 56);

    await setSelectValue(citySelect, 'ca_sacramento');
    assert.match(app.findByTestId('active-city-policy-banner')!.textContent, /Sacramento, California/i);
  } finally {
    await app.unmount();
  }
});

test('F5.2 [BASELINE] Preset Quote Bundles queue citations and Copy Log generates formatted incident log', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    await click(findButtonByText(app.rootEl, /De-escalation & Force Limit Bundle/i));
    const count = Number(app.findByTestId('selected-law-count')?.textContent || '0');
    assert.ok(count >= 1, 'Expected preset bundle to queue >=1 citations');

    await setInputValue(app.rootEl.querySelector('#incident-location'), 'Mill Ave & University');
    await setInputValue(app.rootEl.querySelector('#incident-badge'), 'Badge 412');
    await click(findButtonByText(app.rootEl, /^Copy Log$/i));

    const copied = getEnvState().copiedTexts[0] || '';
    assert.match(copied, /DFTP LEGAL CITATION & INCIDENT LOG/);
    assert.match(copied, /Mill Ave & University/);
    assert.match(copied, /Badge 412/);
  } finally {
    await app.unmount();
  }
});

test('F5.3 [BASELINE] Custom local order validates required fields and adds custom citation to Quote Builder', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const forms = app.rootEl.querySelectorAll('form');
    const customForm = forms[forms.length - 1];
    await submitForm(customForm);
    assert.ok(app.rootEl.querySelector('[role="alert"]'), 'Expected validation alert on empty custom law');

    await setInputValue(app.rootEl.querySelector('#custom-law-citation'), 'Tempe GO 12.1');
    await setInputValue(app.rootEl.querySelector('#custom-law-title'), 'Body Camera Activation');
    await setTextareaValue(app.rootEl.querySelector('#custom-law-quote'), 'Officers shall activate BWC prior to contact.');
    await submitForm(customForm);

    assert.match(app.textContent(), /Tempe GO 12\.1/);
    assert.match(app.textContent(), /Custom Local|User-Entered Order/);
  } finally {
    await app.unmount();
  }
});

test('F5.4 [BASELINE] Know Your Rights sub-tab filters plain-language guides by search query', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    await click(findButtonByText(app.rootEl, /Know Your Rights/i));
    assert.ok(app.rootEl.querySelector('#rights-heading'));
    await setInputValue(app.rootEl.querySelector('#rights-search'), 'VRI');
    assert.match(app.textContent(), /Hospitals, Clinics & Emergency Medical Care/i);
    assert.doesNotMatch(app.textContent(), /Traffic Stops & Passenger Rights/i);
  } finally {
    await app.unmount();
  }
});

test('F5.5 [M2] Paraphrased city policy summaries are labeled as summaries rather than verbatim legal quotes', async () => {
  const { I18N } = await import('../../src/data/languages');
  assert.doesNotMatch(
    I18N.en.laws_subtitle,
    /verbatim legal quotes/i,
    'I18N.en.laws_subtitle must not claim paraphrased city policy summaries are verbatim legal quotes'
  );
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const text = app.textContent();
    assert.doesNotMatch(
      text,
      /\bautomate verbatim legal quotes\b/i,
      'Must not mislabel paraphrased city policy summaries as verbatim legal quotes'
    );
    assert.match(
      text,
      /paraphrased|policy summar|summary of (local|department) policy/i,
      'Expected explicit summary labeling on city policy entries'
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F6: Help, 50-State Directory, Legal Plans & Offline API Degradation (5 tests)
// =============================================================================

test('F6.1 [BASELINE] Help renders 50-state+DC directory selector and switches between states', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const dirSelect = app.findByTestId('state-directory-select');
    assert.ok(dirSelect);
    assert.equal(dirSelect.options.length, 51);
    await setSelectValue(dirSelect, 'NY');
    assert.match(app.findByTestId('state-crawled-directory')!.textContent, /in NY/i);
  } finally {
    await app.unmount();
  }
});

test('F6.2 [BASELINE] Save as My Lawyer updates Urgent Alert FullscreenModal with clickable tel: dial link', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const dir = app.findByTestId('state-crawled-directory')!;
    const saveBtn = findButtonByText(dir, /Save as My Lawyer/i);
    assert.ok(saveBtn);
    await click(saveBtn);

    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const modal = app.getDialogs()[0];
    const bar = findByTestId(modal, 'urgent-lawyer-bar')!;
    const callLink = bar.querySelector('a[href^="tel:"]');
    assert.ok(callLink, 'Expected tel: link for saved lawyer in urgent-lawyer-bar');
    assert.match(callLink.textContent, /Call Your Lawyer/i);
  } finally {
    await app.unmount();
  }
});

test('F6.3 [BASELINE] Help renders 4 Monthly Legal Plans and 4 free national public defender directories', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    assert.ok(app.findByTestId('legal-plan-turnsignl'));
    assert.ok(app.findByTestId('legal-plan-legalshield'));
    assert.ok(app.findByTestId('legal-plan-arag-metlife'));
    assert.ok(app.findByTestId('legal-plan-offtherecord'));
    assert.match(app.textContent(), /LawHelp\.org/);
    assert.match(app.textContent(), /LSC\.gov/);
    assert.match(app.textContent(), /NLADA/);
  } finally {
    await app.unmount();
  }
});

test('F6.4 [M2] Help avoids claiming OSM listings are "verified offices" and discloses commercial plan non-endorsement', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const text = app.textContent();
    assert.doesNotMatch(text, /\bverified office/i, 'Must not claim unverified OSM POIs are verified offices');
    const plansSection = app.findByTestId('monthly-legal-plans-section')!;
    assert.match(
      plansSection.textContent,
      /not endorse|no endorsement|no referral|do not receive|informational/i,
      'Monthly Legal Plans section must include non-endorsement / no-referral-fee disclosure'
    );
  } finally {
    await app.unmount();
  }
});

test('F6.5 [M3] Help mounts offline without displaying a red role="alert" error banner on initial load', async () => {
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
    const alertBanner = handle.rootEl.querySelector('[role="alert"]');
    assert.equal(
      Boolean(alertBanner),
      false,
      'Offline mount in HelpSection should degrade calmly without flashing a red role="alert" banner'
    );
  } finally {
    await handle.unmount();
  }
});

// =============================================================================
// F7: Fullscreen Display, Personal Card, Urgent Lawyer Bar & UX/A11y (6 tests)
// =============================================================================

test('F7.1 [BASELINE] Personal Card reflects customized profile mode, methods, emergency contact, and attorney', async () => {
  const app = await mountApp({ search: '?tab=settings' });
  try {
    await setInputValue(app.rootEl.querySelector('#prof-name'), 'Jordan Doe');
    await setInputValue(app.rootEl.querySelector('#prof-attorney'), 'Public Defender (480) 555-0199');
    await setInputValue(app.rootEl.querySelector('#prof-contact-name'), 'Alex Doe');
    await setInputValue(app.rootEl.querySelector('#prof-contact-phone'), '(480) 555-0100');
    await submitForm(app.rootEl.querySelector('form'));

    await click(findButtonByText(app.rootEl, /Preview Full-Screen Card/i));
    const modal = app.getDialogs()[0];
    assert.match(modal.textContent, /Jordan Doe/);
    assert.match(modal.textContent, /Public Defender \(480\) 555-0199/);
    assert.match(modal.textContent, /Alex Doe/);
  } finally {
    await app.unmount();
  }
});

test('F7.2 [BASELINE] FullscreenModal supports Flip 180°, Escape key close, and 4th Amendment device footer', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    await click(findButtonByText(app.rootEl, /My Silence Card/i));
    assert.equal(app.getDialogs().length, 1);
    assert.match(app.getDialogs()[0].textContent, /4th Amendment Notice/i);

    const flipBtn = app.rootEl.querySelector('button[aria-label="Flip display 180 degrees"]');
    await click(flipBtn);
    assert.equal(flipBtn?.getAttribute('aria-pressed'), 'true');
    assert.ok(app.getDialogs()[0].querySelector('.rotate-180'));

    await pressKey('Escape');
    assert.equal(app.getDialogs().length, 0);
  } finally {
    await app.unmount();
  }
});

test('F7.3 [BASELINE] Urgent Lawyer Bar provides Non-Emergency municipal dispatch (never 911) and expands free directories', async () => {
  const app = await mountApp();
  try {
    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const bar = app.findByTestId('urgent-lawyer-bar')!;
    const nonEmerg = app.findByTestId('non-emergency-call-btn')!;
    assert.ok(nonEmerg);
    assert.notEqual(nonEmerg.getAttribute('href'), 'tel:911');
    assert.match(nonEmerg.getAttribute('href') || '', /^tel:/);

    await click(findButtonByText(bar, /More Free Defenders & Legal Aid/i));
    assert.match(bar.textContent, /LawHelp\.org/i);
    assert.match(bar.textContent, /NLADA/i);
  } finally {
    await app.unmount();
  }
});

test('F7.4 [BASELINE] High Contrast toggle adds dark class to documentElement and switches app styling', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-contrast-btn'));
    assert.ok(getFakeDocument().documentElement.classList.contains('dark'));
    assert.match(app.rootEl.children[0].className, /bg-black/);
  } finally {
    await app.unmount();
  }
});

test('F7.5 [M3] FullscreenModal supports Display-Only Touch-Lock mode protecting against accidental taps', async () => {
  const app = await mountApp();
  try {
    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const modal = app.getDialogs()[0];
    const lockBtn = findButtonByText(modal, /lock|touch-lock/i);
    assert.ok(lockBtn, 'Expected Display-Only Touch-Lock toggle button in FullscreenModal');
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
        'Flip button must not toggle while Display-Only Touch-Lock is engaged'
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
      'FullscreenModal must remain open when Close or Escape is triggered while Touch-Lock is engaged'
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
    assert.equal(
      app.getDialogs().length,
      0,
      'FullscreenModal must close normally once Display-Only Touch-Lock is unlocked'
    );
  } finally {
    await app.unmount();
  }
});

test('F7.6 [M3] Interactive buttons enforce >=40px tap targets and mobile Alert button displays visible text', async () => {
  const app = await mountApp();
  try {
    const alertBtn = app.rootEl.querySelector('button[aria-label="Alert"]')!;
    const hiddenSpan = alertBtn.querySelector('.hidden');
    assert.equal(Boolean(hiddenSpan), false, 'Mobile Alert button must not hide its label with hidden sm:inline');

    const buttons = app.rootEl.querySelectorAll('button');
    const undersized = buttons.filter((b) => isSub40pxTapTargetButton(b));
    assert.equal(
      undersized.length,
      0,
      `Found ${undersized.length} button(s) using sub-40px height classes: ${undersized.map((b) => b.textContent.trim()).join(', ')}`
    );

    const keyButtons = getKeyMobileActionButtons(app.rootEl);
    assert.ok(keyButtons.length >= 3, 'Expected key mobile action buttons in Header/Nav');
    const missingMinHeight = keyButtons.filter((b) => !hasAdequateTouchHeightClass(b.className));
    assert.equal(
      missingMinHeight.length,
      0,
      `Key mobile action button(s) lack >=40px touch height class: ${missingMinHeight.map((b) => b.textContent.trim() || b.getAttribute('aria-label')).join(', ')}`
    );
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F8: Court Evidence Camera, Audio/Lens Switching, Aspect Ratio & Persistence (5 tests)
// =============================================================================

test('F8.1 [BASELINE] Record acquires camera stream, burns timestamps into canvas, and computes SHA-256 on stop', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');

    const drawOps = getEnvState().canvasCalls;
    assert.ok(drawOps.some((c) => c.op === 'fillText' && String(c.args[0]).includes('DFTP TIMESTAMPED COURT VIDEO')));

    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);

    assert.match(app.textContent(), /Court Video Ready/i);
    assert.match(app.textContent(), /SHA-256: [0-9a-f]{64}/i);
  } finally {
    await app.unmount();
  }
});

test('F8.2 [BASELINE] Camera permission denial renders graceful error banner in CameraEvidenceBar', async () => {
  const app = await mountApp({ getUserMediaReject: true });
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.match(app.textContent(), /Camera stream unavailable/i);
    await click(findButtonByText(app.rootEl, /^Dismiss$/i));
    assert.doesNotMatch(app.textContent(), /Camera stream unavailable/i);
  } finally {
    await app.unmount();
  }
});

test('F8.3 [M3] iOS video/mp4 fallback uses video/mp4 MIME type and matching .mp4 download filename', async () => {
  const app = await mountApp({ supportedMimeTypes: ['video/mp4'] });
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);

    assert.ok(
      getEnvState().mediaRecorderMimes.some((m) => m.includes('video/mp4')),
      'Expected MediaRecorder to select video/mp4 when WebM is unsupported'
    );
    const downloadLink = app.rootEl.querySelector('a[download]');
    assert.ok(downloadLink, 'Expected Download Video anchor');
    assert.match(
      downloadLink.getAttribute('download') || '',
      /\.mp4$/i,
      'Download filename must end in .mp4 when recorded as video/mp4'
    );
  } finally {
    await app.unmount();
  }
});

test('F8.4 [M3] Live Front/Rear lens switch stops old video & audio tracks cleanly without leaking tracks', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.equal(getEnvState().mediaTracks.filter((t) => t.kind === 'audio' && !t.stopped).length, 1);

    const frontRadio = app.rootEl.querySelector('input[type="radio"][name="camera-facing"][value="user"]');
    await setRadio(frontRadio);
    await app.flush();

    const unstoppedVideo = getEnvState().mediaTracks.filter(
      (t) => t.kind === 'video' && t.facing !== 'canvas' && !t.stopped
    );
    const unstoppedAudio = getEnvState().mediaTracks.filter((t) => t.kind === 'audio' && !t.stopped);
    assert.equal(unstoppedVideo.length, 1, 'Expected exactly 1 active camera video track after lens switch');
    assert.equal(unstoppedAudio.length, 1, 'Expected exactly 1 active audio track (no leaked audio track)');
  } finally {
    await app.unmount();
  }
});

test('F8.5 [M3] Portrait camera stream preserves aspect ratio, acquires Wake Lock, guards beforeunload, and writes IndexedDB', async () => {
  const app = await mountApp({ videoWidth: 720, videoHeight: 1280 });
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    stepAnimationFrames(1);

    const drawCall = getEnvState().canvasCalls.find((c) => c.op === 'drawImage');
    assert.ok(drawCall, 'Expected canvas drawImage call');
    // Verify portrait 720x1280 is not stretched across full 960x540 landscape
    const args = drawCall.args;
    const isStretched960x540 = args.length === 5 && args[3] === 960 && args[4] === 540;
    assert.equal(isStretched960x540, false, 'Portrait 720x1280 video must not be stretched onto 960x540');

    assert.ok(getEnvState().wakeLockRequests >= 1, 'Expected Screen Wake Lock request while recording');
    assert.ok(getBeforeUnloadListeners().size >= 1, 'Expected beforeunload guard while recording');

    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(40);

    assert.ok(getEnvState().wakeLockReleases >= 1, 'Expected Wake Lock release after stopping');
    assert.equal(getBeforeUnloadListeners().size, 0, 'Expected beforeunload guard removed after stopping');
    assert.ok(getEnvState().indexedDbOpens.length >= 1, 'Expected recorded clip persisted in IndexedDB');
  } finally {
    await app.unmount();
  }
});

// =============================================================================
// F9: TTS 5-Tier Fallback, Privacy & Offline PWA (5 tests)
// =============================================================================

test('F9.1 [BASELINE] Static cached TTS phrase fetches /tts-cache/<key>.<audio> and plays audio locally', async () => {
  resetTestEnv();
  const res = await speakNaturalSpeech(OFFICER_ACCOUNTABILITY_PROMPTS[0].question, {
    targetLang: 'en-US',
  });
  assert.equal(res.stage, 'static_cache');
  assert.ok(getEnvState().audioPlayCount >= 1);
  assert.ok(
    getEnvState().fetchCalls.some((c) => /\/tts-cache\/.*\.(wav|ogg|webm|mp3|m4a|opus)$/i.test(c.url))
  );
});

test('F9.2 [BASELINE] Non-English reading language defaults spoken TTS output to en-US unless overridden', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await setSelectValue(app.rootEl.querySelector('#reading-lang-select'), 'es');
    await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));

    const speakBtn = app.rootEl.querySelector('article button');
    assert.ok(speakBtn, 'Expected Speak button on accountability prompt');
    await click(speakBtn);
    await app.flushAsync(80);
    const synthCalls = getEnvState().fetchCalls.filter((c) => c.url.includes('/api/tts/synthesize'));
    if (synthCalls.length > 0) {
      assert.match(synthCalls[0].body || '', /"lang":"en-US"/);
    } else {
      assert.ok(getEnvState().audioPlayCount >= 1 || getEnvState().spokenUtterances.every((u) => u.lang === 'en-US'));
    }
  } finally {
    await app.unmount();
  }
});

test('F9.3 [BASELINE] Uncached phrase falls back cleanly to system speechSynthesis when offline', async () => {
  resetTestEnv({ online: false, fetchOffline: true });
  const res = await speakNaturalSpeech('Unique custom officer encounter phrase offline test 12345.', {
    targetLang: 'en-US',
    speechRate: 0.9,
  });
  assert.equal(res.stage, 'system_voice_fallback');
  assert.equal(getEnvState().spokenUtterances.length, 1);
  assert.equal(getEnvState().spokenUtterances[0].lang, 'en-US');
});

test('F9.4 [M3] Failed TTS trace omits or scrubs Personal Card PII from /api/tts/trace', async () => {
  resetTestEnv({
    online: true,
    fetchRouter: (url) => {
      if (url.startsWith('/api/tts/synthesize')) {
        return new Response(JSON.stringify({ error: 'Offline' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return null;
    },
  });
  const sensitiveText =
    'Name: Maria PrivacyTest. Attorney: Jane Counsel (480) 555-7788. Notes: Severe insulin dependency.';
  const res = await speakNaturalSpeech(sensitiveText, { targetLang: 'en-US' });
  assert.equal(res.stage, 'system_voice_fallback');

  const tracePosts = getEnvState().fetchCalls.filter((c) => c.url.startsWith('/api/tts/trace'));
  for (const post of tracePosts) {
    const body = post.body || '';
    assert.doesNotMatch(body, /Maria PrivacyTest/i, 'TTS trace must not transmit user name PII');
    assert.doesNotMatch(body, /555-7788/, 'TTS trace must not transmit attorney/contact phone PII');
    assert.doesNotMatch(body, /insulin dependency/i, 'TTS trace must not transmit medical notes PII');
  }
});

test('F9.5 [M3] Production dist/sw.js precaches static TTS audio assets and handles offline WASM', () => {
  const dist = inspectDist();
  assert.equal(dist.distExists, true, 'Expected dist/ build output on disk');
  assert.equal(dist.swExists, true, 'Expected dist/sw.js');
  assert.ok(
    dist.audioCount >= 80,
    `Expected >=80 cached audio files in dist/tts-cache/, found ${dist.audioCount}`
  );
  assert.equal(
    dist.swPrecachesAudio,
    true,
    'Workbox dist/sw.js precacheAndRoute must precache cached TTS audio files (.wav/.ogg/.webm/.mp3/.m4a/.opus) for cold offline TTS playback'
  );
  assert.equal(
    dist.swHasWasmOfflineSupport,
    true,
    'Workbox dist/sw.js must support caching ONNX .wasm files for offline browser TTS'
  );
});

// =============================================================================
// F10: Boundary Separation & Ethics/UPL Disclosures (5 tests)
// =============================================================================

test('F10.1 [BASELINE] Static boundary scan of src/, index.html, and public/ finds zero backend/agents or backend/business references', () => {
  const result = scanBoundaryTargets(['src', 'index.html', 'public']);
  assert.ok(result.filesScanned > 10);
  assert.deepEqual(
    result.violations,
    [],
    `Boundary violations found in client sources: ${JSON.stringify(result.violations)}`
  );
});

test('F10.2 [BASELINE] Production dist/ bundle contains zero backend/agents, backend/business, charter titles, or white-label pricing', () => {
  const dist = inspectDist();
  assert.equal(dist.distExists, true);
  const result = scanBoundaryTargets(['dist']);
  assert.deepEqual(
    result.violations,
    [],
    `Boundary violations found in dist/: ${JSON.stringify(result.violations)}`
  );
});

test('F10.3 [BASELINE] Live Express server serves /api/health, /api/policies, /api/state-directory, /api/non-emergency, /api/legal-plans', async () => {
  const srv = await startEphemeralExpressServer();
  try {
    const health = await srv.request('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json<{ ok: boolean }>().ok, true);

    const policies = await srv.request('/api/policies?city=az_tempe');
    assert.equal(policies.status, 200);
    assert.equal(policies.json<{ selectedCity: { key: string } }>().selectedCity.key, 'az_tempe');

    const dir = await srv.request('/api/state-directory?state=AZ');
    assert.equal(dir.status, 200);
    assert.equal(dir.json<{ selectedState: { stateCode: string } }>().selectedState.stateCode, 'AZ');

    const nonEmerg = await srv.request('/api/non-emergency?jurisdiction=az_tempe');
    assert.equal(nonEmerg.status, 200);
    assert.notEqual(nonEmerg.json<{ dialHref: string }>().dialHref, 'tel:911');

    const plans = await srv.request('/api/legal-plans');
    assert.equal(plans.status, 200);
    assert.ok(plans.json<{ count: number }>().count >= 4);
  } finally {
    await srv.stop();
  }
});

test('F10.4 [M2] Interactive decision screens surface UPL not-legal-advice notice', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    const uplRegex = /not legal advice|educational|informational(\s+\w+)?\s+only|no attorney-client/i;
    assert.match(app.textContent(), uplRegex, 'Questioning screen must surface UPL notice');

    await click(findButtonByText(app.rootEl, /^Detained$/i));
    assert.match(app.textContent(), uplRegex, 'Detained screen must surface UPL notice');

    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    assert.match(app.textContent(), uplRegex, 'Warrant Checker screen must surface UPL notice');

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    assert.match(app.textContent(), uplRegex, 'Laws screen must surface UPL notice');

    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    assert.match(app.getDialogs()[0].textContent, uplRegex, 'FullscreenModal must surface UPL notice');
  } finally {
    await app.unmount();
  }
});

test('F10.5 [M2] Accountability prompt acc-1a-recording uses calm, non-escalatory legal wording', async () => {
  const prompt = OFFICER_ACCOUNTABILITY_PROMPTS.find((p) => p.id === 'acc-1a-recording');
  assert.ok(prompt, 'Expected acc-1a-recording prompt');
  assert.doesNotMatch(
    prompt.question,
    /illegal threat of violence to arrest me or damage me or my property/i,
    'acc-1a-recording must be de-escalated instead of accusing officer of threat of violence'
  );
  // Also confirm package.json / repo check sanity
  assert.ok(fs.existsSync(path.join(REPO_ROOT, 'src/data/flashcards.ts')));
});
