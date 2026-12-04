/** Settings shapes (stored via useMeta) and the date maths behind them. */
import { addDays, fromISODate, toISODate } from './format';
import { bool, num, str } from './meta';
import { t } from './i18n';

// ------------------------------------------------------------------ Payday

/** One regular payment (e.g. salary on the 30th, a second job on the 15th). */
export interface Payday {
  id: string;
  day: number; // day of month you're paid (clamped to month length)
  weekend: 'before' | 'after' | 'none'; // if it lands on a weekend
  amount: number; // expected take-home pay (0 = not set)
  sourceId: string | null; // income source it arrives as
  auto: boolean; // log it as income automatically on the day
  autoFrom: string | null; // first date not yet considered for automatic logging
}

export interface PaydaySettings {
  enabled: boolean;
  items: Payday[];
}

const normaliseItem = (raw: unknown, i: number): Payday => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const w = r.weekend;
  return {
    id: typeof r.id === 'string' ? r.id : `payday-${i}`,
    day: num(r.day, 28, 1, 31),
    weekend: w === 'after' || w === 'none' ? w : 'before',
    amount: num(r.amount, 0, 0, 1e7),
    sourceId: typeof r.sourceId === 'string' ? r.sourceId : null,
    auto: bool(r.auto, false),
    autoFrom: typeof r.autoFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.autoFrom) ? r.autoFrom : null,
  };
};

/** Reads both the new list shape and the original single-payday shape. */
export const normalisePaydays = (raw: unknown): PaydaySettings => {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (Array.isArray(r.items)) return { enabled: bool(r.enabled, false), items: r.items.slice(0, 8).map(normaliseItem) };
  if (typeof r.day === 'number') return { enabled: bool(r.enabled, false), items: [normaliseItem(r, 0)] };
  return { enabled: false, items: [] };
};

export const newPayday = (day = 28): Payday => ({ id: `payday-${Date.now().toString(36)}`, day, weekend: 'before', amount: 0, sourceId: null, auto: false, autoFrom: null });

/** Payday within a calendar month (YYYY-MM), moved off weekends as configured. */
export function paydayIn(ym: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  let d = new Date(y, m - 1, Math.min(p.day, last));
  const dow = d.getDay(); // 0 Sun, 6 Sat
  if (p.weekend === 'before' && (dow === 0 || dow === 6)) d = addDays(d, dow === 6 ? -1 : -2);
  if (p.weekend === 'after' && (dow === 0 || dow === 6)) d = addDays(d, dow === 6 ? 2 : 1);
  return toISODate(d);
}

const ymOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Next payday on or after `fromIso`. */
export function nextPayday(fromIso: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const from = fromISODate(fromIso);
  const thisMonth = paydayIn(ymOf(from), p);
  if (thisMonth >= fromIso) return thisMonth;
  return paydayIn(ymOf(new Date(from.getFullYear(), from.getMonth() + 1, 1)), p);
}

/** Most recent payday on or before `fromIso`. */
export function lastPayday(fromIso: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const from = fromISODate(fromIso);
  const thisMonth = paydayIn(ymOf(from), p);
  if (thisMonth <= fromIso) return thisMonth;
  return paydayIn(ymOf(new Date(from.getFullYear(), from.getMonth() - 1, 1)), p);
}

/** The soonest upcoming payday across all your pay sources. */
export function upcomingPaydays(fromIso: string, items: Payday[]) {
  return items.map((p) => ({ p, date: nextPayday(fromIso, p) })).sort((a, b) => a.date.localeCompare(b.date));
}

export const daysBetween = (a: string, b: string) =>
  Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86_400_000);

// ------------------------------------------------------------------ Tax pot (limited company)

export interface TaxPot {
  enabled: boolean;
  pct: number; // % of company income to set aside
  sourceIds: string[]; // income sources that count as company income
  setAside: { id: string; date: string; amount: number }[]; // money moved into the pot
}

export const normaliseTax = (raw: unknown): TaxPot => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const ids = Array.isArray(r.sourceIds) ? r.sourceIds.filter((x): x is string => typeof x === 'string') : [];
  const moves = Array.isArray(r.setAside)
    ? r.setAside
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.date === 'string' && typeof x.amount === 'number')
        .map((x) => ({ id: str(x.id, String(Math.random())), date: x.date as string, amount: x.amount as number }))
    : [];
  return { enabled: bool(r.enabled, false), pct: num(r.pct, 20, 0, 80), sourceIds: ids, setAside: moves };
};

/** UK tax year containing `iso`: 6 April to 5 April. */
export function taxYear(iso: string): { start: string; end: string; label: string } {
  const [y] = iso.split('-').map(Number);
  const startYear = iso >= `${y}-04-06` ? y : y - 1;
  return {
    start: `${startYear}-04-06`,
    end: `${startYear + 1}-04-05`,
    label: `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`,
  };
}

// ------------------------------------------------------------------ Net worth (account balances)

export type AccountType = 'current' | 'savings' | 'isa' | 'credit' | 'loan' | 'other';
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number; // for credit cards / loans, enter what you owe as a positive number
  updated: string; // YYYY-MM-DD
  apr?: number; // debts only: interest rate, % a year
  minPayment?: number; // debts only: minimum monthly payment
}
export const ACCOUNT_TYPES: Record<AccountType, { label: string; owed: boolean; icon: string }> = {
  current: { label: t('Current account'), owed: false, icon: '🏦' },
  savings: { label: t('Savings'), owed: false, icon: '🐷' },
  isa: { label: t('ISA'), owed: false, icon: '📈' },
  credit: { label: t('Credit card'), owed: true, icon: '💳' },
  loan: { label: t('Loan'), owed: true, icon: '🧾' },
  other: { label: t('Other'), owed: false, icon: '💼' },
};

export const normaliseAccounts = (raw: unknown): Account[] =>
  Array.isArray(raw)
    ? raw
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.id === 'string' && typeof x.name === 'string')
        .map((x) => ({
          id: x.id as string,
          name: (x.name as string).slice(0, 60),
          type: (x.type as AccountType) in ACCOUNT_TYPES ? (x.type as AccountType) : 'other',
          balance: num(x.balance, 0, -1e9, 1e9),
          updated: str(x.updated, ''),
          apr: typeof x.apr === 'number' ? num(x.apr, 0, 0, 100) : undefined,
          minPayment: typeof x.minPayment === 'number' ? num(x.minPayment, 0, 0, 1e6) : undefined,
        }))
    : [];

/** Owed balances (credit cards, loans) count against you. */
export const netWorth = (accounts: Account[]) =>
  accounts.reduce((s, a) => s + (ACCOUNT_TYPES[a.type].owed ? -Math.abs(a.balance) : a.balance), 0);
