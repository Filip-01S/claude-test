import { useState } from 'react';
import { supabase } from '../lib/supabase';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [mode, setMode] = useState<'password' | 'link'>('password');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ text: 'Incorrect email or password.', error: true });
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        // Never create new accounts from the app.
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
      });
      setMsg(
        error
          ? { text: 'Could not send a link to that address.', error: true }
          : { text: 'Check your email for a sign-in link.' },
      );
    }
    setBusy(false);
  }

  return (
    <div className="login">
      <div className="login-card">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={64} height={64} className="login-logo" />
        <h1>Pocket Ledger</h1>
        <p className="muted">Private – sign in to continue.</p>
        <form onSubmit={submit}>
          <input
            type="email"
            autoComplete="username"
            placeholder="Email"
            aria-label="Email"
            required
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
          <button className="btn primary wide" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'password' ? 'Sign in' : 'Email me a link'}
          </button>
        </form>
        {msg && <p className={msg.error ? 'error-text' : 'ok-text'}>{msg.text}</p>}
        <button type="button" className="link-btn" onClick={() => { setMode(mode === 'password' ? 'link' : 'password'); setMsg(null); }}>
          {mode === 'password' ? 'Use a magic link instead' : 'Use password instead'}
        </button>
      </div>
    </div>
  );
}
