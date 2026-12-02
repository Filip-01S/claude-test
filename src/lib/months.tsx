import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useData } from './data';
import { addDays, fromISODate, shiftMonth, toISODate } from './format';
import { supabase } from './supabase';
import type { Expense, Income } from './types';

/**
 * How entries are assigned to "budget months".
 * rollDay: income dated on/after this day of the month counts towards the NEXT month
 *          (0 = off, i.e. plain calendar months). Clamped to the month's length,
 *          so 30 still works in February.
 * rollSpending: apply the same boundary to spending (pay-cycle budgeting).
 * carryOver: money left (or overspent) at the end of a month rolls into the next.
 */
export interface MonthPrefs {
  rollDay: number;
  rollSpending: boolean;
  carryOver: boolean;
}

export const DEFAULT_PREFS: MonthPrefs = { rollDay: 25, rollSpending: false, carryOver: true };

const daysIn = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

/** The day a budget month's boundary falls on in calendar month `ym` (YYYY-MM). */
function boundaryDay(ym: string, rollDay: number) {
  const [y, m] = ym.split('-').map(Number);
  return Math.min(rollDay, daysIn(y, m - 1));
}

export function budgetMonth(dateIso: string, rolls: boolean, rollDay: number): string {
  const ym = dateIso.slice(0, 7);
  if (!rolls || rollDay <= 1) return ym;
  const day = Number(dateIso.slice(8, 10));
  return day >= boundaryDay(ym, rollDay) ? shiftMonth(ym, 1) : ym;
}

/** First and last date (inclusive) of a budget month for a given kind of entry. */
export function monthRange(ym: string, rolls: boolean, rollDay: number): { start: string; end: string } {
  if (!rolls || rollDay <= 1) {
    const [y, m] = ym.split('-').map(Number);
    return { start: `${ym}-01`, end: toISODate(new Date(y, m, 0)) };
  }
  const prev = shiftMonth(ym, -1);
  const start = `${prev}-${String(boundaryDay(prev, rollDay)).padStart(2, '0')}`;
  const end = toISODate(addDays(fromISODate(`${ym}-${String(boundaryDay(ym, rollDay)).padStart(2, '0')}`), -1));
  return { start, end };
}

export interface MonthSummary {
  month: string;
  income: number;
  spending: number;
  net: number;
  carriedIn: number;
  left: number; // net + carriedIn
}

interface MonthsCtx {
  prefs: MonthPrefs;
  setPrefs: (p: MonthPrefs) => Promise<void>;
  incomeMonth: (i: Income) => string;
  expenseMonth: (e: Expense) => string;
  incomeRange: (ym: string) => { start: string; end: string };
  spendingRange: (ym: string) => { start: string; end: string };
  /** Summary for any month (zeros if nothing logged). */
  summary: (ym: string) => MonthSummary;
  /** Months that have any income or spending, newest first. */
  activeMonths: string[];
}

const Ctx = createContext<MonthsCtx | null>(null);

function readPrefs(meta: Record<string, unknown> | undefined): MonthPrefs {
  const p = (meta?.month_prefs ?? {}) as Partial<MonthPrefs>;
  return {
    rollDay: typeof p.rollDay === 'number' && p.rollDay >= 0 && p.rollDay <= 31 ? p.rollDay : DEFAULT_PREFS.rollDay,
    rollSpending: typeof p.rollSpending === 'boolean' ? p.rollSpending : DEFAULT_PREFS.rollSpending,
    carryOver: typeof p.carryOver === 'boolean' ? p.carryOver : DEFAULT_PREFS.carryOver,
  };
}

export function MonthsProvider({ userMeta, children }: { userMeta: Record<string, unknown> | undefined; children: ReactNode }) {
  const { income, expenses } = useData();
  const [prefs, setPrefsState] = useState<MonthPrefs>(() => readPrefs(userMeta));

  const setPrefs = useCallback(async (p: MonthPrefs) => {
    const before = prefs;
    setPrefsState(p);
    // Saved on the Supabase user so it follows you across devices.
    const { error } = await supabase.auth.updateUser({ data: { month_prefs: p } });
    if (error) {
      setPrefsState(before);
      throw error;
    }
  }, [prefs]);

  const value = useMemo<MonthsCtx>(() => {
    const incomeMonth = (i: Income) => budgetMonth(i.date, true, prefs.rollDay);
    const expenseMonth = (e: Expense) => budgetMonth(e.date, prefs.rollSpending, prefs.rollDay);

    const totals = new Map<string, { income: number; spending: number }>();
    const bucket = (ym: string) => {
      let t = totals.get(ym);
      if (!t) totals.set(ym, (t = { income: 0, spending: 0 }));
      return t;
    };
    for (const i of income) bucket(incomeMonth(i)).income += i.amount;
    for (const e of expenses) bucket(expenseMonth(e)).spending += e.amount;

    const sorted = [...totals.keys()].sort();
    const netOf = (ym: string) => {
      const t = totals.get(ym);
      return t ? t.income - t.spending : 0;
    };

    const summary = (ym: string): MonthSummary => {
      const t = totals.get(ym) ?? { income: 0, spending: 0 };
      // Carry-over = everything left (or overspent) across all earlier months.
      const carriedIn = prefs.carryOver ? sorted.filter((k) => k < ym).reduce((s, k) => s + netOf(k), 0) : 0;
      const net = t.income - t.spending;
      return { month: ym, income: t.income, spending: t.spending, net, carriedIn, left: net + carriedIn };
    };

    return {
      prefs,
      setPrefs,
      incomeMonth,
      expenseMonth,
      incomeRange: (ym) => monthRange(ym, true, prefs.rollDay),
      spendingRange: (ym) => monthRange(ym, prefs.rollSpending, prefs.rollDay),
      summary,
      activeMonths: [...sorted].reverse(),
    };
  }, [income, expenses, prefs, setPrefs]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMonths() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useMonths must be used inside MonthsProvider');
  return ctx;
}
