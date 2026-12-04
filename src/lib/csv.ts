import { ukDate } from './format';
import type { Bill, Category, Expense, Income, IncomeSource, SavingsGoal } from './types';
import { t } from './i18n';

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  // Quote when needed; neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

interface All {
  income: Income[];
  expenses: Expense[];
  bills: Bill[];
  savings_goals: SavingsGoal[];
  categoryById: Map<string, Category>;
  sourceById: Map<string, IncomeSource>;
  /** Budget month (YYYY-MM) each entry counts towards. */
  incomeMonth?: (i: Income) => string;
  expenseMonth?: (e: Expense) => string;
}

const ym = (s: string | undefined) => (s ? `${s.slice(5, 7)}/${s.slice(0, 4)}` : '');

/** One spreadsheet-friendly file containing every record. */
export function exportAllCSV(d: All): string {
  const header = [
    t("Type"),
    t("Date"),
    t("Name"),
    t("Amount (GBP)"),
    t("Category / Source"),
    t("Frequency"),
    t("Next due"),
    t("Target (GBP)"),
    t("Saved (GBP)"),
    t("Target date"),
    t("Note"),
    t("Counts towards (MM/YYYY)"),
  ];
  const rows: unknown[][] = [];
  for (const i of [...d.income].sort((a, b) => a.date.localeCompare(b.date)))
    rows.push([t("Income"), ukDate(i.date), '', i.amount.toFixed(2), d.sourceById.get(i.source_id ?? '')?.name ?? '', '', '', '', '', '', i.note, ym(d.incomeMonth?.(i))]);
  for (const e of [...d.expenses].sort((a, b) => a.date.localeCompare(b.date)))
    rows.push([t("Spending"), ukDate(e.date), '', e.amount.toFixed(2), d.categoryById.get(e.category_id ?? '')?.name ?? '', '', '', '', '', '', e.note, ym(d.expenseMonth?.(e))]);
  for (const b of d.bills)
    rows.push([t("Bill"), '', b.name, b.amount.toFixed(2), d.categoryById.get(b.category_id ?? '')?.name ?? '', b.frequency, ukDate(b.next_due), '', '', '', b.note]);
  for (const g of d.savings_goals)
    rows.push([t("Savings goal"), ukDate(g.created_at.slice(0, 10)), g.name, '', '', '', '', g.target_amount.toFixed(2), g.saved_amount.toFixed(2), ukDate(g.target_date), '']);
  return toCSV(header, rows);
}

/** Save a file. On iPhone (incl. home-screen app) the share sheet is the most reliable route. */
/** File names: plain letters only – some browsers drop names with accents (Ż, ł…) and save "download". */
export const safeFileName = (name: string) =>
  name
    .replace(/[łŁ]/g, (c) => (c === 'ł' ? 'l' : 'L'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w .()-]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

export async function saveFile(filename: string, content: string | Uint8Array, type = 'text/csv') {
  filename = safeFileName(filename);
  // CSVs get a byte-order mark so Excel reads £ correctly. Binary (e.g. PDF) is saved as-is.
  const blob =
    typeof content === 'string'
      ? new Blob([type === 'text/csv' ? '\uFEFF' + content : content], { type: `${type};charset=utf-8` })
      : new Blob([content as BlobPart], { type });
  const file = new File([blob], filename, { type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    try {
      await nav.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
