/**
 * Savings analysis: looks at recent months and suggests where money could be saved.
 * Pure functions – no React – so it's easy to reason about.
 */
import { merchantKey } from './bankImport';
import { canonicalName } from './defaults';
import { fromISODate, monthlyEquivalent, shiftMonth, today } from './format';
import type { Bill, Category, Expense } from './types';
import { t, tp } from './i18n';

/** Categories treated as "nice to have" (where cutting back is realistic). */
/** Polish words for the same kinds of spending, for categories people create themselves. */
const DISCRETIONARY_PL = /jedzenie na mieście|restaurac|wyjścia|rozrywk|zakupy(?! spożywcze)|subskrypc|abonament|prezent|hobby|ubrani|kaw|inne|przyjemno|gry/i;
const DISCRETIONARY = /eating|going out|takeaway|shopping|subscription|gift|entertain|hobby|clothes|coffee|other|leisure|treat|gaming/i;

export interface Recurring {
  key: string;
  name: string;
  monthly: number;
  yearly: number;
  months: number; // how many months it appeared in
  categoryId: string | null;
}

export interface CategoryStat {
  id: string | null;
  name: string;
  avg: number; // average per month over the reference months
  current: number; // spent so far this month
  projected: number; // where this month is heading
  discretionary: boolean;
  suggestedTarget: number;
}

export interface Suggestion {
  id: string;
  icon: string;
  title: string;
  detail: string;
  monthly: number; // estimated monthly saving
}

export interface SavingsAnalysis {
  refMonths: string[];
  avgIncome: number;
  avgSpending: number;
  keptPct: number | null;
  categories: CategoryStat[];
  recurring: Recurring[];
  recurringMonthly: number;
  billsMonthly: number;
  smallCount: number; // small purchases per month
  smallTotal: number; // £ per month on small purchases
  suggestions: Suggestion[];
  potentialMonthly: number;
  monthFraction: number; // how far through the current month we are (0–1)
}

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function analyseSavings(args: {
  expenses: Expense[];
  categories: Category[];
  bills: Bill[];
  month: string; // current budget month
  expenseMonth: (e: Expense) => string;
  summary: (ym: string) => { income: number; spending: number };
  spendingRange: (ym: string) => { start: string; end: string };
  keepPct: number;
}): SavingsAnalysis {
  const { expenses, categories, bills, month, expenseMonth, summary, spendingRange, keepPct } = args;

  // Reference period: up to 3 previous months that actually have spending; fall back to this month.
  const withData = new Set(expenses.map(expenseMonth));
  const refMonths: string[] = [];
  for (let i = 1; i <= 12 && refMonths.length < 3; i++) {
    const m = shiftMonth(month, -i);
    if (withData.has(m)) refMonths.push(m);
  }
  const useCurrentOnly = refMonths.length === 0;
  const ref = useCurrentOnly ? [month] : refMonths;
  const n = ref.length;

  // How far through this month are we (for projections)?
  const r = spendingRange(month);
  const span = (fromISODate(r.end).getTime() - fromISODate(r.start).getTime()) / 86_400_000 + 1;
  const done = Math.min(span, Math.max(1, (fromISODate(today()).getTime() - fromISODate(r.start).getTime()) / 86_400_000 + 1));
  const monthFraction = Math.min(1, done / span);

  const avgIncome = ref.reduce((s, m) => s + summary(m).income, 0) / n;
  const avgSpending = ref.reduce((s, m) => s + summary(m).spending, 0) / n;
  const keptPct = avgIncome > 0 ? ((avgIncome - avgSpending) / avgIncome) * 100 : null;

  // ---- Categories
  const refSet = new Set(ref);
  const sumBy = (pred: (e: Expense) => boolean) => {
    const m = new Map<string, number>();
    for (const e of expenses) if (pred(e)) m.set(e.category_id ?? 'none', (m.get(e.category_id ?? 'none') ?? 0) + e.amount);
    return m;
  };
  const refTotals = sumBy((e) => refSet.has(expenseMonth(e)));
  const curTotals = sumBy((e) => expenseMonth(e) === month);
  const cats: CategoryStat[] = categories.map((c) => {
    const avg = (refTotals.get(c.id) ?? 0) / n;
    const current = curTotals.get(c.id) ?? 0;
    const discretionary = DISCRETIONARY.test(canonicalName(c.name)) || DISCRETIONARY_PL.test(c.name);
    const base = useCurrentOnly ? current / Math.max(monthFraction, 0.25) : avg;
    return {
      id: c.id,
      name: c.name,
      avg,
      current,
      projected: monthFraction > 0 ? current / monthFraction : current,
      discretionary,
      suggestedTarget: base > 0 ? round5(discretionary ? base * 0.8 : base) : 0,
    };
  });

  // ---- Recurring payments (same merchant, similar amount, in 2+ different months)
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    if (!e.note) continue;
    const k = merchantKey(e.note);
    if (!k) continue;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(e);
  }
  const recurring: Recurring[] = [];
  const lookback = shiftMonth(month, -6);
  for (const [k, list] of groups) {
    const recent = list.filter((e) => expenseMonth(e) >= lookback);
    const months = new Set(recent.map(expenseMonth));
    if (months.size < 2) continue;
    // Subscriptions/memberships charge (almost) the same amount about once a month,
    // unlike shopping trips to the same shop, which vary.
    const med = median(recent.map((e) => e.amount));
    const similar = recent.filter((e) => Math.abs(e.amount - med) <= Math.max(0.5, med * 0.03));
    const similarMonths = new Set(similar.map(expenseMonth)).size;
    // …and it has to be the same price in most of the months the merchant appears.
    if (similar.length < 2 || similarMonths < Math.max(2, Math.ceil(months.size * 0.75))) continue;
    const perMonth = similar.length / similarMonths;
    if (perMonth > 1.5) continue;
    const monthly = Math.round(med * perMonth * 100) / 100;
    recurring.push({ key: k, name: list[list.length - 1].note!, monthly, yearly: monthly * 12, months: months.size, categoryId: list[0].category_id });
  }
  recurring.sort((a, b) => b.monthly - a.monthly);
  const recurringMonthly = recurring.reduce((s, x) => s + x.monthly, 0);
  const billsMonthly = bills.reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0);

  // ---- Small purchases (under £5)
  const small = expenses.filter((e) => refSet.has(expenseMonth(e)) && e.amount < 5);
  const smallCount = small.length / n;
  const smallTotal = small.reduce((s, e) => s + e.amount, 0) / n;

  // ---- Suggestions
  const suggestions: Suggestion[] = [];

  for (const c of cats) {
    if (!c.id) continue;
    const typical = useCurrentOnly ? 0 : c.avg;
    // Running hot this month compared with usual
    if (!useCurrentOnly && monthFraction >= 0.33 && c.projected > typical * 1.25 && c.projected - typical >= 20) {
      suggestions.push({
        id: `hot-${c.id}`,
        icon: '📈',
        title: t("{0} is running high this month", [c.name]),
        detail: t("On track for about £{0} vs your usual £{1}. Getting back to normal saves ~£{2}.", [Math.round(c.projected), Math.round(typical), Math.round(c.projected - typical)]),
        monthly: c.projected - typical,
      });
    } else if (c.discretionary && typical >= 20 && !/subscription/i.test(canonicalName(c.name)) && !/subskrypc|abonament/i.test(c.name)) {
      suggestions.push({
        id: `cut-${c.id}`,
        icon: '✂️',
        title: t("Trim {0} by a quarter", [c.name.toLowerCase()]),
        detail: t("You average £{0}/month. Spending 25% less saves ~£{1}/month (£{2}/year).", [Math.round(typical), Math.round(typical * 0.25), Math.round(typical * 3)]),
        monthly: typical * 0.25,
      });
    }
  }

  if (recurring.length) {
    const top = recurring.slice(0, 3).map((x) => `${x.name} £${x.monthly.toFixed(2)}`).join(', ');
    const cheapestUseful = recurring[recurring.length - 1];
    suggestions.push({
      id: 'subs',
      icon: '🔁',
      title: tp(recurring.length, 'Review {n} repeat payment (£{m}/month)', 'Review {n} repeat payments (£{m}/month)', { m: Math.round(recurringMonthly) }),
      detail: t("That's £{0} a year. Biggest: {1}. Cancelling just one you don't use – even {2} – saves £{3}/year.", [Math.round(recurringMonthly * 12), top, cheapestUseful.name, Math.round(cheapestUseful.yearly)]),
      monthly: cheapestUseful.monthly,
    });
  }

  if (smallCount >= 6 && smallTotal >= 15) {
    suggestions.push({
      id: 'small',
      icon: '☕',
      title: t("Small buys add up: {0} a month", [Math.round(smallCount)]),
      detail: t("Purchases under £5 total about £{0}/month (£{1}/year). Halving them saves ~£{2}/month.", [Math.round(smallTotal), Math.round(smallTotal * 12), Math.round(smallTotal / 2)]),
      monthly: smallTotal / 2,
    });
  }

  const ranked = suggestions.sort((a, b) => b.monthly - a.monthly);
  const potentialMonthly = ranked.reduce((s, x) => s + x.monthly, 0);

  // How far off the "keep X% of income" target are we?
  if (keptPct !== null && keptPct < keepPct && avgIncome > 0) {
    const gap = (avgIncome * keepPct) / 100 - (avgIncome - avgSpending);
    ranked.push({
      id: 'rate',
      icon: '🎯',
      title: t("To keep {0}% of your income", [keepPct]),
      detail: t("You currently keep about {0}%. That needs ~£{1}/month less spending – the ideas above cover about £{2} of it.", [Math.max(0, Math.round(keptPct)), Math.round(gap), Math.round(potentialMonthly)]),
      monthly: 0,
    });
  }

  return {
    refMonths: ref,
    avgIncome,
    avgSpending,
    keptPct,
    categories: cats,
    recurring,
    recurringMonthly,
    billsMonthly,
    smallCount,
    smallTotal,
    suggestions: ranked,
    potentialMonthly,
    monthFraction,
  };
}
