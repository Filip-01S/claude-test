// Rent and deposit: deposit protection deadlines, deposit caps and the tenancy anniversary.

export type Nation = 'england' | 'wales' | 'scotland' | 'ni';

export interface RentInfo {
  nation: Nation;
  rent: number;
  deposit: number;
  paidOn: string;
  start: string;
  protectedIn: string;
}

const iso = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, 1e6) : 0);

export const normaliseRent = (raw: unknown): RentInfo => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const nation = (['england', 'wales', 'scotland', 'ni'] as const).find((n) => n === r.nation) ?? 'england';
  return { nation, rent: pos(r.rent), deposit: pos(r.deposit), paidOn: iso(r.paidOn), start: iso(r.start), protectedIn: typeof r.protectedIn === 'string' ? r.protectedIn.slice(0, 40) : '' };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const addDaysIso = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
/** Adds working days (Monday–Friday; bank holidays aren't counted out). */
const addWorkingDays = (d: string, n: number) => {
  let x = d;
  while (n > 0) {
    x = addDaysIso(x, 1);
    const wd = new Date(`${x}T12:00:00Z`).getUTCDay();
    if (wd !== 0 && wd !== 6) n--;
  }
  return x;
};

/** The latest date the landlord must protect the deposit by. */
export function protectBy(info: RentInfo): string {
  if (!info.paidOn) return '';
  if (info.nation === 'scotland') return addWorkingDays(info.paidOn, 30);
  if (info.nation === 'ni') return addDaysIso(info.paidOn, 28);
  return addDaysIso(info.paidOn, 30);
}

/** Legal maximum deposit, or null where there's no simple cap. Rent is monthly. */
export function depositCap(info: RentInfo): number | null {
  if (!info.rent) return null;
  if (info.nation === 'england') {
    const yearly = info.rent * 12;
    return r2(((yearly / 52) * (yearly >= 50000 ? 6 : 5)));
  }
  if (info.nation === 'scotland') return r2(info.rent * 2);
  if (info.nation === 'ni') return r2(info.rent);
  return null;
}

export const overCap = (info: RentInfo) => {
  const cap = depositCap(info);
  return cap !== null && info.deposit > cap + 0.005 ? r2(info.deposit - cap) : 0;
};

/** The next anniversary of the tenancy start, on or after today. */
export function nextAnniversary(start: string, todayIso: string): string {
  if (!start) return '';
  const y = +todayIso.slice(0, 4);
  const md = start.slice(5) === '02-29' ? '02-28' : start.slice(5);
  for (const yy of [y, y + 1]) {
    const c = `${yy}-${md}`;
    if (c >= todayIso && c > start) return c;
  }
  return `${y + 1}-${md}`;
}

export type RentDateId = 'deposit-protect' | 'tenancy-anniversary';

/** Dates worth a reminder: the protection deadline (until marked protected) and the tenancy anniversary. */
export function rentDates(info: RentInfo, todayIso: string): { id: RentDateId; date: string }[] {
  const out: { id: RentDateId; date: string }[] = [];
  const by = protectBy(info);
  if (by && !info.protectedIn && by >= todayIso) out.push({ id: 'deposit-protect', date: by });
  const ann = nextAnniversary(info.start, todayIso);
  if (ann) out.push({ id: 'tenancy-anniversary', date: ann });
  return out;
}
