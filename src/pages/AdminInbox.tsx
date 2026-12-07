import { useCallback, useEffect, useMemo, useState } from 'react';
import { Empty, errorText, useToast } from '../components/ui';
import { KIND_LABEL, STATUS_LABEL, type Message } from '../components/Contact';
import { supabase } from '../lib/supabase';
import { t, tx, locale } from '../lib/i18n';
import { sendEmail } from './AdminExtras';

const DAY = 86_400_000;
/** Complaints and data requests must be acknowledged within 30 days (Data (Use and Access) Act 2025). */
const formal = (m: Message) => m.kind === 'complaint' || m.kind === 'privacy';
const ageDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY);

export function AdminInbox({ emailOf }: { emailOf: (id: string) => string }) {
  const toast = useToast();
  const [list, setList] = useState<Message[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) {
      setMissing(true);
      setList([]);
    } else setList(data as Message[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => (list ?? []).filter((m) => show === 'all' || m.status !== 'resolved'), [list, show]);
  const openCount = (list ?? []).filter((m) => m.status === 'open').length;

  async function update(m: Message, status: Message['status']) {
    setBusy(m.id);
    const { error } = await supabase.rpc('admin_update_message', { target: m.id, new_status: status, reply_text: replies[m.id] ?? null });
    setBusy(null);
    if (error) return toast({ text: errorText(error), error: true });
    if ((replies[m.id] ?? '').trim()) sendEmail({ kind: 'reply', message: m.id });
    setReplies((r) => {
      const n = { ...r };
      delete n[m.id];
      return n;
    });
    toast({ text: status === 'resolved' ? t("Marked resolved") : status === 'acknowledged' ? t("Acknowledged") : t("Reopened") });
    await load();
    window.dispatchEvent(new Event('kasa:accounts-changed'));
  }

  if (missing) return null;

  return (
    <section className="card" id="inbox">
      <div className="card-head">
        <h3>{tx("Messages {0}", [openCount > 0 && <span className="nav-badge" style={{ marginLeft: 6 }}>{openCount}</span>])}</h3>
        <div className="segmented small">
          <button type="button" className={show === 'open' ? 'on' : ''} onClick={() => setShow('open')}>{t("To do")}</button>
          <button type="button" className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>{t("All")}</button>
        </div>
      </div>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t("Complaints and data requests need acknowledging within 30 days, then a reply without undue delay. Replies show to the person in Settings.")}
      </p>
      {!list ? (
        <div className="skeleton short" />
      ) : shown.length ? (
        <ul className="list">
          {shown.map((m) => {
            const age = ageDays(m.created_at);
            const due = formal(m) && m.status === 'open';
            const level = !due ? '' : age >= 30 ? 'bad' : age >= 21 ? 'warn' : 'info';
            return (
              <li key={m.id} className="msg">
                <div className="msg-head">
                  <span>
                    {KIND_LABEL[m.kind]} <span className="muted small">· {emailOf(m.user_id)}</span>
                  </span>
                  <span className={`pill ${m.status === 'resolved' ? 'ok' : level}`}>
                    {due ? (age >= 30 ? t("{0} days – overdue", [age]) : t("acknowledge in {0}d", [30 - age])) : STATUS_LABEL[m.status]}
                  </span>
                </div>
                <p className="msg-body">{m.body}</p>
                <span className="row-sub">
                  {new Date(m.created_at).toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  {m.acknowledged_at ? t(" · acknowledged {0}", [new Date(m.acknowledged_at).toLocaleDateString(locale())]) : ''}
                  {m.resolved_at ? t(" · resolved {0}", [new Date(m.resolved_at).toLocaleDateString(locale())]) : ''}
                </span>
                {m.reply && <p className="msg-reply"><strong>{t("Your reply:")}</strong> {m.reply}</p>}
                {m.status !== 'resolved' ? (
                  <>
                    <textarea
                      rows={2}
                      maxLength={4000}
                      placeholder={m.reply ? t("Replace your reply (optional)") : t("Reply (optional – they see this in the app)")}
                      aria-label={t("Reply")}
                      value={replies[m.id] ?? ''}
                      onChange={(e) => setReplies((r) => ({ ...r, [m.id]: e.target.value }))}
                      style={{ minHeight: 64 }}
                    />
                    <div className="row-2">
                      <button type="button" className="btn ghost small" disabled={busy === m.id} onClick={() => void update(m, 'acknowledged')}>
                        {m.status === 'acknowledged' ? t("Save reply") : t("Acknowledge")}
                      </button>
                      <button type="button" className="btn primary small" disabled={busy === m.id} onClick={() => void update(m, 'resolved')}>
                        {t("Resolve")}
                      </button>
                    </div>
                  </>
                ) : (
                  <button type="button" className="link-btn small" disabled={busy === m.id} onClick={() => void update(m, 'open')} style={{ alignSelf: 'flex-start', padding: 0 }}>
                    {t("Reopen")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>{show === 'open' ? t("Nothing waiting – all caught up.") : t("No messages yet.")}</Empty>
      )}
    </section>
  );
}
