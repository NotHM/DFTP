import test from 'node:test';
import assert from 'node:assert/strict';
import type { StoredDocument } from '../types';
import {
  clearAllStoredDocumentsAsync,
  loadStoredDocumentsAsync,
  resetDocumentsDbCacheForTests,
  saveStoredDocumentsAsync,
} from './documentStorage';
import {
  clearPersistedEvidenceClips,
  deletePersistedEvidenceClip,
  loadPersistedEvidenceClips,
  resetEvidenceDbCacheForTests,
  savePersistedEvidenceClip,
} from './evidenceStorage';
import { copyTextSafely } from './storage';

function createMockLocalStorage() {
  const map = new Map<string, string>();
  let quota = false;
  return {
    setQuota(v: boolean) {
      quota = v;
    },
    api: {
      get length() {
        return map.size;
      },
      clear() {
        map.clear();
      },
      getItem(k: string) {
        return map.has(k) ? map.get(k)! : null;
      },
      key(idx: number) {
        return Array.from(map.keys())[idx] ?? null;
      },
      removeItem(k: string) {
        map.delete(k);
      },
      setItem(k: string, v: string) {
        if (quota) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        map.set(k, String(v));
      },
    } as Storage,
  };
}

function createMockIndexedDb() {
  const dbMap = new Map<string, Map<string, Map<string, unknown>>>();
  let quota = false;

  const factory = {
    setQuota(v: boolean) {
      quota = v;
    },
    api: {
      open(name: string, version = 1) {
        let stores = dbMap.get(name);
        const isNew = !stores;
        if (!stores) {
          stores = new Map();
          dbMap.set(name, stores);
        }
        const dbObj = {
          name,
          version,
          objectStoreNames: {
            contains: (storeName: string) => stores!.has(storeName),
          },
          createObjectStore: (storeName: string) => {
            if (!stores!.has(storeName)) stores!.set(storeName, new Map());
            return {};
          },
          transaction: () => {
            const tx = {
              oncomplete: null as (() => void) | null,
              onerror: null as ((e?: unknown) => void) | null,
              onabort: null as ((e?: unknown) => void) | null,
              objectStore: (storeName: string) => {
                let store = stores!.get(storeName);
                if (!store) {
                  store = new Map();
                  stores!.set(storeName, store);
                }
                const okReq = <T,>(result: T) => {
                  const req = {
                    result,
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  queueMicrotask(() => {
                    req.onsuccess?.({ target: req });
                    tx.oncomplete?.();
                  });
                  return req;
                };
                const errReq = () => {
                  const err = new Error('QuotaExceededError: IndexedDB full');
                  err.name = 'QuotaExceededError';
                  const req = {
                    result: undefined,
                    error: err,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  queueMicrotask(() => {
                    req.onerror?.({ target: req });
                    tx.onerror?.({ target: req });
                  });
                  return req;
                };
                return {
                  put: (val: Record<string, unknown>) => {
                    if (quota) return errReq();
                    const key = String(val.id ?? val.key ?? store!.size);
                    store!.set(key, val);
                    return okReq(key);
                  },
                  getAll: () => okReq(Array.from(store!.values())),
                  delete: (key: string) => {
                    store!.delete(String(key));
                    return okReq(undefined);
                  },
                  clear: () => {
                    store!.clear();
                    return okReq(undefined);
                  },
                };
              },
            };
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
          if (isNew) openReq.onupgradeneeded?.({ target: openReq });
          openReq.onsuccess?.({ target: openReq });
        });
        return openReq;
      },
    } as unknown as IDBFactory,
  };

  return factory;
}

test('documentStorage migrates legacy localStorage, saves/loads via IndexedDB, and surfaces QuotaExceededError', async () => {
  const g = globalThis as Record<string, unknown>;
  const origLs = g.localStorage;
  const origIdb = g.indexedDB;
  const mockLs = createMockLocalStorage();
  const mockIdb = createMockIndexedDb();

  try {
    g.localStorage = mockLs.api;
    g.indexedDB = mockIdb.api;
    resetDocumentsDbCacheForTests();

    const legacyDoc: StoredDocument = {
      id: 'legacy-1',
      type: 'insurance',
      label: 'Legacy Auto Insurance',
      docNumber: 'POL-1234',
      issuer: 'AZ',
      expiresAt: '12/2027',
      notes: '',
      createdAtIso: '2026-11-28T10:00:00.000Z',
    };
    mockLs.api.setItem('dftp_documents_vault_v1', JSON.stringify([legacyDoc]));

    const migrated = await loadStoredDocumentsAsync();
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0].id, 'legacy-1');
    assert.equal(mockLs.api.getItem('dftp_documents_vault_v1'), null);

    const doc2: StoredDocument = {
      id: 'doc-2',
      type: 'drivers_license',
      label: 'Driver Reference',
      docNumber: 'D9999',
      issuer: 'AZ',
      expiresAt: '01/2029',
      notes: '',
      createdAtIso: '2026-11-28T11:00:00.000Z',
    };
    const saveOk = await saveStoredDocumentsAsync([doc2, legacyDoc]);
    assert.equal(saveOk.ok, true);

    const loaded = await loadStoredDocumentsAsync();
    assert.equal(loaded.length, 2);
    assert.equal(loaded[0].id, 'doc-2');

    mockIdb.setQuota(true);
    mockLs.setQuota(true);
    const quotaRes = await saveStoredDocumentsAsync([
      { ...doc2, id: 'doc-3', label: 'Too Big' },
      doc2,
      legacyDoc,
    ]);
    assert.equal(quotaRes.ok, false);
    assert.equal(quotaRes.quotaExceeded, true);
    assert.match(quotaRes.error || '', /quota|storage full/i);

    mockIdb.setQuota(false);
    mockLs.setQuota(false);
    const cleared = await clearAllStoredDocumentsAsync();
    assert.equal(cleared.ok, true);
    assert.deepEqual(await loadStoredDocumentsAsync(), []);
  } finally {
    resetDocumentsDbCacheForTests();
    g.localStorage = origLs;
    g.indexedDB = origIdb;
  }
});

test('evidenceStorage saves, enforces retention cap, deletes, clears, and reports QuotaExceededError', async () => {
  const g = globalThis as Record<string, unknown>;
  const origIdb = g.indexedDB;
  const mockIdb = createMockIndexedDb();

  try {
    g.indexedDB = mockIdb.api;
    resetEvidenceDbCacheForTests();

    const mkClip = (id: string, iso: string) => ({
      id,
      filename: `${id}.mp4`,
      startedAtIso: iso,
      endedAtIso: iso,
      durationSeconds: 5,
      facing: 'environment' as const,
      sha256: `hash-${id}`,
      mimeType: 'video/mp4',
      hasAudio: true,
      sizeBytes: 1024,
      blob: new Blob(['mock-video'], { type: 'video/mp4' }),
    });

    assert.equal((await savePersistedEvidenceClip(mkClip('c1', '2026-11-28T01:00:00Z'), 2)).ok, true);
    assert.equal((await savePersistedEvidenceClip(mkClip('c2', '2026-11-28T02:00:00Z'), 2)).ok, true);
    assert.equal((await savePersistedEvidenceClip(mkClip('c3', '2026-11-28T03:00:00Z'), 2)).ok, true);

    const clips = await loadPersistedEvidenceClips();
    assert.equal(clips.length, 2);
    assert.deepEqual(
      clips.map((c) => c.id),
      ['c3', 'c2']
    );

    mockIdb.setQuota(true);
    const quotaFail = await savePersistedEvidenceClip(mkClip('c4', '2026-11-28T04:00:00Z'), 2);
    assert.equal(quotaFail.ok, false);
    assert.equal(quotaFail.quotaExceeded, true);

    mockIdb.setQuota(false);
    assert.equal(await deletePersistedEvidenceClip('c2'), true);
    assert.equal((await loadPersistedEvidenceClips()).length, 1);

    assert.equal(await clearPersistedEvidenceClips(), true);
    assert.deepEqual(await loadPersistedEvidenceClips(), []);
  } finally {
    resetEvidenceDbCacheForTests();
    g.indexedDB = origIdb;
  }
});

test('copyTextSafely awaits navigator.clipboard.writeText and falls back cleanly', async () => {
  const g = globalThis as Record<string, unknown>;
  const origNav = g.navigator;
  const origDoc = g.document;

  try {
    let copiedAsync = '';
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        clipboard: {
          writeText: async (text: string) => {
            copiedAsync = text;
          },
        },
      },
    });
    g.document = {
      body: {
        appendChild() {},
        removeChild() {},
      },
      createElement: () => ({
        style: {},
        setAttribute() {},
        select() {},
        setSelectionRange() {},
      }),
      execCommand: () => false,
    };

    const okAsync = await copyTextSafely('5th Amendment Assertion');
    assert.equal(okAsync, true);
    assert.equal(copiedAsync, '5th Amendment Assertion');

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        clipboard: {
          writeText: async () => {
            throw new Error('Clipboard denied');
          },
        },
      },
    });
    g.document = {
      body: {
        appendChild() {},
        removeChild() {},
      },
      createElement: () => ({
        style: {},
        parentNode: { removeChild() {} },
        setAttribute() {},
        select() {},
        setSelectionRange() {},
      }),
      execCommand: () => true,
    };

    const okFallback = await copyTextSafely('Fallback Assertion');
    assert.equal(okFallback, true);

    g.document = {
      body: null,
      execCommand: () => false,
    };
    assert.equal(await copyTextSafely('Will Fail'), false);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
    g.document = origDoc;
  }
});

test('T5-2: documentStorage waits for tx.oncomplete and preserves localStorage on commit-phase QuotaExceededError abort', async () => {
  const g = globalThis as Record<string, unknown>;
  const origLs = g.localStorage;
  const origIdb = g.indexedDB;
  const mockLs = createMockLocalStorage();

  const legacyDoc: StoredDocument = {
    id: 'legacy-commit-abort-1',
    type: 'insurance',
    label: 'Critical Insurance Card',
    docNumber: 'POL-9876',
    issuer: 'AZ',
    expiresAt: '12/2028',
    notes: '',
    createdAtIso: '2026-11-28T12:00:00.000Z',
  };

  // IndexedDB mock where putReq.onsuccess fires BEFORE commit-phase tx.onabort (QuotaExceededError)
  const abortingIdb = {
    open(name: string, version = 1) {
      const dbObj = {
        name,
        version,
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({}),
        transaction: (_storeName: string, mode?: string) => {
          const tx = {
            error: null as Error | null,
            oncomplete: null as (() => void) | null,
            onerror: null as ((e?: unknown) => void) | null,
            onabort: null as ((e?: unknown) => void) | null,
            objectStore: () => ({
              getAll: () => {
                const req = {
                  result: [] as unknown[],
                  error: null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => {
                  req.onsuccess?.({ target: req });
                  tx.oncomplete?.();
                });
                return req;
              },
              put: () => {
                const req = {
                  result: 'ok',
                  error: null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => {
                  req.onsuccess?.({ target: req });
                  if (mode === 'readwrite') {
                    const quotaErr = new Error('QuotaExceededError: commit failed');
                    quotaErr.name = 'QuotaExceededError';
                    tx.error = quotaErr;
                    tx.onabort?.({ target: tx });
                  } else {
                    tx.oncomplete?.();
                  }
                });
                return req;
              },
              delete: () => {
                const req = {
                  result: undefined,
                  error: null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => req.onsuccess?.({ target: req }));
                return req;
              },
              clear: () => {
                const req = {
                  result: undefined,
                  error: null,
                  onsuccess: null as ((e: unknown) => void) | null,
                  onerror: null as ((e: unknown) => void) | null,
                };
                queueMicrotask(() => req.onsuccess?.({ target: req }));
                return req;
              },
            }),
          };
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
      queueMicrotask(() => openReq.onsuccess?.({ target: openReq }));
      return openReq;
    },
  } as unknown as IDBFactory;

  try {
    g.localStorage = mockLs.api;
    g.indexedDB = abortingIdb;
    resetDocumentsDbCacheForTests();

    mockLs.api.setItem('dftp_documents_vault_v1', JSON.stringify([legacyDoc]));

    const migrateRes = await loadStoredDocumentsAsync();
    assert.equal(migrateRes.length, 1);
    assert.ok(
      mockLs.api.getItem('dftp_documents_vault_v1'),
      'Legacy localStorage must NOT be cleared when IDB migration aborts at commit'
    );

    const saveRes = await saveStoredDocumentsAsync([legacyDoc]);
    assert.equal(saveRes.ok, false);
    assert.equal(saveRes.quotaExceeded, true);
    assert.ok(
      mockLs.api.getItem('dftp_documents_vault_v1'),
      'Legacy localStorage must NOT be wiped when saveStoredDocumentsAsync aborts at commit'
    );
  } finally {
    resetDocumentsDbCacheForTests();
    g.localStorage = origLs;
    g.indexedDB = origIdb;
  }
});

test('T5-11: documentStorage serializes concurrent writes so an older slow write cannot overwrite a newer delete', async () => {
  const g = globalThis as Record<string, unknown>;
  const origLs = g.localStorage;
  const origIdb = g.indexedDB;
  const mockLs = createMockLocalStorage();
  const baseIdb = createMockIndexedDb();

  const doc1: StoredDocument = {
    id: 'doc-1',
    type: 'insurance',
    label: 'Doc One',
    docNumber: 'POL-1111',
    issuer: 'AZ',
    expiresAt: '12/2028',
    notes: '',
    createdAtIso: '2026-11-28T10:00:00.000Z',
  };
  const doc2: StoredDocument = {
    id: 'doc-2',
    type: 'registration',
    label: 'Doc Two',
    docNumber: 'REG-2222',
    issuer: 'AZ',
    expiresAt: '12/2028',
    notes: '',
    createdAtIso: '2026-11-28T11:00:00.000Z',
  };

  let writeCount = 0;
  const delayedIdb = {
    open(name: string, version?: number) {
      const baseReq = baseIdb.api.open(name, version);
      const wrappedReq = {
        get result() {
          const db = baseReq.result;
          return {
            ...db,
            transaction: (storeName: string, mode?: IDBTransactionMode) => {
              const tx = db.transaction(storeName, mode);
              const delayMs = mode === 'readwrite' ? (writeCount++ === 0 ? 30 : 2) : 0;
              return {
                ...tx,
                set oncomplete(fn: ((this: IDBTransaction, ev: Event) => unknown) | null) {
                  if (!fn) {
                    tx.oncomplete = null;
                    return;
                  }
                  tx.oncomplete = (ev: Event) => {
                    if (delayMs > 0) {
                      setTimeout(() => fn.call(tx, ev), delayMs);
                    } else {
                      fn.call(tx, ev);
                    }
                  };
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
        error: null,
        set onupgradeneeded(fn: ((e: unknown) => void) | null) {
          baseReq.onupgradeneeded = fn;
        },
        set onsuccess(fn: ((e: unknown) => void) | null) {
          baseReq.onsuccess = fn ? () => fn({ target: wrappedReq }) : null;
        },
        set onerror(fn: ((e: unknown) => void) | null) {
          baseReq.onerror = fn;
        },
      };
      return wrappedReq;
    },
  } as unknown as IDBFactory;

  try {
    g.localStorage = mockLs.api;
    g.indexedDB = delayedIdb;
    resetDocumentsDbCacheForTests();

    // First write is slow (30ms) saving [doc1, doc2]; second write immediately saves [doc2] (2ms).
    // Without serialization, write #2 would finish first and write #1 would resurrect doc1.
    const [r1, r2] = await Promise.all([
      saveStoredDocumentsAsync([doc1, doc2]),
      saveStoredDocumentsAsync([doc2]),
    ]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);

    const remaining = await loadStoredDocumentsAsync();
    assert.deepEqual(
      remaining.map((d) => d.id),
      ['doc-2']
    );
  } finally {
    resetDocumentsDbCacheForTests();
    g.localStorage = origLs;
    g.indexedDB = origIdb;
  }
});
