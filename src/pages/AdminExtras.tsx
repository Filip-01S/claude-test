// Admin: revenue overview, sign-up trend, feature switches and the in-app announcement.
import { useEffect, useMemo, useState } from 'react';
import { errorText, useToast } from '../components/ui';
import { PREMIUM_FEATURES, money, plansOf, usePremium, type AppSettings, type Tier } from '../lib/premium';
import { supabase } from '../lib/supabase';
import { locale, t, tp } from '../lib/i18n';

/** The account fields the overview needs (from admin_list_users). */
export interface AccountLite {
  id: string;
  created_at: string;
  approved: boolean;
  rejected: boolean;
  premium_until?: string | null;
  premium_source?: string | null;
  stripe_status?: string | null;
  premium_tier?: Tier | null;
  premium_interval?: 'month' | 'year' | null;
}

const live = (a: AccountLite) => a.premium_source === 'lifetime' || (!!a.premium_until && Date.parse(a.premium_until) > Date.now());
const paying = (a: AccountLite) => a.premium_source === 'stripe' && live(a);
const cancelling = (a: AccountLite) => a.stripe_status === 'cancel_at_period_end' || a.stripe_status === 'canceled';

/** Who pays for what, and roughly what it brings in each month. */
export function revenueOf(rows: AccountLite[], s: AppSettings | null) {
  const plans = plansOf(s);
  const subs = rows.filter(paying);
  const by = (tier: Tier, interval: 'month' | 'year') => subs.filter((a) => (a.premium_tier ?? 'plus') === tier && (a.premium_interval ?? 'month') === interval);
  const renewing = subs.filter((a) => !cancelling(a) && a.stripe_status !== 'trialing' && a.stripe_status !== 'past_due');
  // Monthly recurring revenue: yearly plans count as a twelfth, trials and cancelled plans as nothing.
  const mrr = renewing.reduce((sum, a) => {
    const p = plans[a.premium_tier ?? 'plus'];
    return sum + ((a.premium_interval ?? 'month') === 'year' ? (p.yearly_amount ?? 0) / 12 : (p.monthly_amount ?? 0));
  }, 0);
  const approved = rows.filter((a) => a.approved && !a.rejected).length;
  return {
    subs: subs.length,
    plusMonth: by('plus', 'month').length,
    plusYear: by('plus', 'year').length,
    proMonth: by('pro', 'month').length,
    proYear: by('pro', 'year').length,
    trialing: subs.filter((a) => a.stripe_status === 'trialing').length,
    cancelling: subs.filter(cancelling).length,
    pastDue: subs.filter((a) => a.stripe_status === 'past_due').length,
    gifted: rows.filter((a) => live(a) && (a.premium_source === 'admin' || a.premium_source === 'gift' || a.premium_source === 'referral')).length,
    lifetime: rows.filter((a) => a.premium_source === 'lifetime').length,
    mrr,
    conversion: approved ? Math.round((subs.length / approved) * 100) : 0,
  };
}

export function AdminRevenue({ rows }: { rows: AccountLite[] }) {
  const { settings } = usePremium();
  const r = useMemo(() => revenueOf(rows, settings), [rows, settings]);
  if (!settings) return null;
  const plans = plansOf(settings);
  return (
    <section className="card" id="admin-revenue">
      <div className="card-head">
        <h3>{t('Revenue')}</h3>
        {!settings.paywall_enabled && <span className="pill">{t('Paywall off')}</span>}
      </div>
      <div className="admin-stats revenue-stats">
        <div className="stat">
          <span className="label">{t('Monthly revenue (est.)')}</span>
          <span className="stat-value">{money(Math.round(r.mrr * 100) / 100)}</span>
        </div>
        <div className="stat">
          <span className="label">{t('Yearly run rate')}</span>
          <span className="stat-value">{money(Math.round(r.mrr * 12))}</span>
        </div>
        <div className="stat">
          <span className="label">{t('Paying')}</span>
          <span className="stat-value">{r.subs}</span>
        </div>
        <div className="stat">
          <span className="label">{t('Paying, of approved')}</span>
          <span className="stat-value">{r.conversion}%</span>
        </div>
      </div>
      <table className="revenue-table">
        <thead>
          <tr>
            <th />
            <th>{t('Monthly')}</th>
            <th>{t('Yearly')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>{plans.plus.name}</th>
            <td>{r.plusMonth}</td>
            <td>{r.plusYear}</td>
          </tr>
          {settings.plans && (
            <tr>
              <th>{plans.pro.name}</th>
              <td>{r.proMonth}</td>
              <td>{r.proYear}</td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="revenue-flags">
        <span className={r.pastDue ? 'warn' : ''}>{tp(r.pastDue, '{n} payment failed', '{n} payments failed')}</span>
        <span>{tp(r.cancelling, '{n} cancelling', '{n} cancelling')}</span>
        <span>{tp(r.trialing, '{n} on a free trial', '{n} on a free trial')}</span>
        <span>{tp(r.gifted, '{n} given by an admin', '{n} given by an admin')}</span>
        <span>{tp(r.lifetime, '{n} for life', '{n} for life')}</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {t('An estimate from the prices in Plans, before Stripe’s fees and any VAT. Stripe’s dashboard has the exact figures.')}
      </p>
    </section>
  );
}

/** New accounts per week for the last 12 weeks. */
export function SignupTrend({ rows }: { rows: AccountLite[] }) {
  const weeks = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - 7 * 11);
    const out = Array.from({ length: 12 }, (_, i) => ({ from: new Date(start.getTime() + i * 7 * 864e5), n: 0 }));
    for (const a of rows) {
      const i = Math.floor((Date.parse(a.created_at) - start.getTime()) / (7 * 864e5));
      if (i >= 0 && i < 12) out[i].n++;
    }
    return out;
  }, [rows]);
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const fmt = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' });
  return (
    <section className="card" id="admin-trend">
      <h3>{t('Sign-ups')}</h3>
      <div className="signup-bars" role="img" aria-label={t('New accounts per week for the last 12 weeks')}>
        {weeks.map((w, i) => (
          <div key={i} className="signup-bar" title={`${fmt.format(w.from)}: ${w.n}`}>
            <span className="signup-n">{w.n || ''}</span>
            <span className="signup-fill" style={{ height: `${(w.n / max) * 100}%` }} />
            <span className="signup-label">{i % 3 === 0 || i === 11 ? fmt.format(w.from) : ''}</span>
          </div>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>{t('New accounts per week.')}</p>
    </section>
  );
}

/** Switch whole features off for everyone (they disappear from the app straight away). */
export function AdminFeatureSwitches() {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!settings || !settings.disabled_features) return null;
  const off = settings.disabled_features;
  async function flip(id: string) {
    setBusy(true);
    const next = off.includes(id) ? off.filter((x) => x !== id) : [...off, id];
    const { error } = await supabase.rpc('admin_set_disabled_features', { features: next });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    toast({ text: off.includes(id) ? t('Switched on') : t('Switched off') });
  }
  return (
    <section className="card" id="admin-features">
      <h3>{t('Feature switches')}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t('Hide a feature from everyone – for example while you fix a problem with it. People’s data is kept and comes back when you switch it on.')}
      </p>
      <div className="feature-switches">
        {PREMIUM_FEATURES.map((f) => (
          <div key={f.id} className="setting-row">
            <div className="text">
              <strong>{f.label()}</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!off.includes(f.id)}
              aria-label={f.label()}
              disabled={busy}
              className={`switch${off.includes(f.id) ? '' : ' on'}`}
              onClick={() => void flip(f.id)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Post a message at the top of everyone's app. */
export function AdminAnnouncement() {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const a = settings?.announcement ?? null;
  const [text, setText] = useState(a?.text ?? '');
  const [textPl, setTextPl] = useState(a?.text_pl ?? '');
  const [tone, setTone] = useState<'info' | 'warn' | 'new'>(a?.tone ?? 'info');
  const [link, setLink] = useState(a?.link ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setText(a?.text ?? '');
    setTextPl(a?.text_pl ?? '');
    setTone(a?.tone ?? 'info');
    setLink(a?.link ?? '');
  }, [a?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!settings || settings.disabled_features === undefined) return null;

  async function post(remove = false) {
    setBusy(true);
    const { error } = await supabase.rpc('admin_set_announcement', remove ? { body: '' } : { body: text, body_pl: textPl, tone, link });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    toast({ text: remove ? t('Announcement removed') : t('Announcement posted') });
  }

  return (
    <section className="card" id="admin-announcement">
      <div className="card-head">
        <h3>{t('Announcement')}</h3>
        {a && <span className="pill ok">{t('Live')}</span>}
      </div>
      <p className="muted small" style={{ marginTop: -4 }}>{t('Shown at the top of the app for everyone until they dismiss it. Posting a new one shows it again to everyone.')}</p>
      <div className="stack">
        <label className="field">
          <span>{t('Message')}</span>
          <textarea rows={2} maxLength={280} value={text} placeholder={t('e.g. New: colour themes are here!')} onChange={(e) => setText(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('In Polish')} <span className="muted">({t('optional')})</span></span>
          <textarea rows={2} maxLength={280} value={textPl} onChange={(e) => setTextPl(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('Link')} <span className="muted">({t('optional')})</span></span>
          <input type="url" inputMode="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        </label>
        <div className="segmented small" role="radiogroup" aria-label={t('Style')}>
          {(['info', 'new', 'warn'] as const).map((x) => (
            <button key={x} type="button" role="radio" aria-checked={tone === x} className={tone === x ? 'on' : ''} onClick={() => setTone(x)}>
              {x === 'info' ? t('Info') : x === 'new' ? t('New') : t('Warning')}
            </button>
          ))}
        </div>
        {text.trim() && (
          <div className={`announcement ${tone}`} aria-hidden="true">
            <span className="announcement-text">{text}</span>
          </div>
        )}
        <div className="actions">
          {a && (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => void post(true)}>
              {t('Remove')}
            </button>
          )}
          <button type="button" className="btn primary" disabled={busy || !text.trim()} onClick={() => void post()}>
            {a ? t('Post update') : t('Post')}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Referral reward and gift codes (migration 015). */
export function AdminGrowth() {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const [days, setDays] = useState(settings?.referral_days ?? 30);
  const [gifts, setGifts] = useState(settings?.gifts_enabled ?? true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDays(settings?.referral_days ?? 30);
    setGifts(settings?.gifts_enabled ?? true);
  }, [settings?.referral_days, settings?.gifts_enabled]);
  if (!settings || settings.referral_days === undefined) return null;
  const dirty = days !== settings.referral_days || gifts !== settings.gifts_enabled;
  async function save() {
    setBusy(true);
    const { error } = await supabase.rpc('admin_set_growth', { days, gifts });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    toast({ text: t('Saved') });
  }
  return (
    <section className="card" id="admin-growth">
      <h3>{t('Invites and gifts')}</h3>
      <label className="field">
        <span>{t('Reward for inviting a paying friend (days of Plus)')}</span>
        <input inputMode="numeric" value={days || ''} placeholder={t('off')} onChange={(e) => setDays(Math.min(365, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0)))} />
      </label>
      <p className="muted small" style={{ margin: '4px 0 10px' }}>
        {t('Given once the friend’s first payment goes through (not during a free trial). People who already pay get a month’s credit on their Stripe bill instead. Leave empty to switch invites off.')}
      </p>
      <div className="setting-row">
        <div className="text">
          <strong>{t('Sell gift codes')}</strong>
          <span className="muted small">{t('One-off payments for 1, 3 or 12 months, priced from Plans.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={gifts} aria-label={t('Sell gift codes')} className={`switch${gifts ? ' on' : ''}`} onClick={() => setGifts(!gifts)} />
      </div>
      <button type="button" className="btn primary wide" disabled={busy || !dirty} onClick={() => void save()}>
        {t('Save')}
      </button>
    </section>
  );
}
