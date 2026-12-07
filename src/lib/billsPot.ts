import type { Bill } from './types';

export interface PotMove {
  id: string;
  date: string;
  amount: number;
  note?: string;
}
export interface BillsPot {
  enabled: boolean;
  moves: PotMove[];
}

export const normaliseBillsPot = (raw: unknown): BillsPot => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const moves = Array.isArray(r.moves)
    ? r.moves
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.date === 'string' && typeof x.amount === 'number' && Number.isFinite(x.amount))
        .map((x) => ({
          id: typeof x.id === 'string' ? x.id : `${x.date}-${x.amount}`,
          date: x.date as string,
          amount: x.amount as number,
          note: typeof x.note === 'string' ? x.note.slice(0, 80) : undefined,
        }))
        .slice(-500)
    : [];
  return { enabled: r.enabled === true, moves };
};

const CYCLE_MONTHS: Partial<Record<Bill['frequency'], number>> = { yearly: 12, quarterly: 3 };
export const isBigBill = (b: Bill) => b.frequency in CYCLE_MONTHS;

const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

export interface PotItem {
  bill: Bill;
  perMonth: number;
  shouldHave: number;
  daysLeft: number;
}
export interface PotStatus {
  items: PotItem[];
  monthly: number;
  shouldHave: number;
  balance: number;
  diff: number;
}

export function potStatus(bills: Bill[], pot: BillsPot, todayIso: string): PotStatus {
  const items = bills.filter(isBigBill).map((bill) => {
    const months = CYCLE_MONTHS[bill.frequency]!;
    const cycleDays = months * 30.44;
    const daysLeft = Math.max(0, Math.round(day(bill.next_due) - day(todayIso)));
    const elapsed = Math.min(1, Math.max(0, 1 - daysLeft / cycleDays));
    return { bill, perMonth: Math.round((bill.amount / months) * 100) / 100, shouldHave: Math.round(bill.amount * elapsed * 100) / 100, daysLeft };
  });
  items.sort((a, b) => a.daysLeft - b.daysLeft);
  const monthly = items.reduce((s, x) => s + x.perMonth, 0);
  const shouldHave = items.reduce((s, x) => s + x.shouldHave, 0);
  const balance = Math.round(pot.moves.reduce((s, m) => s + m.amount, 0) * 100) / 100;
  return { items, monthly, shouldHave, balance, diff: Math.round((balance - shouldHave) * 100) / 100 };
}
