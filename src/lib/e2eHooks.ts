export const SECRET_FIELDS: Record<string, Record<string, unknown>> = {
  income: { amount: 0.01, note: null },
  expenses: { amount: 0.01, note: null },
  bills: { name: '•', amount: 0, note: null },
  savings_goals: { name: '•', target_amount: 0.01, saved_amount: 0 },
  ious: { person: '•', amount: 0.01, note: null },
  invoices: { client_name: '•', client_email: null, client_address: null, items: [], vat_rate: 0, notes: null },
};
export const ENCRYPTED_TABLES = Object.keys(SECRET_FIELDS);

export const PBKDF2_ITERATIONS = 600_000;
const CHECK_TEXT = 'kasa-e2e-check';

export class E2ELockedError extends Error {
  constructor() {
    super('Your data is encrypted – unlock it with your passphrase.');
    this.name = 'E2ELockedError';
  }
}

let key: CryptoKey | null = null;
let configured = false;

export function setE2EKey(k: CryptoKey | null, isConfigured = k !== null) {
  key = k;
  configured = isConfigured;
}

export function e2eOn(): boolean {
  return configured;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
export const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveKey(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function seal(value: unknown, k: CryptoKey | null = key): Promise<string> {
  if (!k) throw new E2ELockedError();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(value))));
  return `v1.${toB64(iv)}.${toB64(ct)}`;
}

export async function open(sealed: string, k: CryptoKey | null = key): Promise<unknown> {
  if (!k) throw new E2ELockedError();
  const [v, iv, ct] = sealed.split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('Unrecognised encrypted data');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) as BufferSource }, k, fromB64(ct) as BufferSource);
  return JSON.parse(dec.decode(plain));
}

export async function sealBytes(data: Uint8Array, k: CryptoKey | null = key): Promise<Uint8Array> {
  if (!k) throw new E2ELockedError();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, data as BufferSource));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}
export async function openBytes(data: Uint8Array, k: CryptoKey | null = key): Promise<Uint8Array> {
  if (!k) throw new E2ELockedError();
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12) as BufferSource }, k, data.subarray(12) as BufferSource));
}

export interface E2EConfig {
  v: 1;
  salt: string;
  iter: number;
  check: string;
}
export const isE2EConfig = (x: unknown): x is E2EConfig => {
  const c = x as E2EConfig | null;
  return !!c && c.v === 1 && typeof c.salt === 'string' && typeof c.check === 'string' && typeof c.iter === 'number' && c.iter >= 100_000;
};
export async function newConfig(passphrase: string): Promise<{ config: E2EConfig; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const k = await deriveKey(passphrase, salt);
  return { key: k, config: { v: 1, salt: toB64(salt), iter: PBKDF2_ITERATIONS, check: await seal(CHECK_TEXT, k) } };
}
export async function keyMatches(config: E2EConfig, k: CryptoKey): Promise<boolean> {
  try {
    return (await open(config.check, k)) === CHECK_TEXT;
  } catch {
    return false;
  }
}
export async function keyFromPassphrase(config: E2EConfig, passphrase: string): Promise<CryptoKey | null> {
  const k = await deriveKey(passphrase, fromB64(config.salt), config.iter);
  return (await keyMatches(config, k)) ? k : null;
}

export async function encryptRow(table: string, row: Record<string, unknown>, current?: Record<string, unknown>): Promise<Record<string, unknown>> {
  const placeholders = SECRET_FIELDS[table];
  if (!key || !placeholders) return row;
  const fields = Object.keys(placeholders);
  if (!fields.some((f) => f in row)) return row;
  const full = { ...(current ?? {}), ...row };
  const secret = Object.fromEntries(fields.map((f) => [f, full[f] ?? null]));
  return { ...row, ...placeholders, enc: await seal(secret) };
}

export async function decryptRow(_table: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { enc: sealed, ...rest } = row;
  if (typeof sealed !== 'string' || !sealed) return rest;
  const secret = (await open(sealed)) as Record<string, unknown>;
  return { ...rest, ...secret };
}
