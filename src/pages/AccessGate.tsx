import { useEffect, useRef, useState, type ReactNode } from 'react';
import { errorText } from '../components/ui';
import { ContactSheet } from '../components/Contact';
import { MfaChallenge, useMfa } from '../components/TwoFactor';
import { useProfile } from '../lib/profile';
import { TERMS_VERSION } from '../lib/legal';
import { supabase } from '../lib/supabase';
import { lang, t, tx } from '../lib/i18n';

export function AccessGate({ email, children, onTerms, onPrivacy }: { email: string; children: ReactNode; onTerms: () => void; onPrivacy: () => void }) {
  const { profile, loading, error, legacy, refresh } = useProfile();
  const mfa = useMfa();
  const [contact, setContact] = useState(false);
  const waiting = !!profile && !profile.approved && !profile.rejected && !profile.must_set_password;
  const tried = useRef(false);
  async function joinThenRefresh() {
    // If sign-ups are open, a waiting account lets itself in. Otherwise this changes nothing.
    await supabase.rpc('join_if_open').then(() => undefined, () => undefined);
    await refresh();
  }
  // One welcome email per account, the first time it gets in. Only when the server has the
  // welcome_sent_at column (migration 019): before that the field is missing, not null.
  const welcomeDue = !!profile && profile.approved && !profile.rejected && profile.welcome_sent_at === null;
  const welcomed = useRef(false);
  useEffect(() => {
    if (!welcomeDue || welcomed.current || !import.meta.env?.VITE_EMAILS) return;
    welcomed.current = true;
    void supabase.functions.invoke('send-email', { body: { kind: 'welcome', lang: lang() } }).then(() => undefined, () => undefined);
  }, [welcomeDue]);
  useEffect(() => {
    if (waiting && !tried.current) {
      tried.current = true;
      void joinThenRefresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  if (loading || mfa.loading) return <div className="splash" aria-label={t("Loading")} />;

  const links = (
    <div className="gate-links">
      <button type="button" className="link-btn" onClick={() => setContact(true)}>{t("Contact")}</button>
      <button type="button" className="link-btn" onClick={onTerms}>{t("Terms")}</button>
      <button type="button" className="link-btn" onClick={onPrivacy}>{t("Privacy")}</button>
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
      t("Enter your code"),
      <>
        <p className="muted">{t("Open your authenticator app and type the 6-digit code for Kasa Finance.")}</p>
        <MfaChallenge factorId={mfa.factorId} onDone={() => void mfa.refresh()} />
      </>,
    );
  if (legacy) return <>{children}</>;
  if (error)
    return shell(
      t("Couldn't check your account"),
      <>
        <p className="error-text small">{error}</p>
        <button type="button" className="btn primary wide" onClick={() => void refresh()}>
          {t("Try again")}
        </button>
      </>,
    );
  if (!profile)
    return shell(t("Account not set up"), <p className="muted">{t("Your sign-in worked, but there's no profile for it yet. Use Contact below to let us know.")}</p>);
  if (profile.must_set_password) return <SetPassword email={email} onDone={refresh} />;
  if (profile.terms_version !== undefined && profile.terms_version !== TERMS_VERSION)
    return shell(profile.terms_version ? t("Updated terms") : t("Before you start"), <AcceptTerms updated={!!profile.terms_version} onTerms={onTerms} onPrivacy={onPrivacy} onDone={refresh} />);
  if (!profile.approved || profile.rejected)
    return shell(
      profile.rejected ? t("Access not granted") : t("Waiting for approval"),
      <>
        <p className="muted">
          {profile.rejected
            ? t("This account hasn't been given access. If you think that's a mistake, use Contact below.")
            : t("Thanks{0} – your account ({1}) is set up. It needs approving before you can start; this page will let you in once it has.", [profile.display_name ? `, ${profile.display_name.split(' ')[0]}` : '', email])}
        </p>
        {!profile.rejected && (
          <button type="button" className="btn primary wide" onClick={() => void joinThenRefresh()}>
            {t("Check again")}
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
          {t("Log out")}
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
        {updated ? t("We've updated the terms of use. Please have a look and agree to carry on.") : t("Kasa Finance has terms of use. The main points:")}
      </p>
      <ul className="muted small">
        <li>{t("It's for adults (18+) managing their own money.")}</li>
        <li>{t("Figures and suggestions are estimates, not financial advice.")}</li>
        <li>{t("Your data is yours: export it or delete your account any time.")}</li>
      </ul>
      <label className="check-row">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          {tx("I'm 18 or over and agree to the {0}. I've seen the {1}.", [<button type="button" className="link-btn" onClick={onTerms}>{t("terms")}</button>, <button type="button" className="link-btn" onClick={onPrivacy}>{t("privacy notice")}</button>])}
        </span>
      </label>
      <button type="button" className="btn primary wide" disabled={!agreed || busy} onClick={() => void accept()}>
        {busy ? t("Saving…") : t("Agree and continue")}
      </button>
      {msg && <p className="error-text small">{msg}</p>}
    </div>
  );
}

function SetPassword({ email, onDone }: { email: string; onDone: () => Promise<void> }) {
  const [current, setCurrent] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tooShort = pw.length > 0 && pw.length < 10;
  const mismatch = pw2.length > 0 && pw !== pw2;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!current || pw.length < 10 || pw !== pw2) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: current });
    if (error) {
      setMsg(
        /same|different/i.test(error.message)
          ? t("Choose a different password from the temporary one.")
          : /current password|invalid|incorrect/i.test(error.message)
            ? t("That temporary password isn't right. Use the one you signed in with.")
            : errorText(error),
      );
      setBusy(false);
      return;
    }
    const { error: e2 } = await supabase.rpc('mark_password_set');
    if (e2) setMsg(errorText(e2));
    await onDone();
    setBusy(false);
  }

  return (
    <Shell title={t("Choose your password")}>
      <p className="muted">{tx("You signed in with a temporary password. Pick your own to finish setting up {0}.", [email])}</p>
      <form onSubmit={submit}>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <input type="password" autoComplete="current-password" placeholder={t("Temporary password")} aria-label={t("Temporary password")} value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <input type="password" autoComplete="new-password" placeholder={t("New password (10+ characters)")} aria-label={t("New password")} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} />
        <input type="password" autoComplete="new-password" placeholder={t("Type it again")} aria-label={t("Confirm new password")} value={pw2} onChange={(e) => setPw2(e.target.value)} required />
        {(tooShort || mismatch) && <p className="error-text small">{tooShort ? t("At least 10 characters, please.") : t("Those don't match.")}</p>}
        <button className="btn primary wide" disabled={busy || !current || pw.length < 10 || pw !== pw2}>
          {busy ? t("Saving…") : t("Save password")}
        </button>
      </form>
      {msg && <p className="error-text small">{msg}</p>}
    </Shell>
  );
}
