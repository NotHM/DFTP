import './_helpers/domEnv';
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { getEnvState } from './_helpers/domEnv';
import {
  click,
  findButtonByText,
  isSub40pxTapTargetButton,
  mountApp,
  renderSSR,
  setInputValue,
  submitForm,
} from './_helpers/renderHarness';
import { AprilFoolsHub } from '../../src/components/AprilFoolsHub';
import { WHEEL_OUTCOMES } from '../../src/data/aprilFools';
import { SOUNDBOARD_ITEMS } from '../../src/utils/aprilFoolsAudio';

test('T7-1: Default launch opens real Know Your Rights app; hidden East Valley Audit renders cleanly via ?tab=audit in standard & High Contrast modes', async () => {
  const stdHtml = renderSSR(
    React.createElement(AprilFoolsHub, {
      highContrast: false,
      onSelectTab: () => {},
      onCopy: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(stdHtml, /EAST VALLEY CONDUCT &amp; EXPENSE AUDIT/i);
  assert.doesNotMatch(stdHtml, /APRIL 1/i);

  const hcHtml = renderSSR(
    React.createElement(AprilFoolsHub, {
      highContrast: true,
      onSelectTab: () => {},
      onCopy: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(hcHtml, /border-yellow-400/);

  // Default landing opens real Questioning cards (not April 1st)
  const defaultApp = await mountApp();
  try {
    assert.ok(defaultApp.rootEl.querySelector('#questioning-heading'));
    assert.equal(defaultApp.findByTestId('af-odometer-card'), null);
  } finally {
    await defaultApp.unmount();
  }

  // Hidden deep link ?tab=audit opens East Valley Conduct & Expense Audit
  const app = await mountApp({ search: '?tab=audit' });
  try {
    assert.ok(app.findByTestId('af-odometer-card'));
    assert.ok(app.findByTestId('af-soundboard'));
    assert.ok(app.findByTestId('af-line-items'));
    assert.ok(app.findByTestId('af-translator'));
    assert.ok(app.findByTestId('af-wheel-section'));
    assert.ok(app.findByTestId('af-receipt-studio'));

    const undersized = app.rootEl
      .querySelectorAll('button')
      .filter((b) => isSub40pxTapTargetButton(b));
    assert.equal(
      undersized.length,
      0,
      `Found sub-40px button(s) on East Valley Audit: ${undersized.map((b) => b.textContent.trim()).join(', ')}`
    );
  } finally {
    await app.unmount();
  }
});

test('T7-2: East Valley Audit reallocates Phoenix/Mesa/Tempe/Chandler ledger, adds custom line items, and exports PNG + thermal receipt', async () => {
  const app = await mountApp({ search: '?tab=east_valley' });
  try {
    assert.match(app.findByTestId('af-milestone-badge')?.textContent || '', /Unexamined Ledger/i);

    for (const sfx of SOUNDBOARD_ITEMS) {
      await click(app.findByTestId(`af-sfx-${sfx.id}`));
    }
    await click(app.findByTestId('af-sfx-mute-btn'));
    assert.match(app.findByTestId('af-sfx-mute-btn')?.textContent || '', /Muted/i);

    const form = app.findByTestId('af-custom-form')!;
    await setInputValue(app.rootEl.querySelector('#af-custom-title'), 'Tempe Overtime Surcharge');
    await setInputValue(app.rootEl.querySelector('#af-custom-cost'), '1000000');
    await submitForm(form);
    assert.match(app.textContent(), /Tempe Overtime Surcharge/i);

    await click(app.findByTestId('af-unfund-all-btn'));
    assert.match(
      app.findByTestId('af-milestone-badge')?.textContent || '',
      /FULL EAST VALLEY ACCOUNTABILITY/i
    );
    assert.match(app.textContent(), /\$66,000,000/);

    await setInputValue(app.findByTestId('af-receipt-alias-input'), 'Tempe Resident');
    await click(app.findByTestId('af-receipt-copy-btn'));
    const copied = getEnvState().copiedTexts[0] || '';
    assert.match(copied, /TEMPE RESIDENT/);
    assert.match(copied, /\$66,000,000/);

    await click(app.findByTestId('af-receipt-download-btn'));
    assert.match(app.textContent(), /Downloaded dftp-valley-audit-receipt\.png!/i);

    await click(app.findByTestId('af-reset-budget-btn'));
    assert.match(app.findByTestId('af-milestone-badge')?.textContent || '', /Unexamined Ledger/i);
  } finally {
    await app.unmount();
  }
});

test('T7-3: Valley Translator, Wheel spin, hidden 5-tap drawer Easter Egg, and return to Know Your Rights work cleanly', async () => {
  const app = await mountApp({ search: '?tab=audit' });
  try {
    const transBtn = app.findByTestId('af-translate-btn-0')!;
    assert.equal(transBtn.getAttribute('aria-pressed'), 'false');
    await click(transBtn);
    assert.equal(transBtn.getAttribute('aria-pressed'), 'true');

    await click(app.findByTestId('af-wheel-spin-btn'));
    const resultText = app.findByTestId('af-wheel-result')?.textContent || '';
    assert.ok(
      WHEEL_OUTCOMES.some((w) => resultText.includes(w.excuse)),
      'Wheel spin must render a valid East Valley outcome'
    );

    await click(findButtonByText(app.findByTestId('af-wheel-result')!, /Open Real Know-Your-Rights Cards/i));
    assert.ok(app.rootEl.querySelector('#questioning-heading'));

    // Unlock hidden East Valley Audit via 5 taps on drawer footer stamp
    await click(app.findByTestId('left-menu-toggle'));
    const egg = app.findByTestId('drawer-valley-easter-egg')!;
    for (let i = 0; i < 5; i++) {
      await click(egg);
    }
    assert.ok(app.findByTestId('af-odometer-card'));
  } finally {
    await app.unmount();
  }
});
