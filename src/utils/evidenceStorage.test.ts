import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPersistedEvidenceClips,
  computeCanvasDimensions,
  computeContainDrawRect,
  deletePersistedEvidenceClip,
  formatMediaError,
  loadPersistedEvidenceClips,
  resetEvidenceDbCacheForTests,
  resolveEvidenceFileExtension,
  savePersistedEvidenceClip,
} from './evidenceStorage';

test('resolveEvidenceFileExtension maps MP4, WebM, and audio MIME types accurately', () => {
  assert.equal(resolveEvidenceFileExtension('video/mp4'), 'mp4');
  assert.equal(resolveEvidenceFileExtension('video/mp4;codecs=avc1.42E01E,mp4a.40.2'), 'mp4');
  assert.equal(resolveEvidenceFileExtension('VIDEO/MP4'), 'mp4');
  assert.equal(resolveEvidenceFileExtension('video/webm;codecs=vp9,opus'), 'webm');
  assert.equal(resolveEvidenceFileExtension('video/webm'), 'webm');
  assert.equal(resolveEvidenceFileExtension('audio/webm;codecs=opus'), 'webm');
  assert.equal(resolveEvidenceFileExtension('audio/mp4;codecs=mp4a.40.2'), 'm4a');
  assert.equal(resolveEvidenceFileExtension('audio/ogg;codecs=opus'), 'ogg');
  assert.equal(resolveEvidenceFileExtension('audio/wav'), 'wav');
  assert.equal(resolveEvidenceFileExtension(''), 'webm');
});

test('computeCanvasDimensions preserves portrait 540x960 and landscape 960x540 aspect ratios', () => {
  assert.deepEqual(computeCanvasDimensions(720, 1280), { width: 540, height: 960 });
  assert.deepEqual(computeCanvasDimensions(1080, 1920), { width: 540, height: 960 });
  assert.deepEqual(computeCanvasDimensions(1280, 720), { width: 960, height: 540 });
  assert.deepEqual(computeCanvasDimensions(1080, 1080), { width: 960, height: 540 });
  assert.deepEqual(computeCanvasDimensions(0, 0), { width: 960, height: 540 });
});

test('computeContainDrawRect centers video without distortion or stretching', () => {
  assert.deepEqual(computeContainDrawRect(720, 1280, 540, 960), {
    dx: 0,
    dy: 0,
    dWidth: 540,
    dHeight: 960,
  });

  const letterboxed = computeContainDrawRect(720, 1280, 960, 540);
  assert.equal(letterboxed.dHeight, 540);
  assert.equal(letterboxed.dWidth, 304);
  assert.equal(letterboxed.dx, 328);
  assert.equal(letterboxed.dy, 0);

  assert.deepEqual(computeContainDrawRect(1280, 720, 960, 540), {
    dx: 0,
    dy: 0,
    dWidth: 960,
    dHeight: 540,
  });
});

test('formatMediaError produces actionable guidance for DOMException media errors', () => {
  const denied = new Error('Permission denied');
  denied.name = 'NotAllowedError';
  assert.match(formatMediaError(denied), /permission was denied/i);

  const busy = new Error('Device in use');
  busy.name = 'NotReadableError';
  assert.match(formatMediaError(busy), /in use by another app/i);

  const missing = new Error('No camera');
  missing.name = 'NotFoundError';
  assert.match(formatMediaError(missing), /no camera device/i);

  const unavail = new Error('Camera API is unavailable in this browser or context (HTTPS required).');
  assert.equal(formatMediaError(unavail), unavail.message);

  assert.match(formatMediaError(denied, 'audio'), /Microphone permission was denied/i);
  assert.match(formatMediaError(busy, 'audio'), /Microphone hardware is currently in use/i);
  assert.match(formatMediaError(missing, 'audio'), /No microphone device/i);
  const micUnavail = new Error(
    'Microphone API is unavailable in this browser or context (HTTPS required).'
  );
  assert.equal(formatMediaError(micUnavail, 'audio'), micUnavail.message);
});

test('savePersistedEvidenceClip executes put before delete so QuotaExceededError on 9th clip preserves all 8 existing clips', async () => {
  const g = globalThis as Record<string, unknown>;
  const origIdb = g.indexedDB;
  const stores = new Map<string, Map<string, unknown>>();
  let rejectPutWithQuota = false;

  const nonRollbackIdb = {
    open(name: string) {
      let dbStores = stores;
      const isNew = dbStores.size === 0;
      const dbObj = {
        name,
        version: 1,
        objectStoreNames: {
          contains: (storeName: string) => dbStores.has(storeName),
        },
        createObjectStore: (storeName: string) => {
          if (!dbStores.has(storeName)) dbStores.set(storeName, new Map());
          return {};
        },
        transaction: () => {
          const tx = {
            error: null as Error | null,
            oncomplete: null as (() => void) | null,
            onerror: null as ((e?: unknown) => void) | null,
            onabort: null as ((e?: unknown) => void) | null,
            objectStore: (storeName: string) => {
              let store = dbStores.get(storeName);
              if (!store) {
                store = new Map();
                dbStores.set(storeName, store);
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
              return {
                put: (val: Record<string, unknown>) => {
                  if (rejectPutWithQuota) {
                    const err = new Error('QuotaExceededError: IndexedDB full');
                    err.name = 'QuotaExceededError';
                    tx.error = err;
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
                  }
                  const key = String(val.id);
                  store!.set(key, val);
                  return okReq(key);
                },
                getAll: () => okReq(Array.from(store!.values())),
                delete: (key: string) => {
                  // Non-rollback delete: mutates store immediately even if sibling requests fail
                  store!.delete(String(key));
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
  } as unknown as IDBFactory;

  const mkClip = (n: number) => ({
    id: `clip-${n}`,
    filename: `clip-${n}.mp4`,
    startedAtIso: `2026-11-28T00:00:${String(n).padStart(2, '0')}.000Z`,
    endedAtIso: `2026-11-28T00:00:${String(n).padStart(2, '0')}.000Z`,
    durationSeconds: 5,
    facing: 'environment' as const,
    sha256: `hash-${n}`,
    mimeType: 'video/mp4',
    hasAudio: true,
    sizeBytes: 1024,
    blob: new Blob([`clip-${n}`], { type: 'video/mp4' }),
  });

  try {
    g.indexedDB = nonRollbackIdb;
    resetEvidenceDbCacheForTests();

    for (let i = 1; i <= 8; i++) {
      const res = await savePersistedEvidenceClip(mkClip(i), 8);
      assert.equal(res.ok, true);
    }

    const beforeQuota = await loadPersistedEvidenceClips();
    assert.equal(beforeQuota.length, 8);

    rejectPutWithQuota = true;
    const ninthRes = await savePersistedEvidenceClip(mkClip(9), 8);
    assert.equal(ninthRes.ok, false);
    assert.equal(ninthRes.quotaExceeded, true);

    const afterQuota = await loadPersistedEvidenceClips();
    assert.equal(afterQuota.length, 8, 'All 8 existing clips must be retained when 9th put hits QuotaExceededError');
    assert.equal(afterQuota.some((c) => c.id === 'clip-1'), true, 'Oldest clip must NOT be deleted on put failure');
  } finally {
    resetEvidenceDbCacheForTests();
    g.indexedDB = origIdb;
  }
});

test('savePersistedEvidenceClip waits for tx.oncomplete so commit-phase abort with QuotaExceededError skips pruning', async () => {
  const g = globalThis as Record<string, unknown>;
  const origIdb = g.indexedDB;
  const stores = new Map<string, Map<string, unknown>>();
  let abortPutCommitWithQuota = false;
  let deleteAttempted = false;

  const commitAbortIdb = {
    open(name: string) {
      const isNew = stores.size === 0;
      const dbObj = {
        name,
        version: 1,
        objectStoreNames: {
          contains: (storeName: string) => stores.has(storeName),
        },
        createObjectStore: (storeName: string) => {
          if (!stores.has(storeName)) stores.set(storeName, new Map());
          return {};
        },
        transaction: () => {
          const tx = {
            error: null as Error | null,
            oncomplete: null as (() => void) | null,
            onerror: null as ((e?: unknown) => void) | null,
            onabort: null as ((e?: unknown) => void) | null,
            objectStore: (storeName: string) => {
              let store = stores.get(storeName);
              if (!store) {
                store = new Map();
                stores.set(storeName, store);
              }
              return {
                put: (val: Record<string, unknown>) => {
                  const key = String(val.id);
                  const req = {
                    result: key as unknown,
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  if (abortPutCommitWithQuota) {
                    const err = new Error('QuotaExceededError: commit phase full');
                    err.name = 'QuotaExceededError';
                    tx.error = err;
                    queueMicrotask(() => {
                      req.onsuccess?.({ target: req });
                      tx.onabort?.({ target: tx });
                    });
                    return req;
                  }
                  store!.set(key, val);
                  queueMicrotask(() => {
                    req.onsuccess?.({ target: req });
                    tx.oncomplete?.();
                  });
                  return req;
                },
                getAll: () => {
                  const req = {
                    result: Array.from(store!.values()),
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  queueMicrotask(() => {
                    req.onsuccess?.({ target: req });
                    tx.oncomplete?.();
                  });
                  return req;
                },
                delete: (key: string) => {
                  deleteAttempted = true;
                  store!.delete(String(key));
                  const req = {
                    result: undefined,
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  queueMicrotask(() => {
                    req.onsuccess?.({ target: req });
                    tx.oncomplete?.();
                  });
                  return req;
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
  } as unknown as IDBFactory;

  const mkClip = (n: number) => ({
    id: `clip-${n}`,
    filename: `clip-${n}.mp4`,
    startedAtIso: `2026-11-28T00:00:${String(n).padStart(2, '0')}.000Z`,
    endedAtIso: `2026-11-28T00:00:${String(n).padStart(2, '0')}.000Z`,
    durationSeconds: 5,
    facing: 'environment' as const,
    sha256: `hash-${n}`,
    mimeType: 'video/mp4',
    hasAudio: true,
    sizeBytes: 1024,
    blob: new Blob([`clip-${n}`], { type: 'video/mp4' }),
  });

  try {
    g.indexedDB = commitAbortIdb;
    resetEvidenceDbCacheForTests();

    assert.equal((await savePersistedEvidenceClip(mkClip(1), 2)).ok, true);
    assert.equal((await savePersistedEvidenceClip(mkClip(2), 2)).ok, true);

    abortPutCommitWithQuota = true;
    const res = await savePersistedEvidenceClip(mkClip(3), 2);
    assert.equal(res.ok, false);
    assert.equal(res.quotaExceeded, true);
    assert.equal(deleteAttempted, false, 'Pruning transaction must not open when commit aborts');

    const retained = await loadPersistedEvidenceClips();
    assert.equal(retained.length, 2);
    assert.equal(retained.some((c) => c.id === 'clip-1'), true);
  } finally {
    resetEvidenceDbCacheForTests();
    g.indexedDB = origIdb;
  }
});

test('T5-16a: evidenceStorage serializes concurrent save vs clear/delete and gates delete/clear on tx.oncomplete', async () => {
  const g = globalThis as Record<string, unknown>;
  const origIdb = g.indexedDB;
  const stores = new Map<string, Map<string, unknown>>();
  let abortNextReadwriteCommit = false;

  const delayedIdb = {
    open(name: string) {
      const isNew = stores.size === 0;
      const dbObj = {
        name,
        version: 1,
        objectStoreNames: {
          contains: (storeName: string) => stores.has(storeName),
        },
        createObjectStore: (storeName: string) => {
          if (!stores.has(storeName)) stores.set(storeName, new Map());
          return {};
        },
        transaction: (_storeNames: string | string[], mode?: IDBTransactionMode) => {
          const tx = {
            error: null as Error | null,
            oncomplete: null as (() => void) | null,
            onerror: null as ((e?: unknown) => void) | null,
            onabort: null as ((e?: unknown) => void) | null,
            objectStore: (storeName: string) => {
              let store = stores.get(storeName);
              if (!store) {
                store = new Map();
                stores.set(storeName, store);
              }
              const finishTx = (delayMs: number, shouldAbort: boolean, req: { onsuccess: ((e: unknown) => void) | null }) => {
                queueMicrotask(() => {
                  req.onsuccess?.({ target: req });
                  if (shouldAbort) {
                    tx.error = new Error('Transaction aborted at commit');
                    setTimeout(() => tx.onabort?.({ target: tx }), delayMs);
                  } else {
                    setTimeout(() => tx.oncomplete?.(), delayMs);
                  }
                });
              };
              return {
                put: (val: Record<string, unknown>) => {
                  const shouldAbort = abortNextReadwriteCommit;
                  if (!shouldAbort) {
                    store!.set(String(val.id), val);
                  }
                  const req = {
                    result: String(val.id),
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  finishTx(mode === 'readwrite' ? 40 : 0, shouldAbort, req);
                  return req;
                },
                getAll: () => {
                  const req = {
                    result: Array.from(store!.values()),
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  finishTx(0, false, req);
                  return req;
                },
                delete: (key: string) => {
                  const shouldAbort = abortNextReadwriteCommit;
                  if (!shouldAbort) {
                    store!.delete(String(key));
                  }
                  const req = {
                    result: undefined,
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  finishTx(mode === 'readwrite' ? 2 : 0, shouldAbort, req);
                  return req;
                },
                clear: () => {
                  const shouldAbort = abortNextReadwriteCommit;
                  if (!shouldAbort) {
                    store!.clear();
                  }
                  const req = {
                    result: undefined,
                    error: null as Error | null,
                    onsuccess: null as ((e: unknown) => void) | null,
                    onerror: null as ((e: unknown) => void) | null,
                  };
                  finishTx(mode === 'readwrite' ? 2 : 0, shouldAbort, req);
                  return req;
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
  } as unknown as IDBFactory;

  const mkClip = (id: string) => ({
    id,
    filename: `${id}.mp4`,
    startedAtIso: '2026-11-28T12:00:00.000Z',
    endedAtIso: '2026-11-28T12:00:05.000Z',
    durationSeconds: 5,
    facing: 'environment' as const,
    sha256: `hash-${id}`,
    mimeType: 'video/mp4',
    hasAudio: true,
    sizeBytes: 512,
    blob: new Blob([id], { type: 'video/mp4' }),
  });

  try {
    g.indexedDB = delayedIdb;
    resetEvidenceDbCacheForTests();

    const [saveRes, clearRes] = await Promise.all([
      savePersistedEvidenceClip(mkClip('clip-race-1')),
      clearPersistedEvidenceClips(),
    ]);
    assert.equal(saveRes.ok, true);
    assert.equal(clearRes, true);
    assert.deepEqual(
      await loadPersistedEvidenceClips(),
      [],
      'Cleared evidence clip must never be resurrected by a slower concurrent save'
    );

    const [save2Res, del2Res] = await Promise.all([
      savePersistedEvidenceClip(mkClip('clip-race-2')),
      deletePersistedEvidenceClip('clip-race-2'),
    ]);
    assert.equal(save2Res.ok, true);
    assert.equal(del2Res, true);
    assert.deepEqual(
      await loadPersistedEvidenceClips(),
      [],
      'Deleted evidence clip must never be resurrected by a slower concurrent save'
    );

    assert.equal((await savePersistedEvidenceClip(mkClip('clip-keep'))).ok, true);
    abortNextReadwriteCommit = true;
    assert.equal(
      await deletePersistedEvidenceClip('clip-keep'),
      false,
      'deletePersistedEvidenceClip must return false when tx.onabort fires after req.onsuccess'
    );
    assert.equal(
      await clearPersistedEvidenceClips(),
      false,
      'clearPersistedEvidenceClips must return false when tx.onabort fires after req.onsuccess'
    );
    abortNextReadwriteCommit = false;
    assert.equal((await loadPersistedEvidenceClips()).length, 1);
  } finally {
    resetEvidenceDbCacheForTests();
    g.indexedDB = origIdb;
  }
});
