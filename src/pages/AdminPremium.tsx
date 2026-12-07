import { useEffect, useState } from 'react';
import { errorText, useToast } from '../components/ui';
import { PREMIUM_FEATURES, featureTier, money, usePremium, yearlySaving, type AppSettings, type Plan, type Tier } from '../lib/premium';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';

/** Before migration 011: one Premium plan. */
function AdminPremiumLegacy() {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const [draft, setDraft] = useState(settings);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(settings), [settings]);
  if (!settings || !draft) return null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  async function save() {
    if (!draft) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_update_settings', {
      paywall: draft.paywall_enabled,
      bypass: draft.admin_bypass,
      features: draft.premium_features,
      price: draft.price_label,
      pay_link: draft.payment_link ?? '',
      portal: draft.portal_link ?? '',
    });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    toast({ text: t('Premium settings saved') });
  }
  const toggle = (id: string) =>
    setDraft({ ...draft, premium_features: draft.premium_features.includes(id) ? draft.premium_features.filter((x) => x !== id) : [...draft.premium_features, id] });

  return (
    <section className="card" id="premium-admin">
      <h3>{t('Premium')}</h3>
      <p className="totals-check warn">{t('Run supabase/migrations/011_tiers_and_admin.sql in Supabase to add Plus and Pro plans, yearly billing, trials, feature switches and announcements.')}</p>
      <div className="setting-row">
        <div className="text">
          <strong>{t('Paywall')}</strong>
          <span className="muted small">{t('When off, every feature is free for everyone.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={draft.paywall_enabled} aria-label={t('Paywall')} className={`switch${draft.paywall_enabled ? ' on' : ''}`} onClick={() => setDraft({ ...draft, paywall_enabled: !draft.paywall_enabled })} />
      </div>
      <div className="setting-row">
        <div className="text">
          <strong>{t('Admins always have Premium')}</strong>
          <span className="muted small">{t('Turn off to see the app as a free user would.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={draft.admin_bypass} aria-label={t('Admins always have Premium')} className={`switch${draft.admin_bypass ? ' on' : ''}`} onClick={() => setDraft({ ...draft, admin_bypass: !draft.admin_bypass })} />
      </div>
      <p className="label" style={{ margin: '12px 0 6px' }}>{t('Premium features')}</p>
      <div className="feature-checks">
        {PREMIUM_FEATURES.map((f) => (
          <label key={f.id} className="check-row">
            <input type="checkbox" checked={draft.premium_features.includes(f.id)} onChange={() => toggle(f.id)} />
            <span>{f.label()}</span>
          </label>
        ))}
      </div>
      <div className="stack" style={{ marginTop: 12 }}>
        <label className="field">
          <span>{t('Price shown')}</span>
          <input value={draft.price_label} maxLength={40} onChange={(e) => setDraft({ ...draft, price_label: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Stripe payment link')} <span className="muted">({t('optional')})</span></span>
          <input type="url" inputMode="url" placeholder="https://buy.stripe.com/…" value={draft.payment_link ?? ''} onChange={(e) => setDraft({ ...draft, payment_link: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Stripe customer portal link')} <span className="muted">({t('optional')})</span></span>
          <input type="url" inputMode="url" placeholder="https://billing.stripe.com/p/login/…" value={draft.portal_link ?? ''} onChange={(e) => setDraft({ ...draft, portal_link: e.target.value })} />
        </label>
        <p className="muted small" style={{ margin: 0 }}>
          {t('Leave both links empty when the stripe-billing function is set up. Kasa then makes a checkout page for each person and opens their own portal. The links are only used as a backup.')}
        </p>
        <button type="button" className="btn primary wide" disabled={!dirty || busy} onClick={() => void save()}>
          {busy ? t('Saving…') : t('Save premium settings')}
        </button>
      </div>
    </section>
  );
}

type Draft = {
  paywall: boolean;
  bypass: boolean;
  tiers: Record<string, Tier>;
  plans: { plus: Plan; pro: Plan };
  trial_days: number;
  nudge_days: number;
  promo_codes: boolean;
  pay_link: string;
  portal: string;
};
const draftOf = (s: AppSettings): Draft => ({
  paywall: s.paywall_enabled,
  bypass: s.admin_bypass,
  tiers: Object.fromEntries(PREMIUM_FEATURES.map((f) => [f.id, featureTier(s, f.id)]).filter(([, v]) => v)) as Record<string, Tier>,
  plans: JSON.parse(JSON.stringify(s.plans)),
  trial_days: s.trial_days ?? 0,
  nudge_days: s.nudge_days ?? 7,
  promo_codes: !!s.promo_codes,
  pay_link: s.payment_link ?? '',
  portal: s.portal_link ?? '',
});
const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v.replace(',', '.')) * 100) / 100));

/** Admin: paywall, plans (Plus / Pro, monthly / yearly), which plan each feature needs, trial and reminders. */
export function AdminPremium() {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(settings?.plans ? draftOf(settings) : null), [settings]);
  if (!settings) return null;
  if (!settings.plans) return <AdminPremiumLegacy />;
  if (!draft) return null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(settings));
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const setPlan = (k: Tier, patch: Partial<Plan>) => set({ plans: { ...draft.plans, [k]: { ...draft.plans[k], ...patch } } });
  const proOn = draft.plans.pro.enabled !== false;

  async function save() {
    if (!draft) return;
    setBusy(true);
    const clean = (p: Plan): Plan => ({ ...p, name: p.name.trim(), monthly_price: p.monthly_price?.trim() || null, yearly_price: p.yearly_price?.trim() || null });
    const { error } = await supabase.rpc('admin_update_premium', {
      cfg: {
        paywall: draft.paywall,
        bypass: draft.bypass,
        // With Pro off, its features are sold as Plus.
        feature_tiers: proOn ? draft.tiers : Object.fromEntries(Object.entries(draft.tiers).map(([k]) => [k, 'plus'])),
        plans: { plus: clean(draft.plans.plus), pro: clean(draft.plans.pro) },
        trial_days: draft.trial_days,
        nudge_days: draft.nudge_days,
        ...(settings?.promo_codes !== undefined ? { promo_codes: draft.promo_codes } : {}),
        pay_link: draft.pay_link,
        portal: draft.portal,
      },
    });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    toast({ text: t('Premium settings saved') });
  }
  const setTier = (id: string, v: Tier | 'free') => {
    const tiers = { ...draft.tiers };
    if (v === 'free') delete tiers[id];
    else tiers[id] = v;
    set({ tiers });
  };

  const planCard = (k: Tier) => {
    const p = draft.plans[k];
    const off = k === 'pro' && !proOn;
    const save = yearlySaving(p);
    return (
      <fieldset className={`plan-edit${off ? ' off' : ''}`} key={k}>
        <legend>
          {k === 'plus' ? t('Plan 1') : t('Plan 2')}
          {k === 'pro' && (
            <button type="button" role="switch" aria-checked={proOn} aria-label={t('Offer a second plan')} className={`switch small${proOn ? ' on' : ''}`} onClick={() => setPlan('pro', { enabled: !proOn })} />
          )}
        </legend>
        <label className="field">
          <span>{t('Name')}</span>
          <input value={p.name} maxLength={20} disabled={off} onChange={(e) => setPlan(k, { name: e.target.value })} />
        </label>
        <div className="two-col">
          <label className="field">
            <span>{t('Per month (£)')}</span>
            <input inputMode="decimal" value={p.monthly_amount ?? ''} disabled={off} placeholder={t('not offered')} onChange={(e) => setPlan(k, { monthly_amount: num(e.target.value) })} />
          </label>
          <label className="field">
            <span>{t('Per year (£)')}</span>
            <input inputMode="decimal" value={p.yearly_amount ?? ''} disabled={off} placeholder={t('not offered')} onChange={(e) => setPlan(k, { yearly_amount: num(e.target.value) })} />
          </label>
        </div>
        {save > 0 && !off && <p className="muted small" style={{ margin: 0 }}>{t('Yearly saves {0}% ({1} a month)', [save, money(Math.floor(((p.yearly_amount ?? 0) / 12) * 100) / 100)])}</p>}
        <details className="price-ids">
          <summary className="small">{t('Stripe price ids')}</summary>
          <label className="field">
            <span>{t('Monthly price id')}</span>
            <input value={p.monthly_price ?? ''} disabled={off} placeholder="price_…" spellCheck={false} autoCapitalize="off" onChange={(e) => setPlan(k, { monthly_price: e.target.value })} />
          </label>
          <label className="field">
            <span>{t('Yearly price id')}</span>
            <input value={p.yearly_price ?? ''} disabled={off} placeholder="price_…" spellCheck={false} autoCapitalize="off" onChange={(e) => setPlan(k, { yearly_price: e.target.value })} />
          </label>
          <p className="muted small" style={{ margin: 0 }}>{t('From Stripe → Product catalogue → the plan → its price. The amounts above are what Kasa shows; Stripe charges the price’s own amount, so keep them the same.')}</p>
        </details>
      </fieldset>
    );
  };

  return (
    <section className="card" id="premium-admin">
      <h3>{t('Plans and Premium')}</h3>
      <div className="setting-row">
        <div className="text">
          <strong>{t('Paywall')}</strong>
          <span className="muted small">{t('When off, every feature is free for everyone.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={draft.paywall} aria-label={t('Paywall')} className={`switch${draft.paywall ? ' on' : ''}`} onClick={() => set({ paywall: !draft.paywall })} />
      </div>
      <div className="setting-row">
        <div className="text">
          <strong>{t('Admins always have Premium')}</strong>
          <span className="muted small">{t('Turn off to see the app as a free user would.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={draft.bypass} aria-label={t('Admins always have Premium')} className={`switch${draft.bypass ? ' on' : ''}`} onClick={() => set({ bypass: !draft.bypass })} />
      </div>

      <p className="label" style={{ margin: '14px 0 6px' }}>{t('Plans')}</p>
      <div className="plan-edits">
        {planCard('plus')}
        {planCard('pro')}
      </div>

      <p className="label" style={{ margin: '14px 0 6px' }}>{t('Who gets each feature')}</p>
      <div className="tier-table">
        {PREMIUM_FEATURES.map((f) => {
          const v = draft.tiers[f.id] ?? 'free';
          const opts: (Tier | 'free')[] = proOn ? ['free', 'plus', 'pro'] : ['free', 'plus'];
          return (
            <div key={f.id} className="tier-row">
              <span>{f.label()}</span>
              <div className="segmented small" role="radiogroup" aria-label={f.label()}>
                {opts.map((o) => (
                  <button key={o} type="button" role="radio" aria-checked={(v === 'pro' && !proOn ? 'plus' : v) === o} className={(v === 'pro' && !proOn ? 'plus' : v) === o ? 'on' : ''} onClick={() => setTier(f.id, o)}>
                    {o === 'free' ? t('Free') : draft.plans[o].name || o}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {proOn && <p className="muted small" style={{ margin: '6px 0 0' }}>{t('{0} includes everything in {1}.', [draft.plans.pro.name, draft.plans.plus.name])}</p>}

      <div className="two-col" style={{ marginTop: 14 }}>
        <label className="field">
          <span>{t('Free trial (days)')}</span>
          <input inputMode="numeric" value={draft.trial_days || ''} placeholder={t('none')} onChange={(e) => set({ trial_days: Math.min(60, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0)) })} />
        </label>
        <label className="field">
          <span>{t('Remind free users every (days)')}</span>
          <input inputMode="numeric" value={draft.nudge_days || ''} placeholder={t('never')} onChange={(e) => set({ nudge_days: Math.min(90, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0)) })} />
        </label>
      </div>
      <p className="muted small" style={{ margin: '4px 0 0' }}>{t('The trial is only for people who have never subscribed. Reminders start from the third time someone opens Kasa; leave empty for none.')}</p>
      {settings?.promo_codes !== undefined && (
        <div className="setting-row" style={{ marginTop: 12 }}>
          <div className="text">
            <strong>{t('Promotion codes')}</strong>
            <span className="muted small">{t('Show “Add promotion code” on the payment page. Make the codes in Stripe → Product catalogue → Coupons.')}</span>
          </div>
          <button type="button" role="switch" aria-checked={draft.promo_codes} aria-label={t('Promotion codes')} className={`switch${draft.promo_codes ? ' on' : ''}`} onClick={() => set({ promo_codes: !draft.promo_codes })} />
        </div>
      )}

      <details className="price-ids" style={{ marginTop: 12 }}>
        <summary className="small">{t('Backup payment links (optional)')}</summary>
        <label className="field">
          <span>{t('Stripe payment link')}</span>
          <input type="url" inputMode="url" placeholder="https://buy.stripe.com/…" value={draft.pay_link} onChange={(e) => set({ pay_link: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Stripe customer portal link')}</span>
          <input type="url" inputMode="url" placeholder="https://billing.stripe.com/p/login/…" value={draft.portal} onChange={(e) => set({ portal: e.target.value })} />
        </label>
        <p className="muted small" style={{ margin: 0 }}>
          {t('Leave both links empty when the stripe-billing function is set up. Kasa then makes a checkout page for each person and opens their own portal. The links are only used as a backup.')}
        </p>
      </details>
      <button type="button" className="btn primary wide" style={{ marginTop: 12 }} disabled={!dirty || busy} onClick={() => void save()}>
        {busy ? t('Saving…') : t('Save premium settings')}
      </button>
    </section>
  );
}
