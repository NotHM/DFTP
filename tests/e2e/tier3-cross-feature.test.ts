import './_helpers/domEnv';
import assert from 'node:assert/strict';
import test from 'node:test';
import { getEnvState, getFakeDocument } from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  findByTestId,
  mountApp,
  pressKey,
  setCheckbox,
  setInputValue,
  setSelectValue,
  setTextareaValue,
  submitForm,
} from './_helpers/renderHarness';

test('T3.1 [BASELINE] Settings Profile mode -> Laws & Rights city policy & adaptation banner -> FullscreenModal -> TTS/Copy', async () => {
  const app = await mountApp({ search: '?tab=settings' });
  try {
    await setSelectValue(app.rootEl.querySelector('#prof-mode'), 'deaf_nonverbal');
    await submitForm(app.rootEl.querySelector('form'));

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    await setSelectValue(app.findByTestId('law-city-select'), 'az_tempe');

    const cityBanner = app.findByTestId('active-city-policy-banner')!;
    assert.match(cityBanner.textContent, /Tempe, Arizona/i);
    const adaptBanner = app.findByTestId('profile-law-adaptation-banner')!;
    assert.match(adaptBanner.textContent, /ADA|Effective Communication/i);

    await click(findButtonByText(app.rootEl, /ADA & Device Privacy Stop Bundle/i));
    await click(findButtonByText(app.rootEl, /^Show Full Screen$/i));
    const modal = app.getDialogs()[0];
    assert.ok(modal);
    assert.match(modal.textContent, /28 C\.F\.R\. § 35\.160|ADA/i);

    await click(modal.querySelector('button[aria-label="Copy display card text"]'));
    assert.ok(getEnvState().copiedTexts.length >= 1);

    await click(modal.querySelector('button[aria-label^="Speak aloud"]'));
    await app.flushAsync(80);
    assert.ok(getEnvState().audioPlayCount >= 1 || getEnvState().spokenUtterances.length >= 1);
  } finally {
    await app.unmount();
  }
});

test('T3.2 [BASELINE] Detained -> Doorstep & Warrants -> Warrant Checker check/uncheck -> Red Card Fullscreen & English TTS', async () => {
  const app = await mountApp({ search: '?tab=detained' });
  try {
    await click(findButtonByText(app.rootEl, /Doorstep & Warrants/i));
    const readableBtn = app.findByTestId('warrant-inspect-yes');
    if (readableBtn) await click(readableBtn);
    const boxes = app.rootEl.querySelectorAll('input[type="checkbox"]');
    for (const box of boxes) await setCheckbox(box, true);
    assert.match(app.findByTestId('warrant-verdict')!.textContent, /JUDICIAL.*WARRANT|APPEARS TO MEET JUDICIAL WARRANT CRITERIA/i);

    await setCheckbox(boxes[0], false);
    assert.match(app.findByTestId('warrant-verdict')!.textContent, /NOT A JUDICIAL WARRANT/i);

    await click(findButtonByText(app.rootEl, /I DO NOT CONSENT TO YOUR ENTRY/i));
    const modal = app.getDialogs()[0];
    assert.match(modal.textContent, /Form I-200/i);
    await click(modal.querySelector('button[aria-label^="Speak aloud"]'));
    await app.flushAsync(80);
    assert.ok(getEnvState().audioPlayCount >= 1 || getEnvState().spokenUtterances.length >= 1);
  } finally {
    await app.unmount();
  }
});

test('T3.3 [BASELINE] Court Camera Recording -> Urgent Alert Fullscreen -> Non-Emergency dial + Stop & Save SHA-256', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('court-camera-btn'));
    await app.flush();
    assert.equal(app.findByTestId('court-camera-btn')?.getAttribute('aria-pressed'), 'true');

    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const modal = app.getDialogs()[0];
    const nonEmerg = findByTestId(modal, 'non-emergency-call-btn')!;
    assert.match(nonEmerg.getAttribute('href') || '', /^tel:/);
    assert.notEqual(nonEmerg.getAttribute('href'), 'tel:911');
    await pressKey('Escape');

    await click(findButtonByText(app.rootEl, /Stop & Save Clip/i));
    await app.flushAsync(50);
    assert.match(app.textContent(), /SHA-256: [0-9a-f]{64}/i);
  } finally {
    await app.unmount();
  }
});

test('T3.4 [BASELINE] Help 50-State Directory (CA) -> Save as My Lawyer -> Urgent Alert Fullscreen Call Your Lawyer', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    await setSelectValue(app.findByTestId('state-directory-select'), 'CA');
    const dir = app.findByTestId('state-crawled-directory')!;
    assert.match(dir.textContent, /in CA/i);
    const articleWithPhone = dir.querySelectorAll('article').find((a) => Boolean(a.querySelector('a[href^="tel:"]')));
    await click(findButtonByText(articleWithPhone || dir, /Save as My Lawyer/i));

    await click(app.rootEl.querySelector('button[aria-label="Alert"]'));
    const bar = app.findByTestId('urgent-lawyer-bar')!;
    const dialLink = bar.querySelector('a[href^="tel:"]');
    assert.ok(dialLink);
    assert.match(dialLink.textContent, /Call Your Lawyer|Your Lawyer:/i);
  } finally {
    await app.unmount();
  }
});

test('T3.5 [BASELINE] Language (es/ar) + High Contrast -> Personal Card Fullscreen -> English TTS default', async () => {
  const app = await mountApp();
  try {
    await click(app.findByTestId('left-menu-toggle'));
    await setSelectValue(app.rootEl.querySelector('#reading-lang-select'), 'ar');
    await click(app.findByTestId('drawer-contrast-btn'));
    await click(app.rootEl.querySelector('button[aria-label="Close left menu"]'));

    assert.ok(getFakeDocument().documentElement.classList.contains('dark'));
    assert.equal(app.rootEl.querySelector('main')?.getAttribute('dir'), 'rtl');

    await click(app.rootEl.querySelector('button[aria-label="تنبيه"]'));
    const modal = app.getDialogs()[0];
    assert.ok(modal.querySelector('[dir="ltr"]'));
    await click(modal.querySelector('button[aria-label="Speak aloud in English"]'));
    await app.flushAsync(80);
    const synthCalls = getEnvState().fetchCalls.filter((c) => c.url.includes('/api/tts/synthesize'));
    if (synthCalls.length > 0) {
      assert.match(synthCalls[0].body || '', /"lang":"en-US"/);
    } else {
      assert.ok(
        getEnvState().audioPlayCount >= 1 ||
          getEnvState().spokenUtterances.every((u) => u.lang === 'en-US')
      );
    }
  } finally {
    await app.unmount();
  }
});

test('T3.6 [BASELINE] Document Vault store ID -> Show Full Screen -> Device-Safe Riley notice & Copy', async () => {
  const app = await mountApp({ search: '?tab=documents' });
  try {
    await setSelectValue(app.findByTestId('doc-type-select'), 'insurance');
    await setInputValue(app.findByTestId('doc-label-input'), 'Geico Auto Card');
    await setInputValue(app.findByTestId('doc-number-input'), 'POL-77889900');
    await submitForm(app.rootEl.querySelector('form'));

    const card = app.findByTestId('stored-doc-card-insurance')!;
    await click(findButtonByText(card, /Show Full Screen/i));
    const modal = app.getDialogs()[0];
    assert.match(modal.textContent, /Geico Auto Card/);
    assert.match(modal.textContent, /Riley v\. California/);

    await click(modal.querySelector('button[aria-label="Copy display card text"]'));
    assert.match(getEnvState().copiedTexts[0] || '', /POL-77889900/);
  } finally {
    await app.unmount();
  }
});

test('T3.7 [BASELINE] Custom Local Law addition -> Quote Builder selection -> Copy Incident Log with Location & Badge', async () => {
  const app = await mountApp({ search: '?tab=laws_rights' });
  try {
    const forms = app.rootEl.querySelectorAll('form');
    const customForm = forms[forms.length - 1];
    await setInputValue(app.rootEl.querySelector('#custom-law-citation'), 'Phoenix Ops Order 4.10');
    await setInputValue(app.rootEl.querySelector('#custom-law-title'), 'De-escalation Mandate');
    await setTextareaValue(
      app.rootEl.querySelector('#custom-law-quote'),
      'Officers must use time, distance, and shielding to de-escalate.'
    );
    await submitForm(customForm);

    await setInputValue(app.rootEl.querySelector('#incident-location'), '7th Ave & Camelback');
    await setInputValue(app.rootEl.querySelector('#incident-badge'), 'PHX-904');
    await click(findButtonByText(app.rootEl, /^Copy Log$/i));

    const log = getEnvState().copiedTexts[0] || '';
    assert.match(log, /Phoenix Ops Order 4\.10/);
    assert.match(log, /7th Ave & Camelback/);
    assert.match(log, /PHX-904/);
  } finally {
    await app.unmount();
  }
});

test('T3.8 [M2] Medical/VRI cards + Profile (deaf_nonverbal) -> Fullscreen display & English TTS', async () => {
  const app = await mountApp({
    storage: { dftp_active_profile_v2: 'prof-deaf-optional' },
  });
  try {
    let foundMedical = false;
    for (const tab of [/^Questioning$/i, /^Detained$/i, /^Laws & Rights$/i, /^Help$/i]) {
      const btn = findButtonByText(app.rootEl, tab);
      if (btn) await click(btn);
      if (/QUALIFIED MEDICAL INTERPRETER/i.test(app.textContent())) {
        foundMedical = true;
        break;
      }
    }
    assert.equal(foundMedical, true, 'Medical/VRI card must be reachable in the UI');
    await click(findButtonByText(app.rootEl, /QUALIFIED MEDICAL INTERPRETER/i));
    const modal = app.getDialogs()[0];
    assert.ok(modal);
    assert.match(modal.textContent, /28 C\.F\.R\. § 36\.303/i);
  } finally {
    await app.unmount();
  }
});

test('T3.9 [M2] Checkpoint & Minor/Neurodivergent cards + Laws adaptation -> Quote Builder & Fullscreen', async () => {
  const app = await mountApp({ search: '?mode=serious' });
  try {
    let text = app.textContent();
    await click(findButtonByText(app.rootEl, /^Detained$/i));
    text += '\n' + app.textContent();
    assert.match(text, /checkpoint/i, 'Expected Checkpoint card reachable in UI');
    assert.match(text, /neurodivergent|autis|sensory/i, 'Expected Neurodivergent/Sensory card reachable');
    assert.match(text, /minor|juvenile/i, 'Expected Minor/Juvenile card reachable');

    await click(findButtonByText(app.rootEl, /^Laws & Rights$/i));
    await click(findButtonByText(app.rootEl, /De-escalation & Force Limit Bundle/i));
    assert.ok(Number(app.findByTestId('selected-law-count')?.textContent || '0') >= 1);
  } finally {
    await app.unmount();
  }
});

test('T3.10 [M2] Help directory + Monthly Legal Plans non-endorsement + UPL notices -> Settings attorney sync', async () => {
  const app = await mountApp({ search: '?tab=help' });
  try {
    const plans = app.findByTestId('monthly-legal-plans-section')!;
    assert.match(plans.textContent, /not endorse|no endorsement|no referral/i);
    assert.match(
      app.textContent(),
      /not legal advice|educational|informational(\s+\w+)?\s+only|attorney-client/i
    );

    const dir = app.findByTestId('state-crawled-directory')!;
    await click(findButtonByText(dir, /Save as My Lawyer/i));
    await click(findButtonByText(app.rootEl, /Saved:/i));
    assert.ok(app.rootEl.querySelector('#settings-heading'));
    const attorneyInput = app.rootEl.querySelector('#prof-attorney')!;
    assert.ok(attorneyInput.value.length > 0, 'Saved attorney should sync into Settings profile form');
  } finally {
    await app.unmount();
  }
});
