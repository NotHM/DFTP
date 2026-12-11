import './domEnv';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../../../src/App';
import {
  clearAllPendingTimers,
  FakeEvent,
  FakeKeyboardEvent,
  FakeNode,
  getFakeDocument,
  resetTestEnv,
  type ResetTestEnvOptions,
} from './domEnv';

export type TextMatcher = string | RegExp;

function matchesText(haystack: string, matcher: TextMatcher): boolean {
  if (typeof matcher === 'string') {
    return haystack.toLowerCase().includes(matcher.toLowerCase());
  }
  return matcher.test(haystack);
}

export function findByTestId(root: FakeNode, testId: string): FakeNode | null {
  return root.querySelector(`[data-testid="${testId}"]`);
}

export function findAllByTestId(root: FakeNode, testId: string): FakeNode[] {
  return root.querySelectorAll(`[data-testid="${testId}"]`);
}

export function findButtonByText(root: FakeNode, matcher: TextMatcher): FakeNode | null {
  const buttons = root.querySelectorAll('button');
  return buttons.find((b) => matchesText(b.textContent.trim(), matcher)) ?? null;
}

export function findAllButtonsByText(root: FakeNode, matcher: TextMatcher): FakeNode[] {
  return root.querySelectorAll('button').filter((b) => matchesText(b.textContent.trim(), matcher));
}

export function findElementByText(
  root: FakeNode,
  selector: string,
  matcher: TextMatcher
): FakeNode | null {
  const els = root.querySelectorAll(selector);
  return els.find((el) => matchesText(el.textContent.trim(), matcher)) ?? null;
}

export function getDialogs(root?: FakeNode): FakeNode[] {
  const scope = root ?? (getFakeDocument().body as unknown as FakeNode);
  return scope.querySelectorAll('[role="dialog"]');
}

export async function flushMicrotasks(rounds = 3): Promise<void> {
  await act(async () => {
    for (let i = 0; i < rounds; i++) {
      await Promise.resolve();
    }
  });
}

export async function flushAsync(ms = 40): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await Promise.resolve();
  });
}

export async function click(node: FakeNode | null): Promise<void> {
  if (!node) {
    throw new Error('click() received null element');
  }
  await act(async () => {
    node.click();
    await Promise.resolve();
  });
}

const valueSetter = Object.getOwnPropertyDescriptor(FakeNode.prototype, 'value')?.set;

export async function setInputValue(node: FakeNode | null, value: string): Promise<void> {
  if (!node) {
    throw new Error('setInputValue() received null element');
  }
  await act(async () => {
    if (valueSetter) {
      valueSetter.call(node, value);
    } else {
      node.value = value;
    }
    node.dispatchEvent(new FakeEvent('input', { bubbles: true }));
    node.dispatchEvent(new FakeEvent('change', { bubbles: true }));
    await Promise.resolve();
  });
}

export async function setTextareaValue(node: FakeNode | null, value: string): Promise<void> {
  return setInputValue(node, value);
}

export async function setSelectValue(node: FakeNode | null, value: string): Promise<void> {
  if (!node) {
    throw new Error('setSelectValue() received null element');
  }
  await act(async () => {
    if (valueSetter) {
      valueSetter.call(node, value);
    } else {
      node.value = value;
    }
    node.dispatchEvent(new FakeEvent('change', { bubbles: true }));
    node.dispatchEvent(new FakeEvent('input', { bubbles: true }));
    await Promise.resolve();
  });
}

export async function setCheckbox(node: FakeNode | null, checked: boolean): Promise<void> {
  if (!node) {
    throw new Error('setCheckbox() received null element');
  }
  if (Boolean(node.checked) === checked) return;
  await act(async () => {
    node.click();
    await Promise.resolve();
  });
}

export async function setRadio(node: FakeNode | null): Promise<void> {
  if (!node) {
    throw new Error('setRadio() received null element');
  }
  await act(async () => {
    node.click();
    await Promise.resolve();
  });
}

export async function pressKey(key: string, target?: FakeNode): Promise<void> {
  const doc = getFakeDocument();
  await act(async () => {
    const ev = new FakeKeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    if (target) {
      target.dispatchEvent(ev);
    } else {
      doc.dispatchEvent(ev);
    }
    await Promise.resolve();
  });
}

export async function submitForm(formEl: FakeNode | null): Promise<void> {
  if (!formEl) {
    throw new Error('submitForm() received null element');
  }
  await act(async () => {
    formEl.dispatchEvent(new FakeEvent('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}

export interface MountedHandle {
  container: FakeNode;
  root: Root;
  rootEl: FakeNode;
  textContent: () => string;
  findByTestId: (testId: string) => FakeNode | null;
  findAllByTestId: (testId: string) => FakeNode[];
  findButtonByText: (matcher: TextMatcher) => FakeNode | null;
  getDialogs: () => FakeNode[];
  flush: () => Promise<void>;
  flushAsync: (ms?: number) => Promise<void>;
  unmount: () => Promise<void>;
}

export async function mountComponent(
  element: React.ReactElement,
  opts?: ResetTestEnvOptions
): Promise<MountedHandle> {
  if (opts !== undefined) {
    resetTestEnv(opts);
  }
  const doc = getFakeDocument();
  const container = doc.createElement('div');
  container.id = 'root';
  doc.body.appendChild(container);

  const root = createRoot(container as unknown as Element);
  await act(async () => {
    root.render(element);
    await Promise.resolve();
    await Promise.resolve();
  });

  const unmount = async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    clearAllPendingTimers();
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  };

  return {
    container,
    root,
    rootEl: container,
    textContent: () => container.textContent,
    findByTestId: (testId: string) => findByTestId(container, testId),
    findAllByTestId: (testId: string) => findAllByTestId(container, testId),
    findButtonByText: (matcher: TextMatcher) => findButtonByText(container, matcher),
    getDialogs: () => getDialogs(container),
    flush: () => flushMicrotasks(4),
    flushAsync: (ms?: number) => flushAsync(ms),
    unmount,
  };
}

export async function mountApp(opts: ResetTestEnvOptions = {}): Promise<MountedHandle> {
  resetTestEnv(opts);
  return mountComponent(React.createElement(App));
}

export function renderSSR(element: React.ReactElement, opts?: ResetTestEnvOptions): string {
  if (opts !== undefined) {
    resetTestEnv(opts);
  }
  return renderToStaticMarkup(element);
}

const ADEQUATE_TOUCH_HEIGHT_RE =
  /^(?:min-h|h)-(?:\[(?:4\d|[5-9]\d|\d{3,})(?:\.\d+)?px\]|[1-9]\d+(?:\.\d+)?)$/;
const SUB40_TAILWIND_HEIGHT_RE =
  /^(?:min-h|h)-(?:\[(?:[1-9]|[1-3]\d)(?:\.\d+)?px\]|[1-9](?:\.\d+)?)$/;

function getMobileBaseTokens(className: string): string[] {
  return (className || '')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0 && !token.includes(':'));
}

export function hasAdequateTouchHeightClass(className: string): boolean {
  return getMobileBaseTokens(className).some((token) => ADEQUATE_TOUCH_HEIGHT_RE.test(token));
}

export function isSub40pxTapTargetButton(btn: FakeNode): boolean {
  const cls = btn.className || '';
  if (!cls) return false;
  const mobileTokens = getMobileBaseTokens(cls);
  if (mobileTokens.some((token) => ADEQUATE_TOUCH_HEIGHT_RE.test(token))) return false;
  return mobileTokens.some((token) => SUB40_TAILWIND_HEIGHT_RE.test(token));
}

export function getKeyMobileActionButtons(root: FakeNode): FakeNode[] {
  const keys = [
    root.querySelector('[data-testid="left-menu-toggle"]'),
    root.querySelector('[data-testid="court-camera-btn"]'),
    root.querySelector('[data-testid="court-audio-btn"]'),
    root.querySelector('button[aria-label="Alert"]'),
    ...root.querySelectorAll('nav[aria-label="Mobile Tab Navigation"] button'),
  ];
  return keys.filter((b): b is FakeNode => Boolean(b));
}
