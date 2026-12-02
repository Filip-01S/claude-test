import { useState } from 'react';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import {
  FREQUENCY_LABEL,
  daysUntil,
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
  if (days < 0) return `Overdue by ${-days} day${days === -1 ? '' : 's'}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

export function BillRow({ bill, compact, onEdit }: { bill: Bill; compact?: boolean; onEdit?: (b: Bill) => void }) {
  const { update, remove, insert, categories } = useData();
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

  return (
    <li className={`row bill ${status}`}>
      <button type="button" className="row-main as-btn" onClick={() => onEdit?.(bill)} disabled={!onEdit}>
        <span>{bill.name}</span>
        <span className={`small due ${status}`}>
          {dueText(days)} · {ukDate(bill.next_due)}
          {!compact && ` · ${FREQUENCY_LABEL[bill.frequency]}`}
        </span>
      </button>
      <span className="row-amount">{money(bill.amount)}</span>
      {!compact && (
        <button type="button" className="icon-btn paid-btn" onClick={markPaid} aria-label={`Mark ${bill.name} paid`} title="Mark paid">
          <Icon name="check" size={20} />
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
      <section className="card summary-row">
        <div>
          <span className="label">Per month (approx.)</span>
          <span className="mid">{money(monthly)}</span>
        </div>
        <div>
          <span className="label">Due in {DUE_SOON_DAYS} days</span>
          <span className={`mid ${soon.length ? 'warn-text' : ''}`}>{soon.length}</span>
        </div>
      </section>

      <button type="button" className="btn primary wide" onClick={() => setEditing('new')}>
        <Icon name="plus" size={18} /> Add bill
      </button>

      {bills.length ? (
        <ul className="list card flush">
          {bills.map((b) => (
            <BillRow key={b.id} bill={b} onEdit={setEditing} />
          ))}
        </ul>
      ) : (
        <Empty>No bills yet. Add things like rent, phone, insurance instalments or subscriptions.</Empty>
      )}
      <p className="muted small center">Tap ✓ when you've paid a bill – it logs the spending and moves the due date on.</p>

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
