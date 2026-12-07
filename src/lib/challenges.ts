// Savings challenges: the 52-week challenge, no-spend days and round-ups.
// Kept in the account's settings (user metadata) under "challenges".
import type { Expense } from './types';
import { fromISODate, toISODate } from './format';

export type ChallengeType = 'week52' | 'nospend' | 'roundup';
export interface Challenge {
  id: string;
  type: ChallengeType;
  started: string; // YYYY-MM-DD
  /** week52: £ per week number (week 3 = 3 × unit). */
  unit?: number;
  /** week52: weeks ticked off. */
  ticks?: number[];
  /** nospend: target no-spend days a month. */
  target?: number;
  /** roundup: total already moved into goals. */
  moved?: number;
}

const iso = /^\d{4}-\d{2}-\d{2}$/;
export function normaliseChallenges(raw: unknown): Challenge[] {
  const list: unknown[] = Array.isArray(raw) ? raw : Array.isArray((raw as { items?: unknown })?.items) ? (raw as { items: unknown[] }).items : [];
  return list
    .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
    .filter((c) => (c.type === 'week52' || c.type === 'nospend' || c.type === 'roundup') && typeof c.started === 'string' && iso.test(c.started))
    .slice(0, 10)
    .map((c) => ({
      id: String(c.id ?? `ch-${Math.random().toString(36).slice(2)}`),
      type: c.type as ChallengeType,
      started: c.started as string,
      unit: typeof c.unit === 'number' && c.unit > 0 && c.unit <= 100 ? c.unit : 1,
      ticks: Array.isArray(c.ticks) ? [...new Set((c.ticks as unknown[]).filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 52))].sort((a, b) => a - b) : [],
      target: typeof c.target === 'number' && c.target >= 1 && c.target <= 31 ? Math.round(c.target) : 8,
      moved: typeof c.moved === 'number' && c.moved >= 0 ? Math.round(c.moved * 100) / 100 : 0,
    }));
}

/** 52 weeks: save £1 in week 1, £2 in week 2… £1,378 in a year. */
export function week52(c: Challenge, todayIso: string) {
  const unit = c.unit ?? 1;
  const ticks = c.ticks ?? [];
  const days = Math.floor((fromISODate(todayIso).getTime() - fromISODate(c.started).getTime()) / 864e5);
  const week = Math.min(52, Math.max(1, Math.floor(days / 7) + 1));
  const saved = ticks.reduce((s, n) => s + n * unit, 0);
  const goal = ((52 * 53) / 2) * unit;
  const next = Array.from({ length: 52 }, (_, i) => i + 1).find((n) => !ticks.includes(n)) ?? null;
  const behind = Array.from({ length: week }, (_, i) => i + 1).filter((n) => !ticks.includes(n)).length;
  return { week, saved, goal, next, nextAmount: next ? next * unit : 0, behind, done: ticks.length === 52 };
}

/** Days this month (up to today) with no spending at all. */
export function noSpendDays(expenses: Expense[], todayIso: string, since: string) {
  const month = todayIso.slice(0, 7);
  const spent = new Set(expenses.filter((e) => e.date.startsWith(month)).map((e) => e.date));
  const days: { date: string; spent: boolean }[] = [];
  for (let d = fromISODate(`${month}-01`); toISODate(d) <= todayIso; d.setDate(d.getDate() + 1)) {
    const x = toISODate(d);
    if (x >= since) days.push({ date: x, spent: spent.has(x) });
  }
  const streak = (() => {
    let n = 0;
    for (let i = days.length - 1; i >= 0 && !days[i].spent; i--) n++;
    return n;
  })();
  return { days, count: days.filter((d) => !d.spent).length, streak };
}

/** Round every purchase since the start up to the next pound; the change is what you could save. */
export function roundUps(expenses: Expense[], c: Challenge) {
  const list = expenses.filter((e) => e.date >= c.started && e.amount > 0);
  const total = list.reduce((s, e) => s + (Math.ceil(e.amount - 1e-9) - e.amount), 0);
  const all = Math.round(total * 100) / 100;
  return { purchases: list.length, total: all, waiting: Math.max(0, Math.round((all - (c.moved ?? 0)) * 100) / 100) };
}
