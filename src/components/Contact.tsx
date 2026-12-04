import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { CONTACT_EMAIL } from '../lib/legal';
import { friendlyDate } from '../lib/format';
import { Sheet, errorText, useToast } from './ui';
import { t, tx } from '../lib/i18n';

export type MessageKind = 'feedback' | 'bug' | 'privacy' | 'complaint' | 'other';
export interface Message {
  id: string;
  user_id: string;
  kind: MessageKind;
  body: string;
  status: 'open' | 'acknowledged' | 'resolved';
  reply: string | null;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

export const KIND_LABEL: Record<MessageKind, string> = {
  feedback: t('Idea or feedback'),
  bug: t('Something isn’t working'),
  privacy: t('My data / privacy request'),
  complaint: t('Complaint'),
  other: t('Something else'),
};

export const STATUS_LABEL: Record<Message['status'], string> = { open: t('Sent'), acknowledged: t('Seen'), resolved: t('Resolved') };

/** True when the messages table exists (migration 004 has been run). */
export function useMyMessages() {
  const [list, setList] = useState<Message[] | null>(null);
  const [available, setAvailable] = useState(true);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) {
      setAvailable(false);
      setList([]);
    } else {
      setAvailable(true);
      setList(data as Message[]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { list, available, reload: load };
}

export function ContactSheet({ onClose, initialKind = 'feedback', onSent }: { onClose: () => void; initialKind?: MessageKind; onSent?: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<MessageKind>(initialKind);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.from('messages').insert({ kind, body: text.slice(0, 4000) });
    setBusy(false);
    if (error) {
      if (/messages/.test(error.message) && /schema cache|does not exist/.test(error.message))
        return setErr(CONTACT_EMAIL ? t("Messages aren't set up yet – please email {0}.", [CONTACT_EMAIL]) : t("Messages aren't set up yet."));
      return setErr(errorText(error));
    }
    toast({ text: kind === 'complaint' || kind === 'privacy' ? t("Sent – you'll get a reply within 30 days") : t("Sent – thank you") });
    onSent?.();
    onClose();
  }

  return (
    <Sheet title={t("Contact & complaints")} onClose={onClose}>
      <form onSubmit={send} className="stack">
        <label className="field">
          <span>{t("What's it about?")}</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as MessageKind)}>
            {(Object.keys(KIND_LABEL) as MessageKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t("Message")}</span>
          <textarea
            rows={6}
            maxLength={4000}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              kind === 'privacy'
                ? t("e.g. a copy of my data, a correction, or a question about how my data is used")
                : kind === 'complaint'
                  ? t("Tell us what happened and what you would like us to do")
                  : t("Tell us anything – ideas, problems, questions")
            }
          />
        </label>
        {(kind === 'complaint' || kind === 'privacy') && (
          <p className="muted small" style={{ margin: 0 }}>
            {t("We'll acknowledge this within 30 days and tell you the outcome. You can also complain to the Information Commissioner's Office (ico.org.uk) at any time.")}
          </p>
        )}
        <p className="muted small" style={{ margin: 0 }}>
          {tx("Your reply appears under Settings → Contact & complaints{0}.", [CONTACT_EMAIL ? `. You can also email ${CONTACT_EMAIL}` : ''])}
        </p>
        {err && <p className="error-text small">{err}</p>}
        <button className="btn primary wide" disabled={busy || !body.trim()}>
          {busy ? t("Sending…") : t("Send")}
        </button>
      </form>
    </Sheet>
  );
}

/** Settings card: write to the owner and see replies. */
export function ContactCard() {
  const { list, available, reload } = useMyMessages();
  const [open, setOpen] = useState(false);
  return (
    <section className="card" id="contact">
      <h3>{t("Contact & complaints")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>{t("Ideas, problems, data requests or complaints – they come straight to the person who runs Kasa.")}</p>
      <button type="button" className="btn soft wide" onClick={() => setOpen(true)}>
        {t("Write a message")}
      </button>
      {available && list && list.length > 0 && (
        <ul className="list messages-mine">
          {list.slice(0, 5).map((m) => (
            <li key={m.id} className="msg">
              <div className="msg-head">
                <span>{KIND_LABEL[m.kind]}</span>
                <span className={`pill ${m.status === 'resolved' ? 'ok' : m.status === 'acknowledged' ? 'info' : ''}`}>{STATUS_LABEL[m.status]}</span>
              </div>
              <p className="msg-body">{m.body}</p>
              {m.reply && <p className="msg-reply"><strong>{t("Reply:")}</strong> {m.reply}</p>}
              <span className="row-sub">{friendlyDate(m.created_at.slice(0, 10))}</span>
            </li>
          ))}
        </ul>
      )}
      {open && <ContactSheet onClose={() => setOpen(false)} onSent={() => void reload()} />}
    </section>
  );
}
