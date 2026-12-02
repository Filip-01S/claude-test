import { useState, type ReactNode } from 'react';
import { errorText } from '../components/ui';
import { useProfile } from '../lib/profile';
import { supabase } from '../lib/supabase';

/** Decides what a signed-in person sees: set a password, wait for approval, or the app. */
export function AccessGate({ email, children }: { email: string; children: ReactNode }) {
  const { profile, loading, error, legacy, refresh } = useProfile();
  if (loading) return <div className="splash" aria-label="Loading" />;
  if (legacy) return <>{children}</>;
  if (error)
    return (
      <Shell title="Couldn't check your account">
        <p className="error-text small">{error}</p>
        <button type="button" className="btn primary wide" onClick={() => void refresh()}>
          Try again
        </button>
      </Shell>
    );
  if (!profile)
    return (
      <Shell title="Account not set up">
        <p className="muted">Your sign-in worked, but there's no profile for it yet. Ask the app's owner to check your account.</p>
      </Shell>
    );
  if (profile.must_set_password) return <SetPassword email={email} onDone={refresh} />;
  if (!profile.approved || profile.rejected)
    return (
      <Shell title={profile.rejected ? 'Access not granted' : 'Waiting for approval'}>
        <p className="muted">
          {profile.rejected
            ? "This account hasn't been given access. If you think that's a mistake, get in touch with the app's owner."
            : `Thanks${profile.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''} – your account (${email}) is set up. The owner needs to approve it before you can start; this page will let you in once they have.`}
        </p>
        {!profile.rejected && (
          <button type="button" className="btn primary wide" onClick={() => void refresh()}>
            Check again
          </button>
        )}
      </Shell>
    );
  return <>{children}</>;
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="login">
      <div className="login-card gate">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={56} height={56} className="login-logo" />
        <h1>{title}</h1>
        {children}
        <button type="button" className="link-btn" onClick={() => void supabase.auth.signOut()}>
          Log out
        </button>
      </div>
    </div>
  );
}

function SetPassword({ email, onDone }: { email: string; onDone: () => Promise<void> }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tooShort = pw.length > 0 && pw.length < 10;
  const mismatch = pw2.length > 0 && pw !== pw2;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10 || pw !== pw2) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) {
      setMsg(/same|different/i.test(error.message) ? 'Choose a different password from the temporary one.' : errorText(error));
      setBusy(false);
      return;
    }
    const { error: e2 } = await supabase.rpc('mark_password_set');
    if (e2) setMsg(errorText(e2));
    await onDone();
    setBusy(false);
  }

  return (
    <Shell title="Choose your password">
      <p className="muted">You signed in with a temporary password. Pick your own to finish setting up {email}.</p>
      <form onSubmit={submit}>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <input type="password" autoComplete="new-password" placeholder="New password (10+ characters)" aria-label="New password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} />
        <input type="password" autoComplete="new-password" placeholder="Type it again" aria-label="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
        {(tooShort || mismatch) && <p className="error-text small">{tooShort ? 'At least 10 characters, please.' : "Those don't match."}</p>}
        <button className="btn primary wide" disabled={busy || pw.length < 10 || pw !== pw2}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
      {msg && <p className="error-text small">{msg}</p>}
    </Shell>
  );
}
