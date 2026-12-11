import { webcrypto } from 'node:crypto';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

export interface FetchCallRecord {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

export interface CanvasDrawCall {
  op: 'drawImage' | 'fillRect' | 'fillText' | 'arc' | 'clearRect';
  args: unknown[];
}

export interface SpeechRecord {
  text: string;
  lang: string;
  rate: number;
  voiceName?: string;
}

export interface TrackRecord {
  id: string;
  kind: 'video' | 'audio';
  facing?: string;
  stopped: boolean;
}

export interface IndexedDbOpenRecord {
  name: string;
  version?: number;
}

export interface EnvState {
  fetchCalls: FetchCallRecord[];
  canvasCalls: CanvasDrawCall[];
  spokenUtterances: SpeechRecord[];
  speechCancelCount: number;
  audioPlayCount: number;
  copiedTexts: string[];
  execCommands: string[];
  createdObjectUrls: string[];
  revokedObjectUrls: string[];
  mediaRecorderMimes: string[];
  mediaTracks: TrackRecord[];
  wakeLockRequests: number;
  wakeLockReleases: number;
  beforeUnloadListeners: Set<EventListenerOrEventListenerObject>;
  indexedDbOpens: IndexedDbOpenRecord[];
  indexedDbData: Map<string, Map<string, Map<string, unknown>>>;
}

export type FetchRouterFn = (
  url: string,
  init?: RequestInit
) => Response | Promise<Response> | null | undefined;

interface EnvConfig {
  online: boolean;
  quotaExceeded: boolean;
  supportedMimeTypes: string[] | null;
  videoWidth: number;
  videoHeight: number;
  clipboardReject: boolean;
  execCommandResult: boolean;
  getUserMediaReject: boolean;
  getUserMediaAudioReject: boolean;
  geolocationMode: 'success' | 'deny' | 'unavailable';
  geolocationCoords: { latitude: number; longitude: number };
  permissionsState: 'granted' | 'prompt' | 'denied';
  wakeLockReject: boolean;
  fetchOffline: boolean;
  fetchRouter: FetchRouterFn | null;
  userAgent: string;
  voices: Array<{ name: string; lang: string; voiceURI: string; localService: boolean; default: boolean }>;
}

const DEFAULT_CONFIG: EnvConfig = {
  online: true,
  quotaExceeded: false,
  supportedMimeTypes: [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ],
  videoWidth: 1280,
  videoHeight: 720,
  clipboardReject: false,
  execCommandResult: true,
  getUserMediaReject: false,
  getUserMediaAudioReject: false,
  geolocationMode: 'success',
  geolocationCoords: { latitude: 33.4255, longitude: -111.94 }, // Tempe, AZ
  permissionsState: 'prompt',
  wakeLockReject: false,
  fetchOffline: false,
  fetchRouter: null,
  userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
  voices: [
    {
      name: 'Samantha',
      lang: 'en-US',
      voiceURI: 'Samantha',
      localService: true,
      default: true,
    },
  ],
};

let envConfig: EnvConfig = { ...DEFAULT_CONFIG };

const envState: EnvState = {
  fetchCalls: [],
  canvasCalls: [],
  spokenUtterances: [],
  speechCancelCount: 0,
  audioPlayCount: 0,
  copiedTexts: [],
  execCommands: [],
  createdObjectUrls: [],
  revokedObjectUrls: [],
  mediaRecorderMimes: [],
  mediaTracks: [],
  wakeLockRequests: 0,
  wakeLockReleases: 0,
  beforeUnloadListeners: new Set(),
  indexedDbOpens: [],
  indexedDbData: new Map(),
};

export function createValidWavBytes(sampleCount = 800, sampleRate = 24000): Uint8Array {
  const dataSize = sampleCount * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);
  return new Uint8Array(buffer);
}

// ---------- FakeEvent Hierarchy ----------
export class FakeEvent {
  type: string;
  bubbles: boolean;
  cancelable: boolean;
  defaultPrevented = false;
  cancelBubble = false;
  target: unknown = null;
  currentTarget: unknown = null;
  returnValue = true;
  eventPhase = 0;

  constructor(type: string, init?: { bubbles?: boolean; cancelable?: boolean }) {
    this.type = type;
    this.bubbles = Boolean(init?.bubbles);
    this.cancelable = Boolean(init?.cancelable);
  }

  preventDefault(): void {
    if (this.cancelable) {
      this.defaultPrevented = true;
    }
    this.returnValue = false;
  }

  stopPropagation(): void {
    this.cancelBubble = true;
  }

  stopImmediatePropagation(): void {
    this.cancelBubble = true;
  }
}

export class FakeKeyboardEvent extends FakeEvent {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;

  constructor(
    type: string,
    init?: {
      bubbles?: boolean;
      cancelable?: boolean;
      key?: string;
      code?: string;
      shiftKey?: boolean;
      ctrlKey?: boolean;
      altKey?: boolean;
      metaKey?: boolean;
    }
  ) {
    super(type, { bubbles: init?.bubbles ?? true, cancelable: init?.cancelable ?? true });
    this.key = init?.key || '';
    this.code = init?.code || '';
    this.shiftKey = Boolean(init?.shiftKey);
    this.ctrlKey = Boolean(init?.ctrlKey);
    this.altKey = Boolean(init?.altKey);
    this.metaKey = Boolean(init?.metaKey);
  }
}

export class FakeMouseEvent extends FakeEvent {
  button = 0;
  clientX = 0;
  clientY = 0;
  detail = 0;
  constructor(
    type: string,
    init?: { bubbles?: boolean; cancelable?: boolean; button?: number; detail?: number }
  ) {
    super(type, { bubbles: init?.bubbles ?? true, cancelable: init?.cancelable ?? true });
    this.button = init?.button ?? 0;
    this.detail = init?.detail ?? 0;
  }
}

export class FakeCustomEvent<T = unknown> extends FakeEvent {
  detail: T;
  constructor(type: string, init?: { bubbles?: boolean; cancelable?: boolean; detail?: T }) {
    super(type, init);
    this.detail = init?.detail as T;
  }
}

// ---------- FakeStorage ----------
class FakeStorage implements Storage {
  private store = new Map<string, string>();
  private quotaMode = false;

  setQuotaExceeded(enabled: boolean): void {
    this.quotaMode = enabled;
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    if (this.quotaMode) {
      const err = new Error('QuotaExceededError: storage quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.store.set(String(key), String(value));
  }

  removeItem(key: string): void {
    this.store.delete(String(key));
  }

  clear(): void {
    this.store.clear();
  }
}

const fakeLocalStorage = new FakeStorage();
const fakeSessionStorage = new FakeStorage();

Object.defineProperty(globalThis, 'localStorage', {
  value: fakeLocalStorage,
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, 'sessionStorage', {
  value: fakeSessionStorage,
  configurable: true,
  writable: true,
});

// ---------- FakeNode & CSS Selector Matcher ----------
interface ListenerEntry {
  fn: EventListenerOrEventListenerObject;
  capture: boolean;
}

function splitTopLevelSelectors(selector: string): string[] {
  const parts: string[] = [];
  let buf = '';
  let bracketDepth = 0;
  let quote: string | null = null;
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (quote) {
      buf += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '[') bracketDepth++;
    if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    if (ch === ',' && bracketDepth === 0) {
      if (buf.trim()) parts.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function splitCombinatorTokens(singleSelector: string): string[] {
  const tokens: string[] = [];
  let buf = '';
  let bracketDepth = 0;
  let quote: string | null = null;
  for (let i = 0; i < singleSelector.length; i++) {
    const ch = singleSelector[i];
    if (quote) {
      buf += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '[') bracketDepth++;
    if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    if (/\s/.test(ch) && bracketDepth === 0) {
      if (buf.trim()) tokens.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) tokens.push(buf.trim());
  return tokens;
}

function matchesSimpleSelector(node: FakeNode, compound: string): boolean {
  if (node.nodeType !== 1) return false;
  let rest = compound.trim();
  if (!rest || rest === '*') return true;

  const tagMatch = rest.match(/^([a-zA-Z0-9_-]+)/);
  if (tagMatch) {
    if (node.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) return false;
    rest = rest.slice(tagMatch[1].length);
  }

  while (rest.length > 0) {
    if (rest[0] === '#') {
      const m = rest.match(/^#([a-zA-Z0-9_-]+)/);
      if (!m) return false;
      if (node.id !== m[1]) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '.') {
      const m = rest.match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m) return false;
      if (!node.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '[') {
      const closeIdx = rest.indexOf(']');
      if (closeIdx === -1) return false;
      const expr = rest.slice(1, closeIdx).trim();
      rest = rest.slice(closeIdx + 1);
      const opMatch = expr.match(/^([a-zA-Z0-9_-]+)\s*(\^=|\$=|\*=|=)\s*(.+)$/);
      if (!opMatch) {
        if (!node.hasAttribute(expr)) return false;
      } else {
        const attrName = opMatch[1].trim();
        const op = opMatch[2];
        let attrVal = opMatch[3].trim();
        if (
          (attrVal.startsWith('"') && attrVal.endsWith('"')) ||
          (attrVal.startsWith("'") && attrVal.endsWith("'"))
        ) {
          attrVal = attrVal.slice(1, -1);
        }
        const actual = node.getAttribute(attrName);
        if (actual === null) return false;
        if (op === '=' && actual !== attrVal) return false;
        if (op === '^=' && !actual.startsWith(attrVal)) return false;
        if (op === '$=' && !actual.endsWith(attrVal)) return false;
        if (op === '*=' && !actual.includes(attrVal)) return false;
      }
    } else if (rest.startsWith(':checked')) {
      if (!node.checked) return false;
      rest = rest.slice(':checked'.length);
    } else if (rest.startsWith(':disabled')) {
      if (!node.disabled) return false;
      rest = rest.slice(':disabled'.length);
    } else {
      return false;
    }
  }
  return true;
}

function matchesSelectorChain(node: FakeNode, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const last = tokens[tokens.length - 1];
  if (!matchesSimpleSelector(node, last)) return false;
  if (tokens.length === 1) return true;
  let cur: FakeNode | null = node.parentNode;
  let idx = tokens.length - 2;
  while (cur && idx >= 0) {
    if (matchesSimpleSelector(cur, tokens[idx])) {
      idx--;
    }
    cur = cur.parentNode;
  }
  return idx < 0;
}

export class FakeNode {
  nodeType: number;
  nodeName: string;
  tagName: string;
  parentNode: FakeNode | null = null;
  childNodes: FakeNode[] = [];
  attributes = new Map<string, string>();
  listeners = new Map<string, ListenerEntry[]>();
  style: Record<string, string>;
  ownerDocument: FakeDocument | null = null;

  _value = '';
  _checked = false;
  _selected = false;
  _nodeValue: string | null = null;
  _tabIndex = -1;

  name = '';
  disabled = false;
  readOnly = false;
  required = false;
  multiple = false;
  accept = '';
  capture = '';
  files: File[] | null = null;
  href = '';
  src = '';
  alt = '';
  download = '';
  target = '';
  rel = '';
  title = '';
  role = '';
  dir = '';
  playsInline = false;
  muted = false;
  autoPlay = false;
  srcObject: unknown = null;
  readyState = 2;
  videoWidth = 1280;
  videoHeight = 720;
  width = 960;
  height = 540;
  open = false;

  onclick: ((ev: FakeEvent) => void) | null = null;
  onchange: ((ev: FakeEvent) => void) | null = null;
  oninput: ((ev: FakeEvent) => void) | null = null;
  onkeydown: ((ev: FakeEvent) => void) | null = null;
  onsubmit: ((ev: FakeEvent) => void) | null = null;
  onfocus: ((ev: FakeEvent) => void) | null = null;
  onblur: ((ev: FakeEvent) => void) | null = null;

  private _ctx2d: ReturnType<typeof createCanvas2dContext> | null = null;

  constructor(nodeType: number, nodeName: string, doc: FakeDocument | null = null) {
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.tagName = nodeType === 1 ? nodeName.toUpperCase() : '';
    this.ownerDocument = doc;

    const styleStore: Record<string, string> = {};
    this.style = new Proxy(styleStore, {
      set(target, prop, val) {
        target[String(prop)] = val == null ? '' : String(val);
        return true;
      },
      get(target, prop) {
        if (prop === 'setProperty') {
          return (k: string, v: string) => {
            target[k] = String(v ?? '');
          };
        }
        if (prop === 'getPropertyValue') {
          return (k: string) => target[k] || '';
        }
        if (prop === 'removeProperty') {
          return (k: string) => {
            delete target[k];
          };
        }
        return target[String(prop)] ?? '';
      },
    });

    if (this.tagName === 'VIDEO') {
      this.videoWidth = envConfig.videoWidth;
      this.videoHeight = envConfig.videoHeight;
    }
  }

  get parentElement(): FakeNode | null {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
  }

  get form(): FakeNode | null {
    let cur = this.parentNode;
    while (cur) {
      if (cur.tagName === 'FORM') return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  get children(): FakeNode[] {
    return this.childNodes.filter((c) => c.nodeType === 1);
  }

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }

  get lastChild(): FakeNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }

  get nextSibling(): FakeNode | null {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] ?? null) : null;
  }

  get previousSibling(): FakeNode | null {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx > 0 ? (this.parentNode.childNodes[idx - 1] ?? null) : null;
  }

  get id(): string {
    return this.attributes.get('id') || '';
  }

  set id(v: string) {
    this.setAttribute('id', v);
  }

  get htmlFor(): string {
    return this.attributes.get('for') || '';
  }

  set htmlFor(v: string) {
    this.setAttribute('for', v);
  }

  get type(): string {
    if (this.attributes.has('type')) return this.attributes.get('type')!;
    if (this.tagName === 'BUTTON') return 'submit';
    if (this.tagName === 'INPUT') return 'text';
    return '';
  }

  set type(v: string) {
    this.setAttribute('type', v);
  }

  get tabIndex(): number {
    if (this.attributes.has('tabindex')) {
      const n = Number(this.attributes.get('tabindex'));
      return Number.isFinite(n) ? n : -1;
    }
    return this._tabIndex;
  }

  set tabIndex(v: number) {
    this._tabIndex = v;
    this.setAttribute('tabindex', String(v));
  }

  get className(): string {
    return this.attributes.get('class') || '';
  }

  set className(v: string) {
    this.attributes.set('class', String(v ?? ''));
  }

  get classList() {
    const getClasses = () =>
      (this.attributes.get('class') || '')
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
    const setClasses = (list: string[]) => {
      this.attributes.set('class', list.join(' '));
    };
    return {
      add: (...tokens: string[]) => {
        const set = new Set(getClasses());
        tokens.forEach((t) => t && set.add(t));
        setClasses(Array.from(set));
      },
      remove: (...tokens: string[]) => {
        const removeSet = new Set(tokens);
        setClasses(getClasses().filter((c) => !removeSet.has(c)));
      },
      toggle: (token: string, force?: boolean) => {
        const set = new Set(getClasses());
        const shouldAdd = force !== undefined ? force : !set.has(token);
        if (shouldAdd) set.add(token);
        else set.delete(token);
        setClasses(Array.from(set));
        return shouldAdd;
      },
      contains: (token: string) => getClasses().includes(token),
    };
  }

  get dataset(): Record<string, string> {
    const self = this;
    return new Proxy(
      {},
      {
        get(_t, prop) {
          const kebab = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
          return self.attributes.get(`data-${kebab}`);
        },
        set(_t, prop, val) {
          const kebab = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
          self.attributes.set(`data-${kebab}`, String(val ?? ''));
          return true;
        },
        deleteProperty(_t, prop) {
          const kebab = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
          self.attributes.delete(`data-${kebab}`);
          return true;
        },
        ownKeys() {
          const keys: string[] = [];
          for (const k of self.attributes.keys()) {
            if (k.startsWith('data-')) {
              keys.push(k.slice(5).replace(/-([a-z])/g, (_m, c) => c.toUpperCase()));
            }
          }
          return keys;
        },
        getOwnPropertyDescriptor(_t, prop) {
          const kebab = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
          if (!self.attributes.has(`data-${kebab}`)) return undefined;
          return {
            enumerable: true,
            configurable: true,
            value: self.attributes.get(`data-${kebab}`),
          };
        },
      }
    );
  }

  // Prototype-level accessors required by React 19 _valueTracker and <select>
  get value(): string {
    if (this.tagName === 'OPTION' && !this._value && !this.attributes.has('value')) {
      return this.textContent;
    }
    return this._value;
  }

  set value(v: string) {
    const next = v == null ? '' : String(v);
    this._value = next;
    if (this.tagName === 'SELECT') {
      const opts = this.options;
      for (const opt of opts) {
        opt._selected = opt.value === next;
      }
    }
  }

  get checked(): boolean {
    return this._checked;
  }

  set checked(v: boolean) {
    this._checked = Boolean(v);
  }

  get selected(): boolean {
    return this._selected;
  }

  set selected(v: boolean) {
    this._selected = Boolean(v);
    if (this._selected && this.tagName === 'OPTION') {
      let cur = this.parentNode;
      while (cur && cur.tagName !== 'SELECT') cur = cur.parentNode;
      if (cur && cur.tagName === 'SELECT') {
        cur._value = this.value;
      }
    }
  }

  get options(): FakeNode[] {
    if (this.tagName !== 'SELECT') return [];
    const collected: FakeNode[] = [];
    const walk = (n: FakeNode) => {
      for (const child of n.childNodes) {
        if (child.tagName === 'OPTION') collected.push(child);
        else if (child.nodeType === 1) walk(child);
      }
    };
    walk(this);
    return collected;
  }

  get length(): number {
    if (this.tagName === 'SELECT') return this.options.length;
    return this.childNodes.length;
  }

  get selectedIndex(): number {
    const opts = this.options;
    const idx = opts.findIndex((o) => o._selected || o.value === this._value);
    return idx >= 0 ? idx : opts.length > 0 ? 0 : -1;
  }

  set selectedIndex(idx: number) {
    const opts = this.options;
    opts.forEach((o, i) => {
      o._selected = i === idx;
    });
    if (opts[idx]) {
      this._value = opts[idx].value;
    }
  }

  get nodeValue(): string | null {
    return this._nodeValue;
  }

  set nodeValue(v: string | null) {
    this._nodeValue = v == null ? '' : String(v);
  }

  get textContent(): string {
    if (this.nodeType === 3 || this.nodeType === 8) {
      return this._nodeValue || '';
    }
    return this.childNodes.map((c) => c.textContent).join('');
  }

  set textContent(v: string) {
    if (this.nodeType === 3 || this.nodeType === 8) {
      this._nodeValue = v == null ? '' : String(v);
      return;
    }
    for (const child of this.childNodes) {
      child.parentNode = null;
    }
    this.childNodes = [];
    const str = v == null ? '' : String(v);
    if (str.length > 0) {
      const txt = new FakeNode(3, '#text', this.ownerDocument);
      txt._nodeValue = str;
      txt.parentNode = this;
      this.childNodes.push(txt);
    }
  }

  get innerHTML(): string {
    return this.textContent;
  }

  set innerHTML(v: string) {
    for (const child of this.childNodes) {
      child.parentNode = null;
    }
    this.childNodes = [];
    const str = v == null ? '' : String(v);
    if (str.length > 0) {
      const txt = new FakeNode(3, '#text', this.ownerDocument);
      txt._nodeValue = str;
      txt.parentNode = this;
      this.childNodes.push(txt);
    }
  }

  getAttribute(name: string): string | null {
    const key = name.toLowerCase();
    if (key === 'value') return this.attributes.get('value') ?? (this._value || null);
    if (key === 'name' && this.name) return this.attributes.get('name') ?? this.name;
    if (key === 'type' && this.attributes.has('type')) return this.attributes.get('type')!;
    if (key === 'href' && this.href) return this.href;
    if (key === 'src' && this.src) return this.src;
    if (key === 'download' && this.download) return this.download;
    if (key === 'role' && this.role) return this.role;
    if (key === 'dir' && this.dir) return this.dir;
    return this.attributes.has(key) ? this.attributes.get(key)! : null;
  }

  hasAttribute(name: string): boolean {
    const key = name.toLowerCase();
    if (this.attributes.has(key)) return true;
    if (key === 'open' && this.open) return true;
    if (key === 'disabled' && this.disabled) return true;
    if (key === 'capture' && Boolean(this.capture)) return true;
    if (key === 'download' && Boolean(this.download)) return true;
    if (key === 'href' && Boolean(this.href)) return true;
    if (key === 'dir' && Boolean(this.dir)) return true;
    if (key === 'role' && Boolean(this.role)) return true;
    return false;
  }

  setAttribute(name: string, value: string): void {
    const key = name.toLowerCase();
    const val = String(value ?? '');
    this.attributes.set(key, val);
    if (key === 'value') this._value = val;
    else if (key === 'name') this.name = val;
    else if (key === 'href') this.href = val;
    else if (key === 'src') this.src = val;
    else if (key === 'download') this.download = val;
    else if (key === 'role') this.role = val;
    else if (key === 'dir') this.dir = val;
    else if (key === 'disabled') this.disabled = val !== 'false';
    else if (key === 'open') this.open = val !== 'false';
    else if (key === 'capture') this.capture = val;
    else if (key === 'width') {
      const n = Number(val);
      if (Number.isFinite(n)) this.width = n;
    } else if (key === 'height') {
      const n = Number(val);
      if (Number.isFinite(n)) this.height = n;
    }
  }

  removeAttribute(name: string): void {
    const key = name.toLowerCase();
    this.attributes.delete(key);
    if (key === 'disabled') this.disabled = false;
    else if (key === 'open') this.open = false;
    else if (key === 'capture') this.capture = '';
    else if (key === 'src') this.src = '';
    else if (key === 'dir') this.dir = '';
  }

  appendChild<T extends FakeNode>(node: T): T {
    if (node.nodeType === 11) {
      const kids = [...node.childNodes];
      kids.forEach((k) => this.appendChild(k));
      return node;
    }
    if (node.parentNode) {
      node.parentNode.removeChild(node);
    }
    node.parentNode = this;
    node.ownerDocument = this.ownerDocument;
    this.childNodes.push(node);
    return node;
  }

  insertBefore<T extends FakeNode>(newNode: T, refNode: FakeNode | null): T {
    if (!refNode) return this.appendChild(newNode);
    if (newNode.nodeType === 11) {
      const kids = [...newNode.childNodes];
      kids.forEach((k) => this.insertBefore(k, refNode));
      return newNode;
    }
    if (newNode.parentNode) {
      newNode.parentNode.removeChild(newNode);
    }
    const idx = this.childNodes.indexOf(refNode);
    if (idx === -1) return this.appendChild(newNode);
    newNode.parentNode = this;
    newNode.ownerDocument = this.ownerDocument;
    this.childNodes.splice(idx, 0, newNode);
    return newNode;
  }

  removeChild<T extends FakeNode>(child: T): T {
    const idx = this.childNodes.indexOf(child);
    if (idx !== -1) {
      this.childNodes.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  replaceChild<T extends FakeNode>(newChild: FakeNode, oldChild: T): T {
    const idx = this.childNodes.indexOf(oldChild);
    if (idx !== -1) {
      if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
      newChild.parentNode = this;
      this.childNodes[idx] = newChild;
      oldChild.parentNode = null;
    }
    return oldChild;
  }

  contains(other: FakeNode | null): boolean {
    let cur: FakeNode | null = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  cloneNode(deep = false): FakeNode {
    const copy = new FakeNode(this.nodeType, this.nodeName, this.ownerDocument);
    copy._nodeValue = this._nodeValue;
    copy._value = this._value;
    copy._checked = this._checked;
    copy._selected = this._selected;
    for (const [k, v] of this.attributes.entries()) {
      copy.attributes.set(k, v);
    }
    if (deep) {
      for (const child of this.childNodes) {
        copy.appendChild(child.cloneNode(true));
      }
    }
    return copy;
  }

  focus(): void {
    const doc = this.ownerDocument || fakeDocument;
    if (doc) {
      doc.activeElement = this;
    }
    this.dispatchEvent(new FakeEvent('focus', { bubbles: false }));
    this.dispatchEvent(new FakeEvent('focusin', { bubbles: true }));
  }

  blur(): void {
    const doc = this.ownerDocument || fakeDocument;
    if (doc && doc.activeElement === this) {
      doc.activeElement = doc.body;
    }
    this.dispatchEvent(new FakeEvent('blur', { bubbles: false }));
    this.dispatchEvent(new FakeEvent('focusout', { bubbles: true }));
  }

  select(): void {}
  setSelectionRange(_start: number, _end: number): void {}
  scrollIntoView(): void {}
  getBoundingClientRect() {
    return { top: 0, left: 0, bottom: 44, right: 120, width: 120, height: 44 };
  }

  click(): void {
    if (this.disabled) return;
    if (this.tagName === 'INPUT' && this.type === 'checkbox') {
      this._checked = !this._checked;
    } else if (this.tagName === 'INPUT' && this.type === 'radio') {
      const doc = this.ownerDocument || fakeDocument;
      if (doc && this.name) {
        doc.querySelectorAll(`input[type="radio"][name="${this.name}"]`).forEach((r) => {
          r._checked = r === this;
        });
      } else {
        this._checked = true;
      }
    }
    const ev = new FakeMouseEvent('click', { bubbles: true, cancelable: true });
    const notPrevented = this.dispatchEvent(ev);
    if (notPrevented && this.tagName === 'BUTTON' && this.type === 'submit') {
      const formEl = this.form;
      if (formEl) {
        formEl.dispatchEvent(new FakeEvent('submit', { bubbles: true, cancelable: true }));
      }
    }
  }

  getContext(kind: string) {
    if (this.tagName !== 'CANVAS' || kind !== '2d') return null;
    if (!this._ctx2d) {
      this._ctx2d = createCanvas2dContext();
    }
    return this._ctx2d;
  }

  captureStream(_fps?: number): FakeMediaStream {
    const videoTrack = new FakeMediaStreamTrack('video', 'canvas');
    envState.mediaTracks.push(videoTrack.record);
    return new FakeMediaStream([videoTrack]);
  }

  toDataURL(_type?: string, _quality?: number): string {
    return 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  }

  async play(): Promise<void> {
    return undefined;
  }

  pause(): void {}
  load(): void {}

  addEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type) || [];
    if (!list.some((l) => l.fn === fn && l.capture === capture)) {
      list.push({ fn, capture });
      this.listeners.set(type, list);
    }
  }

  removeEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions
  ): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((l) => !(l.fn === fn && l.capture === capture))
    );
  }

  dispatchEvent(ev: FakeEvent): boolean {
    ev.target = this;
    const doc = this.ownerDocument || fakeDocument;
    const path: Array<FakeNode | FakeDocument | FakeWindow> = [];
    let cur: FakeNode | null = this;
    while (cur) {
      path.push(cur);
      cur = cur.parentNode;
    }
    if (doc && this !== (doc as unknown as FakeNode)) {
      path.push(doc);
    }
    if (fakeWindow) {
      path.push(fakeWindow);
    }

    const invoke = (targetObj: FakeNode | FakeDocument | FakeWindow, capturePhase: boolean) => {
      ev.currentTarget = targetObj;
      const list = targetObj.listeners.get(ev.type) || [];
      for (const entry of [...list]) {
        if (entry.capture !== capturePhase) continue;
        if (typeof entry.fn === 'function') {
          entry.fn.call(targetObj, ev as unknown as Event);
        } else if (entry.fn && typeof entry.fn.handleEvent === 'function') {
          entry.fn.handleEvent(ev as unknown as Event);
        }
      }
      if (!capturePhase && targetObj instanceof FakeNode) {
        const handler = (targetObj as unknown as Record<string, unknown>)[`on${ev.type}`];
        if (typeof handler === 'function') {
          (handler as (e: FakeEvent) => void).call(targetObj, ev);
        }
      }
    };

    for (let i = path.length - 1; i >= 1; i--) {
      if (ev.cancelBubble) break;
      invoke(path[i], true);
    }
    for (let i = 0; i < path.length; i++) {
      if (i > 0 && (!ev.bubbles || ev.cancelBubble)) break;
      if (i === 0) {
        invoke(path[i], true);
      }
      invoke(path[i], false);
    }
    return !ev.defaultPrevented;
  }

  querySelectorAll(selector: string): FakeNode[] {
    const groups = splitTopLevelSelectors(selector).map(splitCombinatorTokens);
    const out: FakeNode[] = [];
    const walk = (n: FakeNode) => {
      for (const child of n.childNodes) {
        if (child.nodeType === 1) {
          if (groups.some((tokens) => matchesSelectorChain(child, tokens))) {
            out.push(child);
          }
          walk(child);
        }
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector: string): FakeNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function createCanvas2dContext() {
  return {
    fillStyle: '#000000',
    font: '12px sans-serif',
    drawImage: (...args: unknown[]) => {
      envState.canvasCalls.push({ op: 'drawImage', args });
    },
    fillRect: (...args: unknown[]) => {
      envState.canvasCalls.push({ op: 'fillRect', args });
    },
    clearRect: (...args: unknown[]) => {
      envState.canvasCalls.push({ op: 'clearRect', args });
    },
    fillText: (...args: unknown[]) => {
      envState.canvasCalls.push({ op: 'fillText', args });
    },
    beginPath: () => {},
    arc: (...args: unknown[]) => {
      envState.canvasCalls.push({ op: 'arc', args });
    },
    fill: () => {},
  };
}

// ---------- FakeDocument & FakeWindow ----------
class FakeDocument {
  nodeType = 9;
  nodeName = '#document';
  oninput: null = null;
  onchange: null = null;
  listeners = new Map<string, ListenerEntry[]>();
  documentElement: FakeNode;
  head: FakeNode;
  body: FakeNode;
  activeElement: FakeNode;
  defaultView: FakeWindow | null = null;

  constructor() {
    this.documentElement = new FakeNode(1, 'HTML', this);
    this.head = new FakeNode(1, 'HEAD', this);
    this.body = new FakeNode(1, 'BODY', this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }

  createElement(tag: string): FakeNode {
    return new FakeNode(1, tag.toLowerCase(), this);
  }

  createElementNS(_ns: string, tag: string): FakeNode {
    return new FakeNode(1, tag.toLowerCase(), this);
  }

  createTextNode(text: string): FakeNode {
    const n = new FakeNode(3, '#text', this);
    n._nodeValue = String(text ?? '');
    return n;
  }

  createComment(text: string): FakeNode {
    const n = new FakeNode(8, '#comment', this);
    n._nodeValue = String(text ?? '');
    return n;
  }

  createDocumentFragment(): FakeNode {
    return new FakeNode(11, '#document-fragment', this);
  }

  getElementById(id: string): FakeNode | null {
    return this.documentElement.querySelector(`#${id}`);
  }

  querySelector(selector: string): FakeNode | null {
    return this.documentElement.querySelector(selector);
  }

  querySelectorAll(selector: string): FakeNode[] {
    return this.documentElement.querySelectorAll(selector);
  }

  execCommand(cmd: string): boolean {
    envState.execCommands.push(cmd);
    return envConfig.execCommandResult;
  }

  addEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type) || [];
    if (!list.some((l) => l.fn === fn && l.capture === capture)) {
      list.push({ fn, capture });
      this.listeners.set(type, list);
    }
  }

  removeEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions
  ): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((l) => !(l.fn === fn && l.capture === capture))
    );
  }

  dispatchEvent(ev: FakeEvent): boolean {
    ev.target = ev.target || this;
    ev.currentTarget = this;
    const list = this.listeners.get(ev.type) || [];
    for (const entry of [...list]) {
      if (typeof entry.fn === 'function') {
        entry.fn.call(this, ev as unknown as Event);
      } else if (entry.fn && typeof entry.fn.handleEvent === 'function') {
        entry.fn.handleEvent(ev as unknown as Event);
      }
    }
    return !ev.defaultPrevented;
  }
}

// ---------- Media & Web API Mocks ----------
export class FakeMediaStreamTrack {
  record: TrackRecord;
  kind: 'video' | 'audio';
  id: string;
  label: string;
  enabled = true;
  readyState: 'live' | 'ended' = 'live';

  constructor(kind: 'video' | 'audio', facing?: string) {
    this.kind = kind;
    this.id = `${kind}_track_${Math.random().toString(36).slice(2, 8)}`;
    this.label = `${kind} (${facing || 'default'})`;
    this.record = { id: this.id, kind, facing, stopped: false };
  }

  stop(): void {
    this.readyState = 'ended';
    this.record.stopped = true;
  }
}

export class FakeMediaStream {
  private tracks: FakeMediaStreamTrack[];

  constructor(tracks: FakeMediaStreamTrack[] = []) {
    this.tracks = [...tracks];
  }

  getTracks(): FakeMediaStreamTrack[] {
    return [...this.tracks];
  }

  getVideoTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((t) => t.kind === 'video');
  }

  getAudioTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((t) => t.kind === 'audio');
  }

  addTrack(track: FakeMediaStreamTrack): void {
    if (!this.tracks.includes(track)) {
      this.tracks.push(track);
    }
  }

  removeTrack(track: FakeMediaStreamTrack): void {
    this.tracks = this.tracks.filter((t) => t !== track);
  }
}

export class FakeMediaRecorder {
  static isTypeSupported(mime: string): boolean {
    if (envConfig.supportedMimeTypes === null) {
      return mime.startsWith('video/webm') || mime.startsWith('video/mp4');
    }
    return envConfig.supportedMimeTypes.includes(mime);
  }

  stream: FakeMediaStream;
  mimeType: string;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  ondataavailable: ((ev: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;

  constructor(stream: FakeMediaStream, opts?: { mimeType?: string }) {
    this.stream = stream;
    const isAudioStream = stream.getVideoTracks().length === 0 && stream.getAudioTracks().length > 0;
    const defaultMime = isAudioStream
      ? 'audio/webm'
      : envConfig.supportedMimeTypes?.[0] || 'video/webm';
    this.mimeType = opts?.mimeType || defaultMime;
    envState.mediaRecorderMimes.push(this.mimeType);
  }

  start(_timeslice?: number): void {
    this.state = 'recording';
  }

  stop(): void {
    this.state = 'inactive';
    const payload = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x44, 0x46, 0x54, 0x50]);
    const blob = new Blob([payload], { type: this.mimeType });
    if (this.ondataavailable) {
      this.ondataavailable({ data: blob });
    }
    if (this.onstop) {
      this.onstop();
    }
  }
}

export class FakeSpeechSynthesisUtterance {
  text: string;
  lang = 'en-US';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: { name: string; lang: string; voiceURI: string } | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

class FakeAudio {
  src = '';
  defaultPlaybackRate = 1;
  playbackRate = 1;
  preservesPitch = true;
  onended: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onplay: (() => void) | null = null;

  removeAttribute(attr: string): void {
    if (attr === 'src') this.src = '';
  }

  load(): void {}
  pause(): void {}

  async play(): Promise<void> {
    envState.audioPlayCount += 1;
    if (this.onplay) this.onplay();
    if (this.onended) this.onended();
  }
}

class FakeAudioContext {
  state: 'running' | 'suspended' | 'closed' = 'running';
  destination = {};
  async resume(): Promise<void> {
    this.state = 'running';
  }
  async decodeAudioData(buf: ArrayBuffer): Promise<{ duration: number; length: number; buffer: ArrayBuffer }> {
    return { duration: 0.1, length: buf.byteLength, buffer: buf };
  }
  createBufferSource() {
    return {
      buffer: null as unknown,
      playbackRate: { value: 1 },
      onended: null as (() => void) | null,
      connect: () => {},
      disconnect: () => {},
      start: () => {},
      stop: () => {},
    };
  }
}

// ---------- CacheStorage Mock ----------
const cacheBuckets = new Map<string, Map<string, Response>>();

const fakeCaches = {
  async open(name: string) {
    let bucket = cacheBuckets.get(name);
    if (!bucket) {
      bucket = new Map();
      cacheBuckets.set(name, bucket);
    }
    return {
      async match(req: RequestInfo | URL) {
        const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
        const found = bucket!.get(key);
        return found ? found.clone() : undefined;
      },
      async put(req: RequestInfo | URL, res: Response) {
        const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
        bucket!.set(key, res.clone());
      },
      async delete(req: RequestInfo | URL) {
        const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
        return bucket!.delete(key);
      },
    };
  },
  async delete(name: string) {
    return cacheBuckets.delete(name);
  },
  async keys() {
    return Array.from(cacheBuckets.keys());
  },
};

// ---------- IndexedDB Mock ----------
function createFakeIndexedDb() {
  return {
    open(name: string, version?: number) {
      envState.indexedDbOpens.push({ name, version });
      let dbStores = envState.indexedDbData.get(name);
      const isNew = !dbStores;
      if (!dbStores) {
        dbStores = new Map();
        envState.indexedDbData.set(name, dbStores);
      }

      const dbObj = {
        name,
        version: version || 1,
        objectStoreNames: {
          contains: (storeName: string) => dbStores!.has(storeName),
        },
        createObjectStore: (storeName: string) => {
          if (!dbStores!.has(storeName)) {
            dbStores!.set(storeName, new Map());
          }
          return {};
        },
        transaction: (storeNames: string | string[], _mode?: string) => {
          const names = Array.isArray(storeNames) ? storeNames : [storeNames];
          const tx = {
            oncomplete: null as (() => void) | null,
            onerror: null as ((e?: unknown) => void) | null,
            objectStore: (storeName: string) => {
              let storeMap = dbStores!.get(storeName);
              if (!storeMap) {
                storeMap = new Map();
                dbStores!.set(storeName, storeMap);
              }
              const makeReq = <T,>(result: T) => {
                const req = {
                  result,
                  error: null as Error | null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => {
                  if (req.onsuccess) req.onsuccess({ target: req });
                  if (tx.oncomplete) tx.oncomplete();
                });
                return req;
              };
              const makeQuotaErrorReq = () => {
                const err = new Error('QuotaExceededError: IndexedDB storage quota exceeded');
                err.name = 'QuotaExceededError';
                (tx as unknown as { error?: unknown }).error = err;
                const req = {
                  result: undefined as unknown,
                  error: err as Error | null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => {
                  const ev = { target: req, preventDefault: () => {} };
                  if (req.onerror) req.onerror(ev);
                  if (tx.onerror) tx.onerror(ev);
                });
                return req;
              };
              return {
                put: (val: Record<string, unknown>, explicitKey?: string) => {
                  if (envConfig.quotaExceeded) {
                    return makeQuotaErrorReq();
                  }
                  const key = String(explicitKey ?? val?.id ?? val?.key ?? storeMap!.size);
                  storeMap!.set(key, val);
                  return makeReq(key);
                },
                add: (val: Record<string, unknown>, explicitKey?: string) => {
                  if (envConfig.quotaExceeded) {
                    return makeQuotaErrorReq();
                  }
                  const key = String(explicitKey ?? val?.id ?? val?.key ?? storeMap!.size);
                  storeMap!.set(key, val);
                  return makeReq(key);
                },
                get: (key: string) => makeReq(storeMap!.get(String(key))),
                getAll: () => makeReq(Array.from(storeMap!.values())),
                delete: (key: string) => {
                  storeMap!.delete(String(key));
                  return makeReq(undefined);
                },
                clear: () => {
                  storeMap!.clear();
                  return makeReq(undefined);
                },
              };
            },
          };
          void names;
          return tx;
        },
        close: () => {},
      };

      const openReq = {
        result: dbObj,
        error: null,
        onupgradeneeded: null as ((e: unknown) => void) | null,
        onsuccess: null as ((e: unknown) => void) | null,
        onerror: null as ((e: unknown) => void) | null,
      };

      queueMicrotask(() => {
        if (isNew && openReq.onupgradeneeded) {
          openReq.onupgradeneeded({ target: openReq });
        }
        if (openReq.onsuccess) {
          openReq.onsuccess({ target: openReq });
        }
      });

      return openReq;
    },
    deleteDatabase(name: string) {
      envState.indexedDbData.delete(name);
      const req = {
        onsuccess: null as ((e: unknown) => void) | null,
        onerror: null as ((e: unknown) => void) | null,
      };
      queueMicrotask(() => {
        if (req.onsuccess) req.onsuccess({ target: req });
      });
      return req;
    },
  };
}

// ---------- FileReader & Image ----------
class FakeFileReader {
  result: string | ArrayBuffer | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  readAsDataURL(file: Blob): void {
    queueMicrotask(() => {
      this.result = `data:${file.type || 'image/jpeg'};base64,ZGZ0cC1pbWFnZS1kYXRh`;
      if (this.onload) this.onload();
    });
  }
}

class FakeImage {
  width = 1600;
  height = 900;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = '';

  get src(): string {
    return this._src;
  }

  set src(val: string) {
    this._src = val;
    queueMicrotask(() => {
      if (!val || val.includes('invalid')) {
        if (this.onerror) this.onerror();
      } else {
        if (this.onload) this.onload();
      }
    });
  }
}

// ---------- Controllable Timers & rAF ----------
const activeTimeouts = new Set<ReturnType<typeof setTimeout>>();
const activeIntervals = new Set<ReturnType<typeof setInterval>>();
let nextRafId = 1;
const rafQueue = new Map<number, FrameRequestCallback>();

function trackedSetTimeout(fn: (...args: unknown[]) => void, delay = 0, ...args: unknown[]): number {
  const id = setTimeout(() => {
    activeTimeouts.delete(id);
    fn(...args);
  }, delay);
  activeTimeouts.add(id);
  return id as unknown as number;
}

function trackedClearTimeout(id: number): void {
  activeTimeouts.delete(id as unknown as ReturnType<typeof setTimeout>);
  clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
}

function trackedSetInterval(fn: (...args: unknown[]) => void, delay = 1000, ...args: unknown[]): number {
  const id = setInterval(() => fn(...args), delay);
  activeIntervals.add(id);
  return id as unknown as number;
}

function trackedClearInterval(id: number): void {
  activeIntervals.delete(id as unknown as ReturnType<typeof setInterval>);
  clearInterval(id as unknown as ReturnType<typeof setInterval>);
}

function trackedRaf(cb: FrameRequestCallback): number {
  const id = nextRafId++;
  rafQueue.set(id, cb);
  return id;
}

function trackedCancelRaf(id: number): void {
  rafQueue.delete(id);
}

export function stepAnimationFrames(count = 1): number {
  let executed = 0;
  for (let i = 0; i < count; i++) {
    const entries = Array.from(rafQueue.entries());
    if (entries.length === 0) break;
    rafQueue.clear();
    for (const [, cb] of entries) {
      cb(performance.now());
      executed++;
    }
  }
  return executed;
}

export function clearAllPendingTimers(): void {
  for (const id of activeTimeouts) clearTimeout(id);
  activeTimeouts.clear();
  for (const id of activeIntervals) clearInterval(id);
  activeIntervals.clear();
  rafQueue.clear();
}

// ---------- Fetch Router ----------
async function fakeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {};
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => {
        headers[k] = v;
      });
    } else if (Array.isArray(init.headers)) {
      for (const [k, v] of init.headers) headers[k] = v;
    } else {
      Object.assign(headers, init.headers);
    }
  }
  const body = typeof init?.body === 'string' ? init.body : null;
  envState.fetchCalls.push({ url, method, headers, body });

  if (envConfig.fetchRouter) {
    const custom = await envConfig.fetchRouter(url, init);
    if (custom) return custom;
  }

  if (envConfig.fetchOffline || !envConfig.online) {
    throw new TypeError('Failed to fetch (simulated offline)');
  }

  const ttsAudioMatch = url.match(/\/tts-cache\/.*\.(wav|ogg|webm|mp3|m4a|opus)(?:[?#].*)?$/i);
  if (ttsAudioMatch) {
    const ext = ttsAudioMatch[1].toLowerCase();
    if (ext === 'wav') {
      const wav = createValidWavBytes();
      return new Response(wav.buffer as ArrayBuffer, {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' },
      });
    }
    const contentTypeMap: Record<string, string> = {
      ogg: 'audio/ogg',
      opus: 'audio/opus',
      webm: 'audio/webm',
      mp3: 'audio/mpeg',
      m4a: 'audio/mp4',
    };
    const headerBytesMap: Record<string, Uint8Array> = {
      ogg: new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4]),
      opus: new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4]),
      webm: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01]),
      mp3: new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xfb, 0x90, 0x00]),
      m4a: new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20, 0x00, 0x00, 0x00, 0x00]),
    };
    const bytes = headerBytesMap[ext] || createValidWavBytes();
    return new Response(bytes.buffer as ArrayBuffer, {
      status: 200,
      headers: { 'Content-Type': contentTypeMap[ext] || 'audio/ogg' },
    });
  }

  if (url.startsWith('/api/tts/trace')) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (url.startsWith('/api/non-emergency')) {
    const isCa = url.includes('jurisdiction=ca');
    return new Response(
      JSON.stringify({
        agencyName: isCa ? 'LAPD Non-Emergency Dispatch' : 'Tempe Police Non-Emergency',
        phone: isCa ? '(877) 275-5273' : '(480) 350-8311',
        dialHref: isCa ? 'tel:8772755273' : 'tel:4803508311',
        method: 'municipal_non_emergency',
        locationLabel: isCa ? 'Los Angeles, CA' : 'Tempe, AZ',
        stateCode: isCa ? 'CA' : 'AZ',
        source: 'Mock Non-Emergency API',
        note: 'Verified municipal non-emergency dispatch.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (url.startsWith('/api/lawyers/search')) {
    return new Response(
      JSON.stringify({
        locationLabel: 'Phoenix, AZ',
        center: { lat: 33.4484, lon: -112.074 },
        category: 'all',
        query: '',
        results: [],
        generalFallbackUsed: false,
        sourcesUsed: ['OpenStreetMap Nominatim'],
        freeDirectories: [
          {
            id: 'lawhelp',
            name: 'LawHelp.org',
            focus: 'Free State Legal Aid',
            description: 'Nonprofit legal aid finder.',
            url: 'https://www.lawhelp.org/find-help/',
          },
          {
            id: 'lsc',
            name: 'Legal Services Corporation (LSC.gov)',
            focus: 'Federally Funded Legal Aid',
            description: 'Official federal directory of LSC-funded clinics.',
            url: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
          },
          {
            id: 'nlada',
            name: 'NLADA Public Defender Network',
            focus: 'Public Defenders & Indigent Defense',
            description: 'National public defender resources.',
            url: 'https://www.nlada.org/defender-resources',
          },
          {
            id: 'aba',
            name: 'ABA Free Legal Answers',
            focus: 'Free Online Attorney Q&A',
            description: 'ABA virtual legal clinic.',
            url: 'https://abafreelegalanswers.org/',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ error: 'Not found in mock fetch' }), {
    status: 404,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ---------- FakeNavigator & FakeWindow ----------
const fakeNavigator = {
  get onLine() {
    return envConfig.online;
  },
  get userAgent() {
    return envConfig.userAgent;
  },
  mediaDevices: {
    async getUserMedia(constraints?: MediaStreamConstraints): Promise<FakeMediaStream> {
      if (envConfig.getUserMediaReject) {
        throw new Error('Permission denied by mock user');
      }
      if (constraints?.audio && envConfig.getUserMediaAudioReject) {
        throw new Error('Audio track denied');
      }
      const videoConstraint = constraints?.video as MediaTrackConstraints | boolean | undefined;
      const facing =
        typeof videoConstraint === 'object' && videoConstraint.facingMode
          ? typeof videoConstraint.facingMode === 'object'
            ? String((videoConstraint.facingMode as { ideal?: string }).ideal || 'environment')
            : String(videoConstraint.facingMode)
          : 'environment';

      const tracks: FakeMediaStreamTrack[] = [];
      if (constraints?.video !== false) {
        const vt = new FakeMediaStreamTrack('video', facing);
        tracks.push(vt);
        envState.mediaTracks.push(vt.record);
      }
      if (constraints?.audio) {
        const at = new FakeMediaStreamTrack('audio', facing);
        tracks.push(at);
        envState.mediaTracks.push(at.record);
      }
      return new FakeMediaStream(tracks);
    },
  },
  clipboard: {
    async writeText(text: string): Promise<void> {
      if (envConfig.clipboardReject) {
        throw new Error('Clipboard permission denied');
      }
      envState.copiedTexts.push(text);
    },
  },
  permissions: {
    async query(_desc: { name: string }) {
      return { state: envConfig.permissionsState };
    },
  },
  geolocation: {
    getCurrentPosition(
      success: (pos: { coords: { latitude: number; longitude: number } }) => void,
      error?: (err: { code: number; message: string }) => void
    ) {
      if (envConfig.geolocationMode === 'deny') {
        error?.({ code: 1, message: 'User denied geolocation' });
        return;
      }
      success({ coords: { ...envConfig.geolocationCoords } });
    },
  },
  wakeLock: {
    async request(_type: 'screen') {
      if (envConfig.wakeLockReject) {
        throw new Error('WakeLock not allowed');
      }
      envState.wakeLockRequests += 1;
      const sentinel = {
        released: false,
        type: 'screen',
        async release() {
          if (!sentinel.released) {
            sentinel.released = true;
            envState.wakeLockReleases += 1;
          }
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      };
      return sentinel;
    },
  },
};

class FakeWindow {
  listeners = new Map<string, ListenerEntry[]>();
  document: FakeDocument;
  navigator = fakeNavigator;
  localStorage = fakeLocalStorage;
  sessionStorage = fakeSessionStorage;
  performance = globalThis.performance;
  crypto = globalThis.crypto?.subtle ? globalThis.crypto : webcrypto;
  Event = FakeEvent;
  KeyboardEvent = FakeKeyboardEvent;
  MouseEvent = FakeMouseEvent;
  CustomEvent = FakeCustomEvent;
  HTMLElement = FakeNode;
  HTMLIFrameElement = class HTMLIFrameElement extends FakeNode {};
  HTMLInputElement = FakeNode;
  HTMLTextAreaElement = FakeNode;
  HTMLSelectElement = FakeNode;
  HTMLButtonElement = FakeNode;
  HTMLAnchorElement = FakeNode;
  HTMLCanvasElement = FakeNode;
  HTMLVideoElement = FakeNode;
  HTMLImageElement = FakeNode;
  HTMLFormElement = FakeNode;
  Element = FakeNode;
  Node = FakeNode;
  Audio = FakeAudio;
  AudioContext = FakeAudioContext;
  MediaRecorder = FakeMediaRecorder;
  SpeechSynthesisUtterance = FakeSpeechSynthesisUtterance;
  location = {
    href: 'http://localhost:3000/',
    origin: 'http://localhost:3000',
    protocol: 'http:',
    host: 'localhost:3000',
    hostname: 'localhost',
    port: '3000',
    pathname: '/',
    search: '',
    hash: '',
  };
  innerWidth = 1280;
  innerHeight = 800;

  speechSynthesis = {
    speaking: false,
    pending: false,
    onvoiceschanged: null as ((ev: unknown) => void) | null,
    getVoices: () => envConfig.voices,
    speak: (utt: FakeSpeechSynthesisUtterance) => {
      envState.spokenUtterances.push({
        text: utt.text,
        lang: utt.lang,
        rate: utt.rate,
        voiceName: utt.voice?.name,
      });
      if (utt.onend) utt.onend();
    },
    cancel: () => {
      envState.speechCancelCount += 1;
    },
  };

  constructor(doc: FakeDocument) {
    this.document = doc;
  }

  setTimeout = trackedSetTimeout;
  clearTimeout = trackedClearTimeout;
  setInterval = trackedSetInterval;
  clearInterval = trackedClearInterval;
  requestAnimationFrame = trackedRaf;
  cancelAnimationFrame = trackedCancelRaf;
  scrollTo = () => {};
  matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  getComputedStyle = () => ({
    getPropertyValue: () => '',
  });

  addEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    if (type === 'beforeunload') {
      envState.beforeUnloadListeners.add(fn);
    }
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type) || [];
    if (!list.some((l) => l.fn === fn && l.capture === capture)) {
      list.push({ fn, capture });
      this.listeners.set(type, list);
    }
  }

  removeEventListener(
    type: string,
    fn: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions
  ): void {
    if (type === 'beforeunload') {
      envState.beforeUnloadListeners.delete(fn);
    }
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((l) => !(l.fn === fn && l.capture === capture))
    );
  }

  dispatchEvent(ev: FakeEvent): boolean {
    ev.target = ev.target || this;
    ev.currentTarget = this;
    const list = this.listeners.get(ev.type) || [];
    for (const entry of [...list]) {
      if (typeof entry.fn === 'function') {
        entry.fn.call(this, ev as unknown as Event);
      } else if (entry.fn && typeof entry.fn.handleEvent === 'function') {
        entry.fn.handleEvent(ev as unknown as Event);
      }
    }
    return !ev.defaultPrevented;
  }
}

let fakeDocument: FakeDocument;
let fakeWindow: FakeWindow;
let urlCounter = 1;

export function installDomEnv(): void {
  if (!fakeDocument) {
    fakeDocument = new FakeDocument();
    fakeWindow = new FakeWindow(fakeDocument);
    fakeDocument.defaultView = fakeWindow;
  }

  const g = globalThis as Record<string, unknown>;
  g.window = fakeWindow;
  g.document = fakeDocument;
  g.Event = FakeEvent;
  g.KeyboardEvent = FakeKeyboardEvent;
  g.MouseEvent = FakeMouseEvent;
  g.CustomEvent = FakeCustomEvent;
  g.HTMLElement = FakeNode;
  g.HTMLIFrameElement = fakeWindow.HTMLIFrameElement;
  g.HTMLInputElement = FakeNode;
  g.HTMLTextAreaElement = FakeNode;
  g.HTMLSelectElement = FakeNode;
  g.Element = FakeNode;
  g.Node = FakeNode;
  g.Audio = FakeAudio;
  g.AudioContext = FakeAudioContext;
  g.MediaRecorder = FakeMediaRecorder;
  g.SpeechSynthesisUtterance = FakeSpeechSynthesisUtterance;
  g.FileReader = FakeFileReader;
  g.Image = FakeImage;
  g.caches = fakeCaches;
  g.indexedDB = createFakeIndexedDb();
  g.requestAnimationFrame = trackedRaf;
  g.cancelAnimationFrame = trackedCancelRaf;
  g.fetch = fakeFetch;

  Object.defineProperty(globalThis, 'navigator', {
    value: fakeNavigator,
    configurable: true,
    writable: true,
  });

  if (!g.crypto || !(g.crypto as Crypto).subtle) {
    Object.defineProperty(globalThis, 'crypto', {
      value: webcrypto,
      configurable: true,
      writable: true,
    });
  }

  const URLCtor = globalThis.URL as unknown as {
    createObjectURL?: (b: Blob) => string;
    revokeObjectURL?: (u: string) => void;
  };
  URLCtor.createObjectURL = (_blob: Blob) => {
    const url = `blob:http://localhost:3000/mock-${urlCounter++}`;
    envState.createdObjectUrls.push(url);
    return url;
  };
  URLCtor.revokeObjectURL = (url: string) => {
    envState.revokedObjectUrls.push(url);
  };
}

installDomEnv();

// ---------- Reset & Configuration Helpers ----------
export interface ResetTestEnvOptions {
  search?: string;
  storage?: Record<string, string>;
  session?: Record<string, string>;
  online?: boolean;
  quotaExceeded?: boolean;
  supportedMimeTypes?: string[] | null;
  videoWidth?: number;
  videoHeight?: number;
  clipboardReject?: boolean;
  execCommandResult?: boolean;
  getUserMediaReject?: boolean;
  getUserMediaAudioReject?: boolean;
  geolocationMode?: 'success' | 'deny' | 'unavailable';
  geolocationCoords?: { latitude: number; longitude: number };
  permissionsState?: 'granted' | 'prompt' | 'denied';
  wakeLockReject?: boolean;
  fetchOffline?: boolean;
  fetchRouter?: FetchRouterFn | null;
  userAgent?: string;
}

export function resetTestEnv(opts: ResetTestEnvOptions = {}): void {
  clearAllPendingTimers();

  envConfig = {
    ...DEFAULT_CONFIG,
    ...(opts.online !== undefined ? { online: opts.online } : {}),
    ...(opts.quotaExceeded !== undefined ? { quotaExceeded: opts.quotaExceeded } : {}),
    ...(opts.supportedMimeTypes !== undefined ? { supportedMimeTypes: opts.supportedMimeTypes } : {}),
    ...(opts.videoWidth !== undefined ? { videoWidth: opts.videoWidth } : {}),
    ...(opts.videoHeight !== undefined ? { videoHeight: opts.videoHeight } : {}),
    ...(opts.clipboardReject !== undefined ? { clipboardReject: opts.clipboardReject } : {}),
    ...(opts.execCommandResult !== undefined ? { execCommandResult: opts.execCommandResult } : {}),
    ...(opts.getUserMediaReject !== undefined ? { getUserMediaReject: opts.getUserMediaReject } : {}),
    ...(opts.getUserMediaAudioReject !== undefined ? { getUserMediaAudioReject: opts.getUserMediaAudioReject } : {}),
    ...(opts.geolocationMode !== undefined ? { geolocationMode: opts.geolocationMode } : {}),
    ...(opts.geolocationCoords !== undefined ? { geolocationCoords: opts.geolocationCoords } : {}),
    ...(opts.permissionsState !== undefined ? { permissionsState: opts.permissionsState } : {}),
    ...(opts.wakeLockReject !== undefined ? { wakeLockReject: opts.wakeLockReject } : {}),
    ...(opts.fetchOffline !== undefined ? { fetchOffline: opts.fetchOffline } : {}),
    ...(opts.fetchRouter !== undefined ? { fetchRouter: opts.fetchRouter } : {}),
    ...(opts.userAgent !== undefined ? { userAgent: opts.userAgent } : {}),
  };

  fakeLocalStorage.setQuotaExceeded(false);
  fakeLocalStorage.clear();
  fakeSessionStorage.clear();
  if (opts.storage) {
    for (const [k, v] of Object.entries(opts.storage)) {
      fakeLocalStorage.setItem(k, v);
    }
  }
  if (opts.session) {
    for (const [k, v] of Object.entries(opts.session)) {
      fakeSessionStorage.setItem(k, v);
    }
  }
  fakeLocalStorage.setQuotaExceeded(envConfig.quotaExceeded);

  cacheBuckets.clear();

  envState.fetchCalls = [];
  envState.canvasCalls = [];
  envState.spokenUtterances = [];
  envState.speechCancelCount = 0;
  envState.audioPlayCount = 0;
  envState.copiedTexts = [];
  envState.execCommands = [];
  envState.createdObjectUrls = [];
  envState.revokedObjectUrls = [];
  envState.mediaRecorderMimes = [];
  envState.mediaTracks = [];
  envState.wakeLockRequests = 0;
  envState.wakeLockReleases = 0;
  envState.beforeUnloadListeners.clear();
  envState.indexedDbOpens = [];
  envState.indexedDbData.clear();

  fakeDocument.documentElement.className = '';
  fakeDocument.documentElement.removeAttribute('dir');
  fakeDocument.documentElement.removeAttribute('lang');
  fakeDocument.body.childNodes = [];
  fakeDocument.body.style.overflow = '';
  fakeDocument.head.childNodes = [];
  fakeDocument.activeElement = fakeDocument.body;
  fakeDocument.listeners.clear();
  fakeWindow.listeners.clear();

  const searchStr = opts.search ? (opts.search.startsWith('?') ? opts.search : `?${opts.search}`) : '';
  fakeWindow.location.search = searchStr;
  fakeWindow.location.href = `http://localhost:3000/${searchStr}`;

  const g = globalThis as Record<string, unknown>;
  if (opts.geolocationMode === 'unavailable') {
    const navClone = { ...fakeNavigator, geolocation: undefined };
    Object.defineProperty(globalThis, 'navigator', {
      value: navClone,
      configurable: true,
      writable: true,
    });
    fakeWindow.navigator = navClone as unknown as typeof fakeNavigator;
  } else {
    Object.defineProperty(globalThis, 'navigator', {
      value: fakeNavigator,
      configurable: true,
      writable: true,
    });
    fakeWindow.navigator = fakeNavigator;
  }
  g.indexedDB = createFakeIndexedDb();
}

export function getEnvState(): EnvState {
  return envState;
}

export function setOnline(online: boolean): void {
  envConfig.online = online;
  fakeWindow.dispatchEvent(new FakeEvent(online ? 'online' : 'offline'));
}

export function setQuotaExceeded(enabled: boolean): void {
  envConfig.quotaExceeded = enabled;
  fakeLocalStorage.setQuotaExceeded(enabled);
}

export function setSupportedMimeTypes(mimes: string[] | null): void {
  envConfig.supportedMimeTypes = mimes;
}

export function setVideoDimensions(width: number, height: number): void {
  envConfig.videoWidth = width;
  envConfig.videoHeight = height;
}

export function setClipboardBehavior(opts: { reject?: boolean; execCommandResult?: boolean }): void {
  if (opts.reject !== undefined) envConfig.clipboardReject = opts.reject;
  if (opts.execCommandResult !== undefined) envConfig.execCommandResult = opts.execCommandResult;
}

export function setFetchRouter(router: FetchRouterFn | null): void {
  envConfig.fetchRouter = router;
}

export function setFetchOffline(offline: boolean): void {
  envConfig.fetchOffline = offline;
}

export function getBeforeUnloadListeners(): Set<EventListenerOrEventListenerObject> {
  return envState.beforeUnloadListeners;
}

export function dispatchBeforeUnload(): FakeEvent {
  const ev = new FakeEvent('beforeunload', { cancelable: true });
  fakeWindow.dispatchEvent(ev);
  return ev;
}

export function getFakeDocument(): FakeDocument {
  return fakeDocument;
}

export function getFakeWindow(): FakeWindow {
  return fakeWindow;
}
