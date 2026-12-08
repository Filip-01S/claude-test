import type { Session } from '@supabase/supabase-js';
import { Unsubscribe, unsubscribeToken } from './components/Newsletter';
import { useEffect, useRef, useState } from 'react';
import { EntrySheet, type EntryTarget } from './components/EntrySheet';
import { Icon, ToastProvider, rememberOpener, Wordmark } from './components/ui';
import { DataProvider, useData } from './lib/data';
import { MonthsProvider } from './lib/months';
import { TargetsProvider } from './lib/targets';
import { MetaProvider } from './lib/meta';
import { AppLock } from './components/AppLock';
import { makeCategoriser, normaliseRules } from './lib/bankImport';
import { useMeta } from './lib/meta';
import { useAutoLog } from './lib/autoLog';
import { useReminderSync } from './lib/push';
import { Onboarding, useNeedsOnboarding } from './components/Onboarding';
import { money, parseAmount, today } from './lib/format';
import { useToast } from './components/ui';
import { configError, supabase } from './lib/supabase';
import { Bills } from './pages/Bills';
import { Dashboard } from './pages/Dashboard';
import { Savings } from './pages/Savings';
import { Login } from './pages/Login';
import { Privacy } from './pages/Privacy';
import { Terms } from './pages/Terms';
import { Install, isStandalone } from './pages/Install';
import { Admin, usePendingCount } from './pages/Admin';
import { AccessGate } from './pages/AccessGate';
import { ProfileProvider, useProfile } from './lib/profile';
import { PremiumProvider, PremiumChip, PreviewBanner } from './lib/premium';
import { InvoicesProvider } from './lib/invoices';
import { IousProvider } from './lib/ious';
import { E2EGate } from './components/Encryption';
import { SpendingPage } from './pages/SpendingPage';
import { IncomePage } from './pages/IncomePage';
import { StorageNotice } from './components/StorageNotice';
import { Months } from './pages/Months';
import { Settings, type Theme } from './pages/Settings';
import { lang, t, tp } from './lib/i18n';
import { canonicalName } from './lib/defaults';
import { AccentSync } from './components/AccentPicker';
import { ClaimReferral, GiftThanks } from './components/Growth';
import { AnnouncementBanner } from './components/Announcement';
import { RecoveryScreen } from './components/Password';

type Tab = 'home' | 'months' | 'spending' | 'income' | 'bills' | 'goals' | 'settings' | 'admin';

const TABS: { id: Exclude<Tab, 'settings'>; label: string; icon: string }[] = [
  { id: 'home', label: t('Home'), icon: 'home' },
  { id: 'months', label: t('Months'), icon: 'chart' },
  { id: 'spending', label: t('Spending'), icon: 'spend' },
  { id: 'income', label: t('Income'), icon: 'income' },
  { id: 'bills', label: t('Bills'), icon: 'bills' },
  { id: 'goals', label: t('Savings'), icon: 'goals' },
];

const TITLES: Record<Tab, string> = {
  home: t('Overview'),
  months: t('Monthly analytics'),
  spending: t('Spending'),
  income: t('Income'),
  bills: t('Bills & recurring'),
  goals: t('Savings'),
  settings: t('Settings'),
  admin: t('Admin'),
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
  const [recovery, setRecovery] = useState(false);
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
    }
  };

  type LegalPage = 'privacy' | 'terms' | 'install';
  const hashPage = (): LegalPage | null =>
    location.hash === '#privacy' ? 'privacy' : location.hash === '#terms' ? 'terms' : location.hash === '#install' && !isStandalone() ? 'install' : null;
  if (location.hash === '#install' && isStandalone()) history.replaceState(null, '', location.pathname);
  const [legalPage, setLegalPage] = useState<LegalPage | null>(hashPage);
  const [returnHash, setReturnHash] = useState('');
  const [unsub, setUnsub] = useState(unsubscribeToken);
  useEffect(() => {
    const onHash = () => {
      const p = hashPage();
      if (p) setLegalPage(p);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const openLegal = (p: LegalPage) => {
    if (!legalPage) setReturnHash(hashPage() ? '' : location.hash);
    setLegalPage(p);
    history.pushState(null, '', `#${p}`);
    window.scrollTo(0, 0);
  };
  const openPrivacy = () => openLegal('privacy');
  const openTerms = () => openLegal('terms');
  const openInstall = () => openLegal('install');
  const closeLegal = () => {
    setLegalPage(null);
    history.replaceState(null, '', returnHash || location.pathname);
  };
  const legal = (low: boolean) => (
    <>
      {legalPage === 'privacy' && <Privacy onBack={closeLegal} onTerms={openTerms} />}
      {legalPage === 'terms' && <Terms onBack={closeLegal} onPrivacy={openPrivacy} />}
      {legalPage === 'install' && <Install onDone={closeLegal} />}
      {!legalPage && <StorageNotice onPrivacy={openPrivacy} low={low} />}
    </>
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Remember the app language on the account, so sign-in emails can be sent in it.
  const userId = session?.user.id;
  const savedLang = session?.user.user_metadata?.lang;
  useEffect(() => {
    if (userId && savedLang !== lang()) void supabase.auth.updateUser({ data: { lang: lang() } }).then(() => undefined, () => undefined);
  }, [userId, savedLang]);

  if (unsub && !configError)
    return (
      <Unsubscribe
        token={unsub}
        onDone={() => {
          history.replaceState(null, '', location.pathname);
          setUnsub(null);
        }}
      />
    );
  if (configError) return <div className="login"><div className="login-card"><h1>{t("Setup needed")}</h1><p className="error-text">{configError}</p></div></div>;
  if (session === undefined) return <div className="splash" aria-label={t("Loading")} />;
  if (!session)
    return (
      <>
        <Login onPrivacy={openPrivacy} onTerms={openTerms} onInstall={openInstall} />
        {legal(true)}
      </>
    );

  if (recovery) return <RecoveryScreen email={session.user.email ?? ''} onDone={() => setRecovery(false)} />;

  return (
    <ToastProvider>
      <ProfileProvider key={`p-${session.user.id}`} userId={session.user.id}>
      <AccessGate email={session.user.email ?? ''} onTerms={openTerms} onPrivacy={openPrivacy}>
      <E2EGate userId={session.user.id} metaConfig={session.user.user_metadata?.e2e}>
      <PremiumProvider>
      <DataProvider key={session.user.id}>
      <InvoicesProvider>
      <IousProvider>
        <MonthsProvider userMeta={session.user.user_metadata}>
          <TargetsProvider userMeta={session.user.user_metadata}>
            <MetaProvider userMeta={session.user.user_metadata}>
              <AppLock>
                <Shell email={session.user.email ?? ''} theme={theme} setTheme={setTheme} onPrivacy={openPrivacy} onTerms={openTerms} />
              </AppLock>
            </MetaProvider>
          </TargetsProvider>
        </MonthsProvider>
      </IousProvider>
      </InvoicesProvider>
      </DataProvider>
      </PremiumProvider>
      </E2EGate>
      </AccessGate>
      {legal(false)}
      </ProfileProvider>
    </ToastProvider>
  );
}

function Shell({ email, theme, setTheme, onPrivacy, onTerms }: { email: string; theme: Theme; setTheme: (t: Theme) => void; onPrivacy: () => void; onTerms: () => void }) {
  const { loading, error, reload, pendingCount } = useData();
  const { profile } = useProfile();
  const isAdmin = !!profile?.is_admin;
  const waiting = usePendingCount(isAdmin);
  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab;
    return h in TITLES ? h : 'home';
  });
  const [entry, setEntry] = useState<EntryTarget | null>(null);
  const primer = useRef<HTMLInputElement>(null);
  const { categories, income_sources, expenses, insert } = useData();
  const toast = useToast();
  const [rules] = useMeta('category_rules', normaliseRules);
  useAutoLog();
  useReminderSync();
  const needsOnboarding = useNeedsOnboarding();
  const [onboarding, setOnboarding] = useState<boolean | null>(null);
  useEffect(() => {
    if (!loading && !error && onboarding === null) setOnboarding(needsOnboarding);
  }, [loading, error, needsOnboarding, onboarding]);

  useEffect(() => {
    if (loading || error) return;
    const handle = () => {
      const m = location.hash.match(/^#add\?(.*)$/);
      if (!m) return;
      const q = new URLSearchParams(m[1]);
      history.replaceState(null, '', location.pathname + (tab === 'home' ? '' : `#${tab}`));
      const kind = /^(in|income)$/i.test(q.get('type') ?? '') ? 'income' : 'expense';
      const amount = parseAmount(q.get('amount') ?? '');
      const note = (q.get('note') ?? '').trim().slice(0, 500);
      const want = (q.get('category') ?? q.get('source') ?? '').trim().toLowerCase();
      let refId: string | null = null;
      if (kind === 'expense') {
        refId = categories.find((c) => c.name.toLowerCase() === want || canonicalName(c.name) === want)?.id ?? null;
        if (!refId && note) {
          const guess = makeCategoriser(categories, expenses, rules)({ key: '', date: today(), description: note, raw: note, type: '', amount: amount || 0, direction: 'out' });
          refId = guess;
        }
      } else refId = income_sources.find((s) => s.name.toLowerCase() === want || canonicalName(s.name) === want)?.id ?? null;
      if (q.get('save') === '1' && amount > 0) {
        void insert(kind === 'expense' ? 'expenses' : 'income', kind === 'expense' ? { amount, note: note || null, date: today(), category_id: refId } : { amount, note: note || null, date: today(), source_id: refId })
          .then(() => {
            const name = kind === 'expense' ? categories.find((c) => c.id === refId)?.name : income_sources.find((s) => s.id === refId)?.name;
            toast({ text: t("Logged {0}{1}{2}", [money(amount), note ? ` · ${note}` : '', name ? ` · ${name}` : '']) });
          })
          .catch((e) => toast({ text: String(e?.message ?? e), error: true }));
      } else {
        setEntry({ kind, prefill: { amount: amount > 0 ? amount.toFixed(2) : '', note, refId } });
      }
    };
    handle();
    window.addEventListener('hashchange', handle);
    return () => window.removeEventListener('hashchange', handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error]);

  useEffect(() => {
    if (location.hash === '#privacy' || location.hash === '#terms' || location.hash === '#install') return;
    history.replaceState(null, '', tab === 'home' ? location.pathname : `#${tab}`);
    window.scrollTo(0, 0);
  }, [tab]);

  function openQuickAdd() {
    rememberOpener(document.activeElement);
    primer.current?.focus();
    setEntry({ kind: tab === 'income' ? 'income' : 'expense' });
  }

  const ready = !loading && !error;

  return (
    <div className={`app${tab === 'home' || tab === 'months' || tab === 'settings' || tab === 'goals' ? ' wide' : ''}`}>
      <input ref={primer} className="kb-primer" inputMode="decimal" aria-hidden="true" tabIndex={-1} />

      <aside className="sidebar">
        <a className="brand" href={`${import.meta.env.BASE_URL}welcome/`} title={t('Kasa Finance website')}>
          <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={32} height={32} />
          <Wordmark />
        </a>
        {ready && (
          <button type="button" className="btn gradient side-add" onClick={openQuickAdd}>
            <Icon name="plus" size={18} />{' '}{t("Add entry")}
          </button>
        )}
        <nav className="side-nav">
          {[...TABS, { id: 'settings' as const, label: t("Settings"), icon: 'settings' }, ...(isAdmin ? [{ id: 'admin' as const, label: t("Admin"), icon: 'lock' }] : [])].map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} size={20} />
              {t.label}
              {t.id === 'admin' && waiting > 0 && <span className="nav-badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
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
          <PremiumChip />
          <button
            type="button"
            className={`icon-btn settings-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')}
            aria-label={t("Settings")}
          >
            <Icon name="settings" />
          </button>
        </div>
      </header>

      <main>
        <PreviewBanner />
        <AnnouncementBanner />
        <ClaimReferral />
        <GiftThanks />
        <AccentSync />
        {pendingCount > 0 && (
          <div className="page">
            <div className="offline-banner" role="status">
              {tp(pendingCount, "{n} entry saved on this device – will sync when you're back online", "{n} entries saved on this device – will sync when you're back online")}
            </div>
          </div>
        )}
        {loading ? (
          <div className="page"><div className="skeleton" /><div className="skeleton" /><div className="skeleton short" /></div>
        ) : error ? (
          <div className="page">
            <div className="card">
              <h3>{t("Couldn't load your data")}</h3>
              <p className="error-text small">{error}</p>
              <p className="muted small">{t("If this is a fresh setup, make sure you've run supabase/schema.sql in the Supabase SQL editor.")}</p>
              <button type="button" className="btn primary" onClick={() => void reload()}>{t("Try again")}</button>
            </div>
          </div>
        ) : (
          <>
            {tab === 'home' && (
              <Dashboard
                onOpenBills={() => setTab('bills')}
                onOpenSpending={() => setTab('spending')}
                onOpenSavings={() => setTab('goals')}
                onOpenSettings={() => setTab('settings')}
                onOpenYear={() => {
                  try {
                    sessionStorage.setItem('months-view', 'year');
                  } catch {
                  }
                  setTab('months');
                }}
                onOpenInvoices={() => {
                  try {
                    sessionStorage.setItem('income-view', 'invoices');
                  } catch {
                  }
                  setTab('income');
                }}
              />
            )}
            {tab === 'months' && <Months />}
            {tab === 'spending' && <SpendingPage onEdit={setEntry} />}
            {tab === 'income' && <IncomePage onEdit={setEntry} />}
            {tab === 'bills' && <Bills />}
            {tab === 'goals' && <Savings />}
            {tab === 'settings' && (
              <>
                {isAdmin && (
                  <div className="page admin-entry">
                    <button type="button" className="card admin-card" onClick={() => setTab('admin')}>
                      <span className="payday-icon" aria-hidden="true"><Icon name="lock" size={19} /></span>
                      <span className="row-main">
                        <span className="row-title">{t("Admin")}</span>
                        <span className="row-sub">{waiting ? t("{0} waiting – accounts or messages", [waiting]) : t("Accounts, messages and access")}</span>
                      </span>
                      {waiting > 0 && <span className="nav-badge">{waiting}</span>}
                    </button>
                  </div>
                )}
                <Settings email={email} theme={theme} setTheme={setTheme} onPrivacy={onPrivacy} onTerms={onTerms} />
              </>
            )}
            {tab === 'admin' && isAdmin && <Admin />}
          </>
        )}
      </main>
      </div>

      {ready && (
        <button type="button" className="fab" onClick={openQuickAdd} aria-label={t("Add spending or income")}>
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
      {ready && onboarding && <Onboarding onDone={() => setOnboarding(false)} />}
    </div>
  );
}
