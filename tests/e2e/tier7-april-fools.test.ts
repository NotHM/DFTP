import './_helpers/domEnv';
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { getEnvState, getFakeDocument } from './_helpers/domEnv';
import {
  click,
  findByTestId,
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

test('T7-1: April Fools landing hub renders cleanly via SSR in standard & High Contrast modes and enforces >=40px tap targets', async () => {
  const stdHtml = renderSSR(
    React.createElement(AprilFoolsHub, {
      highContrast: false,
      onSelectTab: () => {},
      onCopy: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(stdHtml, /DE FUND THE POLICE™/i);

  const hcHtml = renderSSR(
    React.createElement(AprilFoolsHub, {
      highContrast: true,
      onSelectTab: () => {},
      onCopy: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(hcHtml, /border-yellow-400/);

  const app = await mountApp();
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
      `Found sub-40px button(s) on AprilFoolsHub: ${undersized.map((b) => b.textContent.trim()).join(', ')}`
    );
  } finally {
    await app.unmount();
  }
});

test('T7-2: Un-Funder slashes budgets, adds custom boondoggles, hits 100% enlightenment, and exports PNG + thermal receipt', async () => {
  const app = await mountApp();
  try {
    assert.match(app.findByTestId('af-milestone-badge')?.textContent || '', /Too Polite/i);

    // Soundboard & Mute toggle work without throwing
    for (const sfx of SOUNDBOARD_ITEMS) {
      await click(app.findByTestId(`af-sfx-${sfx.id}`));
    }
    await click(app.findByTestId('af-sfx-mute-btn'));
    assert.match(app.findByTestId('af-sfx-mute-btn')?.textContent || '', /Muted/i);

    // Add a custom boondoggle
    const form = app.findByTestId('af-custom-form')!;
    await setInputValue(app.rootEl.querySelector('#af-custom-title'), 'Gold-Plated Donut Escalator');
    await setInputValue(app.rootEl.querySelector('#af-custom-cost'), '100000');
    await submitForm(form);
    assert.match(app.textContent(), /Gold-Plated Donut Escalator/i);

    // Hit Un-Fund Everything! -> hits 100% COMPLETE TAXPAYER ENLIGHTENMENT
    await click(app.findByTestId('af-unfund-all-btn'));
    assert.match(
      app.findByTestId('af-milestone-badge')?.textContent || '',
      /COMPLETE TAXPAYER ENLIGHTENMENT/i
    );
    assert.match(app.textContent(), /\$1,300,000/);

    // Copy thermal receipt & download PNG certificate
    await setInputValue(app.findByTestId('af-receipt-alias-input'), 'Mayor Birch');
    await click(app.findByTestId('af-receipt-copy-btn'));
    const copied = getEnvState().copiedTexts[0] || '';
    assert.match(copied, /MAYOR BIRCH/);
    assert.match(copied, /\$1,300,000/);

    await click(app.findByTestId('af-receipt-download-btn'));
    assert.match(app.textContent(), /Downloaded dftp-unfunding-receipt\.png!/i);

    // Reset restores initial $0 / Too Polite state
    await click(app.findByTestId('af-reset-budget-btn'));
    assert.match(app.findByTestId('af-milestone-badge')?.textContent || '', /Too Polite/i);
  } finally {
    await app.unmount();
  }
});

test('T7-3: Translator flip cards, Parody Wheel spin, and 1-tap Serious Mode <-> April Fools round-trip work smoothly', async () => {
  const app = await mountApp();
  try {
    // Toggle Press Release Reality Translator card 0
    const transBtn = app.findByTestId('af-translate-btn-0')!;
    assert.equal(transBtn.getAttribute('aria-pressed'), 'false');
    await click(transBtn);
    assert.equal(transBtn.getAttribute('aria-pressed'), 'true');

    // Spin the Parody Wheel and verify valid wedge outcome + link to real Questioning scripts
    await click(app.findByTestId('af-wheel-spin-btn'));
    const resultText = app.findByTestId('af-wheel-result')?.textContent || '';
    assert.ok(
      WHEEL_OUTCOMES.some((w) => resultText.includes(w.excuse)),
      'Wheel spin must render a valid outcome excuse'
    );

    // Toggle to Real Know Your Rights Mode -> Questioning, then switch back via Header / Mode Ribbon
    await click(findButtonByText(app.findByTestId('af-wheel-result')!, /Open Real Know-Your-Rights Cards/i));
    assert.ok(app.rootEl.querySelector('#questioning-heading'));

    await click(app.findByTestId('mode-switch-af-btn'));
    assert.ok(app.findByTestId('af-odometer-card'));

    // Also verify LeftMenuDrawer toggle switches cleanly to Serious Mode
    await click(app.findByTestId('left-menu-toggle'));
    await click(app.findByTestId('drawer-real-rights-btn'));
    assert.ok(app.rootEl.querySelector('#questioning-heading'));
  } finally {
    await app.unmount();
  }
});
