import type { EvidenceMediaKind, RecordedEvidence } from '../types';

export interface SavedEvidenceClip extends Omit<RecordedEvidence, 'url'> {
  hasAudio?: boolean;
  sizeBytes?: number;
  blob: Blob;
}

export interface EvidenceStorageResult {
  ok: boolean;
  error?: string;
  quotaExceeded?: boolean;
}

const EVIDENCE_DB_NAME = 'dftp_evidence_db_v1';
const EVIDENCE_STORE_NAME = 'clips';
const EVIDENCE_DB_VERSION = 1;

let cachedDbEntry: { factory: IDBFactory; promise: Promise<IDBDatabase> } | null = null;
let evidenceOpQueue: Promise<void> = Promise.resolve();

function enqueueEvidenceOp<T>(op: () => Promise<T>): Promise<T> {
  const next = evidenceOpQueue.then(op, op);
  evidenceOpQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function resetEvidenceDbCacheForTests(): void {
  cachedDbEntry = null;
  evidenceOpQueue = Promise.resolve();
}

export function resolveEvidenceFileExtension(
  mimeType: string
): 'mp4' | 'm4a' | 'ogg' | 'wav' | 'webm' {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('audio/mp4') || lower.includes('audio/aac') || lower.includes('m4a')) {
    return 'm4a';
  }
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

export function computeCanvasDimensions(
  videoWidth: number,
  videoHeight: number
): { width: number; height: number } {
  if (videoWidth > 0 && videoHeight > videoWidth) {
    return { width: 540, height: 960 };
  }
  return { width: 960, height: 540 };
}

export function computeContainDrawRect(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): { dx: number; dy: number; dWidth: number; dHeight: number } {
  const safeSrcW = Math.max(1, srcWidth || dstWidth);
  const safeSrcH = Math.max(1, srcHeight || dstHeight);
  const scale = Math.min(dstWidth / safeSrcW, dstHeight / safeSrcH);
  const dWidth = Math.round(safeSrcW * scale);
  const dHeight = Math.round(safeSrcH * scale);
  const dx = Math.round((dstWidth - dWidth) / 2);
  const dy = Math.round((dstHeight - dHeight) / 2);
  return { dx, dy, dWidth, dHeight };
}

export function formatMediaError(err: unknown, mode: EvidenceMediaKind = 'video'): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err || '');

  if (mode === 'audio') {
    if (
      msg.includes('Microphone API is unavailable') ||
      msg.includes('MediaRecorder is not supported') ||
      msg.includes('Audio recording (MediaRecorder)')
    ) {
      return msg;
    }

    switch (name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return 'Microphone permission was denied. Enable Microphone access in your browser/site settings (HTTPS required) and try again.';
      case 'NotReadableError':
      case 'TrackStartError':
        return 'Microphone hardware is currently in use by another app or unavailable. Close other recording apps and retry.';
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return 'No microphone device was detected on this device.';
      case 'OverconstrainedError':
        return 'Requested microphone audio format is not supported on this device.';
      default:
        return msg || 'Microphone permission denied or no microphone device detected.';
    }
  }

  if (
    msg.includes('Camera API is unavailable') ||
    msg.includes('MediaRecorder is not supported') ||
    msg.includes('Video recording (MediaRecorder)')
  ) {
    return msg;
  }

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission was denied. Enable Camera access in your browser/site settings (HTTPS required) and try again.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Camera hardware is currently in use by another app or unavailable. Close other camera apps and retry.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera device was detected on this device.';
    case 'OverconstrainedError':
      return 'Requested camera lens or resolution is not supported on this device.';
    default:
      return msg || 'Camera permission denied or no camera device detected.';
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return e.name === 'QuotaExceededError' || /quota/i.test(e.message || '');
}

function openEvidenceDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  const currentFactory = indexedDB;
  if (cachedDbEntry && cachedDbEntry.factory === currentFactory) {
    return cachedDbEntry.promise;
  }

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = currentFactory.open(EVIDENCE_DB_NAME, EVIDENCE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(EVIDENCE_STORE_NAME)) {
          db.createObjectStore(EVIDENCE_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          if (cachedDbEntry?.factory === currentFactory) {
            cachedDbEntry = null;
          }
        };
        resolve(db);
      };
      req.onerror = () => {
        if (cachedDbEntry?.factory === currentFactory) {
          cachedDbEntry = null;
        }
        reject(req.error || new Error('Failed to open evidence IndexedDB'));
      };
    } catch (err) {
      if (cachedDbEntry?.factory === currentFactory) {
        cachedDbEntry = null;
      }
      reject(err);
    }
  });

  cachedDbEntry = { factory: currentFactory, promise };
  return promise;
}

async function readAllPersistedEvidenceClips(db: IDBDatabase): Promise<SavedEvidenceClip[]> {
  return new Promise<SavedEvidenceClip[]>((resolve) => {
    const tx = db.transaction(EVIDENCE_STORE_NAME, 'readonly');
    const store = tx.objectStore(EVIDENCE_STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const raw = Array.isArray(req.result) ? (req.result as SavedEvidenceClip[]) : [];
      const sorted = [...raw].sort((a, b) =>
        (b.startedAtIso || '').localeCompare(a.startedAtIso || '')
      );
      resolve(sorted);
    };
    req.onerror = () => resolve([]);
  });
}

export function loadPersistedEvidenceClips(): Promise<SavedEvidenceClip[]> {
  if (typeof indexedDB === 'undefined') return Promise.resolve([]);
  return enqueueEvidenceOp(async () => {
    try {
      const db = await openEvidenceDb();
      return await readAllPersistedEvidenceClips(db);
    } catch {
      return [];
    }
  });
}

export function savePersistedEvidenceClip(
  clip: SavedEvidenceClip,
  maxClips = 8
): Promise<EvidenceStorageResult> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve({ ok: false, error: 'IndexedDB unavailable in this environment.' });
  }
  return enqueueEvidenceOp(async () => {
    try {
      const db = await openEvidenceDb();
      const existing = await readAllPersistedEvidenceClips(db);
      const nextList = [clip, ...existing.filter((c) => c.id !== clip.id)].slice(0, maxClips);
      const keepIds = new Set(nextList.map((c) => c.id));
      const toDelete = existing.filter((c) => !keepIds.has(c.id)).map((c) => c.id);

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(EVIDENCE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(EVIDENCE_STORE_NAME);
        let putError: unknown = null;
        let putSucceeded = false;
        let settled = false;

        const finishResolve = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const finishReject = (err: unknown) => {
          if (settled) return;
          settled = true;
          reject(err);
        };

        const putReq = store.put(clip);
        putReq.onsuccess = () => {
          putSucceeded = true;
        };
        putReq.onerror = () => {
          putError = putReq.error || new Error('Failed to store video clip');
          finishReject(putError);
        };

        tx.oncomplete = () => {
          if (putError) {
            finishReject(putError);
          } else if (putSucceeded) {
            finishResolve();
          } else {
            finishReject(new Error('Evidence transaction completed before put confirmation'));
          }
        };
        tx.onerror = () =>
          finishReject(tx.error || putError || new Error('Evidence transaction failed'));
        tx.onabort = () =>
          finishReject(tx.error || putError || new Error('Evidence transaction aborted'));
      });

      if (toDelete.length > 0) {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(EVIDENCE_STORE_NAME, 'readwrite');
          const store = tx.objectStore(EVIDENCE_STORE_NAME);
          let delError: unknown = null;
          let settled = false;

          const finishResolve = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          const finishReject = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err);
          };

          const delPromises = toDelete.map(
            (oldId) =>
              new Promise<void>((res, rej) => {
                const delReq = store.delete(oldId);
                delReq.onsuccess = () => res();
                delReq.onerror = () => {
                  delError = delReq.error || new Error('Failed to prune old clip');
                  rej(delError);
                };
              })
          );

          const allDeletesDone = Promise.all(delPromises);
          allDeletesDone.catch(finishReject);

          tx.oncomplete = () => {
            allDeletesDone.then(finishResolve, finishReject);
          };
          tx.onerror = () =>
            finishReject(tx.error || delError || new Error('Evidence prune transaction failed'));
          tx.onabort = () =>
            finishReject(tx.error || delError || new Error('Evidence prune transaction aborted'));
        });
      }

      return { ok: true };
    } catch (err) {
      if (isQuotaError(err)) {
        return {
          ok: false,
          quotaExceeded: true,
          error:
            'Device storage full (quota exceeded) — download this clip immediately or delete older clips.',
        };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to persist video clip locally.',
      };
    }
  });
}

export function deletePersistedEvidenceClip(id: string): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  return enqueueEvidenceOp(async () => {
    try {
      const db = await openEvidenceDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(EVIDENCE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(EVIDENCE_STORE_NAME);
        const req = store.delete(id);
        let reqSucceeded = false;
        let txCompleted = false;
        let reqError: unknown = null;
        let settled = false;

        const finishResolve = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const finishReject = (err: unknown) => {
          if (settled) return;
          settled = true;
          reject(err);
        };

        req.onsuccess = () => {
          reqSucceeded = true;
          if (txCompleted) finishResolve();
        };
        req.onerror = () => {
          reqError = req.error || new Error('Failed to delete persisted evidence clip');
          finishReject(reqError);
        };
        tx.oncomplete = () => {
          txCompleted = true;
          if (reqSucceeded) {
            finishResolve();
          } else if (reqError) {
            finishReject(reqError);
          }
        };
        tx.onerror = () =>
          finishReject(tx.error || reqError || new Error('Evidence delete transaction failed'));
        tx.onabort = () =>
          finishReject(tx.error || reqError || new Error('Evidence delete transaction aborted'));
      });
      return true;
    } catch {
      return false;
    }
  });
}

export function clearPersistedEvidenceClips(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  return enqueueEvidenceOp(async () => {
    try {
      const db = await openEvidenceDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(EVIDENCE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(EVIDENCE_STORE_NAME);
        const req = store.clear();
        let reqSucceeded = false;
        let txCompleted = false;
        let reqError: unknown = null;
        let settled = false;

        const finishResolve = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const finishReject = (err: unknown) => {
          if (settled) return;
          settled = true;
          reject(err);
        };

        req.onsuccess = () => {
          reqSucceeded = true;
          if (txCompleted) finishResolve();
        };
        req.onerror = () => {
          reqError = req.error || new Error('Failed to clear persisted evidence clips');
          finishReject(reqError);
        };
        tx.oncomplete = () => {
          txCompleted = true;
          if (reqSucceeded) {
            finishResolve();
          } else if (reqError) {
            finishReject(reqError);
          }
        };
        tx.onerror = () =>
          finishReject(tx.error || reqError || new Error('Evidence clear transaction failed'));
        tx.onabort = () =>
          finishReject(tx.error || reqError || new Error('Evidence clear transaction aborted'));
      });
      return true;
    } catch {
      return false;
    }
  });
}
