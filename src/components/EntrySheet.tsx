import { useEffect, useRef, useState } from 'react';
import { useData } from '../lib/data';
import { monthLabel, money, parseAmount, today } from '../lib/format';
import { budgetMonth, useMonths } from '../lib/months';
import type { Expense, Income } from '../lib/types';
import { Icon, Sheet, errorText, useToast } from './ui';
import { SplitForm } from './SplitSheet';

export type EntryKind = 'expense' | 'income';

export type EntryTarget =
  | { kind: EntryKind; existing?: undefined; prefill?: { amount?: string; note?: string; refId?: string | null } }
  | { kind: 'expense'; existing: Expense }
  | { kind: 'income'; existing: Income };

/**
 * Quick add / edit for spending and income.
 * New spending: type amount → tap a category chip → saved (chip tap = save).
 */
export function EntrySheet({ target, onClose }: { target: EntryTarget; onClose: () => void }) {
  const { categories, income_sources, insert, update, remove, categoryById, sourceById, categoryColor } = useData();
  const { prefs } = useMonths();
  const toast = useToast();
  const editing = !!target.existing;

  const [kind, setKind] = useState<EntryKind>(target.kind);
  const prefill = target.existing ? undefined : target.prefill;
  const [amount, setAmount] = useState(target.existing ? target.existing.amount.toFixed(2) : (prefill?.amount ?? ''));
  const [date, setDate] = useState(target.existing?.date ?? today());
  const [note, setNote] = useState(target.existing?.note ?? prefill?.note ?? '');
  const [pick, setPick] = useState<string | null>(
    target.existing ? (target.kind === 'expense' ? target.existing.category_id : target.existing.source_id) : (prefill?.refId ?? null),
  );
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) amountRef.current?.focus();
  }, [editing]);

  const options =
    kind === 'expense'
      ? categories.map((c) => ({ id: c.id, label: c.name, emoji: c.emoji ?? '•', color: categoryColor(c.id) }))
      : income_sources.map((s) => ({ id: s.id, label: s.name, emoji: '💷', color: 'var(--income)' }));

  async function save(chosen: string | null) {
    const value = parseAmount(amount);
    if (!(value > 0)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      amountRef.current?.focus();
      return;
    }
    setBusy(true);
    const base = { amount: value, date, note: note.trim() || null };
    try {
      if (kind === 'expense') {
        const row = { ...base, category_id: chosen };
        if (target.existing) await update('expenses', target.existing.id, row);
        else {
          const created = await insert('expenses', row);
          const label = chosen ? categoryById.get(chosen)?.name : 'Spending';
          toast({
            text: `${money(value)} · ${label}`,
            action: { label: 'Undo', run: () => void remove('expenses', created.id) },
          });
        }
      } else {
        const row = { ...base, source_id: chosen };
        if (target.existing) await update('income', target.existing.id, row);
        else {
          const created = await insert('income', row);
          const label = chosen ? sourceById.get(chosen)?.name : 'Income';
          toast({
            text: `+${money(value)} · ${label}`,
            action: { label: 'Undo', run: () => void remove('income', created.id) },
          });
        }
      }
      if (editing) toast({ text: 'Saved' });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  async function del() {
    if (!target.existing || !confirm('Delete this entry?')) return;
    setBusy(true);
    try {
      await remove(target.kind === 'expense' ? 'expenses' : 'income', target.existing.id);
      toast({ text: 'Deleted' });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  const [splitting, setSplitting] = useState(false);
  const title = splitting ? 'Split spending' : editing ? (kind === 'expense' ? 'Edit spending' : 'Edit income') : 'Add';
  if (splitting && target.kind === 'expense' && target.existing)
    return (
      <Sheet title={title} onClose={onClose}>
        <SplitForm expense={target.existing} onDone={onClose} onCancel={() => setSplitting(false)} />
      </Sheet>
    );

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="entry"
        onSubmit={(e) => {
          e.preventDefault();
          void save(pick);
        }}
      >
        {!editing && (
          <div className="segmented" role="tablist">
            <button type="button" className={kind === 'expense' ? 'on spend' : ''} onClick={() => { setKind('expense'); setPick(null); }}>
              Spending
            </button>
            <button type="button" className={kind === 'income' ? 'on income' : ''} onClick={() => { setKind('income'); setPick(null); }}>
              Income
            </button>
          </div>
        )}

        <label className={`amount-field ${kind === 'expense' ? 'spend' : 'income'}${shake ? ' shake' : ''}`}>
          <span className="currency">£</span>
          <input
            ref={amountRef}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0.00"
            aria-label="Amount in pounds"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <div className="row-2">
          <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value || today())} />
          <input
            type="text"
            placeholder="Note (optional)"
            aria-label="Note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        {(() => {
          const bm = budgetMonth(date, kind === 'income' || prefs.rollSpending, prefs.rollDay);
          return bm !== date.slice(0, 7) ? <p className="muted small rolled-hint">Counts towards <span className="rolled">{monthLabel(bm)}</span></p> : null;
        })()}

        <p className="hint">
          {editing
            ? kind === 'expense'
              ? 'Category'
              : 'Source'
            : kind === 'expense'
              ? 'Tap a category to save'
              : 'Tap a source to save'}
        </p>
        <div className={`tiles${kind === 'income' ? ' sources' : ''}`}>
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={busy}
              className={`tile${pick === o.id ? ' on' : ''}`}
              onClick={() => (editing ? setPick(o.id) : void save(o.id))}
              title={o.label}
            >
              <span className="tile-icon" style={{ ['--cat' as string]: o.color }}>{o.emoji}</span>
              <span className="tile-label">{o.label}</span>
            </button>
          ))}
        </div>
        {options.length === 0 && <span className="muted small">Add some in Settings.</span>}

        {editing ? (
          <div className="actions">
            <button type="button" className="btn danger" onClick={del} disabled={busy}>
              <Icon name="trash" size={18} /> Delete
            </button>
            {kind === 'expense' && (
              <button type="button" className="btn ghost" onClick={() => setSplitting(true)} disabled={busy}>
                Split
              </button>
            )}
            <button type="submit" className="btn primary" disabled={busy}>
              Save
            </button>
          </div>
        ) : (
          <button type="submit" className="btn ghost wide small" disabled={busy}>
            Save without {kind === 'expense' ? 'category' : 'source'}
          </button>
        )}
      </form>
    </Sheet>
  );
}
