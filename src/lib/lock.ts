import { t } from './i18n';
/**
 * Face ID / Touch ID / device-PIN lock using a platform passkey (WebAuthn).
 * This is a local app lock: it stops someone holding your unlocked phone from opening the app.
 * Your data is still protected separately by your Supabase sign-in and row-level security.
 */
const CRED = 'lock-credential';
const UNLOCKED = 'lock-unlocked-at';
const HIDDEN = 'lock-hidden-at';
export const RELOCK_AFTER_MS = 60_000;

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const challenge = () => crypto.getRandomValues(new Uint8Array(32));

const get = (k: string, store: Storage = localStorage) => {
  try {
    return store.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null, store: Storage = localStorage) => {
  try {
    if (v === null) store.removeItem(k);
    else store.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export async function lockSupported(): Promise<boolean> {
  return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false));
}

export const lockEnabled = () => !!get(CRED);

export async function enableLock(email: string): Promise<void> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: challenge(),
      rp: { name: 'Kasa', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: email || 'Kasa', displayName: t("Kasa app lock") },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('Lock setup was cancelled.');
  set(CRED, b64(cred.rawId));
  markUnlocked();
}

export function disableLock() {
  set(CRED, null);
  set(UNLOCKED, null, sessionStorage);
}

export async function unlock(): Promise<void> {
  const id = get(CRED);
  if (!id) return;
  const res = await navigator.credentials.get({
    publicKey: {
      challenge: challenge(),
      allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60_000,
      rpId: location.hostname,
    },
  });
  if (!res) throw new Error('Not unlocked.');
  markUnlocked();
}

export function markUnlocked() {
  set(UNLOCKED, String(Date.now()), sessionStorage);
  set(HIDDEN, null, sessionStorage);
}

/** Locked if a passkey is set and this session hasn't been unlocked, or it was in the background too long. */
export function isLocked(): boolean {
  if (!lockEnabled()) return false;
  if (!get(UNLOCKED, sessionStorage)) return true;
  const hidden = Number(get(HIDDEN, sessionStorage) || 0);
  return hidden > 0 && Date.now() - hidden > RELOCK_AFTER_MS;
}

export function noteHidden() {
  set(HIDDEN, String(Date.now()), sessionStorage);
}
export function noteVisible() {
  if (!isLocked()) set(HIDDEN, null, sessionStorage);
}

/**
 * What this device calls its built-in unlock, so the lock is described the way people
 * know it: Face ID on iPhone, Touch ID on a Mac, Windows Hello PIN on a PC…
 */
export type DeviceUnlock = 'faceid' | 'touchid' | 'ios' | 'mac' | 'windows' | 'android' | 'device';
export function deviceUnlock(ua = navigator.userAgent, touch = navigator.maxTouchPoints, screenH = Math.max(screen.width, screen.height)): DeviceUnlock {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  if (/iPhone|iPod/.test(ua)) return screenH >= 812 ? 'faceid' : 'touchid'; // iPhone X and later have Face ID
  if (ipad) return 'ios';
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  if (/Windows/.test(ua)) return 'windows';
  if (/Android/.test(ua)) return 'android';
  return 'device';
}
