import { useCallback, useEffect, useMemo, useState } from 'react';
import { Empty, Sheet, errorText, useToast } from '../components/ui';
import { saveFile, toCSV } from '../lib/csv';
import { ukDate } from '../lib/format';
import { useProfile } from '../lib/profile';
import { isAdminPage, supabase } from '../lib/supabase';
import { MfaChallenge, TwoFactorSettings, useMfa } from '../components/TwoFactor';
import { AdminInbox } from './AdminInbox';
import { AdminPremium } from './AdminPremium';
import { PreviewSwitch, usePremium } from '../lib/premium';
import { t, tx, locale, tp } from '../lib/i18n';

/** One account as the admin sees it. Counts and dates only – never what anyone entered. */
interface Account {
  id: string;
  email: string | null;
  display_name: string | null;
  approved: boolean;
  rejected: boolean;
  is_admin: boolean;
  must_set_password: boolean;
  requested_via_app: boolean;
  created_at: string;
  approved_at: string | null;
  admin_note?: string | null;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  provider?: string | null;
  entries?: number | null;
  last_active?: string | null;
  premium_until?: string | null;
  premium_source?: string | null;
  stripe_status?: string | null;
}
const hasPremium = (a: Account) => a.premium_source === 'lifetime' || (!!a.premium_until && Date.parse(a.premium_until) > Date.now());
interface AuditRow {
  id: number;
  at: string;
  actor_email: string | null;
  action: string;
  target_email: string | null;
}

type Filter = 'all' | 'waiting' | 'approved' | 'declined' | 'admins';
const statusOf = (a: Account) => (a.rejected ? 'declined' : a.approved ? 'approved' : 'waiting');
const ago = (iso?: string | null) => {
  if (!iso) return t('never');
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? t('today') : days === 1 ? t('yesterday') : days < 30 ? tp(days, '{n} day ago', '{n} days ago') : ukDate(iso.slice(0, 10));
};

/** Owner-only: manage who can use Kasa. Needs two-factor once migration 004 is run. */
export function Admin() {
  const { profile: me } = useProfile();
  const mfa = useMfa();
  if (!me?.is_admin) return <div className="page"><section className="card"><Empty>{t("Only the owner can see this page.")}</Empty></section></div>;
  const needsMfa = me.terms_version !== undefined && !mfa.verified;
  if (mfa.loading) return <div className="page"><div className="skeleton" /></div>;
  // Two-factor is set up but this sign-in hasn't entered a code yet: ask for it.
  if (needsMfa && mfa.enrolled && mfa.factorId)
    return (
      <div className="page">
        <section className="card" id="admin-mfa">
          <h3>{t('Enter your two-factor code')}</h3>
          <p className="muted small">{t('Open your authenticator app and type the 6-digit code for Kasa.')}</p>
          <MfaChallenge factorId={mfa.factorId} onDone={() => void mfa.refresh()} />
        </section>
      </div>
    );
  if (needsMfa)
    return (
      <div className="page">
        <TwoFactorSettings
          mfa={mfa}
          intro={t("Admin tools can change who has access to Kasa, so they need two-factor sign-in. Set it up with an authenticator app (on iPhone, the Passwords app works) – it takes a minute.")}
        />
      </div>
    );
  return (
    <>
      <div className="page" style={{ paddingBottom: 0 }}>
        {!isAdminPage && (
          <section className="card admin-open-page">
            <div className="text">
              <strong>{t('Admin page')}</strong>
              <span className="muted small">{t('Has its own sign-in, so you can stay signed in as admin there while you try the app with a test account here.')}</span>
            </div>
            <a className="btn small soft" href={`${import.meta.env.BASE_URL}admin/`} target="kasa-admin">{t('Open')}</a>
          </section>
        )}
        <PreviewSwitch />
      </div>
      <AdminBody />
    </>
  );
}

function AdminBody() {
  const { profile: me } = useProfile();
  const toast = useToast();
  const [rows, setRows] = useState<Account[] | null>(null);
  const [full, setFull] = useState(true); // false until migration 003 is run
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await supabase.rpc('admin_list_users');
    if (r.error && /admin_list_users|PGRST202|schema cache/i.test(`${r.error.code} ${r.error.message}`)) {
      // Admin tools migration not run yet – fall back to the basic list.
      setFull(false);
      const b = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (b.error) toast({ text: errorText(b.error), error: true });
      else setRows(b.data as Account[]);
      window.dispatchEvent(new Event('kasa:accounts-changed'));
      return;
    }
    if (r.error) return toast({ text: errorText(r.error), error: true });
    setFull(true);
    setRows(r.data as Account[]);
    window.dispatchEvent(new Event('kasa:accounts-changed')); // keep the sidebar badge in step
    const a = await supabase.from('admin_audit').select('id, at, actor_email, action, target_email').order('id', { ascending: false }).limit(25);
    if (!a.error) setAudit(a.data as AuditRow[]);
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  async function call(fn: string, args: Record<string, unknown>, ok: string) {
    setBusy(true);
    const { error } = await supabase.rpc(fn, args);
    if (error) toast({ text: errorText(error), error: true });
    else toast({ text: ok });
    await load();
    setBusy(false);
    return !error;
  }

  const counts = useMemo(() => {
    const r = rows ?? [];
    const monthAgo = Date.now() - 30 * 86_400_000;
    return {
      all: r.length,
      waiting: r.filter((a) => statusOf(a) === 'waiting').length,
      approved: r.filter((a) => statusOf(a) === 'approved').length,
      declined: r.filter((a) => statusOf(a) === 'declined').length,
      admins: r.filter((a) => a.is_admin).length,
      newThisMonth: r.filter((a) => new Date(a.created_at).getTime() > monthAgo).length,
      activeThisWeek: r.filter((a) => a.last_sign_in_at && Date.now() - new Date(a.last_sign_in_at).getTime() < 7 * 86_400_000).length,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter(
      (a) =>
        (filter === 'all' || (filter === 'admins' ? a.is_admin : statusOf(a) === filter)) &&
        (!t || `${a.email ?? ''} ${a.display_name ?? ''} ${a.admin_note ?? ''}`.toLowerCase().includes(t)),
    );
  }, [rows, filter, q]);

  if (!me) return null;
  if (!rows) return <div className="page"><div className="skeleton" /></div>;

  async function approveAll() {
    const waiting = rows!.filter((a) => statusOf(a) === 'waiting');
    if (!waiting.length || !confirm(tp(waiting.length, 'Approve {n} waiting account?', 'Approve all {n} waiting accounts?'))) return;
    setBusy(true);
    for (const a of waiting) {
      const { error } = await supabase.rpc('set_approval', { target: a.id, approve: true });
      if (error) {
        toast({ text: errorText(error), error: true });
        break;
      }
    }
    toast({ text: t("Approved {0}", [waiting.length]) });
    await load();
    setBusy(false);
  }

  async function exportCsv() {
    const header = [t("Email"), t("Name"), t("Status"), t("Admin"), t("Signed up"), t("Last sign-in"), t("Email confirmed"), t("Entries"), t("Last active"), t("Note")];
    const data = rows!.map((a) => [
      a.email, a.display_name, statusOf(a), a.is_admin ? 'yes' : '', ukDate(a.created_at.slice(0, 10)),
      a.last_sign_in_at ? ukDate(a.last_sign_in_at.slice(0, 10)) : '', a.email_confirmed_at ? 'yes' : 'no',
      a.entries ?? '', a.last_active ? ukDate(a.last_active) : '', a.admin_note,
    ]);
    await saveFile(`kasa-accounts-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(header, data));
  }

  return (
    <div className="page wide-admin">
      <div className="admin-stats">
        <div className="stat"><span className="label">{t("Accounts")}</span><span className="stat-value">{counts.all}</span></div>
        <div className={`stat${counts.waiting ? ' attention' : ''}`}><span className="label">{t("Waiting")}</span><span className="stat-value">{counts.waiting}</span></div>
        <div className="stat"><span className="label">{t("New in 30 days")}</span><span className="stat-value">{counts.newThisMonth}</span></div>
        {full && <div className="stat"><span className="label">{t("Active this week")}</span><span className="stat-value">{counts.activeThisWeek}</span></div>}
      </div>

      {!full && (
        <p className="totals-check warn">
          {tx("Run {0} in Supabase to unlock sign-in details, notes, admin roles, deleting accounts and the activity log.", [<code>{t("supabase/migrations/003_admin_tools.sql")}</code>])}
        </p>
      )}

      <section className="card">
        <div className="admin-tools">
          <input type="search" placeholder={t("Search name, email or note")} aria-label={t("Search accounts")} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="admin-tool-btns">
            {counts.waiting > 0 && (
              <button type="button" className="btn primary small" disabled={busy} onClick={() => void approveAll()}>
                {t("Approve all waiting")}
              </button>
            )}
            <button type="button" className="btn ghost small" onClick={() => void exportCsv()}>
              {t("Export CSV")}
            </button>
            <button type="button" className="btn ghost small" onClick={() => void load()}>
              {t("Refresh")}
            </button>
          </div>
        </div>
        <div className="filter-chips" role="tablist">
          {(['all', 'waiting', 'approved', 'declined', 'admins'] as Filter[]).map((f) => (
            <button key={f} type="button" role="tab" className={`chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>
              {t(f[0].toUpperCase() + f.slice(1))} <span className="chip-n">{counts[f]}</span>
            </button>
          ))}
        </div>

        {shown.length ? (
          <ul className="list">
            {shown.map((a) => (
              <li key={a.id} className="admin-row">
                <button type="button" className="row tappable admin-open" onClick={() => setOpen(a)}>
                  <span className={`dot status-${statusOf(a)}`} aria-hidden="true" />
                  <span className="row-main">
                    <span className="row-title">
                      {a.display_name || a.email}
                      {a.is_admin && <span className="pill save" style={{ marginLeft: 8 }}>{t("admin")}</span>}
                      {a.id === me.id && <span className="pill" style={{ marginLeft: 6 }}>{t("you")}</span>}
                      {hasPremium(a) && <span className="pill premium-pill" style={{ marginLeft: 6 }}>{t("Premium")}</span>}
                    </span>
                    <span className="row-sub">
                      {a.display_name ? `${a.email} · ` : ''}
                      {t(statusOf(a))}
                      {full ? t(" · last sign-in {0}", [ago(a.last_sign_in_at)]) : t(" · joined {0}", [ukDate(a.created_at.slice(0, 10))])}
                      {a.admin_note ? ` · ${a.admin_note}` : ''}
                    </span>
                  </span>
                </button>
                {statusOf(a) === 'waiting' && (
                  <button type="button" className="btn primary small" disabled={busy} onClick={() => void call('set_approval', { target: a.id, approve: true }, `${a.email} approved`)}>
                    {t("Approve")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t("No accounts match.")}</Empty>
        )}
      </section>

      <AdminPremium />

      <AdminInbox emailOf={(id) => rows.find((r) => r.id === id)?.email ?? t("deleted account")} />

      {full && (
        <section className="card">
          <h3>{t("Activity")}</h3>
          {audit.length ? (
            <ul className="list audit">
              {audit.map((r) => (
                <li key={r.id} className="row">
                  <span className="row-main">
                    <span className="row-title">
                      {r.action} {r.target_email ? <span className="muted">· {r.target_email}</span> : null}
                    </span>
                    <span className="row-sub">
                      {r.actor_email ?? 'someone'} · {new Date(r.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{t("Nothing yet. Approvals and other changes will be listed here.")}</Empty>
          )}
        </section>
      )}

      <section className="card">
        <h3>{t("Adding someone yourself")}</h3>
        <ol className="admin-help">
          <li>{tx("In Supabase: Authentication → Users → {0} → {1}, with their email and a temporary password, and tick “Auto Confirm User”.", [<strong>{t("Add user")}</strong>, <strong>{t("Create new user")}</strong>])}</li>
          <li>{t("They'll appear above – approve them.")}</li>
          <li>{t("Send them the temporary password. The first time they sign in, Kasa makes them choose their own.")}</li>
        </ol>
      </section>

      {open && <AccountSheet a={rows.find((x) => x.id === open.id) ?? open} me={me.id} full={full} busy={busy} call={call} onClose={() => setOpen(null)} />}
    </div>
  );
}

function AccountSheet({
  a,
  me,
  full,
  busy,
  call,
  onClose,
}: {
  a: Account;
  me: string;
  full: boolean;
  busy: boolean;
  call: (fn: string, args: Record<string, unknown>, ok: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [note, setNote] = useState(a.admin_note ?? '');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);
  const self = a.id === me;
  const st = statusOf(a);
  const premiumReady = !!usePremium().settings;

  return (
    <Sheet title={a.display_name || a.email || t("Account")} onClose={onClose}>
      <div className="form">
        <dl className="details">
          <dt>{t("Email")}</dt><dd>{a.email}</dd>
          <dt>{t("Status")}</dt><dd className={`status-text-${st}`}>{st === 'waiting' ? t("Waiting for approval") : st === 'approved' ? t("Approved") : t("Declined / revoked")}{a.is_admin ? t(" · admin") : ''}</dd>
          <dt>{t("Joined")}</dt><dd>{ukDate(a.created_at.slice(0, 10))} · {a.requested_via_app ? t("asked through the app") : t("created in Supabase")}</dd>
          {full && (
            <>
              <dt>{t("Sign-in")}</dt><dd>{a.provider === 'email' ? t("Email & password") : a.provider}{a.must_set_password ? t(" · must choose a password") : ''}</dd>
              <dt>{t("Email confirmed")}</dt><dd>{a.email_confirmed_at ? t("Yes") : t("Not yet")}</dd>
              <dt>{t("Last sign-in")}</dt><dd>{ago(a.last_sign_in_at)}</dd>
              <dt>{t("Entries")}</dt><dd>{a.entries ?? 0}{a.last_active ? t(" · last on {0}", [ukDate(a.last_active)]) : ''}</dd>
            </>
          )}
        </dl>
        {full && <p className="muted small" style={{ margin: 0 }}>{t("You can see how many entries there are and when, never what they are.")}</p>}

        {!self && (
          <div className="admin-actions">
            {st !== 'approved' && (
              <button type="button" className="btn primary" disabled={busy} onClick={() => void call('set_approval', { target: a.id, approve: true }, `${a.email} approved`)}>
                {t("Approve")}
              </button>
            )}
            {st !== 'declined' && (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => void call('set_approval', { target: a.id, approve: false }, st === 'approved' ? t('{0} revoked', [a.email]) : t('{0} declined', [a.email]))}>
                {st === 'approved' ? t("Revoke access") : t("Decline")}
              </button>
            )}
            {full && (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => void call('set_admin', { target: a.id, make: !a.is_admin }, a.is_admin ? t("Admin removed") : t("{0} is now an admin", [a.email]))}>
                {a.is_admin ? t("Remove admin") : t("Make admin")}
              </button>
            )}
            {(!a.provider || a.provider === 'email') && !a.must_set_password && (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => void call('require_password_reset', { target: a.id }, t("They’ll choose a new password next time"))}>
                {t("Ask for new password")}
              </button>
            )}
          </div>
        )}

        {premiumReady && (
          <div className="premium-admin-row">
            <p className="label" style={{ margin: 0 }}>
              {t('Premium')}:{' '}
              <span className="muted">
                {a.premium_source === 'lifetime'
                  ? t('for life')
                  : hasPremium(a)
                    ? t('until {0}', [ukDate(a.premium_until!.slice(0, 10))]) + (a.premium_source === 'stripe' ? ` · Stripe (${a.stripe_status ?? ''})` : '')
                    : t('none')}
              </span>
            </p>
            <div className="admin-actions">
              <button type="button" className="btn ghost small" disabled={busy} onClick={() => void call('admin_set_premium', { target: a.id, days: 31 }, t('Premium given'))}>
                {t('+1 month')}
              </button>
              <button type="button" className="btn ghost small" disabled={busy} onClick={() => void call('admin_set_premium', { target: a.id, days: 365 }, t('Premium given'))}>
                {t('+1 year')}
              </button>
              <button type="button" className="btn ghost small" disabled={busy || a.premium_source === 'lifetime'} onClick={() => void call('admin_set_premium', { target: a.id, lifetime: true }, t('Premium given'))}>
                {t('For life')}
              </button>
              {hasPremium(a) && a.premium_source !== 'stripe' && (
                <button type="button" className="btn ghost small" disabled={busy} onClick={() => void call('admin_set_premium', { target: a.id }, t('Premium removed'))}>
                  {t('Remove')}
                </button>
              )}
            </div>
            {a.premium_source === 'stripe' && <p className="muted small" style={{ margin: 0 }}>{t('Paid through Stripe – refunds and cancellations are done in your Stripe dashboard.')}</p>}
          </div>
        )}

        {full && (
          <label>
            {t("Private note")}
            <div className="add-row" style={{ marginTop: 0 }}>
              <input value={note} maxLength={500} placeholder={t("Only admins see this")} aria-label={t("Private note")} onChange={(e) => setNote(e.target.value)} />
              <button type="button" className="btn" disabled={busy || note === (a.admin_note ?? '')} onClick={() => void call('set_admin_note', { target: a.id, note }, t("Note saved"))}>
                {t("Save")}
              </button>
            </div>
          </label>
        )}

        {full && !self && (
          <div className="danger-zone card" style={{ padding: 14 }}>
            {!deleting ? (
              <button type="button" className="btn danger wide" onClick={() => setDeleting(true)}>
                {t("Delete account and all their data…")}
              </button>
            ) : (
              <>
                <p className="small" style={{ marginTop: 0 }}>
                  {tx("This permanently deletes the sign-in and every entry, bill and goal for this account. Type {0} to confirm.", [<strong>{a.email}</strong>])}
                </p>
                <input value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} placeholder={a.email ?? ''} aria-label={t("Type their email to confirm")} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
                <div className="actions">
                  <button type="button" className="btn ghost" onClick={() => setDeleting(false)}>
                    {t("Cancel")}
                  </button>
                  <button
                    type="button"
                    className="btn danger solid"
                    disabled={busy || confirmEmail.trim().toLowerCase() !== (a.email ?? '').toLowerCase()}
                    onClick={() => void call('delete_account', { target: a.id, confirm_email: confirmEmail }, t("Account deleted")).then((ok) => ok && onClose())}
                  >
                    {t("Delete for good")}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Number of requests waiting – for the sidebar badge. */
export function usePendingCount(enabled: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    // Accounts waiting for approval + messages not yet looked at.
    const run = () =>
      void Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('approved', false).eq('rejected', false),
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      ]).then(([a, m]) => alive && setN((a.count ?? 0) + (m.error ? 0 : (m.count ?? 0))));
    run();
    const t = setInterval(run, 60_000);
    window.addEventListener('kasa:accounts-changed', run);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener('kasa:accounts-changed', run);
    };
  }, [enabled]);
  return n;
}
