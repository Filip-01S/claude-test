import { useState } from 'react';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';
import { saveFile } from '../lib/csv';
import { billsToICS } from '../lib/ics';
import { useData } from '../lib/data';
import {
  FREQUENCY_LABEL,
  daysUntil,
  fromISODate,
  money,
  monthlyEquivalent,
  nextDueDate,
  parseAmount,
  today,
  ukDate,
} from '../lib/format';
import type { Bill, Frequency } from '../lib/types';

export const DUE_SOON_DAYS = 7;

function dueText(days: number) {
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

const badgeMonth = new Intl.DateTimeFormat('en-GB', { month: 'short' });

export function BillRow({ bill, compact, onEdit }: { bill: Bill; compact?: boolean; onEdit?: (b: Bill) => void }) {
  const { update, remove, insert, categories, categoryById } = useData();
  const toast = useToast();
  const days = daysUntil(bill.next_due);
  const status = days < 0 ? 'overdue' : days <= DUE_SOON_DAYS ? 'soon' : '';

  async function markPaid() {
    const next = nextDueDate(bill.next_due, bill.frequency);
    const msg =
      bill.frequency === 'once'
        ? `Log ${money(bill.amount)} as spending and remove "${bill.name}"?`
        : `Log ${money(bill.amount)} as spending and move "${bill.name}" to ${ukDate(next)}?`;
    if (!confirm(msg)) return;
    try {
      const billsCat = bill.category_id ?? categories.find((c) => c.name.toLowerCase() === 'bills')?.id ?? null;
      await insert('expenses', { amount: bill.amount, date: today(), category_id: billsCat, note: bill.name });
      if (bill.frequency === 'once') await remove('bills', bill.id);
      else await update('bills', bill.id, { next_due: next });
      toast({ text: `Paid ${bill.name}` });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }

  const due = fromISODate(bill.next_due);
  const catName = bill.category_id ? categoryById.get(bill.category_id)?.name : undefined;

  return (
    <li className={`row bill ${status}`}>
      <div className="date-badge" aria-hidden="true">
        <span className="d">{due.getDate()}</span>
        <span className="m">{badgeMonth.format(due)}</span>
      </div>
      <button type="button" className="row-main as-btn" onClick={() => onEdit?.(bill)} disabled={!onEdit} style={{ cursor: onEdit ? 'pointer' : 'default' }}>
        <span className="row-title">{bill.name}</span>
        <span className="row-sub">
          {ukDate(bill.next_due)} · {FREQUENCY_LABEL[bill.frequency]}
          {!compact && catName ? ` · ${catName}` : ''}
        </span>
      </button>
      <div className="row-right">
        <span className="row-amount">{money(bill.amount)}</span>
        <span className={`pill ${status}`}>{dueText(days)}</span>
      </div>
      {!compact && (
        <button type="button" className="icon-btn paid-btn" onClick={markPaid} aria-label={`Mark ${bill.name} paid`} title="Mark paid">
          <Icon name="check" size={19} />
        </button>
      )}
    </li>
  );
}

export function Bills() {
  const { bills } = useData();
  const [editing, setEditing] = useState<Bill | 'new' | null>(null);
  const monthly = bills.reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0);
  const soon = bills.filter((b) => daysUntil(b.next_due) <= DUE_SOON_DAYS);

  return (
    <div className="page">
      <div className="summary-row">
        <div className="stat">
          <span className="label">Per month (approx.)</span>
          <span className="mid">{money(monthly)}</span>
        </div>
        <div className="stat">
          <span className="label">Due in {DUE_SOON_DAYS} days</span>
          <span className={`mid ${soon.length ? 'warn-text' : ''}`}>{soon.length}</span>
        </div>
      </div>

      <button type="button" className="btn soft wide" onClick={() => setEditing('new')}>
        <Icon name="plus" size={18} /> Add bill
      </button>

      {bills.length ? (
        <section className="card">
          <ul className="list">
            {bills.map((b) => (
              <BillRow key={b.id} bill={b} onEdit={setEditing} />
            ))}
          </ul>
        </section>
      ) : (
        <section className="card">
          <Empty icon="🧾">No bills yet. Add rent, your phone contract, insurance instalments or subscriptions.</Empty>
        </section>
      )}
      {bills.length > 0 && (
        <>
          <button type="button" className="btn ghost wide" onClick={() => void saveFile('quid-bills.ics', billsToICS(bills), 'text/calendar')}>
            📅 Add bills to Calendar
          </button>
          <p className="muted small center">
            Tap ✓ when you've paid a bill – it logs the spending and moves the due date on. Calendar events repeat and remind you the
            day before; re-add them if you change a bill.
          </p>
        </>
      )}

      {editing && <BillSheet bill={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BillSheet({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const { insert, update, remove, categories } = useData();
  const toast = useToast();
  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState(bill ? bill.amount.toFixed(2) : '');
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? 'monthly');
  const [nextDue, setNextDue] = useState(bill?.next_due ?? today());
  const [categoryId, setCategoryId] = useState(bill?.category_id ?? categories.find((c) => c.name === 'Bills')?.id ?? '');
  const [note, setNote] = useState(bill?.note ?? '');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || !(value >= 0)) return toast({ text: 'Enter a name and amount', error: true });
    setBusy(true);
    const row = { name: name.trim(), amount: value, frequency, next_due: nextDue, category_id: categoryId || null, note: note.trim() || null };
    try {
      if (bill) await update('bills', bill.id, row);
      else await insert('bills', row);
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  async function del() {
    if (!bill || !confirm(`Delete "${bill.name}"?`)) return;
    try {
      await remove('bills', bill.id);
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
  }

  return (
    <Sheet title={bill ? 'Edit bill' : 'New bill'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Car insurance" required maxLength={80} />
        </label>
        <div className="row-2">
          <label>
            Amount (£)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required />
          </label>
          <label>
            How often
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {Object.entries(FREQUENCY_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-2">
          <label>
            Next due
            <input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value || today())} required />
          </label>
          <label>
            Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">None</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji ? `${c.emoji} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Note
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" maxLength={500} />
        </label>
        <div className="actions">
          {bill && (
            <button type="button" className="btn danger" onClick={del} disabled={busy}>
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}
