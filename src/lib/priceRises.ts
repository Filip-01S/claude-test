/**
 * Price-rise alerts: a regular payment (same merchant, same amount, about monthly or
 * yearly) whose latest charge is higher than before – "Netflix went up from £10.99
 * to £12.99". Pure functions, no React.
 */
import { merchantKey } from './bankImport';
import type { Expense } from './types';

export interface PriceRise {
  key: string; // merchant key
  id: string; // stable id for dismissing: merchant + new price
  name: string;
  from: number;
  to: number;
  date: string; // when the new price was first charged
  cadence: 'monthly' | 'yearly';
  /** Extra cost per year at the new price. */
  yearlyExtra: number;
}

const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
const daysBetween = (a: string, b: string) => Math.round(day(b) - day(a));
const same = (a: number, b: number) => Math.abs(a - b) < 0.015;

export function findPriceRises(expenses: Expense[], today: string, withinDays = 75): PriceRise[] {
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    if (!e.note) continue;
    const k = merchantKey(e.note);
    if (!k) continue;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(e);
  }
  const out: PriceRise[] = [];
  for (const [key, list] of groups) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    if (daysBetween(latest.date, today) > withinDays || daysBetween(latest.date, today) < 0) continue;
    // Walk back from the payment before the latest while the old price holds.
    const before = sorted.slice(0, -1);
    const old = before[before.length - 1].amount;
    if (!(latest.amount > old * 1.02 && latest.amount - old >= 0.5)) continue;
    const run: Expense[] = [];
    for (let i = before.length - 1; i >= 0 && same(before[i].amount, old); i--) run.unshift(before[i]);
    if (run.length < 2) continue;
    // Must look like a subscription: steady gaps of about a month or a year.
    const gaps = [...run, latest].slice(1).map((e, i) => daysBetween([...run, latest][i].date, e.date));
    const monthly = gaps.every((g) => g >= 20 && g <= 40);
    const yearly = gaps.every((g) => g >= 330 && g <= 400);
    if (!monthly && !yearly) continue;
    out.push({
      key,
      id: `${key}:${latest.amount.toFixed(2)}`,
      name: latest.note!,
      from: old,
      to: latest.amount,
      date: latest.date,
      cadence: monthly ? 'monthly' : 'yearly',
      yearlyExtra: Math.round((latest.amount - old) * (monthly ? 12 : 1) * 100) / 100,
    });
  }
  return out.sort((a, b) => b.yearlyExtra - a.yearlyExtra);
}

export const normaliseSeen = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(-200) : []);
