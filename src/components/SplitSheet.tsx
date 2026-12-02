import { useState } from 'react';
import { useData } from '../lib/data';
import { money, parseAmount } from '../lib/format';
import type { Expense } from '../lib/types';
import { Icon, errorText, useToast } from './ui';

/** Split one spending entry into several parts with different categories (e.g. a Tesco shop: food + household). */
export function SplitForm({ expense, onDone, onCancel }: { expense: Expense; onDone: () => void; onCancel: () => void }) {
  const { categories, update, insert } = useData();
  const toast = useToast();
  const [parts, setParts] = useState(() => [
    { amount: expense.amount.toFixed(2), cat: expense.category_id ?? '' },
    { amount: '', cat: '' },
  ]);
  const [busy, setBusy] = useState(false);
  const values = parts.map((p) => (p.amount.trim() ? parseAmount(p.amount) : 0));
  const sum = Math.round(values.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0) * 100) / 100;
  const remaining = Math.round((expense.amount - sum) * 100) / 100;
  const valid = parts.length >= 2 && values.every((v) => v > 0) && Math.abs(remaining) < 0.005;

  const set = (i: number, p: Partial<(typeof parts)[number]>) => setParts((ps) => ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  // Typing a later part takes the amount from the first part, so the total stays the same.
  const setAmount = (i: number, v: string) => {
    setParts((ps) => {
      const next = ps.map((x, j) => (j === i ? { ...x, amount: v } : x));
      if (i > 0) {
        const others = next.slice(1).reduce((s, x) => s + (parseAmount(x.amount) || 0), 0);
        const first = Math.round((expense.amount - others) * 100) / 100;
        if (first > 0) next[0] = { ...next[0], amount: first.toFixed(2) };
      }
      return next;
    });
  };

  async function save() {
    if (!valid) return;
    setBusy(true);
    try {
      await update('expenses', expense.id, { amount: values[0], category_id: parts[0].cat || null });
      for (let i = 1; i < parts.length; i++)
        await insert('expenses', { amount: values[i], category_id: parts[i].cat || null, date: expense.date, note: expense.note });
      toast({ text: `Split into ${parts.length} entries` });
      onDone();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  return (
    <div className="form">
      <p className="muted small" style={{ margin: 0 }}>
        Split <strong>{money(expense.amount)}</strong>
        {expense.note ? ` (${expense.note})` : ''} into parts with their own categories.
      </p>
      {parts.map((p, i) => (
        <div key={i} className="split-row">
          <label className="target-input">
            <span>£</span>
            <input inputMode="decimal" value={p.amount} placeholder="0.00" aria-label={`Part ${i + 1} amount`} onChange={(e) => setAmount(i, e.target.value)} />
          </label>
          <select value={p.cat} onChange={(e) => set(i, { cat: e.target.value })} aria-label={`Part ${i + 1} category`}>
            <option value="">Uncategorised</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji ? `${c.emoji} ` : ''}
                {c.name}
              </option>
            ))}
          </select>
          {i > 1 && (
            <button type="button" className="icon-btn danger-text" aria-label={`Remove part ${i + 1}`} onClick={() => setParts((ps) => ps.filter((_, j) => j !== i))}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      ))}
      <button type="button" className="btn ghost small" onClick={() => setParts((ps) => [...ps, { amount: '', cat: '' }])}>
        <Icon name="plus" size={16} /> Add part
      </button>
      <p className={`small ${Math.abs(remaining) < 0.005 ? 'ok-text' : 'warn-text'}`} style={{ margin: 0 }}>
        {Math.abs(remaining) < 0.005 ? '✓ Parts add up' : remaining > 0 ? `${money(remaining)} still to assign` : `${money(-remaining)} too much`}
      </p>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn primary" onClick={() => void save()} disabled={!valid || busy}>
          Split
        </button>
      </div>
    </div>
  );
}
