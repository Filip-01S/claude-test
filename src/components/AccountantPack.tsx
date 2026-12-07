import type { Block } from '../lib/reportPdf';
import { useMemo, useState } from 'react';
import { useData } from '../lib/data';
import { useInvoices, totals } from '../lib/invoices';
import { LockBadge, usePremium } from '../lib/premium';
import { saveFile, toCSV } from '../lib/csv';
import { today, ukDate } from '../lib/format';
import { t } from '../lib/i18n';
import { errorText, useToast } from './ui';

/** UK tax year starting 6 April of `start`. */
export function taxYear(start: number) {
  return { start, from: `${start}-04-06`, to: `${start + 1}-04-05`, label: `${start}/${String(start + 1).slice(2)}` };
}
/** The tax year a date falls in. */
export const taxYearOf = (iso: string) => {
  const y = Number(iso.slice(0, 4));
  return iso.slice(5) >= '04-06' ? y : y - 1;
};

/** Settings → Import & export: a tax year's figures for your accountant or Self Assessment. */
export function AccountantPack() {
  const { locked, enabled, openUpgrade } = usePremium();
  const { income, expenses, categoryById, sourceById } = useData();
  const { invoices } = useInvoices();
  const toast = useToast();
  const current = taxYearOf(today());
  // Last complete tax year by default; the current one is still going.
  const [year, setYear] = useState(current - 1);
  const [busy, setBusy] = useState<string | null>(null);
  const ty = taxYear(year);

  const inYear = useMemo(() => {
    const within = (d: string) => d >= ty.from && d <= ty.to;
    return {
      income: income.filter((i) => within(i.date)).sort((a, b) => a.date.localeCompare(b.date)),
      expenses: expenses.filter((e) => within(e.date)).sort((a, b) => a.date.localeCompare(b.date)),
      invoices: invoices.filter((i) => i.status !== 'draft' && i.status !== 'void' && within(i.issue_date)),
    };
  }, [income, expenses, invoices, ty.from, ty.to]);

  if (!enabled('tax_pack')) return null;
  const catName = (id: string | null) => (id ? (categoryById.get(id)?.name ?? t('Deleted category')) : t('Uncategorised'));
  const srcName = (id: string | null) => (id ? (sourceById.get(id)?.name ?? t('Deleted source')) : t('No source'));
  const file = (kind: string, ext: string) => `kasa-${kind}-${ty.label.replace('/', '-')}.${ext}`;

  async function run(kind: string, fn: () => Promise<void>) {
    if (locked('tax_pack')) return openUpgrade('tax_pack');
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      toast({ text: errorText(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  const sumBy = <T,>(list: T[], key: (x: T) => string, amount: (x: T) => number) => {
    const m = new Map<string, number>();
    for (const x of list) m.set(key(x), (m.get(key(x)) ?? 0) + amount(x));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  const pdf = () =>
    run('pdf', async () => {
      const { reportPdf, gbp } = await import('../lib/reportPdf');
      const inc = sumBy(inYear.income, (i) => srcName(i.source_id), (i) => i.amount);
      const exp = sumBy(inYear.expenses, (e) => catName(e.category_id), (e) => e.amount);
      const totalIn = inc.reduce((s, [, v]) => s + v, 0);
      const totalOut = exp.reduce((s, [, v]) => s + v, 0);
      const inv = inYear.invoices.map((i) => ({ i, tt: totals(i) }));
      const invTotal = inv.reduce((s, x) => s + x.tt.total, 0);
      const invVat = inv.reduce((s, x) => s + x.tt.vat, 0);
      const paid = inv.filter((x) => x.i.status === 'paid').reduce((s, x) => s + x.tt.total, 0);
      const bytes = await reportPdf({
        title: t('Accountant pack – tax year {0}', [ty.label]),
        subtitle: `${ukDate(ty.from)} – ${ukDate(ty.to)}`,
        blocks: [
          { kind: 'figures', items: [
            { label: t('Money in'), value: gbp.format(totalIn) },
            { label: t('Money out'), value: gbp.format(totalOut) },
            { label: t('Difference'), value: gbp.format(totalIn - totalOut) },
          ] },
          { kind: 'heading', text: t('Income by source') },
          { kind: 'table', head: [t('Source'), t('Amount')], rows: inc.map(([k, v]) => [k, gbp.format(v)]), total: [t('Total'), gbp.format(totalIn)] },
          { kind: 'heading', text: t('Spending by category') },
          { kind: 'table', head: [t('Category'), t('Amount')], rows: exp.map(([k, v]) => [k, gbp.format(v)]), total: [t('Total'), gbp.format(totalOut)] },
          ...(inv.length
            ? ([
                { kind: 'heading', text: t('Invoices issued') },
                { kind: 'table', head: [t('Invoice'), t('Date'), t('VAT'), t('Total')], rows: inv.map(({ i, tt }) => [`${i.number} · ${i.client_name}${i.status === 'paid' ? '' : ` (${t('unpaid')})`}`, ukDate(i.issue_date), gbp.format(tt.vat), gbp.format(tt.total)]), total: [t('Total'), '', gbp.format(invVat), gbp.format(invTotal)] },
                { kind: 'text', text: t('Paid: {0}. Still owed: {1}.', [gbp.format(paid), gbp.format(invTotal - paid)]) },
              ] as Block[])
            : []),
          { kind: 'text', muted: true, text: t('Everything you recorded in Kasa between these dates. It isn’t tax advice: your accountant decides which costs are allowable. The CSV files have every entry.') },
        ],
      });
      await saveFile(file('accountant-pack', 'pdf'), bytes, 'application/pdf');
    });

  const entriesCsv = () =>
    run('csv', async () => {
      const rows = [
        ...inYear.income.map((i) => [ukDate(i.date), t('Income'), srcName(i.source_id), i.amount.toFixed(2), i.note ?? '']),
        ...inYear.expenses.map((e) => [ukDate(e.date), t('Spending'), catName(e.category_id), (-e.amount).toFixed(2), e.note ?? '']),
      ].sort((a, b) => a[0].split('/').reverse().join('').localeCompare(b[0].split('/').reverse().join('')));
      await saveFile(file('entries', 'csv'), toCSV([t('Date'), t('Type'), t('Category or source'), t('Amount'), t('Note')], rows));
    });

  const invoicesCsv = () =>
    run('inv', async () => {
      const rows = inYear.invoices.map((i) => {
        const tt = totals(i);
        return [i.number, i.client_name, ukDate(i.issue_date), ukDate(i.due_date), i.status, tt.subtotal.toFixed(2), tt.vat.toFixed(2), tt.total.toFixed(2), i.paid_date ? ukDate(i.paid_date) : ''];
      });
      await saveFile(file('invoices', 'csv'), toCSV([t('Invoice'), t('Client'), t('Date'), t('Due'), t('Status'), t('Subtotal'), t('VAT'), t('Total'), t('Paid on')], rows));
    });

  const years = [current, current - 1, current - 2, current - 3];
  return (
    <section className="card" id="accountant-pack">
      <h3>
        {t('Accountant pack')} <LockBadge feature="tax_pack" />
      </h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t('A tax year’s income, spending and invoices – for your accountant or your Self Assessment return.')}
      </p>
      <label className="field">
        <span>{t('Tax year')}</span>
        <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>
              {taxYear(y).label}
              {y === current ? ` (${t('so far')})` : ''}
            </option>
          ))}
        </select>
      </label>
      <p className="muted small">{t('{0} entries and {1} invoices between {2} and {3}.', [inYear.income.length + inYear.expenses.length, inYear.invoices.length, ukDate(ty.from), ukDate(ty.to)])}</p>
      <div className="stack">
        <button type="button" className="btn primary wide" disabled={!!busy} onClick={() => void pdf()}>
          {busy === 'pdf' ? t('Making the PDF…') : t('Summary (PDF)')}
        </button>
        <div className="actions">
          <button type="button" className="btn" disabled={!!busy} onClick={() => void entriesCsv()}>
            {t('All entries (CSV)')}
          </button>
          <button type="button" className="btn" disabled={!!busy || !inYear.invoices.length} onClick={() => void invoicesCsv()}>
            {t('Invoices (CSV)')}
          </button>
        </div>
      </div>
    </section>
  );
}
