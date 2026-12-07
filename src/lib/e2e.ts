/**
 * Optional end-to-end encryption: turning it on and off, unlocking on a device,
 * and keeping the key on this device (IndexedDB, as a key that can't be read out).
 */
import { supabase } from './supabase';
import {
  ENCRYPTED_TABLES,
  decryptRow,
  encryptRow,
  isE2EConfig,
  keyFromPassphrase,
  keyMatches,
  newConfig,
  setE2EKey,
  type E2EConfig,
} from './e2eHooks';
import { t } from './i18n';
import { convertReceipts, removeAllReceipts } from './receipts';

export const MIN_PASSPHRASE = 10;

// ---- Key storage on this device
const DB = 'kasa-e2e';
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbDo<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await idb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction('keys', mode).objectStore('keys'));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
async function saveKey(userId: string, key: CryptoKey) {
  try {
    await idbDo('readwrite', (s) => s.put(key, userId));
  } catch {
    /* private browsing: the key lasts until the app is closed */
  }
}
async function loadKey(userId: string): Promise<CryptoKey | null> {
  try {
    return ((await idbDo('readonly', (s) => s.get(userId))) as CryptoKey | undefined) ?? null;
  } catch {
    return null;
  }
}
export async function forgetKey(userId: string) {
  try {
    await idbDo('readwrite', (s) => s.delete(userId));
  } catch {
    /* nothing stored */
  }
}

/** The account's encryption settings, fresh from the server when online. */
export async function currentConfig(fallback: unknown): Promise<E2EConfig | null> {
  let raw = fallback;
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user) raw = data.user.user_metadata?.e2e;
  } catch {
    /* offline: use what this device last saw */
  }
  return isE2EConfig(raw) ? raw : null;
}

/** On start-up: is the data readable here? 'off', 'ready' (key on this device) or 'locked'. */
export async function prepare(userId: string, config: E2EConfig | null): Promise<'off' | 'ready' | 'locked'> {
  if (!config) {
    setE2EKey(null);
    return 'off';
  }
  const key = await loadKey(userId);
  if (key && (await keyMatches(config, key))) {
    setE2EKey(key);
    return 'ready';
  }
  setE2EKey(null, true);
  return 'locked';
}

export async function unlock(userId: string, config: E2EConfig, passphrase: string): Promise<boolean> {
  const key = await keyFromPassphrase(config, passphrase);
  if (!key) return false;
  setE2EKey(key);
  await saveKey(userId, key);
  return true;
}

// ---- Re-writing every row
type Row = Record<string, unknown>;
const missingTable = (e: { code?: string; message?: string }) => e.code === 'PGRST205' || e.code === '42P01' || /could not find the table/i.test(e.message ?? '');

async function allRows(table: string): Promise<Row[] | null> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + 999);
    if (error) {
      if (missingTable(error)) return null; // e.g. invoices before migration 006
      throw error;
    }
    out.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) return out;
  }
}
async function writeRows(table: string, rows: Row[], onProgress?: (n: number) => void) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 200) as never, { onConflict: 'id' });
    if (error) throw error;
    onProgress?.(Math.min(i + 200, rows.length));
  }
}

/** Is the database ready (migration 008 adds the `enc` columns)? */
export async function databaseReady(): Promise<boolean> {
  const { error } = await supabase.from('expenses').select('enc').limit(1);
  return !error;
}

/** Turn encryption on and encrypt everything already saved. */
export async function enableE2E(userId: string, passphrase: string, onProgress?: (text: string) => void) {
  const { config, key } = await newConfig(passphrase);
  setE2EKey(key);
  await saveKey(userId, key);
  // Settings first: if this stops half-way, the rest is encrypted next time and nothing is unreadable.
  const { error } = await supabase.auth.updateUser({ data: { e2e: config } });
  if (error) {
    setE2EKey(null);
    await forgetKey(userId);
    throw error;
  }
  await encryptEverything(onProgress);
}

/** Encrypt any rows still stored in plain text (e.g. after an interrupted switch-on). */
export async function encryptEverything(onProgress?: (text: string) => void) {
  for (const table of ENCRYPTED_TABLES) {
    const rows = await allRows(table);
    if (!rows) continue;
    const plain = rows.filter((r) => !r.enc);
    const sealed = await Promise.all(plain.map((r) => encryptRow(table, r)));
    await writeRows(table, sealed, (n) => onProgress?.(t('Encrypting… {0} of {1}', [n, plain.length])));
  }
  await moveReceipts(true, onProgress);
}

/** Receipt photos follow the setting: encrypted files with it on, plain photos with it off. */
async function moveReceipts(encrypt: boolean, onProgress?: (text: string) => void) {
  const rows = await allRows('expenses').catch(() => null);
  const paths = (rows ?? []).map((r) => r.receipt).filter((p): p is string => typeof p === 'string' && p.endsWith('.enc') !== encrypt);
  if (!paths.length) return;
  const moved = await convertReceipts(paths, encrypt, (n) => onProgress?.(t('Receipts… {0} of {1}', [n, paths.length])));
  for (const [from, to] of moved) {
    const { error } = await supabase.from('expenses').update({ receipt: to } as never).eq('receipt', from);
    if (error) throw error;
  }
}

/** Turn encryption off: store everything in plain text again, then remove the settings and key. */
export async function disableE2E(userId: string, onProgress?: (text: string) => void) {
  await moveReceipts(false, onProgress);
  for (const table of ENCRYPTED_TABLES) {
    const rows = await allRows(table);
    if (!rows) continue;
    const sealed = rows.filter((r) => r.enc);
    const plain = await Promise.all(sealed.map(async (r) => ({ ...(await decryptRow(table, r)), enc: null })));
    await writeRows(table, plain, (n) => onProgress?.(t('Decrypting… {0} of {1}', [n, sealed.length])));
  }
  const { error } = await supabase.auth.updateUser({ data: { e2e: null } });
  if (error) throw error;
  setE2EKey(null);
  await forgetKey(userId);
}

/** Forgotten passphrase: delete everything that was encrypted and turn encryption off. */
export async function eraseEncrypted(userId: string) {
  await removeAllReceipts(true);
  for (const table of ENCRYPTED_TABLES) {
    const { error } = await supabase.from(table).delete().not('enc', 'is', null);
    if (error && !missingTable(error)) throw error;
  }
  const { error } = await supabase.auth.updateUser({ data: { e2e: null } });
  if (error) throw error;
  setE2EKey(null);
  await forgetKey(userId);
}
