import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { useProfile } from './profile';
import { lang, t } from './i18n';
import { Icon, Sheet } from '../components/ui';

/** Features that can be made Premium. The admin picks which ones actually are. */
export const PREMIUM_FEATURES = [
  { id: 'forecast', label: () => t('Cash-flow forecast'), pitch: () => t('See your balance for the next 3 months and get warned before you go overdrawn.') },
  { id: 'debt', label: () => t('Debt payoff planner'), pitch: () => t('The fastest, cheapest way to clear credit cards and loans, with a debt-free date.') },
  { id: 'bills_pot', label: () => t('Yearly bills pot'), pitch: () => t('Spread once-a-year bills over the year so they’re never a shock.') },
  { id: 'price_rises', label: () => t('Price-rise alerts'), pitch: () => t('Know when a subscription quietly costs more.') },
  { id: 'year_review', label: () => t('Year in review'), pitch: () => t('Your whole year at a glance: best month, biggest buys, top categories.') },
  { id: 'import', label: () => t('Bank statement import'), pitch: () => t('Bring in months of transactions from a PDF or CSV in seconds.') },
  { id: 'notifications', label: () => t('Notifications'), pitch: () => t('Reminders on your phone for bills, payday and budgets.') },
  { id: 'auto_entries', label: () => t('Automatic entries'), pitch: () => t('Direct debits and pay logged for you on the day.') },
  { id: 'invoices', label: () => t('Invoices'), pitch: () => t('Create invoices, send them as PDFs and track who has paid.') },
] as const;
export type FeatureId = (typeof PREMIUM_FEATURES)[number]['id'];

export interface AppSettings {
  paywall_enabled: boolean;
  admin_bypass: boolean;
  premium_features: string[];
  price_label: string;
  payment_link: string | null;
  portal_link: string | null;
}

interface Ctx {
  /** null until loaded or when migration 005 hasn't been run (then nothing is locked). */
  settings: AppSettings | null;
  /** Settings have been fetched (or found missing). */
  ready: boolean;
  isPremium: boolean;
  locked: (f: FeatureId) => boolean;
  openUpgrade: (f?: FeatureId) => void;
  reload: () => Promise<void>;
}
const PremiumCtx = createContext<Ctx | null>(null);

export function premiumActive(p: ReturnType<typeof useProfile>['profile'], s: AppSettings | null): boolean {
  if (!p) return false;
  if (p.premium_source === 'lifetime') return true;
  if (p.premium_until && Date.parse(p.premium_until) > Date.now()) return true;
  return !!(p.is_admin && s?.admin_bypass);
}

export function PremiumProvider({ children }: { children: ReactNode }) {
  const { profile, refresh } = useProfile();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [ready, setReady] = useState(false);
  const [upgrade, setUpgrade] = useState<FeatureId | 'any' | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [thanks, setThanks] = useState(() => location.hash === '#premium-thanks');

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
    setSettings(error || !data ? null : (data as AppSettings));
    setReady(true);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  // Back from Stripe: the webhook may take a few seconds – keep checking.
  useEffect(() => {
    if (!thanks || location.hash !== '#premium-thanks') return;
    history.replaceState(null, '', location.pathname);
    let n = 0;
    const id = setInterval(() => {
      void refresh();
      if (++n > 10) clearInterval(id);
    }, 3000);
    return () => clearInterval(id);
  }, [refresh]);

  const isPremium = premiumActive(profile, settings);

  // Once Premium arrives after paying, say thanks and show what's unlocked.
  useEffect(() => {
    if (thanks && isPremium) {
      setThanks(false);
      setCelebrate(true);
    }
  }, [thanks, isPremium]);

  // Now and then (from the third time Kasa is opened, then at most once a week),
  // remind free users what Premium adds. Never while something else is happening.
  const selling = !!settings?.paywall_enabled && settings.premium_features.length > 0 && !isPremium && !!profile;
  useEffect(() => {
    if (!selling || thanks || location.hash) return;
    try {
      const opens = Number(localStorage.getItem('premium-opens') ?? 0) + 1;
      localStorage.setItem('premium-opens', String(opens));
      const last = Number(localStorage.getItem('premium-nudge-at') ?? 0);
      if (opens < 3 || Date.now() - last < 7 * 864e5) return;
      const id = setTimeout(() => {
        localStorage.setItem('premium-nudge-at', String(Date.now()));
        setUpgrade((u) => u ?? 'any');
      }, 4000);
      return () => clearTimeout(id);
    } catch {
      /* private mode – no reminders */
    }
  }, [selling, thanks]);

  const value = useMemo<Ctx>(
    () => ({
      settings,
      ready,
      isPremium,
      locked: (f) => !!settings?.paywall_enabled && settings.premium_features.includes(f) && !isPremium,
      openUpgrade: (f) => setUpgrade(f ?? 'any'),
      reload,
    }),
    [settings, ready, isPremium, reload],
  );
  return (
    <PremiumCtx.Provider value={value}>
      {children}
      {upgrade && settings && <UpgradeSheet settings={settings} feature={upgrade} onClose={() => setUpgrade(null)} />}
      {celebrate && settings && <WelcomeSheet settings={settings} onClose={() => setCelebrate(false)} />}
    </PremiumCtx.Provider>
  );
}

export function usePremium(): Ctx {
  return useContext(PremiumCtx) ?? { settings: null, ready: true, isPremium: false, locked: () => false, openUpgrade: () => {}, reload: async () => {} };
}

/**
 * Opens a Stripe page for the signed-in user via the stripe-billing function:
 * 'checkout' to subscribe, 'portal' to manage. Returns an error code, or navigates away.
 */
// The function's address in Supabase: stripe-billing, unless it was deployed under another name.
const BILLING_FUNCTION = (import.meta.env?.VITE_BILLING_FUNCTION as string | undefined)?.trim() || 'stripe-billing';

async function openStripe(action: 'checkout' | 'portal'): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke(BILLING_FUNCTION, { body: { action, lang: lang() } });
    if (!error && data?.url) {
      location.href = data.url as string;
      return null;
    }
    // The function answers with { error: code } – e.g. already_subscribed.
    const ctx = (error as { context?: Response } | null)?.context;
    const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    return (body?.error as string) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** A small "Premium" lock shown next to a feature's button or tab while it's locked. */
export function LockBadge({ feature }: { feature: FeatureId }) {
  const { locked } = usePremium();
  if (!locked(feature)) return null;
  return (
    <span className="lock-badge" title={t('Premium')}>
      <Icon name="lock" size={11} />
      <span>{t('Premium')}</span>
    </span>
  );
}

/** Top-bar button for free users while Premium is on sale. */
export function PremiumChip() {
  const { settings, isPremium, openUpgrade } = usePremium();
  const { profile } = useProfile();
  if (!settings?.paywall_enabled || !settings.premium_features.length || isPremium || !profile) return null;
  return (
    <button type="button" className="premium-chip" onClick={() => openUpgrade()}>
      <Icon name="star" size={15} />
      <span>{t('Go Premium')}</span>
    </button>
  );
}

/** Shown in place of a Premium feature for people without Premium. */
export function PremiumTeaser({ feature, compact = false }: { feature: FeatureId; compact?: boolean }) {
  const { openUpgrade, settings } = usePremium();
  const f = PREMIUM_FEATURES.find((x) => x.id === feature)!;
  return (
    <section className={`card premium-teaser${compact ? ' compact' : ''}`}>
      <div className="teaser-preview" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i />
        <span className="teaser-lock"><Icon name="lock" size={18} /></span>
      </div>
      <span className="premium-badge"><Icon name="lock" size={14} /> {t('Premium')}</span>
      <h3>{f.label()}</h3>
      <p className="muted small">{f.pitch()}</p>
      <button type="button" className="btn primary small" onClick={() => openUpgrade(feature)}>
        {t('Unlock with Premium · {0}', [settings?.price_label ?? '£2.99/month'])}
      </button>
    </section>
  );
}

function UpgradeSheet({ settings, feature, onClose }: { settings: AppSettings; feature: FeatureId | 'any'; onClose: () => void }) {
  const { profile } = useProfile();
  const [agree, setAgree] = useState(false);
  const features = PREMIUM_FEATURES.filter((f) => settings.premium_features.includes(f.id));
  const first = feature === 'any' ? null : PREMIUM_FEATURES.find((f) => f.id === feature);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pay() {
    if (!profile || busy) return;
    setBusy(true);
    setErr('');
    const code = await openStripe('checkout');
    if (code === null) return; // on the way to Stripe
    setBusy(false);
    if (code === 'already_subscribed') return setErr(t('You already have a Premium subscription. Manage it in Settings → Premium.'));
    if (settings.payment_link) {
      // Older setup: a Stripe Payment Link set in Admin → Premium.
      const u = new URL(settings.payment_link);
      // Lets the webhook know whose account to upgrade.
      u.searchParams.set('client_reference_id', profile.id);
      if (profile.email) u.searchParams.set('prefilled_email', profile.email);
      u.searchParams.set('locale', lang() === 'pl' ? 'pl' : 'en-GB');
      location.href = u.toString();
      return;
    }
    setErr(code === 'not_configured' || code === 'unavailable' ? t('Premium isn’t on sale just yet – check back soon.') : t('Couldn’t open the payment page. Please try again.'));
  }

  return (
    <Sheet title={t('Kasa Premium')} onClose={onClose}>
      <div className="stack upgrade">
        <div className="upgrade-hero">
          <span className="upgrade-star"><Icon name="star" size={26} /></span>
          <strong>{first ? t('{0} is part of Premium.', [first.label()]) : t('Get more out of Kasa')}</strong>
        </div>
        <div className="upgrade-price">
          <strong>{settings.price_label}</strong>
          <span className="muted small">{t('Cancel any time')}</span>
        </div>
        <ul className="upgrade-list">
          {features.map((f) => (
            <li key={f.id}>
              <Icon name="check" size={16} />
              <span>
                <strong>{f.label()}</strong> – {f.pitch()}
              </span>
            </li>
          ))}
        </ul>
        <p className="muted small" style={{ margin: 0 }}>
          {t('Everything else in Kasa stays free. Payment is handled securely by Stripe – Kasa never sees your card. The subscription renews monthly until you cancel; cancel any time from Settings → Premium and keep Premium until the end of the month you’ve paid for. Prices include any VAT.')}
        </p>
        <label className="check-row">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{t('I want Premium to start straight away. I understand I can cancel within 14 days for a refund of the part I haven’t used, and I agree to the terms of use.')}</span>
        </label>
        <button type="button" className="btn primary wide" disabled={!agree || busy} onClick={pay}>
          {busy ? t('Opening secure payment…') : t('Continue to secure payment')}
        </button>
        {err && <p className="warn-text small" role="alert" style={{ margin: 0 }}>{err}</p>}
        <button type="button" className="btn ghost wide" onClick={onClose}>
          {t('Not now')}
        </button>
      </div>
    </Sheet>
  );
}

/** After paying: thanks, and what's now unlocked. */
function WelcomeSheet({ settings, onClose }: { settings: AppSettings; onClose: () => void }) {
  const features = PREMIUM_FEATURES.filter((f) => settings.premium_features.includes(f.id));
  return (
    <Sheet title={t('Welcome to Premium')} onClose={onClose}>
      <div className="stack upgrade">
        <div className="upgrade-hero">
          <span className="upgrade-star celebrate"><Icon name="star" size={30} /></span>
          <strong>{t('Thank you for supporting Kasa!')}</strong>
          <span className="muted small">{t('Everything below is now unlocked.')}</span>
        </div>
        <ul className="upgrade-list">
          {features.map((f) => (
            <li key={f.id}>
              <Icon name="check" size={16} />
              <span><strong>{f.label()}</strong> – {f.pitch()}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn primary wide" onClick={onClose}>
          {t('Start exploring')}
        </button>
      </div>
    </Sheet>
  );
}

/** Settings card: your Premium status, upgrade, or manage the subscription. */
export function PremiumCard() {
  const { profile } = useProfile();
  const { settings, isPremium, openUpgrade } = usePremium();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!settings || !profile) return null;

  async function manage() {
    setBusy(true);
    setErr('');
    const code = await openStripe('portal');
    if (code === null) return;
    setBusy(false);
    // Older setup: the portal's email sign-in link from Admin → Premium.
    if (settings?.portal_link) return void window.open(settings.portal_link, '_blank', 'noreferrer');
    setErr(t('Couldn’t open the subscription page. Please try again.'));
  }

  if (!settings.paywall_enabled && profile.is_admin)
    return (
      <section className="card premium-card">
        <div className="card-head">
          <h3>{t('Kasa Premium')}</h3>
          <span className="pill">{t('Off')}</span>
        </div>
        <p className="muted small">{t('The paywall is off, so nobody sees Premium or locked features. Turn it on in Admin → Premium.')}</p>
      </section>
    );
  if (!isPremium && !settings.paywall_enabled) return null;
  const until = profile.premium_until ? new Date(profile.premium_until).toLocaleDateString(lang() === 'pl' ? 'pl-PL' : 'en-GB') : '';
  const status =
    profile.premium_source === 'lifetime'
      ? t('Premium for life')
      : profile.premium_until && Date.parse(profile.premium_until) > Date.now()
        ? profile.premium_source === 'stripe'
          ? profile.stripe_status === 'canceled' || profile.stripe_status === 'cancel_at_period_end'
            ? t('Premium until {0} (cancelled)', [until])
            : t('Premium – renews {0}', [until])
          : t('Premium until {0}', [until])
        : isPremium
          ? t('Premium (admin)')
          : t('Free plan');
  return (
    <section className="card premium-card">
      <div className="card-head">
        <h3>{t('Kasa Premium')}</h3>
        <span className={`pill ${isPremium ? 'ok' : ''}`}>{isPremium ? t('Active') : t('Free')}</span>
      </div>
      <p className="muted small" style={{ marginTop: -2 }}>{status}</p>
      {!isPremium && (
        <button type="button" className="btn primary wide" onClick={() => openUpgrade()}>
          {t('See Premium · {0}', [settings.price_label])}
        </button>
      )}
      {profile.stripe_status === 'past_due' && (
        <p className="warn-text small" role="alert">{t('Your last Premium payment didn’t go through. Update your card to keep Premium.')}</p>
      )}
      {(profile.premium_source === 'stripe' || profile.stripe_customer_id) && (
        <button type="button" className="btn ghost wide" disabled={busy} onClick={manage}>
          {profile.stripe_status === 'past_due' ? t('Update card') : t('Manage or cancel subscription')}
        </button>
      )}
      {err && <p className="warn-text small" role="alert">{err}</p>}
    </section>
  );
}
