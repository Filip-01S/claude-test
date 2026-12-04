import { useState } from 'react';
import { useIous, type Iou, type IouDirection } from '../lib/ious';
import { balances, knownPeople, splitShare, totalsOf, type PersonBalance } from '../lib/iouBalances';
import { money, today, ukDate } from '../lib/format';
import { t, tp } from '../lib/i18n';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';

/** Income → IOUs: who owes you, and what you owe. */
export function Ious() {
  const { ious, available, loading, update, remove } = useIous();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [showSettled, setShowSettled] = useState(false);

  if (!available)
    return (
      <section className="card">
        <p className="error-text">{t('IOUs need a one-off database update (supabase/migrations/009_ious.sql).')}</p>
      </section>
    );

  const people = balances(ious);
  const totals = totalsOf(ious);
  const settled = ious.filter((i) => i.settled_on);

  async function settle(items: Iou[], label: string) {
    try {
      for (const i of items) await update(i.id, { settled_on: today() });
      toast({ text: label });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }
  async function del(i: Iou) {
    try {
      await remove(i.id);
      toast({ text: t('IOU deleted') });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }

  return (
    <div className="ious">
      <section className="card iou-totals">
        <div>
          <span className="label">{t('Owed to you')}</span>
          <strong className="income-text">{money(totals.owedToMe)}</strong>
        </div>
        <div>
          <span className="label">{t('You owe')}</span>
          <strong className={totals.iOwe > 0 ? 'spend-text' : ''}>{money(totals.iOwe)}</strong>
        </div>
      </section>

      <button type="button" className="btn primary wide" onClick={() => setAdding(true)}>
        <Icon name="plus" size={18} /> {t('Add an IOU')}
      </button>

      {loading ? null : people.length === 0 ? (
        <section className="card">
          <Empty icon="🤝">{t('Nobody owes anybody. Add an IOU when you lend money or split a bill with a friend.')}</Empty>
        </section>
      ) : (
        <ul className="list card flush">
          {people.map((p) => (
            <PersonRow
              key={p.key}
              p={p}
              open={openKey === p.key}
              onToggle={() => setOpenKey(openKey === p.key ? null : p.key)}
              onSettle={(items) => void settle(items, items.length > 1 ? t('All settled with {0}', [p.person]) : t('Settled'))}
              onDelete={(i) => void del(i)}
            />
          ))}
        </ul>
      )}

      {settled.length > 0 && (
        <section className="card">
          <button type="button" className="link-btn" aria-expanded={showSettled} onClick={() => setShowSettled((s) => !s)}>
            {tp(settled.length, '{n} settled IOU', '{n} settled IOUs')}
          </button>
          {showSettled && (
            <ul className="iou-settled">
              {settled.map((i) => (
                <li key={i.id}>
                  <span>
                    {i.person} · {i.note || ukDate(i.date)}
                  </span>
                  <span className="muted">{money(i.amount)}</span>
                  <button type="button" className="icon-btn" aria-label={t('Delete')} onClick={() => void del(i)}>
                    <Icon name="trash" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {adding && <IouSheet onClose={() => setAdding(false)} />}
    </div>
  );
}

function PersonRow({ p, open, onToggle, onSettle, onDelete }: { p: PersonBalance; open: boolean; onToggle: () => void; onSettle: (items: Iou[]) => void; onDelete: (i: Iou) => void }) {
  const theyOwe = p.net > 0;
  return (
    <li className="iou-person">
      <button type="button" className="row tappable" aria-expanded={open} onClick={onToggle}>
        <span className="row-icon" aria-hidden="true">{p.person.slice(0, 1).toLocaleUpperCase()}</span>
        <span className="row-main">
          <span className="row-title">{p.person}</span>
          <span className="row-sub">
            {p.net === 0 ? t('All square') : theyOwe ? t('Owes you') : t('You owe them')} · {tp(p.open.length, '{n} item', '{n} items')}
          </span>
        </span>
        <span className={`row-amount ${theyOwe ? 'income-text' : p.net < 0 ? 'spend-text' : ''}`}>{money(Math.abs(p.net))}</span>
      </button>
      {open && (
        <div className="iou-detail">
          <ul>
            {p.open.map((i) => (
              <li key={i.id}>
                <span className="iou-what">
                  {i.note || (i.direction === 'owed_to_me' ? t('They owe you') : t('You owe'))}
                  <span className="muted small"> · {ukDate(i.date)}</span>
                </span>
                <span className={i.direction === 'owed_to_me' ? 'income-text' : 'spend-text'}>
                  {i.direction === 'owed_to_me' ? '+' : '−'}
                  {money(i.amount)}
                </span>
                <button type="button" className="btn small" onClick={() => onSettle([i])}>
                  {t('Settled')}
                </button>
                <button type="button" className="icon-btn" aria-label={t('Delete')} onClick={() => onDelete(i)}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
          {p.open.length > 1 && (
            <button type="button" className="btn soft wide" onClick={() => onSettle(p.open)}>
              {t('Settle everything with {0}', [p.person])}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function IouSheet({ onClose }: { onClose: () => void }) {
  const { ious, add } = useIous();
  const toast = useToast();
  const [direction, setDirection] = useState<IouDirection>('owed_to_me');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [splitting, setSplitting] = useState(false);
  const [total, setTotal] = useState('');
  const [peopleCount, setPeopleCount] = useState('2');
  const [busy, setBusy] = useState(false);
  const names = knownPeople(ious);

  const share = splitShare(Number(total), Number(peopleCount));
  const value = splitting ? share : Number(amount.replace(/[£,\s]/g, ''));
  const valid = person.trim().length > 0 && value > 0 && value < 1e9;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      // Splitting several ways: everyone else owes you a share – add one IOU per person, comma-separated.
      const who = person.split(',').map((x) => x.trim()).filter(Boolean);
      const autoNote = splitting ? t('Share of {0}', [money(Number(total))]) : '';
      for (const p of who) await add({ person: p, amount: value, direction, date, note: (note.trim() || autoNote) || null });
      toast({ text: tp(who.length, 'IOU added', '{n} IOUs added') });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  return (
    <Sheet title={t('Add an IOU')} onClose={onClose}>
      <form className="stack" onSubmit={(e) => void save(e)}>
        <div className="segmented" role="group" aria-label={t('Who owes whom')}>
          <button type="button" aria-pressed={direction === 'owed_to_me'} className={direction === 'owed_to_me' ? 'on income' : ''} onClick={() => setDirection('owed_to_me')}>
            {t('They owe me')}
          </button>
          <button type="button" aria-pressed={direction === 'i_owe'} className={direction === 'i_owe' ? 'on spend' : ''} onClick={() => setDirection('i_owe')}>
            {t('I owe them')}
          </button>
        </div>
        <label className="field">
          <span>{t('Who')}</span>
          <input value={person} onChange={(e) => setPerson(e.target.value)} list="iou-people" maxLength={200} autoComplete="off" required placeholder={t('Name – or several, separated by commas')} />
          <datalist id="iou-people">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={splitting} onChange={(e) => setSplitting(e.target.checked)} />
          <span>{t('Split a bill evenly')}</span>
        </label>
        {splitting ? (
          <div className="row-2">
            <label className="field">
              <span>{t('Bill total (£)')}</span>
              <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
            </label>
            <label className="field">
              <span>{t('People, including you')}</span>
              <input inputMode="numeric" value={peopleCount} onChange={(e) => setPeopleCount(e.target.value)} />
            </label>
          </div>
        ) : (
          <label className="field">
            <span>{t('Amount (£)')}</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
        )}
        {splitting && share > 0 && <p className="small">{t('Each share: {0}', [money(share)])}</p>}
        <div className="row-2">
          <label className="field">
            <span>{t('What for (optional)')}</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
          </label>
          <label className="field">
            <span>{t('Date')}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value || today())} />
          </label>
        </div>
        <button type="submit" className="btn primary wide" disabled={busy || !valid}>
          {t('Save')}
        </button>
      </form>
    </Sheet>
  );
}
