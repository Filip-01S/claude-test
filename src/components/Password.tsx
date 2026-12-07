import { useState } from 'react';
import { errorText, useToast } from './ui';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';

type Err = { code?: string; message: string } | null;

function reauthNeeded(e: Err) {
  return !!e && (e.code === 'reauthentication_needed' || /reauthenticat/i.test(e.message));
}

function passwordProblem(e: Err) {
  if (!e) return null;
  if (e.code === 'same_password' || /different from the old|same/i.test(e.message)) return t('Choose a password you haven’t used for this account.');
  if (e.code === 'weak_password' || /weak|pwned|leaked|known/i.test(e.message)) return t('That password is too easy to guess or has appeared in a data leak. Try a longer one.');
  if (e.code === 'reauthentication_not_valid' || /nonce|otp|token/i.test(e.message)) return t('That code is wrong or has expired. Request a new email.');
  return errorText(e);
}

/** New password + repeat, with an optional emailed code when Supabase asks to confirm it's really you. */
export function PasswordForm({ submitLabel, onDone }: { submitLabel: string; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tooShort = pw.length > 0 && pw.length < 10;
  const mismatch = pw2.length > 0 && pw !== pw2;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10 || pw !== pw2) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser(needCode ? { password: pw, nonce: code.trim() } : { password: pw });
    if (reauthNeeded(error) && !needCode) {
      const { error: e2 } = await supabase.auth.reauthenticate();
      setBusy(false);
      if (e2) return setMsg(errorText(e2));
      setNeedCode(true);
      return setMsg(t('To keep your account safe, we’ve emailed you a code. Type it below to save your new password.'));
    }
    setBusy(false);
    if (error) return setMsg(passwordProblem(error));
    setPw('');
    setPw2('');
    setCode('');
    setNeedCode(false);
    onDone();
  }

  return (
    <form onSubmit={submit}>
      <input type="password" autoComplete="new-password" placeholder={t('New password (10+ characters)')} aria-label={t('New password')} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} />
      <input type="password" autoComplete="new-password" placeholder={t('Type it again')} aria-label={t('Confirm new password')} value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      {needCode && (
        <input inputMode="numeric" autoComplete="one-time-code" placeholder={t('Code from email')} aria-label={t('Code from email')} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
      )}
      {(tooShort || mismatch) && <p className="error-text small">{tooShort ? t('At least 10 characters, please.') : t("Those don't match.")}</p>}
      <button className="btn primary wide" disabled={busy || pw.length < 10 || pw !== pw2 || (needCode && code.length < 6)}>
        {busy ? t('Saving…') : submitLabel}
      </button>
      {msg && <p className={needCode && !busy ? 'muted small' : 'error-text small'}>{msg}</p>}
    </form>
  );
}

export function ChangePasswordCard() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <section className="card" id="change-password">
      <h3>{t('Password')}</h3>
      {!open ? (
        <>
          <p className="muted small">{t('Change the password you sign in with. You can also sign in with an email link at any time.')}</p>
          <button type="button" className="btn ghost wide" onClick={() => setOpen(true)}>{t('Change password')}</button>
        </>
      ) : (
        <>
          <PasswordForm
            submitLabel={t('Save new password')}
            onDone={() => {
              setOpen(false);
              toast({ text: t('Password changed') });
            }}
          />
          <button type="button" className="link-btn" onClick={() => setOpen(false)}>{t('Cancel')}</button>
        </>
      )}
    </section>
  );
}

/** Shown after someone opens a "reset password" email link. */
export function RecoveryScreen({ email, onDone }: { email: string; onDone: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <div className="login">
      <div className="login-card gate">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={56} height={56} className="login-logo" />
        <h1>{done ? t('Password changed') : t('Choose a new password')}</h1>
        {done ? (
          <>
            <p className="muted">{t('You’re signed in. Use your new password next time.')}</p>
            <button type="button" className="btn primary wide" onClick={onDone}>{t('Continue')}</button>
          </>
        ) : (
          <>
            <p className="muted">{t('For {0}.', [email])}</p>
            <PasswordForm submitLabel={t('Save new password')} onDone={() => setDone(true)} />
            <button type="button" className="link-btn" onClick={onDone}>{t('Skip for now')}</button>
          </>
        )}
      </div>
    </div>
  );
}
