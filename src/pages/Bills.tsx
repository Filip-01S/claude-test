import { useState } from 'react';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';
import { saveFile } from '../lib/csv';
import { billsToICS } from '../lib/ics';
import { useData } from '../lib/data';
import { useMeta } from '../lib/meta';
import { normaliseAutoBills } from '../lib/autoLog';
import { merchantKey, sameMerchant } from '../lib/bankImport';
import { useAnalysis } from './Savings';
import { BillsPotCard, useBillsPot } from '../components/BillsPot';
import { LockBadge, usePremium } from '../lib/premium';
import { isBigBill } from '../lib/billsPot';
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
import { t, tx, locale, tp } from '../lib/i18n';
import { UkDatesCard } from '../components/UkDates';
import { canonicalName } from '../lib/defaults';

export const DUE_SOON_DAYS = 7;

function dueText(days: number) {
  if (days < 0) return tp(-days, '{n} day overdue', '{n} days overdue');
  if (days === 0) return t("Due today");
  if (days === 1) return t("Tomorrow");
  return t("In {0} days", [days]);
}

const badgeMonth = new Intl.DateTimeFormat(locale(), { month: 'short' });

export function BillRow({ bill, compact, onEdit }: { bill: Bill; compact?: boolean; onEdit?: (b: Bill) => void }) {
  const { update, remove, insert, categories, categoryById } = useData();
  const [autoBills] = useMeta('auto_bills', normaliseAutoBills);
  const isAuto = autoBills.includes(bill.id);
  const [pot, setPot] = useBillsPot();
  const toast = useToast();
  const days = daysUntil(bill.next_due);
  const status = days < 0 ? 'overdue' : days <= DUE_SOON_DAYS ? 'soon' : '';

  async function markPaid() {
    const next = nextDueDate(bill.next_due, bill.frequency);
    const msg =
      bill.frequency === 'once'
        ? t("Log {0} as spending and remove \"{1}\"?", [money(bill.amount), bill.name])
        : t("Log {0} as spending and move \"{1}\" to {2}?", [money(bill.amount), bill.name, ukDate(next)]);
    if (!confirm(msg)) return;
    try {
      const billsCat = bill.category_id ?? categories.find((c) => canonicalName(c.name) === 'bills')?.id ?? null;
      await insert('expenses', { amount: bill.amount, date: today(), category_id: billsCat, note: bill.name });
      if (bill.frequency === 'once') await remove('bills', bill.id);
      else await update('bills', bill.id, { next_due: next });
      // Yearly/quarterly bills are paid from the yearly bills pot.
      if (pot.enabled && isBigBill(bill))
        await setPot({ ...pot, moves: [...pot.moves, { id: `m-${Date.now().toString(36)}`, date: today(), amount: -bill.amount, note: bill.name }] });
      toast({ text: t("Paid {0}", [bill.name]) });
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
          {FREQUENCY_LABEL[bill.frequency]}
          {isAuto ? t(" · logs itself") : ''}
          {!compact && catName ? ` · ${catName}` : ''}
        </span>
      </button>
      <div className="row-right">
        <span className="row-amount">{money(bill.amount)}</span>
        <span className={`pill ${status}`}>{dueText(days)}</span>
      </div>
      {!compact && (
        <button type="button" className="icon-btn paid-btn" onClick={markPaid} aria-label={t("Mark {0} paid", [bill.name])} title={t("Mark paid")}>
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
          <span className="label">{t("Per month (approx.)")}</span>
          <span className="mid">{money(monthly)}</span>
        </div>
        <div className="stat">
          <span className="label">{tx("Due in {0} days", [DUE_SOON_DAYS])}</span>
          <span className={`mid ${soon.length ? 'warn-text' : ''}`}>{soon.length}</span>
        </div>
      </div>

      <button type="button" className="btn soft wide" onClick={() => setEditing('new')}>
        <Icon name="plus" size={18} />{' '}{t("Add bill")}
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
          <Empty icon="🧾">{t("No bills yet. Add rent, your phone contract, insurance instalments or subscriptions.")}</Empty>
        </section>
      )}
      <UkDatesCard />
      <BillsPotCard />

      <SpottedRepeats />

      {bills.length > 0 && (
        <>
          <button type="button" className="btn ghost wide" onClick={() => void saveFile('kasa-bills.ics', billsToICS(bills), 'text/calendar')}>
            {t("Add bills to Calendar")}
          </button>
          <details className="fold help-fold muted small">
            <summary>
              <span>{t("How bills work")}</span>
              <Icon name="right" size={16} />
            </summary>
            <p>{t("Tap ✓ when you've paid a bill – it logs the spending and moves the due date on. Or tick “Log it automatically” on a bill for direct debits. Calendar events repeat and remind you the day before; re-add them if you change a bill.")}</p>
          </details>
        </>
      )}

      {editing && <BillSheet bill={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Regular payments found in your spending that aren't bills yet – usually subscriptions. */
function SpottedRepeats() {
  const { bills, expenses, insert } = useData();
  const analysis = useAnalysis();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const spotted = analysis.recurring.filter((r) => !bills.some((b) => sameMerchant(b.name, r.name))).slice(0, 8);
  if (!spotted.length) return null;

  async function add(r: (typeof spotted)[number]) {
    setBusy(r.key);
    // Next due: a month after the latest payment to this merchant.
    const last = expenses.filter((e) => e.note && merchantKey(e.note) === r.key).reduce((m, e) => (e.date > m ? e.date : m), '');
    const next = last ? nextDueDate(last, 'monthly') : today();
    try {
      await insert('bills', { name: r.name.slice(0, 80), amount: Math.round(r.monthly * 100) / 100, frequency: 'monthly', next_due: next < today() ? nextDueDate(next, 'monthly') : next, category_id: r.categoryId, note: null });
      toast({ text: t("{0} added to bills", [r.name]) });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(null);
  }

  const total = spotted.reduce((s, r) => s + r.monthly, 0);
  return (
    <section className="card">
      <h3>{t("Spotted regular payments")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {tx("About {0} a month ({1} a year).", [money(total), money(total * 12)])}
      </p>
      <ul className="list">
        {spotted.map((r) => (
          <li key={r.key} className="row">
            <span className="row-main">
              <span className="row-title">{r.name}</span>
              <span className="row-sub">
                {tx("{0}/month · seen in {1} months", [money(r.monthly), r.months])}
              </span>
            </span>
            <button type="button" className="btn soft small" disabled={busy === r.key} onClick={() => void add(r)}>
              {t("Add as bill")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BillSheet({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const { insert, update, remove, categories } = useData();
  const toast = useToast();
  const [autoBills, setAutoBills] = useMeta('auto_bills', normaliseAutoBills);
  const { locked, enabled, openUpgrade } = usePremium();
  const [auto, setAuto] = useState(bill ? autoBills.includes(bill.id) : false);
  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState(bill ? bill.amount.toFixed(2) : '');
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? 'monthly');
  const [nextDue, setNextDue] = useState(bill?.next_due ?? today());
  const [categoryId, setCategoryId] = useState(bill?.category_id ?? categories.find((c) => canonicalName(c.name) === 'bills')?.id ?? '');
  const [note, setNote] = useState(bill?.note ?? '');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || !(value >= 0)) return toast({ text: t("Enter a name and amount"), error: true });
    setBusy(true);
    const row = { name: name.trim(), amount: value, frequency, next_due: nextDue, category_id: categoryId || null, note: note.trim() || null };
    try {
      const saved = bill ? await update('bills', bill.id, row) : await insert('bills', row);
      const has = autoBills.includes(saved.id);
      if (auto !== has) await setAutoBills(auto ? [...autoBills, saved.id] : autoBills.filter((x) => x !== saved.id));
      if (auto && saved.next_due <= today()) toast({ text: t("Saved – it will be logged next time Kasa opens") });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  async function del() {
    if (!bill || !confirm(t("Delete \"{0}\"?", [bill.name]))) return;
    try {
      await remove('bills', bill.id);
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
  }

  return (
    <Sheet title={bill ? t("Edit bill") : t("New bill")} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>
          {t("Name")}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Car insurance")} required maxLength={80} />
        </label>
        <div className="row-2">
          <label>
            {t("Amount (£)")}
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required />
          </label>
          <label>
            {t("How often")}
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
            {t("Next due")}
            <input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value || today())} required />
          </label>
          <label>
            {t("Category")}
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t("None")}</option>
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
          {t("Note")}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Optional")} maxLength={500} />
        </label>
        {enabled('auto_entries') && <label className="check-row">
          <input type="checkbox" checked={auto && !locked('auto_entries')} onChange={(e) => (locked('auto_entries') ? openUpgrade('auto_entries') : setAuto(e.target.checked))} />
          <span>
            {t("Log it as spending automatically on the due date (for direct debits and standing orders)")}
            <LockBadge feature="auto_entries" />
          </span>
        </label>}
        <div className="actions">
          {bill && (
            <button type="button" className="btn danger" onClick={del} disabled={busy}>
              <Icon name="trash" size={18} />{' '}{t("Delete")}
            </button>
          )}
          <button className="btn primary" disabled={busy}>
            {t("Save")}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
