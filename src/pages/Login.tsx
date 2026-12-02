import { useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { markUnlocked } from '../lib/lock';
import { TERMS_VERSION } from '../lib/legal';
import { isStandalone } from './Install';
import { Captcha, TURNSTILE_SITE_KEY, type CaptchaHandle } from '../components/Captcha';

type Mode = 'password' | 'link' | 'request';

export function Login({ onPrivacy, onTerms, onInstall }: { onPrivacy: () => void; onTerms: () => void; onInstall: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [mode, setMode] = useState<Mode>('password');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [password2, setPassword2] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captcha = useRef<CaptchaHandle>(null);
  const needsCaptcha = !!TURNSTILE_SITE_KEY && !(mode === 'link' && sentTo);

  async function requestAccess() {
    if (password.length < 10) return setMsg({ text: 'Use at least 10 characters for your password.', error: true });
    if (password !== password2) return setMsg({ text: "The passwords don't match.", error: true });
    if (!agreed) return setMsg({ text: 'Please confirm you are 18 or over and agree to the terms.', error: true });
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { signup: 'app', name: name.trim().slice(0, 80), terms_version: TERMS_VERSION },
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
        captchaToken: captchaToken ?? undefined,
      },
    });
    if (error)
      setMsg({
        text: /not allowed|disabled/i.test(error.message) ? 'New accounts are closed at the moment.' : /registered|exists/i.test(error.message) ? 'That email already has an account – sign in instead.' : error.message,
        error: true,
      });
    else if (!data.session)
      setMsg({ text: "Nearly there – check your email to confirm your address. Then the owner will approve your account and you'll be able to sign in." });
  }

  async function sendLink() {
    const addr = email.trim();
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      // Never create new accounts from the app.
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, captchaToken: captchaToken ?? undefined },
    });
    if (error) {
      const rateLimited = error.status === 429 || /rate|seconds/i.test(error.message);
      setMsg({
        text: rateLimited ? 'Too many emails – please wait a minute and try again.' : 'Could not send a sign-in email to that address.',
        error: true,
      });
    } else {
      setSentTo(addr);
      setMsg({ text: `Sign-in email sent to ${addr}. Tap the link, or type the code from the email below.` });
    }
  }

  async function verifyCode() {
    const { error } = await supabase.auth.verifyOtp({ email: sentTo ?? email.trim(), token: code.trim(), type: 'email' });
    if (error) setMsg({ text: 'That code is wrong or has expired. Request a new email.', error: true });
    else markUnlocked();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (needsCaptcha && !captchaToken) return setMsg({ text: 'Please complete the security check first.', error: true });
    setBusy(true);
    setMsg(null);
    if (mode === 'request') {
      await requestAccess();
    } else if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: captchaToken ?? undefined } });
      if (error) setMsg({ text: 'Incorrect email or password.', error: true });
      else markUnlocked(); // you've just proved it's you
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
    mode === 'request' ? 'Request access' : mode === 'password' ? 'Sign in' : sentTo ? 'Sign in with code' : 'Email me a sign-in link';

  return (
    <div className="login">
      <section className="login-intro" aria-label="About Quid">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={64} height={64} className="login-logo" />
        <h1>Quid</h1>
        <p className="login-tagline">Budgeting that never sees your bank login.</p>
        <ul className="login-points">
          <li><strong>Months that follow your payday</strong>, not the calendar.</li>
          <li><strong>Quick to log</strong> – or import a bank statement, read on your phone and never uploaded.</li>
          <li><strong>Private by design</strong> – no ads, no tracking, delete everything whenever you like.</li>
        </ul>
      </section>
      <div className="login-card">
        <h2 className="login-heading">{mode === 'request' ? 'Request an account' : 'Sign in'}</h2>
        <p className="muted">{mode === 'request' ? 'Accounts are approved by hand while Quid is in beta.' : 'Welcome back.'}</p>
        <form onSubmit={submit}>
          {mode === 'request' && (
            <input autoComplete="name" placeholder="Your name" aria-label="Your name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          )}
          <input
            type="email"
            autoComplete="username"
            placeholder="Email"
            aria-label="Email"
            required
            readOnly={!!sentTo}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {(mode === 'password' || mode === 'request') && (
            <input
              type="password"
              autoComplete={mode === 'request' ? 'new-password' : 'current-password'}
              placeholder={mode === 'request' ? 'Choose a password (10+ characters)' : 'Password'}
              aria-label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          {mode === 'request' && (
            <input type="password" autoComplete="new-password" placeholder="Password again" aria-label="Confirm password" required value={password2} onChange={(e) => setPassword2(e.target.value)} />
          )}
          {mode === 'request' && (
            <label className="check-row">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required />
              <span>
                I'm 18 or over and agree to the{' '}
                <button type="button" className="link-btn" onClick={onTerms}>terms</button>. How my data is used is in the{' '}
                <button type="button" className="link-btn" onClick={onPrivacy}>privacy notice</button>.
              </span>
            </label>
          )}
          {needsCaptcha && <Captcha ref={captcha} onToken={setCaptchaToken} />}
          {mode === 'link' && sentTo && (
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,10}"
              placeholder="Code from email"
              aria-label="Code from email"
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          )}
          <button className="btn primary wide" disabled={busy}>
            {busy ? 'Please wait…' : label}
          </button>
        </form>
        {msg && <p className={msg.error ? 'error-text' : 'ok-text'}>{msg.text}</p>}
        {mode === 'link' && sentTo && (
          <button type="button" className="link-btn" disabled={busy} onClick={() => { setSentTo(null); setCode(''); setMsg(null); }}>
            Send another email
          </button>
        )}
        {mode !== 'request' && (
          <div>
            <button type="button" className="link-btn" onClick={() => switchMode(mode === 'password' ? 'link' : 'password')}>
              {mode === 'password' ? 'Email me a one-time sign-in link instead' : 'Use password instead'}
            </button>
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          <button type="button" className="link-btn" onClick={() => switchMode(mode === 'request' ? 'password' : 'request')}>
            {mode === 'request' ? 'Already have an account? Sign in' : 'No account? Request access'}
          </button>
        </div>
        <p className="login-foot">
          <button type="button" className="link-btn" onClick={onPrivacy}>
            Privacy
          </button>{' '}
          ·{' '}
          <button type="button" className="link-btn" onClick={onTerms}>
            Terms
          </button>{' '}
          · No cookies or tracking
        </p>
        {!isStandalone() && (
          <button type="button" className="link-btn install-link" onClick={onInstall}>
            📲 Add Quid to your home screen
          </button>
        )}
      </div>
    </div>
  );
}
