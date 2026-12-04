/**
 * Cash-flow forecast: start from today's balance, add expected pay, take off bills
 * on their due dates and everyday spending at your usual daily rate. Pure function.
 */
export interface FlowEvent {
  date: string; // YYYY-MM-DD
  amount: number; // + money in, − money out
  label: string;
}
export interface ForecastPoint {
  date: string;
  balance: number;
}
export interface Forecast {
  points: ForecastPoint[];
  low: ForecastPoint;
  end: ForecastPoint;
  /** First day the balance goes below zero, if it does. */
  overdrawn: ForecastPoint | null;
}

const addDaysIso = (iso: string, n: number) => {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
};

export function forecast(a: { start: number; today: string; days: number; dailySpend: number; events: FlowEvent[] }): Forecast {
  const byDate = new Map<string, number>();
  for (const e of a.events) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amount);
  let bal = a.start;
  const points: ForecastPoint[] = [{ date: a.today, balance: Math.round(bal * 100) / 100 }];
  for (let i = 1; i <= a.days; i++) {
    const d = addDaysIso(a.today, i);
    bal += (byDate.get(d) ?? 0) - a.dailySpend;
    points.push({ date: d, balance: Math.round(bal * 100) / 100 });
  }
  const low = points.reduce((m, p) => (p.balance < m.balance ? p : m), points[0]);
  return { points, low, end: points[points.length - 1], overdrawn: points.find((p) => p.balance < 0) ?? null };
}
