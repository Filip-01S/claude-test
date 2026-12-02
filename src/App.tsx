import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { EntrySheet, type EntryTarget } from './components/EntrySheet';
import { Icon, ToastProvider } from './components/ui';
import { DataProvider, useData } from './lib/data';
import { configError, supabase } from './lib/supabase';
import { Bills } from './pages/Bills';
import { Dashboard } from './pages/Dashboard';
import { Goals } from './pages/Goals';
import { Login } from './pages/Login';
import { Settings, type Theme } from './pages/Settings';
import { Transactions } from './pages/Transactions';

type Tab = 'home' | 'spending' | 'income' | 'bills' | 'goals' | 'settings';

const TABS: { id: Exclude<Tab, 'settings'>; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'spending', label: 'Spending', icon: 'spend' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'bills', label: 'Bills', icon: 'bills' },
  { id: 'goals', label: 'Goals', icon: 'goals' },
];

const TITLES: Record<Tab, string> = {
  home: 'Overview',
  spending: 'Spending',
  income: 'Income',
  bills: 'Bills & recurring',
  goals: 'Savings goals',
  settings: 'Settings',
};

function readTheme(): Theme {
  try {
    const t = localStorage.getItem('theme');
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [theme, setThemeState] = useState<Theme>(readTheme);

  useEffect(() => {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    try {
      if (t === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', t);
    } catch {
      /* private mode */
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (configError) return <div className="login"><div className="login-card"><h1>Setup needed</h1><p className="error-text">{configError}</p></div></div>;
  if (session === undefined) return <div className="splash" aria-label="Loading" />;
  if (!session) return <Login />;

  return (
    <ToastProvider>
      {/* key: wipe all in-memory data if the user changes */}
      <DataProvider key={session.user.id}>
        <Shell email={session.user.email ?? ''} theme={theme} setTheme={setTheme} />
      </DataProvider>
    </ToastProvider>
  );
}

function Shell({ email, theme, setTheme }: { email: string; theme: Theme; setTheme: (t: Theme) => void }) {
  const { loading, error, reload } = useData();
  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab;
    return h in TITLES ? h : 'home';
  });
  const [entry, setEntry] = useState<EntryTarget | null>(null);
  const primer = useRef<HTMLInputElement>(null);

  useEffect(() => {
    history.replaceState(null, '', tab === 'home' ? location.pathname : `#${tab}`);
    window.scrollTo(0, 0);
  }, [tab]);

  function openQuickAdd() {
    // iOS only shows the keyboard if focus happens inside the tap handler.
    // Focus a hidden input now; the sheet then moves focus to the amount field.
    primer.current?.focus();
    setEntry({ kind: tab === 'income' ? 'income' : 'expense' });
  }

  return (
    <div className="app">
      <input ref={primer} className="kb-primer" inputMode="decimal" aria-hidden="true" tabIndex={-1} />
      <header className="topbar">
        <h1>{TITLES[tab]}</h1>
        <button
          type="button"
          className={`icon-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')}
          aria-label="Settings"
        >
          <Icon name="settings" />
        </button>
      </header>

      <main>
        {loading ? (
          <div className="page"><div className="skeleton" /><div className="skeleton" /><div className="skeleton short" /></div>
        ) : error ? (
          <div className="page">
            <div className="card">
              <h3>Couldn't load your data</h3>
              <p className="error-text small">{error}</p>
              <p className="muted small">If this is a fresh setup, make sure you've run supabase/schema.sql in the Supabase SQL editor.</p>
              <button type="button" className="btn primary" onClick={() => void reload()}>Try again</button>
            </div>
          </div>
        ) : (
          <>
            {tab === 'home' && <Dashboard onOpenBills={() => setTab('bills')} />}
            {tab === 'spending' && <Transactions kind="expense" onEdit={setEntry} />}
            {tab === 'income' && <Transactions kind="income" onEdit={setEntry} />}
            {tab === 'bills' && <Bills />}
            {tab === 'goals' && <Goals />}
            {tab === 'settings' && <Settings email={email} theme={theme} setTheme={setTheme} />}
          </>
        )}
      </main>

      {!loading && !error && (
        <button type="button" className="fab" onClick={openQuickAdd} aria-label="Add spending or income">
          <Icon name="plus" size={28} />
        </button>
      )}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {entry && <EntrySheet target={entry} onClose={() => setEntry(null)} />}
    </div>
  );
}
