// Kasa Admin – a separate page (/admin/) with its own sign-in.
//
// It keeps a separate session from the app (see isAdminPage in lib/supabase.ts), so the owner can
// stay signed in here as admin while using the app as a test account in another tab.
import type { Session } from '@supabase/supabase-js';
import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';
import { Icon, ToastProvider, Wordmark } from './components/ui';
import { LanguagePicker } from './components/LanguagePicker';
import { ProfileProvider } from './lib/profile';
import { PremiumProvider } from './lib/premium';
import { configError, supabase } from './lib/supabase';
import { Admin } from './pages/Admin';
import { t } from './lib/i18n';

const APP_URL = import.meta.env.BASE_URL;

try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
} catch {
  /* ignore */
}

function AdminSignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMsg(t('Wrong email or password.'));
  }

  return (
    <div className="login">
      <div className="login-card">
        <Wordmark />
        <h1>{t('Admin')}</h1>
        <p className="muted small">
          {t('A separate sign-in from the app, so you can stay signed in here while testing the app with another account in a different tab.')}
        </p>
        <form onSubmit={(e) => void submit(e)}>
          <input type="email" autoComplete="username" placeholder={t('Email')} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" autoComplete="current-password" placeholder={t('Password')} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="btn primary wide" disabled={busy}>
            {busy ? t('Signing in…') : t('Sign in')}
          </button>
          {msg && <p className="error-text small" role="alert">{msg}</p>}
        </form>
        <p className="login-foot">
          <a className="link-btn" href={APP_URL}>{t('Back to the app')}</a>
        </p>
        <LanguagePicker compact />
      </div>
    </div>
  );
}

function AdminShell({ session }: { session: Session }) {
  return (
    <div className="admin-page">
      <header className="admin-top">
        <div className="admin-top-inner">
          <a className="brand-link" href={`${APP_URL}welcome/`} title={t('Kasa website')}>
            <Wordmark />
          </a>
          <span className="pill">{t('Admin')}</span>
          <span className="admin-who muted small">{session.user.email}</span>
          <a className="btn small ghost" href={APP_URL} target="kasa-app">
            <Icon name="home" size={16} /> {t('Open the app')}
          </a>
          <button type="button" className="btn small ghost" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>
            <Icon name="logout" size={16} /> {t('Sign out')}
          </button>
        </div>
      </header>
      <main className="admin-main">
        <Admin />
      </main>
    </div>
  );
}

function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (configError) return <div className="login"><div className="login-card"><p className="error-text">{configError}</p></div></div>;
  if (session === undefined) return <div className="splash" aria-label={t('Loading')} />;
  if (!session) return <AdminSignIn />;
  return (
    <ToastProvider>
      <ProfileProvider key={session.user.id} userId={session.user.id}>
        <PremiumProvider>
          <AdminShell session={session} />
        </PremiumProvider>
      </ProfileProvider>
    </ToastProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
);
