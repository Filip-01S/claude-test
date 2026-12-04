import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { MIN_PASSPHRASE, currentConfig, databaseReady, disableE2E, enableE2E, eraseEncrypted, forgetKey, prepare, unlock } from '../lib/e2e';
import { e2eOn, type E2EConfig } from '../lib/e2eHooks';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';
import { errorText, useToast } from './ui';

const UserCtx = createContext('');

/** Before any data loads: if the account is encrypted, make sure this device has the key. */
export function E2EGate({ userId, metaConfig, children }: { userId: string; metaConfig: unknown; children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'off' | 'ready' | 'locked'>('checking');
  const [config, setConfig] = useState<E2EConfig | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const c = await currentConfig(metaConfig);
      const s = await prepare(userId, c);
      if (!live) return;
      setConfig(c);
      setState(s);
    })();
    return () => {
      live = false;
    };
  }, [userId, metaConfig]);

  if (state === 'checking') return <div className="splash" aria-label={t('Loading')} />;
  if (state === 'locked' && config) return <UnlockScreen userId={userId} config={config} onUnlocked={() => setState('ready')} />;
  return <UserCtx.Provider value={userId}>{children}</UserCtx.Provider>;
}

function UnlockScreen({ userId, config, onUnlocked }: { userId: string; config: E2EConfig; onUnlocked: () => void }) {
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [erase, setErase] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (await unlock(userId, config, pass)) onUnlocked();
      else setError(t('That passphrase isn’t right.'));
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }
  async function startAgain() {
    setBusy(true);
    try {
      await eraseEncrypted(userId);
      location.reload();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={(e) => void submit(e)}>
        <h1>{t('Unlock your data')}</h1>
        <p className="muted">{t('Your Kasa data is end-to-end encrypted. Enter your passphrase to read it on this device.')}</p>
        <label className="field">
          <span>{t('Passphrase')}</span>
          <input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} autoFocus required />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="submit" className="btn primary wide" disabled={busy || !pass}>
          {busy ? t('Unlocking…') : t('Unlock')}
        </button>
        <div className="row-2" style={{ marginTop: 10 }}>
          <button type="button" className="btn ghost" onClick={() => setForgot((f) => !f)}>
            {t('Forgot it?')}
          </button>
          <button type="button" className="btn ghost" onClick={() => void supabase.auth.signOut()}>
            {t('Sign out')}
          </button>
        </div>
        {forgot && (
          <div className="card" style={{ marginTop: 12 }}>
            <p className="small">
              {t('Nobody – including us – can recover encrypted data without the passphrase. You can delete everything that was encrypted and start again; anything saved before encryption was turned on is kept.')}
            </p>
            <label className="field">
              <span>{t('Type DELETE to confirm')}</span>
              <input value={erase} onChange={(e) => setErase(e.target.value)} autoCapitalize="characters" />
            </label>
            <button type="button" className="btn danger wide" disabled={busy || erase.trim().toUpperCase() !== 'DELETE'} onClick={() => void startAgain()}>
              {t('Delete encrypted data')}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

/** Settings → Security: turn end-to-end encryption on or off. */
export function EncryptionSettings() {
  const userId = useContext(UserCtx);
  const toast = useToast();
  const [on, setOn] = useState(e2eOn());
  const [setup, setSetup] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [confirmOff, setConfirmOff] = useState(false);

  useEffect(() => {
    if (setup && ready === null) void databaseReady().then(setReady);
  }, [setup, ready]);

  const tooShort = pass.length > 0 && pass.length < MIN_PASSPHRASE;
  const mismatch = pass2.length > 0 && pass !== pass2;
  const canStart = pass.length >= MIN_PASSPHRASE && pass === pass2 && understood && ready === true;

  async function turnOn() {
    setBusy(true);
    try {
      await enableE2E(userId, pass, setProgress);
      setOn(true);
      setSetup(false);
      setPass('');
      setPass2('');
      toast({ text: t('Encryption on – your data is now encrypted') });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setProgress('');
    setBusy(false);
  }
  async function turnOff() {
    setBusy(true);
    try {
      await disableE2E(userId, setProgress);
      setOn(false);
      setConfirmOff(false);
      toast({ text: t('Encryption off') });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setProgress('');
    setBusy(false);
  }
  async function lockHere() {
    await forgetKey(userId);
    location.reload();
  }

  return (
    <section className="card" id="encryption">
      <div className="setting-row">
        <div className="text">
          <strong>{t('End-to-end encryption')}</strong>
          <span className="muted small">
            {on
              ? t('On · amounts, names and notes are encrypted on your devices. Only your passphrase can unlock them.')
              : t('Encrypt amounts, names and notes before they leave this device, so only you can read them – not even the people running Kasa.')}
          </span>
        </div>
      </div>

      {progress && <p className="small muted" role="status">{progress}</p>}

      {!on && !setup && (
        <button type="button" className="btn soft wide" onClick={() => setSetup(true)}>
          {t('Set up encryption')}
        </button>
      )}

      {!on && setup && (
        <div className="stack" style={{ marginTop: 6 }}>
          {ready === false && <p className="error-text">{t('Encryption needs a one-off database update (supabase/migrations/008_encryption.sql).')}</p>}
          <p className="small">
            {t('Dates, categories and invoice numbers stay readable so the app can sort them. Everything else you enter is encrypted. You’ll need the passphrase on each new device.')}
          </p>
          <label className="field">
            <span>{t('Passphrase (at least {0} characters)', [MIN_PASSPHRASE])}</span>
            <input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </label>
          {tooShort && <p className="small error-text">{t('Use at least {0} characters – a few unrelated words works well.', [MIN_PASSPHRASE])}</p>}
          <label className="field">
            <span>{t('Repeat passphrase')}</span>
            <input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} />
          </label>
          {mismatch && <p className="small error-text">{t('The passphrases don’t match.')}</p>}
          <label className="check-row">
            <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            <span>{t('I understand that if I forget this passphrase, my encrypted data can’t be recovered by anyone.')}</span>
          </label>
          <div className="row-2">
            <button type="button" className="btn" disabled={busy} onClick={() => setSetup(false)}>
              {t('Cancel')}
            </button>
            <button type="button" className="btn primary" disabled={busy || !canStart} onClick={() => void turnOn()}>
              {busy ? t('Encrypting…') : t('Turn on encryption')}
            </button>
          </div>
        </div>
      )}

      {on && !confirmOff && (
        <div className="row-2" style={{ marginTop: 6 }}>
          <button type="button" className="btn" onClick={() => void lockHere()}>
            {t('Lock on this device')}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => setConfirmOff(true)}>
            {t('Turn off')}
          </button>
        </div>
      )}
      {on && confirmOff && (
        <div className="stack" style={{ marginTop: 6 }}>
          <p className="small">{t('Your data will be stored without end-to-end encryption again (still private to your account).')}</p>
          <div className="row-2">
            <button type="button" className="btn" disabled={busy} onClick={() => setConfirmOff(false)}>
              {t('Cancel')}
            </button>
            <button type="button" className="btn danger" disabled={busy} onClick={() => void turnOff()}>
              {busy ? t('Decrypting…') : t('Turn off encryption')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
