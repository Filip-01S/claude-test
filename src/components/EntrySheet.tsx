import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../lib/data';
import { monthLabel, money, parseAmount, today } from '../lib/format';
import { budgetMonth, useMonths } from '../lib/months';
import type { Expense, Income } from '../lib/types';
import { Icon, Sheet, errorText, useToast } from './ui';
import { SplitForm } from './SplitSheet';
import { addTag, tagTotals, tagsOf } from '../lib/tags';
import { t, tx } from '../lib/i18n';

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
  const { categories, income_sources, insert, update, remove, categoryById, sourceById, categoryColor, expenses, income } = useData();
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
  // Recent tags across spending and income, as quick-add chips.
  const recentTags = useMemo(() => tagTotals([...expenses, ...income]).slice(0, 6).map((x) => x.tag), [expenses, income]);

  useEffect(() => {
    if (!editing) amountRef.current?.focus();
  }, [editing]);

  const options =
    kind === 'expense'
      ? categories.map((c) => ({ id: c.id, label: c.name, emoji: c.emoji ?? '•', color: categoryColor(c.id) }))
      : income_sources.map((s) => ({ id: s.id, label: s.name, emoji: '£', color: 'var(--income)' }));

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
          const label = chosen ? categoryById.get(chosen)?.name : t("Spending");
          toast({
            text: `${money(value)} · ${label}`,
            action: { label: t("Undo"), run: () => void remove('expenses', created.id) },
          });
        }
      } else {
        const row = { ...base, source_id: chosen };
        if (target.existing) await update('income', target.existing.id, row);
        else {
          const created = await insert('income', row);
          const label = chosen ? sourceById.get(chosen)?.name : t("Income");
          toast({
            text: `+${money(value)} · ${label}`,
            action: { label: t("Undo"), run: () => void remove('income', created.id) },
          });
        }
      }
      if (editing) toast({ text: t("Saved") });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  async function del() {
    if (!target.existing || !confirm(t("Delete this entry?"))) return;
    setBusy(true);
    try {
      await remove(target.kind === 'expense' ? 'expenses' : 'income', target.existing.id);
      toast({ text: t("Deleted") });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  const [splitting, setSplitting] = useState(false);
  const title = splitting ? t("Split spending") : editing ? (kind === 'expense' ? t("Edit spending") : t("Edit income")) : t("Add");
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
          <div className="segmented" role="group" aria-label={t("Spending or income")}>
            <button type="button" aria-pressed={kind === 'expense'} className={kind === 'expense' ? 'on spend' : ''} onClick={() => { setKind('expense'); setPick(null); }}>
              {t("Spending")}
            </button>
            <button type="button" aria-pressed={kind === 'income'} className={kind === 'income' ? 'on income' : ''} onClick={() => { setKind('income'); setPick(null); }}>
              {t("Income")}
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
            aria-label={t("Amount in pounds")}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <div className="row-2">
          <input type="date" aria-label={t("Date")} value={date} onChange={(e) => setDate(e.target.value || today())} />
          <input
            type="text"
            placeholder={t("Note or #tag (optional)")}
            aria-label={t("Note")}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        {recentTags.length > 0 && (
          <div className="tag-strip compact" role="group" aria-label={t('Add a tag')}>
            {recentTags.map((tg) => {
              const has = tagsOf(note).includes(tg);
              return (
                <button key={tg} type="button" className={`tag-chip${has ? ' on' : ''}`} aria-pressed={has} onClick={() => setNote((n) => addTag(n, tg))}>
                  #{tg}
                </button>
              );
            })}
          </div>
        )}
        {(() => {
          const bm = budgetMonth(date, kind === 'income' || prefs.rollSpending, prefs.rollDay);
          return bm !== date.slice(0, 7) ? <p className="muted small rolled-hint">{tx("Counts towards {0}", [<span className="rolled">{monthLabel(bm)}</span>])}</p> : null;
        })()}

        <p className="hint">
          {editing
            ? kind === 'expense'
              ? t("Category")
              : t("Source")
            : kind === 'expense'
              ? t("Tap a category to save")
              : t("Tap a source to save")}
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
        {options.length === 0 && <span className="muted small">{t("Add some in Settings.")}</span>}

        {editing ? (
          <div className="actions">
            <button type="button" className="btn danger" onClick={del} disabled={busy}>
              <Icon name="trash" size={18} />{' '}{t("Delete")}
            </button>
            {kind === 'expense' && (
              <button type="button" className="btn ghost" onClick={() => setSplitting(true)} disabled={busy}>
                {t("Split")}
              </button>
            )}
            <button type="submit" className="btn primary" disabled={busy}>
              {t("Save")}
            </button>
          </div>
        ) : (
          <button type="submit" className="btn ghost wide small" disabled={busy}>
            {t(kind === 'expense' ? 'Save without a category' : 'Save without a source')}
          </button>
        )}
      </form>
    </Sheet>
  );
}
