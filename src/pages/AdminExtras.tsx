import { useEffect, useMemo, useState } from 'react';
import { errorText, useToast } from '../components/ui';
import { PREMIUM_FEATURES, money, plansOf, usePremium, type AppSettings, type Tier } from '../lib/premium';
import { supabase } from '../lib/supabase';
import { lang, locale, t, tp } from '../lib/i18n';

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

export function revenueOf(rows: AccountLite[], s: AppSettings | null) {
  const plans = plansOf(s);
  const subs = rows.filter(paying);
  const by = (tier: Tier, interval: 'month' | 'year') => subs.filter((a) => (a.premium_tier ?? 'plus') === tier && (a.premium_interval ?? 'month') === interval);
  const renewing = subs.filter((a) => !cancelling(a) && a.stripe_status !== 'trialing' && a.stripe_status !== 'past_due');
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

export function AdminSignups({ onChange }: { onChange?: () => void }) {
  const { settings, reload } = usePremium();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!settings || settings.open_signups === undefined) return null;
  const open = settings.open_signups;
  async function flip() {
    if (!open && !confirm(t('Let anyone create an account without waiting? Everyone waiting now is approved too (not anyone you declined).'))) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('admin_set_open_signups', { open: !open });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    await reload();
    onChange?.();
    toast({ text: open ? t('New accounts now wait for approval') : Number(data) > 0 ? t('Sign-ups open – {0} waiting approved', [Number(data)]) : t('Sign-ups open') });
  }
  return (
    <section className="card" id="admin-signups">
      <div className="setting-row">
        <div className="text">
          <strong>{t('Open sign-ups')}</strong>
          <span className="muted small">
            {open ? t('Anyone can create an account and start straight away. You can still decline or revoke any account.') : t('New accounts wait until you approve them.')}
          </span>
        </div>
        <button type="button" role="switch" aria-checked={open} aria-label={t('Open sign-ups')} disabled={busy} className={`switch${open ? ' on' : ''}`} onClick={() => void flip()} />
      </div>
    </section>
  );
}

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

interface StripeDetails {
  customer: string | null;
  subscription: {
    id: string;
    status: string;
    cancel_at_period_end: boolean;
    cancel_at: number | null;
    period_end: number | null;
    amount: number | null;
    currency: string;
    interval: string | null;
  } | null;
  invoices: { id: string; number: string | null; created: number; amount_paid: number; total: number; currency: string; status: string | null; url: string | null }[];
}

const ADMIN_BILLING = (import.meta.env?.VITE_ADMIN_BILLING_FUNCTION as string | undefined)?.trim() || 'admin-billing';

async function adminBilling(body: Record<string, unknown>): Promise<{ data?: unknown; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke(ADMIN_BILLING, { body });
    if (!error) return { data };
    const ctx = (error as { context?: Response }).context;
    const out = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    return { error: (out?.error as string) ?? 'unavailable' };
  } catch {
    return { error: 'unavailable' };
  }
}

function billingError(code: string) {
  switch (code) {
    case 'key_permissions': return t('The Stripe key needs more permissions – see docs/stripe-setup.md.');
    case 'already_refunded': return t('That payment was already refunded.');
    case 'nothing_paid': return t('Nothing was paid on that invoice.');
    case 'not_admin': return t('Sign in with two-factor to do this.');
    default: return t('Stripe couldn’t be reached. Is the admin-billing function deployed?');
  }
}

const cash = (pence: number, cur: string) =>
  new Intl.NumberFormat(locale(), { style: 'currency', currency: cur.toUpperCase() }).format(pence / 100);
const day = (s: number) => new Date(s * 1000).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminStripe({ target, email }: { target: string; email: string | null }) {
  const toast = useToast();
  const [d, setD] = useState<StripeDetails | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await adminBilling({ action: 'details', target });
    if (r.error) setErr(r.error);
    else {
      setErr(null);
      setD(r.data as StripeDetails);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const act = async (body: Record<string, unknown>, ask: string, ok: string) => {
    if (!confirm(ask)) return;
    setBusy(true);
    const r = await adminBilling({ ...body, target });
    setBusy(false);
    if (r.error) return toast({ text: billingError(r.error), error: true });
    toast({ text: ok });
    void load();
  };

  if (err) return <p className="muted small" id="admin-stripe" style={{ margin: 0 }}>{billingError(err)}</p>;
  if (!d) return <p className="muted small" id="admin-stripe" style={{ margin: 0 }}>{t('Loading Stripe details…')}</p>;
  if (!d.customer) return null;
  const s = d.subscription;
  const live = s && !['canceled', 'incomplete_expired'].includes(s.status);

  return (
    <div className="admin-stripe" id="admin-stripe">
      {s && (
        <p className="small" style={{ margin: 0 }}>
          <strong>{t('Stripe')}:</strong> {s.status}
          {s.amount !== null && ` · ${cash(s.amount, s.currency)}/${s.interval === 'year' ? t('year') : t('month')}`}
          {s.period_end && live && ` · ${s.cancel_at_period_end ? t('ends {0}', [day(s.period_end)]) : t('renews {0}', [day(s.period_end)])}`}
        </p>
      )}
      {live && (
        <div className="admin-actions">
          {s!.cancel_at_period_end ? (
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => void act({ action: 'resume' }, t('Keep {0}’s subscription going?', [email ?? '']), t('Subscription resumed'))}>
              {t('Undo cancel')}
            </button>
          ) : (
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => void act({ action: 'cancel' }, t('Cancel {0}’s subscription at the end of this period?', [email ?? '']), t('Subscription will end'))}>
              {t('Cancel at period end')}
            </button>
          )}
          <button type="button" className="btn ghost small danger-text" disabled={busy} onClick={() => void act({ action: 'cancel', now: true }, t('Cancel {0}’s subscription now? Premium ends straight away.', [email ?? '']), t('Subscription cancelled'))}>
            {t('Cancel now')}
          </button>
        </div>
      )}
      {d.invoices.length > 0 && (
        <ul className="admin-invoices">
          {d.invoices.map((i) => (
            <li key={i.id}>
              <span>
                {day(i.created)} · {cash(i.total, i.currency)} <span className="muted">{i.status ?? ''}</span>
              </span>
              <span className="admin-actions" style={{ margin: 0 }}>
                {i.url && (
                  <a className="btn ghost small" href={i.url} target="_blank" rel="noreferrer">
                    {t('View')}
                  </a>
                )}
                {i.amount_paid > 0 && (
                  <button type="button" className="btn ghost small" disabled={busy} onClick={() => void act({ action: 'refund', invoice: i.id }, t('Refund {0} to {1}?', [cash(i.amount_paid, i.currency), email ?? '']), t('Refunded'))}>
                    {t('Refund')}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type EmailBody = { kind: 'approved'; target: string } | { kind: 'reply'; message: string } | { kind: 'test' } | { kind: 'newsletter'; subject: string; body: string; test: boolean; lang?: 'en' | 'pl' };
type EmailResult = { ok?: boolean; to?: string; sent?: number; failed?: number; error?: string; detail?: string };

async function invokeEmail(body: EmailBody): Promise<EmailResult> {
  const { data, error } = await supabase.functions.invoke('send-email', { body: { lang: lang(), ...body } });
  if (!error) return (data ?? {}) as EmailResult;
  const res = (error as { context?: Response }).context;
  const parsed = res && typeof res.json === 'function' ? await res.json().catch(() => null) : null;
  return (parsed as EmailResult) ?? { error: 'network' };
}

export function emailProblem(r: EmailResult): string | null {
  if (r.ok) return null;
  if (r.error === 'not_configured') return t('Emails are not set up: add the SMTP_ secrets (or RESEND_API_KEY) to the send-email function in Supabase.');
  if (r.error === 'send_failed') return t('The email provider refused it: {0}', [r.detail || t('unknown reason')]);
  if (r.error === 'network') return t('Could not reach the send-email function. Is it deployed?');
  return t('Email not sent ({0})', [r.error ?? '?']);
}

/** Sends a user email after an admin action. Calls onProblem with a readable reason if it didn't go. */
export function sendEmail(body: EmailBody, onProblem?: (text: string) => void) {
  if (!import.meta.env?.VITE_EMAILS) return;
  void invokeEmail(body)
    .then((r) => {
      const p = emailProblem(r);
      if (p) onProblem?.(p);
    })
    .catch(() => onProblem?.(t('Could not reach the send-email function. Is it deployed?')));
}

export function AdminEmailTest() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  if (!import.meta.env?.VITE_EMAILS) return null;
  async function test() {
    setBusy(true);
    setResult(null);
    const r = await invokeEmail({ kind: 'test' }).catch(() => ({ error: 'network' }) as EmailResult);
    setBusy(false);
    const p = emailProblem(r);
    if (p) {
      setResult(p);
      toast({ text: p, error: true });
    } else {
      const ok = t('Test email sent to {0}. Check spam too.', [r.to ?? '']);
      setResult(ok);
      toast({ text: ok });
    }
  }
  return (
    <section className="card" id="admin-email-test">
      <div className="setting-row">
        <div className="text">
          <strong>{t('Emails')}</strong>
          <span className="muted small">{result ?? t('Send yourself a test email to check approval and reply emails work.')}</span>
        </div>
        <button type="button" className="btn small soft" disabled={busy} onClick={() => void test()}>
          {busy ? t('Sending…') : t('Send test email')}
        </button>
      </div>
    </section>
  );
}

interface SentNewsletter {
  id: string;
  subject: string;
  lang: 'en' | 'pl';
  recipients: number;
  sent_at: string;
}

/** Write and send the monthly newsletter. Admins see only how many people subscribed, never who. */
export function AdminNewsletter() {
  const toast = useToast();
  const [nlLang, setNlLang] = useState<'en' | 'pl'>('pl');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<SentNewsletter[]>([]);
  const load = () => {
    void supabase.rpc('newsletter_counts').then(({ data }) => setCounts(Object.fromEntries(((data ?? []) as { lang: string; subscribers: number }[]).map((r) => [r.lang, Number(r.subscribers)]))));
    void supabase
      .from('newsletters')
      .select('id, subject, lang, recipients, sent_at')
      .order('sent_at', { ascending: false })
      .limit(5)
      .then(({ data }) => setHistory((data ?? []) as SentNewsletter[]));
  };
  useEffect(load, []);
  if (!import.meta.env?.VITE_EMAILS) return null;
  const n = counts[nlLang] ?? 0;
  const ready = subject.trim() && body.trim();

  async function send(test: boolean) {
    if (!test && !window.confirm(t('Send “{0}” to {1} subscribers?', [subject.trim(), n]))) return;
    setBusy(true);
    const r = await invokeEmail({ kind: 'newsletter', subject: subject.trim(), body: body.trim(), test, lang: nlLang }).catch(() => ({ error: 'network' }) as EmailResult);
    setBusy(false);
    const p = emailProblem(r);
    if (p) return toast({ text: p, error: true });
    if (test) toast({ text: t('Test sent to {0}.', [r.to ?? '']) });
    else {
      toast({ text: t('Newsletter sent to {0} people.', [r.sent ?? 0]) + (r.failed ? ' ' + t('{0} failed.', [r.failed]) : '') });
      setSubject('');
      setBody('');
      load();
    }
  }

  return (
    <section className="card" id="admin-newsletter">
      <h3>{t('Newsletter')}</h3>
      <div className="stack">
        <div className="segmented" role="tablist">
          {(['pl', 'en'] as const).map((l) => (
            <button key={l} type="button" role="tab" aria-selected={nlLang === l} className={nlLang === l ? 'on' : ''} onClick={() => setNlLang(l)}>
              {l === 'pl' ? t('Polish ({0})', [counts.pl ?? 0]) : t('English ({0})', [counts.en ?? 0])}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{t('Subject')}</span>
          <input maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('Message')}</span>
          <textarea rows={8} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('Plain text. Leave a blank line between paragraphs.')} />
        </label>
        <p className="muted small">{t('Only people who turned the newsletter on get it, in the language they chose. Every email has a one-click unsubscribe link.')}</p>
        <div className="row-2">
          <button type="button" className="btn soft" disabled={busy || !ready} onClick={() => void send(true)}>
            {t('Send me a test')}
          </button>
          <button type="button" className="btn primary" id="send-newsletter" disabled={busy || !ready || n === 0} onClick={() => void send(false)}>
            {busy ? t('Sending…') : t('Send to {0}', [n])}
          </button>
        </div>
        {history.length > 0 && (
          <ul className="list">
            {history.map((h) => (
              <li key={h.id} className="row">
                <span className="row-main">
                  <span className="row-title">{h.subject}</span>
                  <span className="row-sub">{`${new Date(h.sent_at).toLocaleDateString('en-GB')} · ${h.lang.toUpperCase()}`}</span>
                </span>
                <span className="row-amount">{h.recipients}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
