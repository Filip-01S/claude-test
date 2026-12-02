import { useState, type ReactNode } from 'react';
import { errorText } from '../components/ui';
import { ContactSheet } from '../components/Contact';
import { MfaChallenge, useMfa } from '../components/TwoFactor';
import { useProfile } from '../lib/profile';
import { TERMS_VERSION } from '../lib/legal';
import { supabase } from '../lib/supabase';

/**
 * Decides what a signed-in person sees, in order: the two-factor code (if they've
 * set it up), choosing a password, agreeing to new terms, waiting for approval – or the app.
 */
export function AccessGate({ email, children, onTerms, onPrivacy }: { email: string; children: ReactNode; onTerms: () => void; onPrivacy: () => void }) {
  const { profile, loading, error, legacy, refresh } = useProfile();
  const mfa = useMfa();
  const [contact, setContact] = useState(false);
  if (loading || mfa.loading) return <div className="splash" aria-label="Loading" />;

  const links = (
    <div className="gate-links">
      <button type="button" className="link-btn" onClick={() => setContact(true)}>Contact</button>
      <button type="button" className="link-btn" onClick={onTerms}>Terms</button>
      <button type="button" className="link-btn" onClick={onPrivacy}>Privacy</button>
    </div>
  );
  const shell = (title: string, body: ReactNode) => (
    <>
      <Shell title={title} links={links}>{body}</Shell>
      {contact && <ContactSheet onClose={() => setContact(false)} initialKind="other" />}
    </>
  );

  if (mfa.enrolled && !mfa.verified && mfa.factorId)
    return shell(
      'Enter your code',
      <>
        <p className="muted">Open your authenticator app and type the 6-digit code for Quid.</p>
        <MfaChallenge factorId={mfa.factorId} onDone={() => void mfa.refresh()} />
      </>,
    );
  if (legacy) return <>{children}</>;
  if (error)
    return shell(
      "Couldn't check your account",
      <>
        <p className="error-text small">{error}</p>
        <button type="button" className="btn primary wide" onClick={() => void refresh()}>
          Try again
        </button>
      </>,
    );
  if (!profile)
    return shell('Account not set up', <p className="muted">Your sign-in worked, but there's no profile for it yet. Use Contact below to let us know.</p>);
  if (profile.must_set_password) return <SetPassword email={email} onDone={refresh} />;
  // Only once migration 004 has added the column (undefined before that).
  if (profile.terms_version !== undefined && profile.terms_version !== TERMS_VERSION)
    return shell(profile.terms_version ? 'Updated terms' : 'Before you start', <AcceptTerms updated={!!profile.terms_version} onTerms={onTerms} onPrivacy={onPrivacy} onDone={refresh} />);
  if (!profile.approved || profile.rejected)
    return shell(
      profile.rejected ? 'Access not granted' : 'Waiting for approval',
      <>
        <p className="muted">
          {profile.rejected
            ? "This account hasn't been given access. If you think that's a mistake, use Contact below."
            : `Thanks${profile.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''} – your account (${email}) is set up. It needs approving before you can start; this page will let you in once it has.`}
        </p>
        {!profile.rejected && (
          <button type="button" className="btn primary wide" onClick={() => void refresh()}>
            Check again
          </button>
        )}
      </>,
    );
  return <>{children}</>;
}

function Shell({ title, children, links }: { title: string; children: ReactNode; links?: ReactNode }) {
  return (
    <div className="login">
      <div className="login-card gate">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={56} height={56} className="login-logo" />
        <h1>{title}</h1>
        {children}
        <button type="button" className="link-btn" onClick={() => void supabase.auth.signOut()}>
          Log out
        </button>
        {links}
      </div>
    </div>
  );
}

function AcceptTerms({ updated, onTerms, onPrivacy, onDone }: { updated: boolean; onTerms: () => void; onPrivacy: () => void; onDone: () => Promise<void> }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function accept() {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc('accept_terms', { version: TERMS_VERSION });
    if (error) {
      setMsg(errorText(error));
      setBusy(false);
      return;
    }
    await onDone();
    setBusy(false);
  }
  return (
    <div className="stack terms-box">
      <p className="muted" style={{ margin: 0 }}>
        {updated ? "We've updated the terms of use. Please have a look and agree to carry on." : 'Quid has terms of use. The main points:'}
      </p>
      <ul className="muted small">
        <li>It's for adults (18+) managing their own money.</li>
        <li>Figures and suggestions are estimates, not financial advice.</li>
        <li>Your data is yours: export it or delete your account any time.</li>
      </ul>
      <label className="check-row">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          I'm 18 or over and agree to the{' '}
          <button type="button" className="link-btn" onClick={onTerms}>terms</button>. I've seen the{' '}
          <button type="button" className="link-btn" onClick={onPrivacy}>privacy notice</button>.
        </span>
      </label>
      <button type="button" className="btn primary wide" disabled={!agreed || busy} onClick={() => void accept()}>
        {busy ? 'Saving…' : 'Agree and continue'}
      </button>
      {msg && <p className="error-text small">{msg}</p>}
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
