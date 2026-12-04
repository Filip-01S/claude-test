import type { Frequency } from './types';
import { t, locale, lang } from './i18n';

const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const gbpShort = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});

export const money = (n: number) => gbp.format(n || 0);
export const moneyShort = (n: number) => gbpShort.format(Math.round(n || 0));

/** Parse user input like "£1,234.50" or "12,5" into a number (or NaN). */
export function parseAmount(input: string): number {
  let s = input.replace(/[£\s]/g, '');
  // "12,50" (comma as decimal) vs "1,234.50" (comma as thousands)
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date as YYYY-MM-DD (no timezone surprises). */
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISODate(new Date());

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** DD/MM/YYYY */
export function ukDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

const dayMonth = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
export const friendlyDate = (iso: string) => {
  const tt = today();
  if (iso === tt) return t("Today");
  if (iso === toISODate(addDays(fromISODate(tt), -1))) return t("Yesterday");
  return dayMonth.format(fromISODate(iso));
};

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Add months, clamping to the end of shorter months (31 Jan + 1 → 28/29 Feb). */
export function addMonths(d: Date, n: number): Date {
  const day = d.getDate();
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(day, last));
  return r;
}

export function daysUntil(iso: string): number {
  const ms = fromISODate(iso).getTime() - fromISODate(today()).getTime();
  return Math.round(ms / 86_400_000);
}

export function nextDueDate(iso: string, freq: Frequency): string {
  const d = fromISODate(iso);
  switch (freq) {
    case 'weekly':
      return toISODate(addDays(d, 7));
    case 'fortnightly':
      return toISODate(addDays(d, 14));
    case 'monthly':
      return toISODate(addMonths(d, 1));
    case 'quarterly':
      return toISODate(addMonths(d, 3));
    case 'yearly':
      return toISODate(addMonths(d, 12));
    case 'once':
      return iso;
  }
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: t('Weekly'),
  fortnightly: t('Fortnightly'),
  monthly: t('Monthly'),
  quarterly: t('Quarterly'),
  yearly: t('Yearly'),
  once: t('One-off'),
};

/** Approximate monthly cost of a recurring bill. */
export function monthlyEquivalent(amount: number, freq: Frequency): number {
  switch (freq) {
    case 'weekly':
      return (amount * 52) / 12;
    case 'fortnightly':
      return (amount * 26) / 12;
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'yearly':
      return amount / 12;
    case 'once':
      return 0;
  }
}

// ---- Months: represented as "YYYY-MM" ----

export const currentMonth = () => today().slice(0, 7);

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const monthLong = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' });
const monthShortFmt = new Intl.DateTimeFormat(locale(), { month: 'short' });

const cap = (s: string) => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);
// Polish month names are lower-case mid-sentence but start our labels, so capitalise them.
export const monthLabel = (ym: string) => cap(monthLong.format(fromISODate(`${ym}-01`)));
// Month names inside sentences. English just uses "December 2026"; Polish needs the right case and lower case:
//   monthName → "grudzień 2026" (Jak minął grudzień?), monthIn → "grudniu 2026" (Zostało w grudniu),
//   monthOf → "grudnia 2026" (do grudnia). Pass false to leave the year off.
const PL_GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const PL_LOC = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'];
const monthOnly = new Intl.DateTimeFormat(locale(), { month: 'long' });
function monthIn_(ym: string, withYear: boolean, pl: (m: number) => string) {
  const [y, m] = ym.split('-').map(Number);
  if (lang() !== 'pl') return withYear ? monthLabel(ym) : cap(monthOnly.format(fromISODate(`${ym}-01`)));
  return withYear ? `${pl(m)} ${y}` : pl(m);
}
export const monthName = (ym: string, withYear = true) => monthIn_(ym, withYear, (m) => monthOnly.format(new Date(2000, m - 1, 1)));
export const monthIn = (ym: string, withYear = true) => monthIn_(ym, withYear, (m) => PL_LOC[m - 1]);
export const monthOf = (ym: string, withYear = true) => monthIn_(ym, withYear, (m) => PL_GEN[m - 1]);
export const monthShort = (ym: string) => cap(monthShortFmt.format(fromISODate(`${ym}-01`)).replace(/\.$/, ''));
export const inMonth = (iso: string, ym: string) => iso.startsWith(ym);

export function lastDayOfMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return toISODate(new Date(y, m, 0));
}
