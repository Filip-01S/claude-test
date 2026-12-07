import { useEffect, useState } from 'react';
import { errorText, useToast } from '../components/ui';
import { PREMIUM_FEATURES, usePremium } from '../lib/premium';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';

/** Admin: paywall on/off, which features are Premium, your own bypass, price and Stripe links. */
export function AdminPremium() {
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
