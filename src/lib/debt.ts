/**
 * Debt payoff planner: simulate paying a monthly amount across your debts, either
 * smallest balance first ("snowball") or highest interest first ("avalanche").
 * Every debt gets its minimum; the rest goes to the target; paid-off minimums roll over.
 */
export interface Debt {
  id: string;
  name: string;
  balance: number;
  apr: number; // % per year
  minPayment: number; // £ per month
}
export type Strategy = 'snowball' | 'avalanche';

export interface PayoffResult {
  months: number | null; // null = never (payments don't cover interest)
  totalInterest: number;
  order: { id: string; name: string; month: number }[];
}

const MAX_MONTHS = 600;

export function simulate(debts: Debt[], monthly: number, strategy: Strategy): PayoffResult {
  const ds = debts.filter((d) => d.balance > 0.005).map((d) => ({ ...d, bal: d.balance }));
  if (!ds.length) return { months: 0, totalInterest: 0, order: [] };
  const order: PayoffResult['order'] = [];
  let interest = 0;
  for (let m = 1; m <= MAX_MONTHS; m++) {
    // Interest first
    for (const d of ds) if (d.bal > 0) {
      const i = (d.bal * d.apr) / 100 / 12;
      d.bal += i;
      interest += i;
    }
    let budget = monthly;
    // Minimums
    for (const d of ds) if (d.bal > 0) {
      const p = Math.min(d.bal, d.minPayment, budget);
      d.bal -= p;
      budget -= p;
    }
    // Extra to the target debt(s)
    const live = ds.filter((d) => d.bal > 0.005);
    live.sort((a, b) => (strategy === 'snowball' ? a.bal - b.bal || b.apr - a.apr : b.apr - a.apr || a.bal - b.bal));
    for (const d of live) {
      if (budget <= 0) break;
      const p = Math.min(d.bal, budget);
      d.bal -= p;
      budget -= p;
    }
    for (const d of ds) if (d.bal <= 0.005 && !order.some((o) => o.id === d.id)) {
      d.bal = 0;
      order.push({ id: d.id, name: d.name, month: m });
    }
    if (ds.every((d) => d.bal <= 0.005)) return { months: m, totalInterest: Math.round(interest * 100) / 100, order };
  }
  return { months: null, totalInterest: Math.round(interest * 100) / 100, order };
}

export const minimumsTotal = (debts: Debt[]) => debts.reduce((s, d) => s + (d.balance > 0 ? d.minPayment : 0), 0);
