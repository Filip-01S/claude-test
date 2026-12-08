import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { useProfile } from './profile';
import { lang, t } from './i18n';
import { Icon, Sheet } from '../components/ui';
import { isPlayApp } from './playApp';

export const PREMIUM_FEATURES = [
  { id: 'forecast', label: () => t('Cash-flow forecast'), pitch: () => t('See your balance for the next 3 months and get warned before you go overdrawn.') },
  { id: 'debt', label: () => t('Debt payoff planner'), pitch: () => t('The fastest, cheapest way to clear credit cards and loans, with a debt-free date.') },
  { id: 'bills_pot', label: () => t('Yearly bills pot'), pitch: () => t('Spread once-a-year bills over the year so they’re never a shock.') },
  { id: 'price_rises', label: () => t('Price-rise alerts'), pitch: () => t('Know when a subscription quietly costs more.') },
  { id: 'year_review', label: () => t('Year in review'), pitch: () => t('Your whole year at a glance: best month, biggest buys, top categories.') },
  { id: 'month_review', label: () => t('Month-end review'), pitch: () => t('A quick look back at each month: what went well and what to change.') },
  { id: 'import', label: () => t('Bank statement import'), pitch: () => t('Bring in months of transactions from a PDF or CSV in seconds.') },
  { id: 'notifications', label: () => t('Notifications'), pitch: () => t('Reminders on your phone for bills, payday and budgets.') },
  { id: 'auto_entries', label: () => t('Automatic entries'), pitch: () => t('Direct debits and pay logged for you on the day.') },
  { id: 'invoices', label: () => t('Invoices'), pitch: () => t('Create invoices, send them as PDFs and track who has paid.') },
  { id: 'ious', label: () => t('IOUs'), pitch: () => t('Keep track of who owes who, and settle up in a tap.') },
  { id: 'tax', label: () => t('Company tax pot'), pitch: () => t('How much of this tax year’s company income to keep aside, and how much you have.') },
  { id: 'net_worth', label: () => t('Net worth'), pitch: () => t('Everything you own minus everything you owe, in one number.') },
  { id: 'uk_dates', label: () => t('UK money dates'), pitch: () => t('Tax return, MOT, TV licence and other UK deadlines, so nothing sneaks up on you.') },
  { id: 'themes', label: () => t('Colour themes'), pitch: () => t('Make Kasa Finance yours with a choice of colours.') },
  { id: 'tax_pack', label: () => t('Accountant pack'), pitch: () => t('A tax-year summary PDF plus every entry and invoice as spreadsheets, ready for your accountant.') },
  { id: 'month_report', label: () => t('Monthly PDF report'), pitch: () => t('A tidy one-page report of each month to keep or share.') },
  { id: 'receipts', label: () => t('Receipt photos'), pitch: () => t('Snap the receipt and keep it with the spending – handy for returns, warranties and expenses.') },
  { id: 'household', label: () => t('Shared household'), pitch: () => t('Share spending with the people you live with, see who owes what, and cover everyone with your Pro plan.') },
  { id: 'challenges', label: () => t('Savings challenges'), pitch: () => t('The 52-week challenge, no-spend days and round-ups – little games that build a saving habit.') },
  { id: 'tax_refunds', label: () => t('Tax refund finder'), pitch: () => t('Find tax relief you may be owed – uniforms, mileage, Marriage Allowance and more – with how to claim it.') },
  { id: 'bill_check', label: () => t('Bill check'), pitch: () => t('Ways to cut the bills you already pay, from council tax discounts to old contracts.') },
  { id: 'money_home', label: () => t('Sending money home'), pitch: () => t('See what each transfer to Poland really cost against the NBP rate.') },
  { id: 'credit_history', label: () => t('Credit history builder'), pitch: () => t('A step-by-step checklist to build a UK credit file, so renting and borrowing get easier.') },
  { id: 'documents', label: () => t('Documents'), pitch: () => t('Expiry dates for your passports, Polish ID card, GHIC, insurance and settled status, with reminders.') },
  { id: 'pensions', label: () => t('Pensions'), pitch: () => t('All your pension pots in one place, with a State Pension estimate and how years in Poland count.') },
  { id: 'emergency_fund', label: () => t('Emergency fund'), pitch: () => t('Work out how much to keep aside for a rainy day and track it as a goal.') },
  { id: 'rent', label: () => t('Rent and deposit'), pitch: () => t('Check your deposit is protected and within the legal limit, and know your tenancy dates.') },
] as const;
export type FeatureId = (typeof PREMIUM_FEATURES)[number]['id'];
export type Tier = 'plus' | 'pro';
export type Interval = 'month' | 'year';

export interface Plan {
  enabled?: boolean;
  name: string;
  monthly_amount: number | null;
  yearly_amount: number | null;
  monthly_price?: string | null;
  yearly_price?: string | null;
}
export interface Announcement {
  id: number;
  text: string;
  text_pl?: string | null;
  tone: 'info' | 'warn' | 'new';
  link?: string | null;
}
export interface AppSettings {
  paywall_enabled: boolean;
  admin_bypass: boolean;
  premium_features: string[];
  price_label: string;
  payment_link: string | null;
  portal_link: string | null;
  plans?: { plus: Plan; pro: Plan };
  feature_tiers?: Record<string, Tier>;
  trial_days?: number;
  promo_codes?: boolean;
  referral_days?: number;
  gifts_enabled?: boolean;
  open_signups?: boolean;
  nudge_days?: number;
  disabled_features?: string[];
  announcement?: Announcement | null;
}

const RANK = { none: 0, plus: 1, pro: 2 } as const;
const rank = (x: Tier | null | undefined) => RANK[x ?? 'none'];

export function featureTier(s: AppSettings | null, f: string): Tier | null {
  if (!s) return null;
  if (s.feature_tiers) return s.feature_tiers[f] ?? null;
  return s.premium_features.includes(f) ? 'plus' : null;
}

export function plansOf(s: AppSettings | null): { plus: Plan; pro: Plan } {
  if (s?.plans) return s.plans;
  const amount = Number((s?.price_label ?? '').replace(/[^0-9.]/g, '')) || 2.99;
  return {
    plus: { name: t('Premium'), monthly_amount: amount, yearly_amount: null },
    pro: { enabled: false, name: 'Pro', monthly_amount: null, yearly_amount: null },
  };
}

export const proOffered = (s: AppSettings | null) =>
  !!s?.plans && s.plans.pro.enabled !== false && Object.values(s.feature_tiers ?? {}).includes('pro');

export const money = (n: number) =>
  new Intl.NumberFormat(lang() === 'pl' ? 'pl-PL' : 'en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export function priceText(p: Plan, i: Interval): string {
  const a = i === 'year' ? p.yearly_amount : p.monthly_amount;
  if (a == null || !(a > 0)) return '';
  return i === 'year' ? t('{0}/year', [money(a)]) : t('{0}/month', [money(a)]);
}

export function yearlySaving(p: Plan): number {
  if (!p.monthly_amount || !p.yearly_amount) return 0;
  return Math.max(0, Math.round((1 - p.yearly_amount / (p.monthly_amount * 12)) * 100));
}

export const featuresOn = (s: AppSettings | null, tier: Tier) => PREMIUM_FEATURES.filter((f) => featureTier(s, f.id) === tier && !(s?.disabled_features ?? []).includes(f.id));

interface Ctx {
  settings: AppSettings | null;
  ready: boolean;
  isPremium: boolean;
  tier: Tier | null;
  locked: (f: FeatureId) => boolean;
  enabled: (f: FeatureId) => boolean;
  onSale: boolean;
  openUpgrade: (f?: FeatureId) => void;
  reload: () => Promise<void>;
  previewFree: boolean;
  setPreviewFree: (on: boolean) => void;
  viaHousehold: boolean;
}
const PremiumCtx = createContext<Ctx | null>(null);

const PREVIEW_KEY = 'preview-free';
const readPreview = (uid?: string) => {
  try {
    return !!uid && localStorage.getItem(PREVIEW_KEY) === uid;
  } catch {
    return false;
  }
};

export function tierOf(p: ReturnType<typeof useProfile>['profile'], s: AppSettings | null, previewFree = false): Tier | null {
  if (!p || previewFree) return null;
  const paid = p.premium_source === 'lifetime' || (!!p.premium_until && Date.parse(p.premium_until) > Date.now());
  if (p.is_admin && s?.admin_bypass) return 'pro';
  if (!paid) return null;
  return s?.plans ? (p.premium_tier ?? 'plus') : 'pro';
}

export function premiumActive(p: ReturnType<typeof useProfile>['profile'], s: AppSettings | null, previewFree = false): boolean {
  return tierOf(p, s, previewFree) !== null;
}

export function PremiumProvider({ children }: { children: ReactNode }) {
  const { profile, refresh } = useProfile();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [ready, setReady] = useState(false);
  const [upgrade, setUpgrade] = useState<FeatureId | 'any' | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [thanks, setThanks] = useState(() => location.hash === '#premium-thanks');
  const uid = profile?.is_admin ? profile.id : undefined;
  const [previewFree, setPreview] = useState(() => readPreview(uid));
  useEffect(() => {
    setPreview(readPreview(uid));
    const onStorage = (e: StorageEvent) => e.key === PREVIEW_KEY && setPreview(readPreview(uid));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [uid]);
  const setPreviewFree = useCallback(
    (on: boolean) => {
      if (!uid) return;
      try {
        if (on) localStorage.setItem(PREVIEW_KEY, uid);
        else localStorage.removeItem(PREVIEW_KEY);
      } catch {
      }
      setPreview(on);
    },
    [uid],
  );

  const [householdPro, setHouseholdPro] = useState(false);
  const reload = useCallback(async () => {
    const [{ data, error }, hh] = await Promise.all([
      supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.rpc('my_household_plan').then(
        (r) => r,
        () => ({ data: null }),
      ),
    ]);
    setSettings(error || !data ? null : (data as AppSettings));
    setHouseholdPro((hh as { data: unknown }).data === 'pro');
    setReady(true);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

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

  const own = tierOf(profile, settings, previewFree);
  const viaHousehold = householdPro && !previewFree && own !== 'pro' && !!profile;
  const tier: Tier | null = viaHousehold ? 'pro' : own;
  const isPremium = tier !== null;
  const onSale = !!settings && (settings.paywall_enabled || previewFree);

  useEffect(() => {
    if (thanks && isPremium) {
      setThanks(false);
      setCelebrate(true);
    }
  }, [thanks, isPremium]);

  const nudgeDays = settings?.nudge_days ?? 7;
  const selling = onSale && !!settings?.premium_features.length && !isPremium && !!profile && !previewFree && nudgeDays > 0;
  useEffect(() => {
    if (!selling || thanks || location.hash) return;
    try {
      const opens = Number(localStorage.getItem('premium-opens') ?? 0) + 1;
      localStorage.setItem('premium-opens', String(opens));
      const last = Number(localStorage.getItem('premium-nudge-at') ?? 0);
      if (opens < 3 || Date.now() - last < nudgeDays * 864e5) return;
      const id = setTimeout(() => {
        localStorage.setItem('premium-nudge-at', String(Date.now()));
        setUpgrade((u) => u ?? 'any');
      }, 4000);
      return () => clearTimeout(id);
    } catch {
    }
  }, [selling, thanks, nudgeDays]);

  const value = useMemo<Ctx>(
    () => ({
      settings,
      ready,
      isPremium,
      tier,
      onSale,
      locked: (f) => onSale && rank(featureTier(settings, f)) > rank(tier),
      enabled: (f) => !(settings?.disabled_features ?? []).includes(f),
      openUpgrade: (f) => setUpgrade(f ?? 'any'),
      reload,
      previewFree,
      setPreviewFree,
      viaHousehold,
    }),
    [settings, ready, isPremium, tier, onSale, reload, previewFree, setPreviewFree, viaHousehold],
  );
  return (
    <PremiumCtx.Provider value={value}>
      {children}
      {upgrade && settings && (isPlayApp() ? <PlayAppSheet feature={upgrade} onClose={() => setUpgrade(null)} /> : <UpgradeSheet settings={settings} tier={tier} feature={upgrade} onClose={() => setUpgrade(null)} />)}
      {celebrate && settings && <WelcomeSheet settings={settings} tier={tier} onClose={() => setCelebrate(false)} />}
    </PremiumCtx.Provider>
  );
}

export function usePremium(): Ctx {
  return (
    useContext(PremiumCtx) ?? {
      settings: null, ready: true, isPremium: false, tier: null, onSale: false, locked: () => false, enabled: () => true,
      openUpgrade: () => {}, reload: async () => {}, previewFree: false, setPreviewFree: () => {}, viaHousehold: false,
    }
  );
}

const BILLING_FUNCTION = (import.meta.env?.VITE_BILLING_FUNCTION as string | undefined)?.trim() || 'stripe-billing';

async function openStripe(action: 'checkout' | 'portal', plan: Tier = 'plus', interval: Interval = 'month'): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke(BILLING_FUNCTION, { body: { action, plan, interval, lang: lang() } });
    if (!error && data?.url) {
      location.href = data.url as string;
      return null;
    }
    const ctx = (error as { context?: Response } | null)?.context;
    const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    return (body?.error as string) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export function LockBadge({ feature }: { feature: FeatureId }) {
  const { locked, settings } = usePremium();
  if (!locked(feature)) return null;
  const need = featureTier(settings, feature) ?? 'plus';
  const name = settings?.plans ? plansOf(settings)[need].name : t('Premium');
  return (
    <span className={`lock-badge ${need}`} title={name}>
      <Icon name="lock" size={11} />
      <span>{name}</span>
    </span>
  );
}

export function PremiumChip() {
  const { settings, tier, onSale, openUpgrade } = usePremium();
  const { profile } = useProfile();
  if (!settings || !onSale || !settings.premium_features.length || !profile) return null;
  if (tier === 'pro' || (tier === 'plus' && !proOffered(settings))) return null;
  return (
    <button type="button" className="premium-chip" onClick={() => openUpgrade()}>
      <Icon name="star" size={15} />
      <span>{tier === 'plus' ? t('Go {0}', [plansOf(settings).pro.name]) : t('Go Premium')}</span>
    </button>
  );
}

export function PreviewSwitch() {
  const { previewFree, setPreviewFree } = usePremium();
  return (
    <section className="card">
      <div className="setting-row">
        <div className="text">
          <strong>{t('Preview the app as a free user')}</strong>
          <span className="muted small">
            {t('Only in this browser, for your own account: Premium is treated as off and every Premium feature is locked, even while the paywall is off. Open tabs of the app update straight away. Nobody else is affected.')}
          </span>
        </div>
        <button type="button" role="switch" aria-checked={previewFree} aria-label={t('Preview the app as a free user')} className={`switch${previewFree ? ' on' : ''}`} onClick={() => setPreviewFree(!previewFree)} />
      </div>
    </section>
  );
}

export function PreviewBanner() {
  const { previewFree, setPreviewFree } = usePremium();
  if (!previewFree) return null;
  return (
    <div className="page">
      <div className="preview-banner" role="status">
        <span>{t('Previewing as a free user')}</span>
        <button type="button" className="link-btn" onClick={() => setPreviewFree(false)}>{t('Stop preview')}</button>
      </div>
    </div>
  );
}

export function PremiumTeaser({ feature, compact = false }: { feature: FeatureId; compact?: boolean }) {
  const { openUpgrade, settings } = usePremium();
  const f = PREMIUM_FEATURES.find((x) => x.id === feature)!;
  const need = featureTier(settings, feature) ?? 'plus';
  const plan = plansOf(settings)[need];
  const price = isPlayApp() ? '' : priceText(plan, 'month') || priceText(plan, 'year');
  return (
    <section className={`card premium-teaser${compact ? ' compact' : ''}`}>
      <div className="teaser-preview" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i />
        <span className="teaser-lock"><Icon name="lock" size={18} /></span>
      </div>
      <span className="premium-badge"><Icon name="lock" size={14} /> {settings?.plans ? plan.name : t('Premium')}</span>
      <h3>{f.label()}</h3>
      <p className="muted small">{f.pitch()}</p>
      <button type="button" className="btn primary small" onClick={() => openUpgrade(feature)}>
        {price ? t('Unlock with {0} · {1}', [settings?.plans ? plan.name : t('Premium'), price]) : t('Unlock with {0}', [plan.name])}
      </button>
    </section>
  );
}

/** In the Google Play app Premium can't be bought, so this only explains it – no prices, no links out. */
function PlayAppSheet({ feature, onClose }: { feature: FeatureId | 'any'; onClose: () => void }) {
  const first = feature === 'any' ? null : PREMIUM_FEATURES.find((f) => f.id === feature);
  return (
    <Sheet title={t('Kasa Finance Premium')} onClose={onClose}>
      <div className="stack" id="play-app-premium">
        {first && (
          <p>
            <strong>{first.label()}</strong> – {first.pitch()}
          </p>
        )}
        <p className="muted small">{t('Premium can’t be bought in the Android app. If you already have Premium on your account, sign in and it works here too.')}</p>
        <button type="button" className="btn primary wide" onClick={onClose}>
          {t('OK')}
        </button>
      </div>
    </Sheet>
  );
}

function UpgradeSheet({ settings, tier, feature, onClose }: { settings: AppSettings; tier: Tier | null; feature: FeatureId | 'any'; onClose: () => void }) {
  const { profile } = useProfile();
  const [agree, setAgree] = useState(false);
  const plans = plansOf(settings);
  const first = feature === 'any' ? null : PREMIUM_FEATURES.find((f) => f.id === feature);
  const pro = proOffered(settings);
  const choices: Tier[] = [...(tier === null && featuresOn(settings, 'plus').length ? (['plus'] as Tier[]) : []), ...(pro && tier !== 'pro' ? (['pro'] as Tier[]) : [])];
  const need = first ? featureTier(settings, first.id) : null;
  const [plan, setPlan] = useState<Tier>(() => (need === 'pro' || tier === 'plus' ? 'pro' : choices[0] ?? 'plus'));
  const yearly = choices.some((c) => priceText(plans[c], 'year'));
  const monthly = choices.some((c) => priceText(plans[c], 'month'));
  const [interval, setInterval] = useState<Interval>(monthly ? 'month' : 'year');
  const trial = tier === null && !profile?.stripe_customer_id ? settings.trial_days ?? 0 : 0;

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pay() {
    if (!profile || busy) return;
    setBusy(true);
    setErr('');
    const code = await openStripe('checkout', plan, interval);
    if (code === null) return;
    setBusy(false);
    if (code === 'already_subscribed') return setErr(t('You already have this plan. Manage it in Settings → Premium.'));
    if (settings.payment_link && plan === 'plus') {
      const u = new URL(settings.payment_link);
      u.searchParams.set('client_reference_id', profile.id);
      if (profile.email) u.searchParams.set('prefilled_email', profile.email);
      u.searchParams.set('locale', lang() === 'pl' ? 'pl' : 'en-GB');
      location.href = u.toString();
      return;
    }
    setErr(code === 'not_configured' || code === 'unavailable' ? t('This plan isn’t on sale just yet – check back soon.') : t('Couldn’t open the payment page. Please try again.'));
  }

  const chosen = plans[plan];
  const chosenPrice = priceText(chosen, interval);
  return (
    <Sheet title={t('Kasa Finance Premium')} onClose={onClose}>
      <div className="stack upgrade">
        <div className="upgrade-hero">
          <span className="upgrade-star"><Icon name="star" size={26} /></span>
          <strong>
            {first && need
              ? t('{0} is part of {1}.', [first.label(), settings.plans ? plans[need].name : t('Premium')])
              : tier === 'plus'
                ? t('Get everything with {0}', [plans.pro.name])
                : t('Get more out of Kasa Finance')}
          </strong>
        </div>
        {yearly && monthly && (
          <div className="segmented small interval-toggle" role="tablist" aria-label={t('Billing period')}>
            <button type="button" role="tab" aria-selected={interval === 'month'} className={interval === 'month' ? 'on' : ''} onClick={() => setInterval('month')}>
              {t('Monthly')}
            </button>
            <button type="button" role="tab" aria-selected={interval === 'year'} className={interval === 'year' ? 'on' : ''} onClick={() => setInterval('year')}>
              {t('Yearly')}
              {Math.max(...choices.map((c) => yearlySaving(plans[c]))) > 0 && (
                <span className="save-pill">{t('save {0}%', [Math.max(...choices.map((c) => yearlySaving(plans[c])))])}</span>
              )}
            </button>
          </div>
        )}
        <div className={`plan-options n${choices.length}`} role="radiogroup" aria-label={t('Plan')}>
          {choices.map((c) => {
            const p = plans[c];
            const price = priceText(p, interval);
            const list = featuresOn(settings, c);
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={plan === c}
                className={`plan-option ${c}${plan === c ? ' on' : ''}`}
                disabled={!price}
                onClick={() => setPlan(c)}
              >
                <span className="plan-head">
                  <strong>{p.name}</strong>
                  <span className="plan-price">{price || t('Not available yearly')}</span>
                </span>
                {interval === 'year' && price && p.yearly_amount ? <span className="muted small">{t('{0} a month', [money(Math.floor((p.yearly_amount / 12) * 100) / 100)])}</span> : null}
                <ul className="upgrade-list">
                  {c === 'pro' && featuresOn(settings, 'plus').length > 0 && (
                    <li>
                      <Icon name="check" size={16} />
                      <span><strong>{t('Everything in {0}', [plans.plus.name])}</strong></span>
                    </li>
                  )}
                  {list.map((f) => (
                    <li key={f.id} className={first?.id === f.id ? 'hl' : ''} title={f.pitch()}>
                      <Icon name="check" size={16} />
                      <span>{f.label()}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
        {trial > 0 && chosenPrice && <p className="trial-note">{t('Free for {0} days, then {1}. Cancel before then and you won’t pay anything.', [trial, chosenPrice])}</p>}
        <p className="muted small" style={{ margin: 0 }}>
          {interval === 'year'
            ? t('Everything else in Kasa Finance stays free. Payment is handled securely by Stripe – Kasa Finance never sees your card. The subscription renews every year until you cancel; cancel any time from Settings → Premium and keep your plan until the end of the year you’ve paid for. Prices include any VAT.')
            : t('Everything else in Kasa Finance stays free. Payment is handled securely by Stripe – Kasa Finance never sees your card. The subscription renews monthly until you cancel; cancel any time from Settings → Premium and keep Premium until the end of the month you’ve paid for. Prices include any VAT.')}
        </p>
        {tier === 'plus' && <p className="muted small" style={{ margin: 0 }}>{t('Stripe shows the new price and any credit for the time left on your current plan before you confirm.')}</p>}
        <label className="check-row">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{t('I want Premium to start straight away. I understand I can cancel within 14 days for a refund of the part I haven’t used, and I agree to the terms of use.')}</span>
        </label>
        <button type="button" className="btn primary wide" disabled={!agree || busy || !chosenPrice} onClick={pay}>
          {busy ? t('Opening secure payment…') : chosenPrice ? t('Continue with {0} · {1}', [chosen.name, chosenPrice]) : t('Continue to secure payment')}
        </button>
        {err && <p className="warn-text small" role="alert" style={{ margin: 0 }}>{err}</p>}
        <button type="button" className="btn ghost wide" onClick={onClose}>
          {t('Not now')}
        </button>
      </div>
    </Sheet>
  );
}

function WelcomeSheet({ settings, tier, onClose }: { settings: AppSettings; tier: Tier | null; onClose: () => void }) {
  const features = [...featuresOn(settings, 'plus'), ...(tier === 'pro' ? featuresOn(settings, 'pro') : [])];
  const name = settings.plans && tier ? plansOf(settings)[tier].name : t('Premium');
  return (
    <Sheet title={t('Welcome to {0}', [name])} onClose={onClose}>
      <div className="stack upgrade">
        <div className="upgrade-hero">
          <span className="upgrade-star celebrate"><Icon name="star" size={30} /></span>
          <strong>{t('Thank you for supporting Kasa Finance!')}</strong>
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

export function PremiumCard() {
  const { profile } = useProfile();
  const { settings, isPremium, tier, openUpgrade, previewFree, setPreviewFree, viaHousehold } = usePremium();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!settings || !profile) return null;

  async function manage() {
    setBusy(true);
    setErr('');
    const code = await openStripe('portal');
    if (code === null) return;
    setBusy(false);
    if (settings?.portal_link) return void window.open(settings.portal_link, '_blank', 'noreferrer');
    setErr(t('Couldn’t open the subscription page. Please try again.'));
  }

  if (previewFree)
    return (
      <section className="card premium-card">
        <div className="card-head">
          <h3>{t('Kasa Finance Premium')}</h3>
          <span className="pill">{t('Preview')}</span>
        </div>
        <p className="muted small">{t('You’re previewing Kasa Finance as a free user, on this device only.')}</p>
        <button type="button" className="btn ghost wide" onClick={() => setPreviewFree(false)}>
          {t('Stop preview')}
        </button>
      </section>
    );
  if (!settings.paywall_enabled && profile.is_admin)
    return (
      <section className="card premium-card">
        <div className="card-head">
          <h3>{t('Kasa Finance Premium')}</h3>
          <span className="pill">{t('Off')}</span>
        </div>
        <p className="muted small">{t('The paywall is off, so nobody sees Premium or locked features. Turn it on in Admin → Premium.')}</p>
      </section>
    );
  if (!isPremium && !settings.paywall_enabled) return null;
  const until = profile.premium_until ? new Date(profile.premium_until).toLocaleDateString(lang() === 'pl' ? 'pl-PL' : 'en-GB') : '';
  const plans = plansOf(settings);
  const planName = settings.plans && tier ? plans[tier].name : t('Premium');
  const canUpgrade = !isPremium || (tier === 'plus' && proOffered(settings));
  const yearly = profile.premium_interval === 'year';
  const status = viaHousehold
    ? t('{0} through your household', [planName])
    : profile.premium_source === 'lifetime'
      ? t('{0} for life', [planName])
      : profile.premium_until && Date.parse(profile.premium_until) > Date.now()
        ? profile.premium_source === 'stripe'
          ? profile.stripe_status === 'canceled' || profile.stripe_status === 'cancel_at_period_end'
            ? t('{0} until {1} (cancelled)', [planName, until])
            : profile.stripe_status === 'trialing'
              ? t('{0} – free trial until {1}', [planName, until])
              : yearly
                ? t('{0}, yearly – renews {1}', [planName, until])
                : t('{0}, monthly – renews {1}', [planName, until])
          : t('{0} until {1}', [planName, until])
        : isPremium
          ? t('{0} (admin)', [planName])
          : t('Free plan');
  return (
    <section className="card premium-card">
      <div className="card-head">
        <h3>{t('Kasa Finance Premium')}</h3>
        <span className={`pill ${isPremium ? 'ok' : ''}`}>{isPremium ? (settings.plans ? planName : t('Active')) : t('Free')}</span>
      </div>
      <p className="muted small" style={{ marginTop: -2 }}>{status}</p>
      {canUpgrade && (
        <button type="button" className="btn primary wide" onClick={() => openUpgrade()}>
          {isPremium ? t('Upgrade to {0}', [plans.pro.name]) : t('See plans')}
        </button>
      )}
      {profile.stripe_status === 'past_due' && (
        <p className="warn-text small" role="alert">{t('Your last Premium payment didn’t go through. Update your card to keep Premium.')}</p>
      )}
      {(profile.premium_source === 'stripe' || profile.stripe_customer_id) && !isPlayApp() && (
        <button type="button" className="btn ghost wide" disabled={busy} onClick={manage}>
          {profile.stripe_status === 'past_due' ? t('Update card') : t('Manage or cancel subscription')}
        </button>
      )}
      {err && <p className="warn-text small" role="alert">{err}</p>}
    </section>
  );
}
