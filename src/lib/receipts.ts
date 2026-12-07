/**
 * Receipt photos: shrunk on the device, kept in a private storage folder that only the
 * account itself can open. With end-to-end encryption on, photos are encrypted on the
 * device before upload (".enc" files) – Kasa's servers only ever see scrambled bytes.
 */
import { supabase } from './supabase';
import { e2eOn, openBytes, sealBytes } from './e2eHooks';
import { t } from './i18n';

const BUCKET = 'receipts';
const MAX_SIDE = 1600;
const MAX_BYTES = 2 * 1024 * 1024;

async function userId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error(t('Sign in again to add a receipt.'));
  return id;
}

/** Shrink a photo to at most 1600 px on its longest side, as a JPEG under 2 MB. */
export async function compress(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error(t('Choose a photo of the receipt.'));
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error(t('That photo couldn’t be opened. Try a JPEG or PNG.'));
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error(t('That photo is too big, even after shrinking it.'));
}

/** Upload a receipt for an entry; returns the path to keep on the entry. */
export async function uploadReceipt(entryId: string, file: Blob): Promise<string> {
  const uid = await userId();
  const jpeg = await compress(file);
  const encrypted = e2eOn();
  const stamp = Date.now().toString(36);
  const path = `${uid}/${entryId.replace(/[^A-Za-z0-9-]/g, '')}-${stamp}${encrypted ? '.enc' : '.jpg'}`;
  const body = encrypted ? new Blob([(await sealBytes(new Uint8Array(await jpeg.arrayBuffer()))) as BlobPart], { type: 'application/octet-stream' }) : jpeg;
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: body.type, upsert: false });
  if (error) throw error;
  return path;
}

/** A link to show the photo on this device (revoke it when done). */
export async function receiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) throw error ?? new Error(t('The receipt couldn’t be loaded.'));
  const bytes = new Uint8Array(await data.arrayBuffer());
  const plain = path.endsWith('.enc') ? await openBytes(bytes) : bytes;
  return URL.createObjectURL(new Blob([plain as BlobPart], { type: 'image/jpeg' }));
}

export async function removeReceipts(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(list);
  if (error) throw error;
}

/** Every receipt file in this account's folder (used to tidy up). */
async function allFiles(uid: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(uid, { limit: 1000, offset });
    if (error) {
      // Migration 013 not run yet: there are no receipts.
      if (/bucket|not found/i.test(error.message)) return out;
      throw error;
    }
    out.push(...(data ?? []).map((f) => `${uid}/${f.name}`));
    if (!data || data.length < 1000) return out;
  }
}

/** Delete every receipt (before deleting the account or clearing all data). */
export async function removeAllReceipts(onlyEncrypted = false) {
  const uid = await userId();
  const files = (await allFiles(uid)).filter((f) => !onlyEncrypted || f.endsWith('.enc'));
  for (let i = 0; i < files.length; i += 100) await removeReceipts(files.slice(i, i + 100));
}

/**
 * Re-store receipts when encryption is switched on or off. Returns the old → new paths
 * so the entries can point at the new files.
 */
export async function convertReceipts(paths: string[], encrypt: boolean, onProgress?: (n: number) => void): Promise<Map<string, string>> {
  const moved = new Map<string, string>();
  let n = 0;
  for (const path of paths) {
    if (path.endsWith('.enc') === encrypt) continue;
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) continue; // missing file: leave the entry as it is
    const bytes = new Uint8Array(await data.arrayBuffer());
    const next = path.replace(/\.(enc|jpg)$/, encrypt ? '.enc' : '.jpg');
    const body = encrypt ? await sealBytes(bytes) : await openBytes(bytes);
    const { error: up } = await supabase.storage.from(BUCKET).upload(next, new Blob([body as BlobPart]), { contentType: encrypt ? 'application/octet-stream' : 'image/jpeg', upsert: true });
    if (up) throw up;
    await supabase.storage.from(BUCKET).remove([path]);
    moved.set(path, next);
    onProgress?.(++n);
  }
  return moved;
}
