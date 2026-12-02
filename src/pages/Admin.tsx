import { useCallback, useEffect, useState } from 'react';
import { Empty, errorText, useToast } from '../components/ui';
import { ukDate } from '../lib/format';
import { useProfile, type Profile } from '../lib/profile';
import { supabase } from '../lib/supabase';

/** Owner-only: approve or decline account requests. Shows names, emails and status – never anyone's data. */
export function Admin() {
  const { profile: me } = useProfile();
  const toast = useToast();
  const [rows, setRows] = useState<Profile[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) toast({ text: errorText(error), error: true });
    else setRows(data as Profile[]);
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(p: Profile, fn: 'approve' | 'decline' | 'reset') {
    setBusy(p.id);
    const { error } =
      fn === 'reset'
        ? await supabase.rpc('require_password_reset', { target: p.id })
        : await supabase.rpc('set_approval', { target: p.id, approve: fn === 'approve' });
    if (error) toast({ text: errorText(error), error: true });
    else toast({ text: fn === 'approve' ? `${p.email} approved` : fn === 'decline' ? `${p.email} declined` : `${p.email} will choose a new password next time` });
    await load();
    setBusy(null);
  }

  if (!me?.is_admin) return <div className="page"><section className="card"><Empty>Only the owner can see this page.</Empty></section></div>;
  if (!rows) return <div className="page"><div className="skeleton" /></div>;

  const pending = rows.filter((r) => !r.approved && !r.rejected);
  const approved = rows.filter((r) => r.approved && !r.rejected);
  const declined = rows.filter((r) => r.rejected);

  const Row = ({ p }: { p: Profile }) => (
    <li className="admin-row">
      <div className="row-main">
        <span className="row-title">
          {p.display_name || p.email}
          {p.is_admin && <span className="pill save" style={{ marginLeft: 8 }}>owner</span>}
        </span>
        <span className="row-sub">
          {p.display_name ? `${p.email} · ` : ''}
          {p.requested_via_app ? 'asked through the app' : 'created in Supabase'} · {ukDate(p.created_at.slice(0, 10))}
          {p.must_set_password ? ' · needs to set a password' : ''}
        </span>
      </div>
      {!p.is_admin && (
        <div className="admin-actions">
          {!p.approved || p.rejected ? (
            <button type="button" className="btn primary small" disabled={busy === p.id} onClick={() => void act(p, 'approve')}>
              Approve
            </button>
          ) : null}
          {!p.rejected && (
            <button type="button" className="btn ghost small" disabled={busy === p.id} onClick={() => void act(p, 'decline')}>
              {p.approved ? 'Revoke' : 'Decline'}
            </button>
          )}
          {p.approved && !p.requested_via_app && !p.must_set_password && (
            <button type="button" className="link-btn small" disabled={busy === p.id} onClick={() => void act(p, 'reset')}>
              Ask for new password
            </button>
          )}
        </div>
      )}
    </li>
  );

  return (
    <div className="page">
      <section className="card">
        <div className="card-head">
          <h3>Waiting for you</h3>
          <button type="button" className="link-btn" onClick={() => void load()}>
            Refresh
          </button>
        </div>
        {pending.length ? <ul className="list">{pending.map((p) => <Row key={p.id} p={p} />)}</ul> : <Empty>No one's waiting.</Empty>}
      </section>
      <section className="card">
        <h3>Approved ({approved.length})</h3>
        <ul className="list">{approved.map((p) => <Row key={p.id} p={p} />)}</ul>
      </section>
      {declined.length > 0 && (
        <section className="card">
          <h3>Declined or revoked</h3>
          <ul className="list">{declined.map((p) => <Row key={p.id} p={p} />)}</ul>
        </section>
      )}
      <section className="card">
        <h3>Adding someone yourself</h3>
        <ol className="admin-help">
          <li>In Supabase: Authentication → Users → <strong>Add user</strong> → <strong>Create new user</strong>, with their email and a temporary password, and tick “Auto Confirm User”.</li>
          <li>They'll appear above – tap <strong>Approve</strong>.</li>
          <li>Send them the temporary password. The first time they sign in, Quid makes them choose their own.</li>
        </ol>
        <p className="muted small">To delete an account completely, remove it in Supabase (Authentication → Users). Their data goes with it.</p>
      </section>
    </div>
  );
}

/** Number of requests waiting – for the sidebar badge. */
export function usePendingCount(enabled: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const run = () =>
      void supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('approved', false)
        .eq('rejected', false)
        .then(({ count }) => alive && setN(count ?? 0));
    run();
    const t = setInterval(run, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [enabled]);
  return n;
}
