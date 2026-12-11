import type {
  EmergencyVaultPublicConfig,
  EncryptedVaultRecord,
  EncryptedVaultRecordKind,
} from '../types';
import { bufferToHex } from './logic';

const VAULT_CONFIG_STORAGE_KEY = 'dftp_vault_key_v1';
const VAULT_LOCKED_STORAGE_KEY = 'dftp_vault_locked_v1';
const VAULT_DB_NAME = 'dftp_encrypted_vault_db_v1';
const VAULT_STORE_NAME = 'encrypted_records';
const VAULT_DB_VERSION = 1;
const PBKDF2_ITERATIONS = 150_000;

export interface DecryptedVaultItem {
  record: EncryptedVaultRecord;
  plaintext: Uint8Array;
  sha256Verified: boolean;
}

export interface PersistedEncryptedVaultRecord extends EncryptedVaultRecord {
  ciphertextBlob?: Blob;
}

let cachedVaultDb: { factory: IDBFactory; promise: Promise<IDBDatabase> } | null = null;
let vaultOpQueue: Promise<void> = Promise.resolve();

function enqueueVaultOp<T>(op: () => Promise<T>): Promise<T> {
  const next = vaultOpQueue.then(op, op);
  vaultOpQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function resetEncryptedVaultDbCacheForTests(): void {
  cachedVaultDb = null;
  vaultOpQueue = Promise.resolve();
}

function getSubtleCrypto(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API (HTTPS / secure context) is unavailable in this browser.');
  }
  return c.subtle;
}

function getRandomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
    return buf;
  }
  throw new Error('Secure random generator is unavailable in this browser.');
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveWrappingAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export function loadVaultPublicConfig(): EmergencyVaultPublicConfig | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(VAULT_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmergencyVaultPublicConfig;
    if (!parsed?.publicJwk || !parsed?.wrappedPrivateKeyB64 || !parsed?.saltB64 || !parsed?.ivB64) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveVaultPublicConfig(config: EmergencyVaultPublicConfig): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(VAULT_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearVaultPublicConfig(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(VAULT_CONFIG_STORAGE_KEY);
}

export function loadVaultLockedState(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(VAULT_LOCKED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveVaultLockedState(locked: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (locked) {
      localStorage.setItem(VAULT_LOCKED_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(VAULT_LOCKED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function setupEmergencyVaultPassword(
  password: string,
  iterations = PBKDF2_ITERATIONS
): Promise<EmergencyVaultPublicConfig> {
  const clean = password.trim();
  if (clean.length < 4) {
    throw new Error('Emergency encryption password must be at least 4 characters.');
  }

  const subtle = getSubtleCrypto();
  const keyPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );

  const publicJwk = await subtle.exportKey('jwk', keyPair.publicKey);
  const privateJwk = await subtle.exportKey('jwk', keyPair.privateKey);
  const privBytes = new TextEncoder().encode(JSON.stringify(privateJwk));

  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const wrappingKey = await deriveWrappingAesKey(clean, salt, iterations, ['encrypt']);
  const wrappedCipher = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    wrappingKey,
    toArrayBuffer(privBytes)
  );

  const config: EmergencyVaultPublicConfig = {
    keyId: `vk_${Date.now().toString(36)}_${bytesToBase64(getRandomBytes(4)).replace(/[^a-zA-Z0-9]/g, '')}`,
    algorithm: 'ECDH-P256-AES256GCM',
    publicJwk,
    wrappedPrivateKeyB64: bytesToBase64(new Uint8Array(wrappedCipher)),
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    iterations,
    configuredAtIso: new Date().toISOString(),
  };

  saveVaultPublicConfig(config);
  return config;
}

export async function unlockVaultPrivateKey(
  password: string,
  config: EmergencyVaultPublicConfig
): Promise<CryptoKey> {
  const clean = password.trim();
  if (!clean) {
    throw new Error('Enter your Pre-Set Emergency Password.');
  }

  const subtle = getSubtleCrypto();
  const salt = base64ToBytes(config.saltB64);
  const iv = base64ToBytes(config.ivB64);
  const wrappedBytes = base64ToBytes(config.wrappedPrivateKeyB64);

  const unwrappingKey = await deriveWrappingAesKey(
    clean,
    salt,
    config.iterations || PBKDF2_ITERATIONS,
    ['decrypt']
  );

  let privPlainBuf: ArrayBuffer;
  try {
    privPlainBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      unwrappingKey,
      toArrayBuffer(wrappedBytes)
    );
  } catch {
    throw new Error('Incorrect Pre-Set Emergency Password. Unable to unwrap vault key.');
  }

  const privateJwk = JSON.parse(new TextDecoder().decode(privPlainBuf)) as JsonWebKey;
  return subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey', 'deriveBits']
  );
}

export async function encryptPayloadWithPublicKey(params: {
  plainBytes: Uint8Array;
  kind: EncryptedVaultRecordKind;
  label: string;
  config: EmergencyVaultPublicConfig;
  metadata?: Record<string, string | number | boolean | undefined>;
  storeAsBlob?: boolean;
}): Promise<PersistedEncryptedVaultRecord> {
  const { plainBytes, kind, label, config, metadata = {}, storeAsBlob = false } = params;
  const subtle = getSubtleCrypto();

  const digest = await subtle.digest('SHA-256', toArrayBuffer(plainBytes));
  const plaintextSha256 = bufferToHex(digest);

  const receiverPubKey = await subtle.importKey(
    'jwk',
    config.publicJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ephemeralPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );

  const aesKey = await subtle.deriveKey(
    { name: 'ECDH', public: receiverPubKey },
    ephemeralPair.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const iv = getRandomBytes(12);
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    aesKey,
    toArrayBuffer(plainBytes)
  );

  const ephemeralPublicJwk = await subtle.exportKey('jwk', ephemeralPair.publicKey);
  const cipherBytes = new Uint8Array(cipherBuf);

  const record: PersistedEncryptedVaultRecord = {
    id: `enc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    label,
    keyId: config.keyId,
    ephemeralPublicJwk,
    ivB64: bytesToBase64(iv),
    ciphertextB64: storeAsBlob ? '' : bytesToBase64(cipherBytes),
    ciphertextBlob:
      storeAsBlob && typeof Blob !== 'undefined'
        ? new Blob([toArrayBuffer(cipherBytes)], { type: 'application/octet-stream' })
        : undefined,
    plaintextSha256,
    encryptedAtIso: new Date().toISOString(),
    metadata,
  };

  if (storeAsBlob && !record.ciphertextBlob) {
    record.ciphertextB64 = bytesToBase64(cipherBytes);
  }
  return record;
}

export async function decryptVaultRecordWithPrivateKey(
  record: PersistedEncryptedVaultRecord,
  privateKey: CryptoKey
): Promise<DecryptedVaultItem> {
  const subtle = getSubtleCrypto();
  const ephemeralPubKey = await subtle.importKey(
    'jwk',
    record.ephemeralPublicJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const aesKey = await subtle.deriveKey(
    { name: 'ECDH', public: ephemeralPubKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const iv = base64ToBytes(record.ivB64);
  let cipherBuffer: ArrayBuffer;
  if (record.ciphertextBlob && typeof record.ciphertextBlob.arrayBuffer === 'function') {
    cipherBuffer = await record.ciphertextBlob.arrayBuffer();
  } else {
    cipherBuffer = toArrayBuffer(base64ToBytes(record.ciphertextB64));
  }

  const plainBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    aesKey,
    cipherBuffer
  );

  const plaintext = new Uint8Array(plainBuf);
  const digest = await subtle.digest('SHA-256', toArrayBuffer(plaintext));
  const actualSha = bufferToHex(digest);

  return {
    record,
    plaintext,
    sha256Verified: actualSha === record.plaintextSha256,
  };
}

function openVaultDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  const currentFactory = indexedDB;
  if (cachedVaultDb && cachedVaultDb.factory === currentFactory) {
    return cachedVaultDb.promise;
  }

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = currentFactory.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
          db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          if (cachedVaultDb?.factory === currentFactory) {
            cachedVaultDb = null;
          }
        };
        resolve(db);
      };
      req.onerror = () => {
        if (cachedVaultDb?.factory === currentFactory) {
          cachedVaultDb = null;
        }
        reject(req.error || new Error('Failed to open encrypted vault IndexedDB'));
      };
    } catch (err) {
      if (cachedVaultDb?.factory === currentFactory) {
        cachedVaultDb = null;
      }
      reject(err);
    }
  });

  cachedVaultDb = { factory: currentFactory, promise };
  return promise;
}

export async function saveEncryptedVaultRecordsAsync(
  records: PersistedEncryptedVaultRecord[]
): Promise<{ ok: boolean; error?: string }> {
  if (records.length === 0) return { ok: true };
  if (typeof indexedDB === 'undefined') {
    return { ok: false, error: 'IndexedDB unavailable for encrypted vault.' };
  }

  return enqueueVaultOp(async () => {
    try {
      const db = await openVaultDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
        const store = tx.objectStore(VAULT_STORE_NAME);
        let settled = false;
        let putErr: unknown = null;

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

        for (const rec of records) {
          const req = store.put(rec);
          req.onerror = () => {
            putErr = req.error || new Error('Failed to save encrypted record');
            finishReject(putErr);
          };
        }

        tx.oncomplete = () => {
          if (putErr) finishReject(putErr);
          else finishResolve();
        };
        tx.onerror = () =>
          finishReject(tx.error || putErr || new Error('Encrypted vault transaction failed'));
        tx.onabort = () =>
          finishReject(tx.error || putErr || new Error('Encrypted vault transaction aborted'));
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save encrypted vault records.',
      };
    }
  });
}

export async function loadEncryptedVaultRecordsAsync(): Promise<PersistedEncryptedVaultRecord[]> {
  if (typeof indexedDB === 'undefined') return [];
  return enqueueVaultOp(async () => {
    try {
      const db = await openVaultDb();
      return await new Promise<PersistedEncryptedVaultRecord[]>((resolve) => {
        const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
        const store = tx.objectStore(VAULT_STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result)
            ? (req.result as PersistedEncryptedVaultRecord[])
            : [];
          list.sort((a, b) => (b.encryptedAtIso || '').localeCompare(a.encryptedAtIso || ''));
          resolve(list);
        };
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  });
}

export async function deleteEncryptedVaultRecordAsync(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await enqueueVaultOp(async () => {
    try {
      const db = await openVaultDb();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
        tx.objectStore(VAULT_STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore delete error
    }
  });
}

export async function clearEncryptedVaultRecordsAsync(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await enqueueVaultOp(async () => {
    try {
      const db = await openVaultDb();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
        tx.objectStore(VAULT_STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore clear error
    }
  });
}
