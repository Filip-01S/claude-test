import { useMemo } from 'react';
import { useData } from './data';
import { daysBetween, normalisePaydays, upcomingPaydays } from './features';
import { addDays, currentMonth, fromISODate, nextDueDate, shiftMonth, toISODate, today } from './format';
import { useMeta } from './meta';
import { useMonths } from './months';
import { useTargets } from './targets';
import { isBigBill, normaliseBillsPot, potStatus } from './billsPot';
import type { Bill } from './types';
import { cautiousIncome, normaliseVariableIncome, type IncomeBasis } from './variableIncome';

export function billsDueBy(bills: Bill[], end: string): number {
  let total = 0;
  for (const b of bills) {
    let due = b.next_due;
    for (let n = 0; due <= end && n < 60; n++) {
      total += b.amount;
      if (b.frequency === 'once') break;
      due = nextDueDate(due, b.frequency);
    }
  }
  return total;
}

export interface SafeToSpend {
  today: number;
  pot: number;
  left: number;
  billsDue: number;
  keep: number;
  spentToday: number;
  days: number;
  until: string;
  byPayday: boolean;
  /** Set when variable income mode is on and there's enough history to use it. */
  variable?: { planned: number; received: number; basis: IncomeBasis };
}

export function calcSafeToSpend(a: {
  left: number;
  income: number;
  keepPct: number;
  bills: Bill[];
  spentToday: number;
  todayIso: string;
  until: string;
  byPayday: boolean;
  extraKeep?: number;
}): SafeToSpend {
  const lastDay = toISODate(addDays(fromISODate(a.until), -1));
  const billsDue = billsDueBy(a.bills, lastDay);
  const keep = Math.max(0, (a.income * a.keepPct) / 100) + (a.extraKeep ?? 0);
  const days = Math.max(1, daysBetween(a.todayIso, a.until));
  const pot = a.left - billsDue - keep;
  const startOfDay = pot + a.spentToday;
  const perDay = startOfDay / days;
  return {
    today: Math.round((perDay - a.spentToday) * 100) / 100,
    pot,
    left: a.left,
    billsDue,
    keep,
    spentToday: a.spentToday,
    days,
    until: a.until,
    byPayday: a.byPayday,
  };
}

export function useSafeToSpend(): SafeToSpend {
  const { bills, expenses } = useData();
  const { summary, spendingRange } = useMonths();
  const { targets } = useTargets();
  const [paydays] = useMeta('payday', normalisePaydays);
  const [pot] = useMeta('bills_pot', normaliseBillsPot);
  const [vi] = useMeta('variable_income', normaliseVariableIncome);
  return useMemo(() => {
    const t = today();
    const ym = currentMonth();
    const sum = summary(ym);
    const planned = vi.enabled ? cautiousIncome(Array.from({ length: 6 }, (_, i) => summary(shiftMonth(ym, -(i + 1))).income), vi.basis) : null;
    const spentToday = expenses.filter((e) => e.date === t).reduce((s, e) => s + e.amount, 0);
    let until: string;
    let byPayday = false;
    if (planned === null && paydays.enabled && paydays.items.length) {
      const next = upcomingPaydays(t, paydays.items)[0].date;
      until = next === t ? upcomingPaydays(toISODate(addDays(fromISODate(t), 1)), paydays.items)[0].date : next;
      byPayday = true;
    } else {
      until = toISODate(addDays(fromISODate(spendingRange(currentMonth()).end), 1));
    }
    const potOn = pot.enabled;
    const due = potOn ? bills.filter((b) => !isBigBill(b)) : bills;
    const extraKeep = potOn ? potStatus(bills, pot, t).monthly : 0;
    if (planned !== null) {
      // Plan the month on the cautious figure, not on what has (or hasn't yet) arrived.
      const left = planned + sum.carriedIn - sum.spending;
      const r = calcSafeToSpend({ left, income: planned, keepPct: targets.keepPct, bills: due, spentToday, todayIso: t, until, byPayday, extraKeep });
      return { ...r, variable: { planned, received: sum.income, basis: vi.basis } };
    }
    return calcSafeToSpend({ left: sum.left, income: sum.income, keepPct: targets.keepPct, bills: due, spentToday, todayIso: t, until, byPayday, extraKeep });
  }, [bills, expenses, summary, spendingRange, targets.keepPct, paydays, pot, vi]);
}
