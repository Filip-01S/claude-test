/** Month-end review: what happened last month, in a few lines. Pure, so it's easy to test. */
import { shiftMonth } from './format';

export interface ReviewInput<E extends { amount: number; category_id: string | null; date: string }, I extends { amount: number; date: string }> {
  month: string; // YYYY-MM
  expenses: E[];
  income: I[];
  expenseMonth: (e: E) => string;
  incomeMonth: (i: I) => string;
  budgets: Record<string, number>;
  keepPct: number;
}

export interface CatLine {
  id: string; // category id, or '' for uncategorised
  spent: number;
  usual: number; // average of the 3 months before (0 if no history)
}

export interface Review {
  month: string;
  income: number;
  spending: number;
  kept: number;
  keptPct: number | null;
  prevSpending: number;
  /** Top 3 categories by spending. */
  top: CatLine[];
  /** Over budget, worst first. */
  over: (CatLine & { budget: number })[];
  /** Biggest saving against the usual, if at least £10. */
  best: CatLine | null;
  /** Biggest rise against the usual, if at least £10. */
  rise: CatLine | null;
  tip:
    | { kind: 'over'; id: string; weekly: number }
    | { kind: 'rise'; id: string; extra: number }
    | { kind: 'kept'; amount: number }
    | { kind: 'short'; gap: number }
    | { kind: 'none' };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function monthReview<E extends { amount: number; category_id: string | null; date: string }, I extends { amount: number; date: string }>(a: ReviewInput<E, I>): Review {
  const months = [a.month, shiftMonth(a.month, -1), shiftMonth(a.month, -2), shiftMonth(a.month, -3)];
  const byCat = new Map<string, number[]>(); // id -> [this, -1, -2, -3]
  const hadSpending = [false, false, false, false];
  let spending = 0, prevSpending = 0;
  for (const e of a.expenses) {
    const i = months.indexOf(a.expenseMonth(e));
    if (i < 0) continue;
    hadSpending[i] = true;
    if (i === 0) spending += e.amount;
    if (i === 1) prevSpending += e.amount;
    const id = e.category_id ?? '';
    const row = byCat.get(id) ?? [0, 0, 0, 0];
    row[i] += e.amount;
    byCat.set(id, row);
  }
  const income = a.income.filter((i) => a.incomeMonth(i) === a.month).reduce((s, i) => s + i.amount, 0);
  const historyMonths = hadSpending.slice(1).filter(Boolean).length;

  const lines: CatLine[] = [...byCat.entries()].map(([id, v]) => ({
    id,
    spent: r2(v[0]),
    usual: historyMonths ? r2((v[1] + v[2] + v[3]) / historyMonths) : 0,
  }));
  const top = lines.filter((l) => l.spent > 0).sort((x, y) => y.spent - x.spent).slice(0, 3);
  const over = lines
    .filter((l) => a.budgets[l.id] && l.spent > a.budgets[l.id])
    .map((l) => ({ ...l, budget: a.budgets[l.id] }))
    .sort((x, y) => y.spent - y.budget - (x.spent - x.budget));
  const withHistory = historyMonths ? lines : [];
  const best = withHistory.filter((l) => l.usual - l.spent >= 10).sort((x, y) => y.usual - y.spent - (x.usual - x.spent))[0] ?? null;
  const rise = withHistory.filter((l) => l.spent - l.usual >= 10).sort((x, y) => y.spent - y.usual - (x.spent - x.usual))[0] ?? null;

  const kept = r2(income - spending);
  const keptPct = income > 0 ? (kept / income) * 100 : null;
  const aim = (income * a.keepPct) / 100;

  let tip: Review['tip'] = { kind: 'none' };
  if (over.length) tip = { kind: 'over', id: over[0].id, weekly: Math.max(1, Math.floor(over[0].budget / 4.35)) };
  else if (rise) tip = { kind: 'rise', id: rise.id, extra: r2(rise.spent - rise.usual) };
  else if (income > 0 && kept >= aim && kept > 0) tip = { kind: 'kept', amount: kept };
  else if (income > 0 && kept < aim) tip = { kind: 'short', gap: r2(aim - kept) };

  return { month: a.month, income: r2(income), spending: r2(spending), kept, keptPct, prevSpending: r2(prevSpending), top, over, best, rise, tip };
}

/** Offer last month's review in the first 10 days of the new month, until it's dismissed. */
export function reviewDue(todayIso: string, monthStartIso: string, lastMonth: string, seen: string | null, lastMonthHadSpending: boolean): boolean {
  if (!lastMonthHadSpending || seen === lastMonth) return false;
  const days = (Date.parse(todayIso) - Date.parse(monthStartIso)) / 864e5;
  return days >= 0 && days < 10;
}
