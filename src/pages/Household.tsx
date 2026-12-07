import { useMemo, useState } from 'react';
import { useHousehold, type Member } from '../lib/household';
import { balancesOf, settleUp, shareOf, type HouseholdEntry } from '../lib/householdBalances';
import { useData } from '../lib/data';
import { useProfile } from '../lib/profile';
import { LockBadge, usePremium } from '../lib/premium';
import { money, parseAmount, today, ukDate } from '../lib/format';
import { t, tp } from '../lib/i18n';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';

/** Spending → Household: a shared list with the people you live with, and who owes who. */
export function HouseholdView() {
  const hh = useHousehold();
  const { profile } = useProfile();
  const { reload: reloadPlan } = usePremium();
  const toast = useToast();
  const me = profile?.id ?? '';
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState<{ to: string; amount: number } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const nameOf = useMemo(() => {
    const m = new Map(hh.members.map((x) => [x.user_id, x.name]));
    return (id: string) => (id === me ? t('You') : (m.get(id) ?? t('Former member')));
  }, [hh.members, me]);
  const balances = useMemo(() => balancesOf(hh.entries), [hh.entries]);
  const plan = useMemo(() => settleUp(balances), [balances]);

  if (!hh.available)
    return (
      <section className="card">
        <p className="error-text">{t('A shared household needs a one-off database update (supabase/migrations/014_household.sql).')}</p>
      </section>
    );
  if (hh.loading) return <section className="card"><p className="muted small">{t('Loading…')}</p></section>;
  if (!hh.household) return <NoHousehold onDone={() => void reloadPlan()} hh={hh} />;

  const mine = balances.get(me) ?? 0;
  const owner = hh.members.find((m) => m.user_id === me)?.role === 'owner';
  const shown = showAll ? hh.entries : hh.entries.slice(0, 30);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast({ text: done });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  };

  return (
    <div className="stack household">
      <section className="hero household-hero">
        <span className="label">{hh.household.name}</span>
        <span className="hero-amount">{Math.abs(mine) < 0.005 ? money(0) : money(Math.abs(mine))}</span>
        <span className="hero-sub">{Math.abs(mine) < 0.005 ? t('You’re all square') : mine > 0 ? t('You’re owed') : t('You owe')}</span>
      </section>

      {plan.length > 0 && (
        <section className="card">
          <h3>{t('To settle up')}</h3>
          <ul className="settle-list">
            {plan.map((p, i) => (
              <li key={i}>
                <span>{t('{0} pays {1}', [nameOf(p.from), nameOf(p.to)])}</span>
                <strong>{money(p.amount)}</strong>
                {p.from === me && (
                  <button type="button" className="btn small soft" onClick={() => setPaying({ to: p.to, amount: p.amount })}>
                    {t('I’ve paid')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h3>{t('Shared spending')}</h3>
          <button type="button" className="btn small primary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} /> {t('Add')}
          </button>
        </div>
        {!hh.entries.length && <Empty>{t('Nothing shared yet. Add the big shop, the energy bill or a takeaway.')}</Empty>}
        <ul className="household-entries">
          {shown.map((e) => (
            <EntryRow key={e.id} e={e} me={me} nameOf={nameOf} onDelete={() => confirm(t('Delete this shared entry for everyone?')) && void run(() => hh.removeEntry(e.id), t('Deleted'))} />
          ))}
        </ul>
        {hh.entries.length > 30 && !showAll && (
          <button type="button" className="btn ghost wide small" onClick={() => setShowAll(true)}>
            {t('Show all')}
          </button>
        )}
      </section>

      <Members
        members={hh.members}
        me={me}
        owner={owner}
        invite={hh.invite}
        onInvite={() => run(() => hh.makeInvite(), t('New invite code made'))}
        onRemove={(m) => confirm(t('Remove {0} from the household?', [m.name])) && void run(() => hh.removeMember(m.user_id), t('Removed'))}
        onLeave={() =>
          confirm(t('Leave {0}? You’ll stop seeing its shared spending.', [hh.household!.name])) &&
          void run(async () => {
            await hh.leave();
            await reloadPlan();
          }, t('You’ve left the household'))
        }
      />
      <p className="muted small household-note">
        <Icon name="lock" size={14} /> {t('Only what you add here is shared – never your own entries, budgets or settings. Shared entries aren’t end-to-end encrypted, so everyone in the household can read them.')}
      </p>

      {adding && <AddShared members={hh.members} me={me} onClose={() => setAdding(false)} onSave={hh.add} />}
      {paying && (
        <Sheet title={t('Record a payment')} onClose={() => setPaying(null)}>
          <div className="stack">
            <p>{t('You paid {0} {1}?', [nameOf(paying.to), money(paying.amount)])}</p>
            <p className="muted small">{t('Pay them in your banking app first – Kasa only keeps track.')}</p>
            <button
              type="button"
              className="btn primary wide"
              onClick={() =>
                void run(async () => {
                  await hh.add({ kind: 'settle', paid_by: me, shared_with: [paying.to], amount: paying.amount, date: today(), note: null, category: null });
                  setPaying(null);
                }, t('Payment recorded'))
              }
            >
              {t('Yes, record it')}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function EntryRow({ e, me, nameOf, onDelete }: { e: HouseholdEntry; me: string; nameOf: (id: string) => string; onDelete: () => void }) {
  const share = shareOf(e, me);
  return (
    <li className={`household-entry${e.kind === 'settle' ? ' settle' : ''}`}>
      <div className="row-main">
        <span className="row-title">{e.kind === 'settle' ? t('{0} paid {1}', [nameOf(e.paid_by), nameOf(e.shared_with[0])]) : e.note || t('Shared spending')}</span>
        <span className="row-sub">
          {ukDate(e.date)}
          {e.kind === 'expense' && <> · {t('{0} paid', [nameOf(e.paid_by)])} · {tp(e.shared_with.length, 'split {n} way', 'split {n} ways')}</>}
        </span>
      </div>
      <div className="household-amounts">
        <strong>{money(e.amount)}</strong>
        {share > 0 && <span className="muted small">{t('your share {0}', [money(share)])}</span>}
      </div>
      <button type="button" className="icon-btn" aria-label={t('Delete')} onClick={onDelete}>
        <Icon name="trash" size={16} />
      </button>
    </li>
  );
}

function Members({ members, me, owner, invite, onInvite, onRemove, onLeave }: {
  members: Member[]; me: string; owner: boolean; invite: { code: string; expires_at: string } | null;
  onInvite: () => void; onRemove: (m: Member) => void; onLeave: () => void;
}) {
  const toast = useToast();
  const share = async (code: string) => {
    const text = t('Join my household in Kasa: open Spending → Household → Join, and enter {0}', [code]);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(code);
        toast({ text: t('Code copied') });
      }
    } catch {
      /* cancelled */
    }
  };
  return (
    <section className="card">
      <h3>{t('People')}</h3>
      <ul className="member-list">
        {members.map((m) => (
          <li key={m.user_id}>
            <span className="member-avatar" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
            <span className="member-name">
              {m.user_id === me ? t('{0} (you)', [m.name]) : m.name}
              {m.role === 'owner' && <span className="pill">{t('Owner')}</span>}
            </span>
            {owner && m.user_id !== me && (
              <button type="button" className="btn small ghost" onClick={() => onRemove(m)}>
                {t('Remove')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {owner && members.length < 6 && (
        invite && Date.parse(invite.expires_at) > Date.now() ? (
          <div className="invite-box">
            <span className="muted small">{t('Invite code – single use, until {0}', [ukDate(invite.expires_at.slice(0, 10))])}</span>
            <code className="invite-code">{invite.code.replace(/(.{5})/, '$1 ')}</code>
            <div className="row-inline">
              <button type="button" className="btn small soft" onClick={() => void share(invite.code)}>{t('Share')}</button>
              <button type="button" className="btn small ghost" onClick={onInvite}>{t('New code')}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn soft wide" onClick={onInvite}>
            <Icon name="plus" size={16} /> {t('Invite someone')}
          </button>
        )
      )}
      <button type="button" className="btn ghost wide danger-text" onClick={onLeave}>
        {t('Leave household')}
      </button>
    </section>
  );
}

function AddShared({ members, me, onClose, onSave }: {
  members: Member[]; me: string; onClose: () => void;
  onSave: (row: Omit<HouseholdEntry, 'id' | 'created_at' | 'created_by' | 'household_id'>) => Promise<void>;
}) {
  const { insert } = useData();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [paidBy, setPaidBy] = useState(me);
  const [split, setSplit] = useState<string[]>(members.map((m) => m.user_id));
  const [mineToo, setMineToo] = useState(true);
  const [busy, setBusy] = useState(false);
  const value = parseAmount(amount);
  const myShare = split.includes(me) && value > 0 ? shareOf({ kind: 'expense', amount: value, shared_with: split } as HouseholdEntry, me) : 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!(value > 0) || !split.length) return;
    setBusy(true);
    try {
      await onSave({ kind: 'expense', paid_by: paidBy, shared_with: split, amount: value, date, note: note.trim() || null, category: null });
      // Your share also counts as your own spending (kept privately, like any entry).
      if (mineToo && myShare > 0) await insert('expenses', { amount: myShare, date, note: note.trim() ? `${note.trim()} #household` : '#household', category_id: null });
      toast({ text: t('Shared with the household') });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  return (
    <Sheet title={t('Add shared spending')} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field">
          <span>{t('Amount')}</span>
          <input inputMode="decimal" autoFocus placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <div className="row-2">
          <input type="text" aria-label={t('What for')} placeholder={t('What for, e.g. Big shop')} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          <input type="date" aria-label={t('Date')} value={date} onChange={(e) => setDate(e.target.value || today())} />
        </div>
        <label className="field">
          <span>{t('Paid by')}</span>
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>{m.user_id === me ? t('You') : m.name}</option>
            ))}
          </select>
        </label>
        <fieldset className="split-with">
          <legend>{t('Split equally between')}</legend>
          {members.map((m) => (
            <label key={m.user_id} className="check-row">
              <input
                type="checkbox"
                checked={split.includes(m.user_id)}
                onChange={(e) => setSplit((s) => (e.target.checked ? [...s, m.user_id] : s.filter((x) => x !== m.user_id)))}
              />
              <span>{m.user_id === me ? t('You') : m.name}</span>
            </label>
          ))}
        </fieldset>
        {myShare > 0 && (
          <label className="check-row">
            <input type="checkbox" checked={mineToo} onChange={(e) => setMineToo(e.target.checked)} />
            <span>{t('Also add my share ({0}) to my own spending', [money(myShare)])}</span>
          </label>
        )}
        <button type="submit" className="btn primary wide" disabled={busy || !(value > 0) || !split.length}>
          {t('Add')}
        </button>
      </form>
    </Sheet>
  );
}

function NoHousehold({ hh, onDone }: { hh: ReturnType<typeof useHousehold>; onDone: () => void }) {
  const { profile } = useProfile();
  const { locked, openUpgrade } = usePremium();
  const toast = useToast();
  const first = ((profile?.display_name ?? '').trim().split(/\s+/)[0] || (profile?.email ?? '').split('@')[0] || '').slice(0, 30);
  const [me, setMe] = useState(first);
  const [code, setCode] = useState('');
  const [name, setName] = useState(t('Our home'));
  const [busy, setBusy] = useState(false);
  const go = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      onDone();
      toast({ text: done });
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  };
  return (
    <div className="stack household">
      <section className="card">
        <h3>{t('Share spending with the people you live with')}</h3>
        <p className="muted small" style={{ marginTop: -4 }}>
          {t('Add the big shop, bills and takeaways to one shared list. Kasa splits them and shows who owes who. Your own entries stay private.')}
        </p>
        <label className="field">
          <span>{t('Your name (as the household sees it)')}</span>
          <input value={me} maxLength={30} onChange={(e) => setMe(e.target.value)} />
        </label>
      </section>
      <section className="card">
        <h3>{t('Join a household')}</h3>
        <div className="add-row" style={{ marginTop: 0 }}>
          <input aria-label={t('Invite code')} placeholder={t('Invite code')} autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="btn primary" disabled={busy || !me.trim() || code.replace(/\W/g, '').length < 10} onClick={() => void go(() => hh.join(code, me), t('You’ve joined the household'))}>
            {t('Join')}
          </button>
        </div>
      </section>
      <section className="card">
        <h3>
          {t('Start a household')} <LockBadge feature="household" />
        </h3>
        <p className="muted small" style={{ marginTop: -4 }}>{t('Up to 6 people. With Pro, everyone you invite gets Pro too.')}</p>
        <div className="add-row" style={{ marginTop: 0 }}>
          <input aria-label={t('Household name')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <button
            type="button"
            className="btn primary"
            disabled={busy || !me.trim() || !name.trim()}
            onClick={() => (locked('household') ? openUpgrade('household') : void go(() => hh.create(name, me), t('Household started – now invite someone')))}
          >
            {t('Start')}
          </button>
        </div>
      </section>
    </div>
  );
}
