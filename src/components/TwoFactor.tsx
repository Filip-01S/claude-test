import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { errorText, useToast } from './ui';

/**
 * Two-factor sign-in with an authenticator app (TOTP, e.g. Apple Passwords,
 * Google Authenticator, 1Password). Supabase does the checking; once a code is
 * entered the session is "aal2", which admin actions require.
 */

export interface MfaState {
  loading: boolean;
  /** A verified authenticator is set up on the account. */
  enrolled: boolean;
  factorId: string | null;
  /** This session has passed the two-factor check. */
  verified: boolean;
  refresh: () => Promise<void>;
}

export function useMfa(): MfaState {
  const [s, setS] = useState({ loading: true, enrolled: false, factorId: null as string | null, verified: false });
  const refresh = useCallback(async () => {
    try {
      const [{ data: aal }, { data: factors }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);
      const totp = factors?.totp?.find((f) => f.status === 'verified') ?? null;
      setS({ loading: false, enrolled: !!totp, factorId: totp?.id ?? null, verified: aal?.currentLevel === 'aal2' });
    } catch {
      setS({ loading: false, enrolled: false, factorId: null, verified: false });
    }
  }, []);
  useEffect(() => {
    void refresh();
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === 'MFA_CHALLENGE_VERIFIED' || e === 'TOKEN_REFRESHED' || e === 'USER_UPDATED') void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);
  return { ...s, refresh };
}

/** Supabase returns the QR as a raw "data:image/svg+xml;utf-8,<svg…" string; encode it so every browser shows it. */
function safeSvgDataUri(uri: string): string {
  const m = uri.match(/^data:image\/svg\+xml;(?:charset=)?utf-8,(.*)$/s);
  if (!m || /^%3C/i.test(m[1])) return uri;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(m[1])}`;
}

function CodeInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <input
      className="code-input"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      placeholder="6-digit code"
      aria-label="Code from your authenticator app"
      autoFocus={autoFocus}
      required
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
    />
  );
}

/** Asks for the authenticator code after password / email sign-in. */
export function MfaChallenge({ factorId, onDone }: { factorId: string; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (error) {
      setCode('');
      setMsg(/invalid|expired/i.test(error.message) ? "That code didn't work – codes change every 30 seconds, try the current one." : errorText(error));
    } else onDone();
  }
  return (
    <form onSubmit={submit} className="stack">
      <CodeInput value={code} onChange={setCode} autoFocus />
      <button className="btn primary wide" disabled={busy || code.length !== 6}>
        {busy ? 'Checking…' : 'Continue'}
      </button>
      {msg && <p className="error-text small">{msg}</p>}
    </form>
  );
}

/** Settings card: turn two-factor on or off. */
export function TwoFactorSettings({ mfa, intro }: { mfa: MfaState; intro?: string }) {
  const toast = useToast();
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setMsg(null);
    try {
      // Clear out any half-finished set-up first (an unverified factor blocks a new one).
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? []) if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Quid ${new Date().toISOString().slice(0, 10)}`, issuer: 'Quid' });
      if (error) throw error;
      setSetup({ id: data.id, qr: safeSvgDataUri(data.totp.qr_code), secret: data.totp.secret });
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!setup || code.length !== 6) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.id, code });
    setBusy(false);
    if (error) {
      setCode('');
      return setMsg("That code didn't match. Check the time on your phone is set automatically, then try the current code.");
    }
    setSetup(null);
    setCode('');
    await mfa.refresh();
    toast({ text: 'Two-factor sign-in is on' });
  }

  async function turnOff() {
    if (!mfa.factorId) return;
    if (!confirm2()) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: mfa.factorId });
    setBusy(false);
    if (error) return setMsg(/aal2|assurance/i.test(error.message) ? 'Sign out and back in with your code first, then try again.' : errorText(error));
    await supabase.auth.refreshSession();
    await mfa.refresh();
    toast({ text: 'Two-factor sign-in is off' });
  }
  const confirm2 = () => window.confirm('Turn off two-factor sign-in? Your password alone will be enough to sign in.');

  return (
    <section className="card" id="two-factor">
      <h3>Two-factor sign-in</h3>
      {mfa.loading ? (
        <p className="muted small">Checking…</p>
      ) : mfa.enrolled ? (
        <>
          <p className="muted small" style={{ marginTop: -4 }}>
            <span className="pill ok">On</span> After your password or email link, Quid asks for a code from your authenticator app.
          </p>
          <button type="button" className="btn ghost wide" disabled={busy} onClick={() => void turnOff()}>
            Turn off
          </button>
        </>
      ) : setup ? (
        <form onSubmit={confirm} className="stack">
          <p className="muted small" style={{ margin: 0 }}>
            1. Scan this with your authenticator app – on iPhone, the camera or the Passwords app works. Or tap and hold the key below to copy it.
          </p>
          <img className="qr" src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} />
          <code className="secret">{setup.secret}</code>
          <p className="muted small" style={{ margin: 0 }}>2. Type the 6-digit code it shows.</p>
          <CodeInput value={code} onChange={setCode} autoFocus />
          <div className="row-2">
            <button type="button" className="btn ghost" onClick={() => { setSetup(null); setCode(''); }}>
              Cancel
            </button>
            <button className="btn primary" disabled={busy || code.length !== 6}>
              {busy ? 'Checking…' : 'Turn on'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="muted small" style={{ marginTop: -4 }}>
            {intro ?? 'Add a code from an authenticator app when you sign in, so a stolen password isn\'t enough to get into your account.'}
          </p>
          <button type="button" className="btn soft wide" disabled={busy} onClick={() => void start()}>
            Set up two-factor
          </button>
        </>
      )}
      {msg && <p className="error-text small">{msg}</p>}
    </section>
  );
}
