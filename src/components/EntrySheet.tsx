import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../lib/data';
import { monthOf, money, parseAmount, today, ukDate } from '../lib/format';
import { budgetMonth, useMonths } from '../lib/months';
import type { Expense, Income } from '../lib/types';
import { Icon, Sheet, errorText, useToast } from './ui';
import { SplitForm } from './SplitSheet';
import { ReceiptField, attachPending } from './Receipt';
import { addTag, tagTotals, tagsOf } from '../lib/tags';
import { lang, locale, t, tx } from '../lib/i18n';
import { useMeta } from '../lib/meta';
import { gbpRate, lastKnownRate, plnOf, plnToGbp, stripPln, withPln, type Rate } from '../lib/fx';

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
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [kind, setKind] = useState<EntryKind>(target.kind);
  const prefill = target.existing ? undefined : target.prefill;
  const [amount, setAmount] = useState(target.existing ? target.existing.amount.toFixed(2) : (prefill?.amount ?? ''));
  const [date, setDate] = useState(target.existing?.date ?? today());
  const existingPln = plnOf(target.existing?.note);
  const [note, setNote] = useState(stripPln(target.existing?.note ?? prefill?.note ?? ''));
  // Złoty entries: type the amount in zł, saved in £ at the NBP rate for that day.
  const [plnOn] = useMeta('pln_entries', plnPref);
  const [currency, setCurrency] = useState<'GBP' | 'PLN'>('GBP');
  const [rate, setRate] = useState<Rate | null>(null);
  const [rateFailed, setRateFailed] = useState(false);
  const [manualRate, setManualRate] = useState('');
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

  useEffect(() => {
    if (currency !== 'PLN') return;
    let live = true;
    setRate(null);
    setRateFailed(false);
    gbpRate(date, today())
      .then((r) => live && setRate(r))
      .catch(() => {
        if (!live) return;
        setRateFailed(true);
        const last = lastKnownRate();
        setManualRate((m) => m || (last ? String(last) : ''));
      });
    return () => {
      live = false;
    };
  }, [currency, date]);
  const effRate = currency === 'PLN' ? (rate?.rate ?? (Number(manualRate.replace(',', '.')) || 0)) : 0;

  const options =
    kind === 'expense'
      ? categories.map((c) => ({ id: c.id, label: c.name, emoji: c.emoji ?? '•', color: categoryColor(c.id) }))
      : income_sources.map((s) => ({ id: s.id, label: s.name, emoji: '£', color: 'var(--income)' }));

  async function save(chosen: string | null) {
    const typed = parseAmount(amount);
    const value = currency === 'PLN' ? plnToGbp(typed, effRate) : typed;
    if (!(value > 0)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      amountRef.current?.focus();
      return;
    }
    setBusy(true);
    const keepPln = currency === 'GBP' && existingPln && target.existing && value === target.existing.amount;
    const finalNote = currency === 'PLN' ? withPln(note, typed, effRate) : keepPln ? withPln(note, existingPln.pln, existingPln.rate) : note.trim();
    const base = { amount: value, date, note: finalNote || null };
    try {
      if (kind === 'expense') {
        const row = { ...base, category_id: chosen };
        if (target.existing) await update('expenses', target.existing.id, row);
        else {
          const created = await insert('expenses', row);
          if (receiptFile && navigator.onLine) {
            await attachPending(receiptFile, created.id, (id, receipt) => update('expenses', id, { receipt })).catch((e) => toast({ text: errorText(e), error: true }));
          }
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

        <div className={`amount-field ${kind === 'expense' ? 'spend' : 'income'}${shake ? ' shake' : ''}`}>
          {plnOn && !editing ? (
            <button
              type="button"
              className="currency cur-toggle"
              aria-label={currency === 'GBP' ? t('Pounds – switch to złoty') : t('Złoty – switch to pounds')}
              onClick={() => setCurrency((c) => (c === 'GBP' ? 'PLN' : 'GBP'))}
            >
              {currency === 'GBP' ? '£' : 'zł'}
            </button>
          ) : (
            <span className="currency">£</span>
          )}
          <input
            ref={amountRef}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0.00"
            aria-label={currency === 'PLN' ? t('Amount in złoty') : t("Amount in pounds")}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        {currency === 'PLN' && (
          <div className="fx-line small">
            {rate ? (
              <span>
                {t('≈ {0} · £1 = {1} zł (NBP, {2})', [money(plnToGbp(parseAmount(amount) || 0, rate.rate)), rate.rate.toLocaleString(locale(), { maximumFractionDigits: 4 }), ukDate(rate.date)])}
              </span>
            ) : rateFailed ? (
              <label className="fx-manual">
                <span>{t('Couldn’t get the NBP rate. Złoty per £1:')}</span>
                <input inputMode="decimal" value={manualRate} onChange={(e) => setManualRate(e.target.value)} aria-label={t('Złoty per £1')} />
                {effRate > 0 && <span>≈ {money(plnToGbp(parseAmount(amount) || 0, effRate))}</span>}
              </label>
            ) : (
              <span className="muted">{t('Getting the NBP rate…')}</span>
            )}
          </div>
        )}
        {editing && existingPln && <p className="muted small fx-line">{t('Entered as {0} at £1 = {1} zł', [plnFmt(existingPln.pln), existingPln.rate])}</p>}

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
        {kind === 'expense' && <ReceiptField entry={target.kind === 'expense' ? target.existing : undefined} pending={receiptFile} onPending={setReceiptFile} />}
        {(() => {
          const bm = budgetMonth(date, kind === 'income' || prefs.rollSpending, prefs.rollDay);
          return bm !== date.slice(0, 7) ? <p className="muted small rolled-hint">{tx("Counts towards {0}", [<span className="rolled">{monthOf(bm)}</span>])}</p> : null;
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

/** Show the złoty option? On by default in Polish; can be switched in Settings. */
export const plnPref = (raw: unknown) => (typeof raw === 'boolean' ? raw : lang() === 'pl');
export const plnFmt = (n: number) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'PLN' }).format(n);
