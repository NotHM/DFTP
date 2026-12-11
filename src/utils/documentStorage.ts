import type { DocumentType, StoredDocument } from '../types';

const DOCS_STORAGE_KEY = 'dftp_documents_vault_v1';
const DOCS_DB_NAME = 'dftp_documents_db_v1';
const DOCS_STORE_NAME = 'documents';
const DOCS_DB_VERSION = 1;

export interface DocumentStorageResult {
  ok: boolean;
  error?: string;
  quotaExceeded?: boolean;
}

let cachedDbEntry: { factory: IDBFactory; promise: Promise<IDBDatabase> } | null = null;
let storageOpQueue: Promise<void> = Promise.resolve();

function enqueueStorageOp<T>(op: () => Promise<T>): Promise<T> {
  const next = storageOpQueue.then(op, op);
  storageOpQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function resetDocumentsDbCacheForTests(): void {
  cachedDbEntry = null;
  storageOpQueue = Promise.resolve();
}

export const DOCUMENT_TYPE_META: Record<
  DocumentType,
  { label: string; shortLabel: string; placeholderNum: string; defaultLabel: string }
> = {
  drivers_license: {
    label: "Driver's License / State ID",
    shortLabel: 'Driver License',
    placeholderNum: 'e.g. D12345678',
    defaultLabel: "My Driver's License",
  },
  passport: {
    label: 'Passport / Passport Card',
    shortLabel: 'Passport',
    placeholderNum: 'e.g. 543219876',
    defaultLabel: 'U.S. Passport',
  },
  military_id: {
    label: 'Military / Veteran / Gov ID',
    shortLabel: 'Military ID',
    placeholderNum: 'e.g. DOD ID 1234567890',
    defaultLabel: 'Military ID Card',
  },
  green_card: {
    label: 'Green Card (I-551) / EAD',
    shortLabel: 'Green Card',
    placeholderNum: 'e.g. SRC-24-000-00000',
    defaultLabel: 'Permanent Resident Card',
  },
  insurance: {
    label: 'Auto / Health Insurance Card',
    shortLabel: 'Insurance Card',
    placeholderNum: 'e.g. POL-8849201',
    defaultLabel: 'Auto Insurance Card',
  },
  registration: {
    label: 'Vehicle Registration / Legal Paper',
    shortLabel: 'Registration',
    placeholderNum: 'e.g. VIN / Plate #',
    defaultLabel: 'Vehicle Registration',
  },
  other: {
    label: 'Other Identification / Court Document',
    shortLabel: 'Other Doc',
    placeholderNum: 'Optional ID or Reference #',
    defaultLabel: 'Stored Document',
  },
};

export function maskDocumentNumber(value: string): string {
  const clean = value.trim();
  if (!clean) return 'Not recorded';
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return e.name === 'QuotaExceededError' || /quota/i.test(e.message || '');
}

function openDocumentsDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  const currentFactory = indexedDB;
  if (cachedDbEntry && cachedDbEntry.factory === currentFactory) {
    return cachedDbEntry.promise;
  }

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = currentFactory.open(DOCS_DB_NAME, DOCS_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DOCS_STORE_NAME)) {
          db.createObjectStore(DOCS_STORE_NAME, { keyPath: 'id' });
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
        reject(req.error || new Error('Failed to open document vault IndexedDB'));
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

export function loadStoredDocuments(): StoredDocument[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredDocument[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredDocuments(docs: StoredDocument[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(docs));
    return true;
  } catch {
    return false;
  }
}

export function clearAllStoredDocuments(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(DOCS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

async function writeDocumentsToIdb(db: IDBDatabase, docs: StoredDocument[]): Promise<void> {
  const existing = await new Promise<StoredDocument[]>((resolve) => {
    const tx = db.transaction(DOCS_STORE_NAME, 'readonly');
    const store = tx.objectStore(DOCS_STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      resolve(Array.isArray(req.result) ? (req.result as StoredDocument[]) : []);
    };
    req.onerror = () => resolve([]);
  });

  const keepIds = new Set(docs.map((d) => d.id));
  const staleIds = existing.filter((d) => !keepIds.has(d.id)).map((d) => d.id);

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DOCS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(DOCS_STORE_NAME);
    const reqPromises: Promise<void>[] = [];
    let lastReqError: unknown = null;

    if (docs.length === 0) {
      const clearReq = store.clear();
      reqPromises.push(
        new Promise<void>((res, rej) => {
          clearReq.onsuccess = () => res();
          clearReq.onerror = () => {
            lastReqError = clearReq.error || new Error('Failed to clear document store');
            rej(lastReqError);
          };
        })
      );
    } else {
      for (const doc of docs) {
        const putReq = store.put(doc);
        reqPromises.push(
          new Promise<void>((res, rej) => {
            putReq.onsuccess = () => res();
            putReq.onerror = () => {
              lastReqError = putReq.error || new Error('Failed to store document');
              rej(lastReqError);
            };
          })
        );
      }
      for (const staleId of staleIds) {
        const delReq = store.delete(staleId);
        reqPromises.push(
          new Promise<void>((res, rej) => {
            delReq.onsuccess = () => res();
            delReq.onerror = () => {
              lastReqError = delReq.error || new Error('Failed to delete stale document');
              rej(lastReqError);
            };
          })
        );
      }
    }

    let settled = false;
    let txCompleted = false;
    let reqsSucceeded = false;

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

    const allReqsDone = Promise.all(reqPromises);
    allReqsDone.then(
      () => {
        reqsSucceeded = true;
        if (txCompleted) finishResolve();
      },
      (err) => {
        finishReject(err);
      }
    );

    tx.oncomplete = () => {
      txCompleted = true;
      if (reqsSucceeded) finishResolve();
    };
    tx.onerror = () =>
      finishReject(tx.error || lastReqError || new Error('Document vault transaction failed'));
    tx.onabort = () =>
      finishReject(tx.error || lastReqError || new Error('Document vault transaction aborted'));
  });
}

export function loadStoredDocumentsAsync(): Promise<StoredDocument[]> {
  return enqueueStorageOp(async () => {
    const legacyDocs = loadStoredDocuments();
    if (typeof indexedDB === 'undefined') {
      return legacyDocs;
    }

    try {
      const db = await openDocumentsDb();
      const idbDocs = await new Promise<StoredDocument[]>((resolve) => {
        const tx = db.transaction(DOCS_STORE_NAME, 'readonly');
        const store = tx.objectStore(DOCS_STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const raw = Array.isArray(req.result) ? (req.result as StoredDocument[]) : [];
          const sorted = [...raw].sort((a, b) =>
            (b.createdAtIso || '').localeCompare(a.createdAtIso || '')
          );
          resolve(sorted);
        };
        req.onerror = () => resolve([]);
      });

      if (legacyDocs.length > 0) {
        const mergedMap = new Map<string, StoredDocument>();
        for (const doc of [...legacyDocs, ...idbDocs]) {
          if (doc && doc.id && !mergedMap.has(doc.id)) {
            mergedMap.set(doc.id, doc);
          }
        }
        const merged = Array.from(mergedMap.values()).sort((a, b) =>
          (b.createdAtIso || '').localeCompare(a.createdAtIso || '')
        );
        try {
          await writeDocumentsToIdb(db, merged);
          clearAllStoredDocuments();
        } catch {
          // Keep legacy data if migration write hits quota
        }
        return merged;
      }

      return idbDocs;
    } catch {
      return legacyDocs;
    }
  });
}

export function saveStoredDocumentsAsync(
  docs: StoredDocument[]
): Promise<DocumentStorageResult> {
  return enqueueStorageOp(async () => {
    if (typeof indexedDB !== 'undefined') {
      try {
        const db = await openDocumentsDb();
        await writeDocumentsToIdb(db, docs);
        clearAllStoredDocuments();
        return { ok: true };
      } catch (err) {
        if (isQuotaError(err)) {
          return {
            ok: false,
            quotaExceeded: true,
            error:
              'Storage full (quota exceeded) — unable to save document locally. Clear old scans or clips and retry.',
          };
        }
        // Fall through to localStorage fallback if IndexedDB failed for non-quota reason
      }
    }

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(docs));
        return { ok: true };
      } catch (err) {
        if (isQuotaError(err)) {
          return {
            ok: false,
            quotaExceeded: true,
            error:
              'Storage full (quota exceeded) — unable to save document locally. Clear old scans or clips and retry.',
          };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to save document locally.',
        };
      }
    }

    return { ok: false, error: 'Local device storage is unavailable.' };
  });
}

export function clearAllStoredDocumentsAsync(): Promise<DocumentStorageResult> {
  return enqueueStorageOp(async () => {
    clearAllStoredDocuments();
    if (typeof indexedDB === 'undefined') {
      return { ok: true };
    }
    try {
      const db = await openDocumentsDb();
      await writeDocumentsToIdb(db, []);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to clear stored documents.',
      };
    }
  });
}

export async function compressDocumentImageFile(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a supported image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
