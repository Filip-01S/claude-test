import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { markUnlocked } from '../lib/lock';
import { TERMS_VERSION } from '../lib/legal';
import { isStandalone } from './Install';
import { LanguagePicker } from '../components/LanguagePicker';
import { Captcha, TURNSTILE_SITE_KEY, type CaptchaHandle } from '../components/Captcha';
import { Wordmark } from '../components/ui';
import { lang, t, tx } from '../lib/i18n';

type Mode = 'password' | 'link' | 'request';

export function Login({ onPrivacy, onTerms, onInstall }: { onPrivacy: () => void; onTerms: () => void; onInstall: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [mode, setMode] = useState<Mode>(() => (/[?&]signup\b/.test(location.search) ? 'request' : 'password'));
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [password2, setPassword2] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captcha = useRef<CaptchaHandle>(null);
  const needsCaptcha = !!TURNSTILE_SITE_KEY && !(mode === 'link' && sentTo);

  const [open, setOpen] = useState(false);
  useEffect(() => {
    void supabase.rpc('signups_open').then(({ data }) => setOpen(data === true), () => undefined);
  }, []);

  async function requestAccess() {
    if (password.length < 10) return setMsg({ text: t("Use at least 10 characters for your password."), error: true });
    if (password !== password2) return setMsg({ text: t("The passwords don't match."), error: true });
    if (!agreed) return setMsg({ text: t("Please confirm you are 18 or over and agree to the terms."), error: true });
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { signup: 'app', name: name.trim().slice(0, 80), terms_version: TERMS_VERSION, lang: lang() },
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
        captchaToken: captchaToken ?? undefined,
      },
    });
    if (error)
      setMsg({
        text: /not allowed|disabled/i.test(error.message) ? t("New accounts are closed at the moment.") : /registered|exists/i.test(error.message) ? t("That email already has an account – sign in instead.") : error.message,
        error: true,
      });
    else if (!data.session)
      setMsg({
        text: open
          ? t("Nearly there – check your email and tap the link to confirm your address. Then you can sign in.")
          : t("Nearly there – check your email to confirm your address. Then the owner will approve your account and you'll be able to sign in."),
      });
  }

  function linkError(error: { status?: number; code?: string; message: string }) {
    const code = error.code ?? '';
    const m = error.message;
    if (error.status === 429 || /rate_limit/.test(code) || /rate|seconds/i.test(m)) return t("Too many emails – please wait a minute and try again.");
    if (code === 'otp_disabled' || /signups not allowed|not found/i.test(m)) return t("No account uses that email. Check the address, or request access.");
    if (/captcha/i.test(code + m)) return t("The security check failed. Reload the page and try again.");
    if (/sending|smtp|email/i.test(m) && (error.status ?? 0) >= 500) return t("Our email service couldn't send it. Try your password instead, or try again later.");
    return t("Could not send a sign-in email to that address.") + (m ? ` (${m})` : '');
  }

  async function sendReset() {
    const addr = email.trim();
    if (!addr) return setMsg({ text: t("Type your email first, then tap Forgot password."), error: true });
    if (needsCaptcha && !captchaToken) return setMsg({ text: t("Please complete the security check first."), error: true });
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(addr, {
      redirectTo: window.location.origin + import.meta.env.BASE_URL,
      captchaToken: captchaToken ?? undefined,
    });
    if (needsCaptcha) captcha.current?.reset();
    setBusy(false);
    // Say the same thing whether or not the address has an account, so this can't be used to check who's signed up.
    if (error && !/not found|no user/i.test(error.message)) setMsg({ text: linkError(error), error: true });
    else setMsg({ text: t("If {0} has an account, we've emailed a link to reset the password. It can take a minute – check spam too.", [addr]) });
  }

  async function sendLink() {
    const addr = email.trim();
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, captchaToken: captchaToken ?? undefined },
    });
    if (error) setMsg({ text: linkError(error), error: true });
    else {
      setSentTo(addr);
      setMsg({ text: t("Sign-in email sent to {0}. Tap the link, or type the code from the email below.", [addr]) });
    }
  }

  async function verifyCode() {
    const { error } = await supabase.auth.verifyOtp({ email: sentTo ?? email.trim(), token: code.trim(), type: 'email' });
    if (error) setMsg({ text: t("That code is wrong or has expired. Request a new email."), error: true });
    else markUnlocked();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (needsCaptcha && !captchaToken) return setMsg({ text: t("Please complete the security check first."), error: true });
    setBusy(true);
    setMsg(null);
    if (mode === 'request') {
      await requestAccess();
    } else if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: captchaToken ?? undefined } });
      if (error) setMsg({ text: t("Incorrect email or password."), error: true });
      else markUnlocked();
    } else if (sentTo) {
      await verifyCode();
    } else {
      await sendLink();
    }
    if (needsCaptcha) captcha.current?.reset();
    setBusy(false);
  }

  function switchMode(m: Mode) {
    setMode(m);
    setMsg(null);
    setSentTo(null);
    setCode('');
  }

  const label =
    mode === 'request' ? (open ? t("Create account") : t("Request access")) : mode === 'password' ? t("Sign in") : sentTo ? t("Sign in with code") : t("Email me a sign-in link");

  return (
    <div className="login">
      <section className="login-intro" aria-label={t("About Kasa Finance")}>
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={64} height={64} className="login-logo" />
        <h1><Wordmark /></h1>
        <p className="login-headline">{t("Know what's left.").replace(/\.$/, '')}<span className="brand-dot">.</span></p>
        <p className="login-tagline">{t("Budgeting that never sees your bank login.")}</p>
        <ul className="login-points">
          <li>{tx("{0}, not the calendar.", [<strong>{t("Months that follow your payday")}</strong>])}</li>
          <li>{tx("{0} – or import a bank statement, read on your phone and never uploaded.", [<strong>{t("Quick to log")}</strong>])}</li>
          <li>{tx("{0} – no ads, no tracking, delete everything whenever you like.", [<strong>{t("Private by design")}</strong>])}</li>
        </ul>
      </section>
      <div className="login-card">
        <h2 className="login-heading">{mode === 'request' ? (open ? t("Create an account") : t("Request an account")) : t("Sign in")}</h2>
        <p className="muted">{mode === 'request' ? (open ? t("Free to start – no card needed.") : t("Accounts are approved by hand while Kasa Finance is in beta.")) : t("Welcome back.")}</p>
        <form onSubmit={submit}>
          {mode === 'request' && (
            <input autoComplete="name" placeholder={t("Your name")} aria-label={t("Your name")} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          )}
          <input
            type="email"
            autoComplete="username"
            placeholder={t("Email")}
            aria-label={t("Email")}
            required
            readOnly={!!sentTo}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {(mode === 'password' || mode === 'request') && (
            <input
              type="password"
              autoComplete={mode === 'request' ? 'new-password' : 'current-password'}
              placeholder={mode === 'request' ? t("Choose a password (10+ characters)") : t("Password")}
              aria-label={t("Password")}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          {mode === 'request' && (
            <input type="password" autoComplete="new-password" placeholder={t("Password again")} aria-label={t("Confirm password")} required value={password2} onChange={(e) => setPassword2(e.target.value)} />
          )}
          {mode === 'request' && (
            <label className="check-row">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required />
              <span>
                {tx("I'm 18 or over and agree to the {0}. How my data is used is in the {1}.", [<button type="button" className="link-btn" onClick={onTerms}>{t("terms")}</button>, <button type="button" className="link-btn" onClick={onPrivacy}>{t("privacy notice")}</button>])}
              </span>
            </label>
          )}
          {needsCaptcha && <Captcha ref={captcha} onToken={setCaptchaToken} />}
          {mode === 'link' && sentTo && (
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,10}"
              placeholder={t("Code from email")}
              aria-label={t("Code from email")}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          )}
          <button className="btn primary wide" disabled={busy}>
            {busy ? t("Please wait…") : label}
          </button>
        </form>
        {msg && <p className={msg.error ? 'error-text' : 'ok-text'}>{msg.text}</p>}
        {mode === 'link' && sentTo && (
          <button type="button" className="link-btn" disabled={busy} onClick={() => { setSentTo(null); setCode(''); setMsg(null); }}>
            {t("Send another email")}
          </button>
        )}
        {mode === 'password' && (
          <div>
            <button type="button" className="link-btn" disabled={busy} onClick={() => void sendReset()}>
              {t("Forgot password?")}
            </button>
          </div>
        )}
        {mode !== 'request' && (
          <div>
            <button type="button" className="link-btn" onClick={() => switchMode(mode === 'password' ? 'link' : 'password')}>
              {mode === 'password' ? t("Email me a one-time sign-in link instead") : t("Use password instead")}
            </button>
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          <button type="button" className="link-btn" onClick={() => switchMode(mode === 'request' ? 'password' : 'request')}>
            {mode === 'request' ? t("Already have an account? Sign in") : t("No account? Request access")}
          </button>
        </div>
        <p className="login-foot">
          {tx("{0} · {1} · No cookies or tracking", [<button type="button" className="link-btn" onClick={onPrivacy}>
            {t("Privacy")}
          </button>, <button type="button" className="link-btn" onClick={onTerms}>
            {t("Terms")}
          </button>])}
        </p>
        <p className="login-foot">
          <a className="link-btn" href={`${import.meta.env.BASE_URL}welcome/`}>{t('About Kasa Finance – features and pricing')}</a>
        </p>
        <LanguagePicker compact />
        {!isStandalone() && (
          <button type="button" className="link-btn install-link" onClick={onInstall}>
            {t("📲 Add Kasa Finance to your home screen")}
          </button>
        )}
      </div>
    </div>
  );
}
