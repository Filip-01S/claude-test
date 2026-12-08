// Emergency fund: how much to keep aside, in months of essential costs.
import { monthlyEquivalent, shiftMonth } from './format';
import type { Bill, Expense } from './types';

export interface EmergencyPrefs {
  months: number;
  /** The user's own monthly figure; 0 means use the suggestion. */
  monthly: number;
  goalId: string;
}

export const normaliseEmergency = (raw: unknown): EmergencyPrefs => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const months = typeof r.months === 'number' && [1, 3, 6, 9, 12].includes(r.months) ? r.months : 3;
  const monthly = typeof r.monthly === 'number' && Number.isFinite(r.monthly) && r.monthly > 0 ? Math.min(r.monthly, 1e6) : 0;
  return { months, monthly, goalId: typeof r.goalId === 'string' ? r.goalId : '' };
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly bills plus average spending over the last three full months (only months with any spending count). */
export function suggestedMonthly(bills: Bill[], expenses: Expense[], thisMonth: string) {
  const billsMonthly = r2(bills.filter((b) => b.frequency !== 'once').reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0));
  const months = [1, 2, 3].map((n) => shiftMonth(thisMonth, -n));
  const totals = months.map((m) => expenses.filter((e) => e.date.startsWith(m)).reduce((s, e) => s + e.amount, 0)).filter((x) => x > 0);
  const spending = totals.length ? r2(totals.reduce((s, x) => s + x, 0) / totals.length) : 0;
  return { bills: billsMonthly, spending, total: r2(billsMonthly + spending), monthsUsed: totals.length };
}

export const emergencyTarget = (monthly: number, months: number) => Math.ceil((monthly * months) / 50) * 50;

export const coverMonths = (saved: number, monthly: number) => (monthly > 0 ? Math.floor((saved / monthly) * 10) / 10 : 0);
