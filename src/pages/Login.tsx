import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { markUnlocked } from '../lib/lock';

type Mode = 'password' | 'link';

export function Login({ onPrivacy }: { onPrivacy: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [mode, setMode] = useState<Mode>('password');
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function sendLink() {
    const addr = email.trim();
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      // Never create new accounts from the app.
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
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
    setBusy(true);
    setMsg(null);
    if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ text: 'Incorrect email or password.', error: true });
      else markUnlocked(); // you've just proved it's you
    } else if (sentTo) {
      await verifyCode();
    } else {
      await sendLink();
    }
    setBusy(false);
  }

  function switchMode(m: Mode) {
    setMode(m);
    setMsg(null);
    setSentTo(null);
    setCode('');
  }

  const label =
    mode === 'password' ? 'Sign in' : sentTo ? 'Sign in with code' : 'Email me a sign-in link';

  return (
    <div className="login">
      <div className="login-card">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={64} height={64} className="login-logo" />
        <h1>Quid</h1>
        <p className="muted">Private – sign in to continue.</p>
        <form onSubmit={submit}>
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
          {mode === 'password' && (
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              aria-label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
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
        <div>
          <button type="button" className="link-btn" onClick={() => switchMode(mode === 'password' ? 'link' : 'password')}>
            {mode === 'password' ? 'Email me a one-time sign-in link instead' : 'Use password instead'}
          </button>
        </div>
        <p className="login-foot">
          Private app – no sign-ups ·{' '}
          <button type="button" className="link-btn" onClick={onPrivacy}>
            Privacy &amp; cookies
          </button>
        </p>
      </div>
    </div>
  );
}
