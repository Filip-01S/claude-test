import { useState } from 'react';
import { useTargets } from '../lib/targets';
import { LockBadge, usePremium } from '../lib/premium';
import { saveFile } from '../lib/csv';
import { monthLabel, ukDate } from '../lib/format';
import { t } from '../lib/i18n';
import type { Expense } from '../lib/types';
import { Icon, errorText, useToast } from './ui';

interface Props {
  month: string;
  cur: { income: number; spending: number; net: number };
  cats: { id: string; name: string; value: number; change: number | null }[];
  sources: { name: string; value: number }[];
  biggest: Expense[];
  catName: (id: string | null) => string;
  range: { start: string; end: string };
}

/** Months page: download the month as a one-page PDF report. */
export function MonthReportButton(p: Props) {
  const { locked, enabled, openUpgrade } = usePremium();
  const { targets } = useTargets();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!enabled('month_report') || (p.cur.income <= 0 && p.cur.spending <= 0)) return null;

  async function make() {
    if (locked('month_report')) return openUpgrade('month_report');
    setBusy(true);
    try {
      const { reportPdf, gbp } = await import('../lib/reportPdf');
      const spent = p.cats.filter((c) => c.value > 0 || targets.budgets[c.id]);
      const pct = (n: number | null) => (n == null || !isFinite(n) ? '–' : `${n > 0 ? '+' : ''}${Math.round(n)}%`);
      const keptPct = p.cur.income > 0 ? Math.round((p.cur.net / p.cur.income) * 100) : null;
      const bytes = await reportPdf({
        title: t('Monthly report – {0}', [monthLabel(p.month)]),
        subtitle: `${ukDate(p.range.start)} – ${ukDate(p.range.end)}`,
        blocks: [
          { kind: 'figures', items: [
            { label: t('Money in'), value: gbp.format(p.cur.income) },
            { label: t('Money out'), value: gbp.format(p.cur.spending) },
            { label: p.cur.net >= 0 ? t('Kept') : t('Overspent'), value: gbp.format(Math.abs(p.cur.net)) },
          ] },
          ...(keptPct != null ? [{ kind: 'text' as const, text: p.cur.net >= 0 ? t('You kept {0}% of what came in.', [keptPct]) : t('You spent {0} more than came in.', [gbp.format(-p.cur.net)]) }] : []),
          { kind: 'heading', text: t('Spending by category') },
          {
            kind: 'table',
            head: [t('Category'), t('Budget'), t('Spent'), t('vs last month')],
            rows: spent.map((c) => [c.name, targets.budgets[c.id] ? gbp.format(targets.budgets[c.id]) : '–', gbp.format(c.value), pct(c.change)]),
            total: [t('Total'), '', gbp.format(p.cur.spending), ''],
          },
          ...(p.sources.length ? [{ kind: 'heading' as const, text: t('Income by source') }, { kind: 'table' as const, head: [t('Source'), t('Amount')], rows: p.sources.map((s) => [s.name, gbp.format(s.value)]) }] : []),
          ...(p.biggest.length
            ? [{ kind: 'heading' as const, text: t('Biggest spends') }, { kind: 'table' as const, head: [t('What'), t('Date'), t('Amount')], rows: p.biggest.map((e) => [e.note || p.catName(e.category_id), ukDate(e.date), gbp.format(e.amount)]) }]
            : []),
        ],
      });
      await saveFile(`kasa-report-${p.month}.pdf`, bytes, 'application/pdf');
    } catch (e) {
      toast({ text: errorText(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn soft wide" id="month-report" disabled={busy} onClick={() => void make()}>
      <Icon name="download" size={18} /> {busy ? t('Making the PDF…') : t('Download report (PDF)')} <LockBadge feature="month_report" />
    </button>
  );
}
