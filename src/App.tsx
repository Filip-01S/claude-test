import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { EntrySheet, type EntryTarget } from './components/EntrySheet';
import { Icon, ToastProvider } from './components/ui';
import { DataProvider, useData } from './lib/data';
import { MonthsProvider } from './lib/months';
import { TargetsProvider } from './lib/targets';
import { configError, supabase } from './lib/supabase';
import { Bills } from './pages/Bills';
import { Dashboard } from './pages/Dashboard';
import { Savings } from './pages/Savings';
import { Login } from './pages/Login';
import { Privacy } from './pages/Privacy';
import { StorageNotice } from './components/StorageNotice';
import { Months } from './pages/Months';
import { Settings, type Theme } from './pages/Settings';
import { Transactions } from './pages/Transactions';

type Tab = 'home' | 'months' | 'spending' | 'income' | 'bills' | 'goals' | 'settings';

const TABS: { id: Exclude<Tab, 'settings'>; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'months', label: 'Months', icon: 'chart' },
  { id: 'spending', label: 'Spending', icon: 'spend' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'bills', label: 'Bills', icon: 'bills' },
  { id: 'goals', label: 'Savings', icon: 'goals' },
];

const TITLES: Record<Tab, string> = {
  home: 'Overview',
  months: 'Monthly analytics',
  spending: 'Spending',
  income: 'Income',
  bills: 'Bills & recurring',
  goals: 'Savings',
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

  // Privacy page: an overlay reachable from anywhere (including the login screen) via #privacy.
  const [privacy, setPrivacy] = useState(() => location.hash === '#privacy');
  const [returnHash, setReturnHash] = useState('');
  useEffect(() => {
    const onHash = () => location.hash === '#privacy' && setPrivacy(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const openPrivacy = () => {
    setReturnHash(location.hash === '#privacy' ? '' : location.hash);
    setPrivacy(true);
    history.pushState(null, '', '#privacy');
  };
  const closePrivacy = () => {
    setPrivacy(false);
    history.replaceState(null, '', returnHash || location.pathname);
  };
  const legal = (low: boolean) => (
    <>
      {privacy && <Privacy onBack={closePrivacy} />}
      {!privacy && <StorageNotice onPrivacy={openPrivacy} low={low} />}
    </>
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (configError) return <div className="login"><div className="login-card"><h1>Setup needed</h1><p className="error-text">{configError}</p></div></div>;
  if (session === undefined) return <div className="splash" aria-label="Loading" />;
  if (!session)
    return (
      <>
        <Login onPrivacy={openPrivacy} />
        {legal(true)}
      </>
    );

  return (
    <ToastProvider>
      {/* key: wipe all in-memory data if the user changes */}
      <DataProvider key={session.user.id}>
        <MonthsProvider userMeta={session.user.user_metadata}>
          <TargetsProvider userMeta={session.user.user_metadata}>
            <Shell email={session.user.email ?? ''} theme={theme} setTheme={setTheme} onPrivacy={openPrivacy} />
            {legal(false)}
          </TargetsProvider>
        </MonthsProvider>
      </DataProvider>
    </ToastProvider>
  );
}

function Shell({ email, theme, setTheme, onPrivacy }: { email: string; theme: Theme; setTheme: (t: Theme) => void; onPrivacy: () => void }) {
  const { loading, error, reload } = useData();
  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab;
    return h in TITLES ? h : 'home';
  });
  const [entry, setEntry] = useState<EntryTarget | null>(null);
  const primer = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.hash === '#privacy') return;
    history.replaceState(null, '', tab === 'home' ? location.pathname : `#${tab}`);
    window.scrollTo(0, 0);
  }, [tab]);

  function openQuickAdd() {
    // iOS only shows the keyboard if focus happens inside the tap handler.
    // Focus a hidden input now; the sheet then moves focus to the amount field.
    primer.current?.focus();
    setEntry({ kind: tab === 'income' ? 'income' : 'expense' });
  }

  const ready = !loading && !error;

  return (
    <div className={`app${tab === 'home' || tab === 'months' || tab === 'settings' || tab === 'goals' ? ' wide' : ''}`}>
      <input ref={primer} className="kb-primer" inputMode="decimal" aria-hidden="true" tabIndex={-1} />

      <aside className="sidebar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={32} height={32} />
          Pocket Ledger
        </div>
        {ready && (
          <button type="button" className="btn gradient side-add" onClick={openQuickAdd}>
            <Icon name="plus" size={18} /> Add entry
          </button>
        )}
        <nav className="side-nav">
          {[...TABS, { id: 'settings' as const, label: 'Settings', icon: 'settings' }].map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} size={20} />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="email">{email}</div>
        </div>
      </aside>

      <div className="content">
      <header className="topbar">
        <div className="topbar-inner">
          <h1>{TITLES[tab]}</h1>
          <button
            type="button"
            className={`icon-btn settings-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')}
            aria-label="Settings"
          >
            <Icon name="settings" />
          </button>
        </div>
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
            {tab === 'home' && (
              <Dashboard onOpenBills={() => setTab('bills')} onOpenSpending={() => setTab('spending')} onOpenMonths={() => setTab('months')} onOpenSavings={() => setTab('goals')} />
            )}
            {tab === 'months' && <Months />}
            {tab === 'spending' && <Transactions kind="expense" onEdit={setEntry} />}
            {tab === 'income' && <Transactions kind="income" onEdit={setEntry} />}
            {tab === 'bills' && <Bills />}
            {tab === 'goals' && <Savings />}
            {tab === 'settings' && <Settings email={email} theme={theme} setTheme={setTheme} onPrivacy={onPrivacy} />}
          </>
        )}
      </main>
      </div>

      {ready && (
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
