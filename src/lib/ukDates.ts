import { bool } from './meta';

export interface UkDatePrefs {
  selfAssessment: boolean;
  isa: boolean;
  councilTax: boolean;
  mot: string;
  carTax: string;
  tvLicence: string;
  passport: string;
  licence: string;
  plId: string;
  plPassport: string;
  ghic: string;
  carInsurance: string;
  homeInsurance: string;
  euss: string;
}

const isoOr = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
export const normaliseUkDates = (raw: unknown): UkDatePrefs => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    selfAssessment: bool(r.selfAssessment, false),
    isa: bool(r.isa, false),
    councilTax: bool(r.councilTax, false),
    mot: isoOr(r.mot),
    carTax: isoOr(r.carTax),
    tvLicence: isoOr(r.tvLicence),
    passport: isoOr(r.passport),
    licence: isoOr(r.licence),
    plId: isoOr(r.plId),
    plPassport: isoOr(r.plPassport),
    ghic: isoOr(r.ghic),
    carInsurance: isoOr(r.carInsurance),
    homeInsurance: isoOr(r.homeInsurance),
    euss: isoOr(r.euss),
  };
};
export const anyUkDates = (p: UkDatePrefs) => p.selfAssessment || p.isa || p.councilTax || !!(p.mot || p.carTax || p.tvLicence || p.passport || p.licence || p.plId || p.plPassport || p.ghic || p.carInsurance || p.homeInsurance || p.euss);

export type UkDateId = 'sa-register' | 'sa-return' | 'sa-july' | 'isa' | 'council-tax' | 'mot' | 'car-tax' | 'tv-licence' | 'passport' | 'licence' | 'pl-id' | 'pl-passport' | 'ghic' | 'car-insurance' | 'home-insurance' | 'euss';

/** The dates that are documents or renewals you hold (as opposed to fixed tax-year deadlines). */
export const DOCUMENT_IDS: UkDateId[] = ['passport', 'licence', 'pl-id', 'pl-passport', 'ghic', 'euss', 'mot', 'car-tax', 'tv-licence', 'car-insurance', 'home-insurance'];

export interface UkDate {
  id: UkDateId;
  date: string;
  days: number;
  lead: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const dayDiff = (from: string, to: string) => Math.round((Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)) - Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))) / 864e5);

function nextYearly(todayIso: string, month: number, day: number): string {
  const y = +todayIso.slice(0, 4);
  const thisYear = iso(y, month, day);
  return thisYear >= todayIso ? thisYear : iso(y + 1, month, day);
}
function nextFromDate(todayIso: string, dateIso: string): string {
  if (dateIso >= todayIso) return dateIso;
  const m = +dateIso.slice(5, 7), d = +dateIso.slice(8, 10);
  const fix = (y: number) => (m === 2 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : d);
  const y = +todayIso.slice(0, 4);
  const thisYear = iso(y, m, fix(y));
  return thisYear >= todayIso ? thisYear : iso(y + 1, m, fix(y + 1));
}

export function allUkDates(p: UkDatePrefs, todayIso: string): UkDate[] {
  const out: UkDate[] = [];
  const add = (id: UkDateId, date: string, lead: number) => out.push({ id, date, days: dayDiff(todayIso, date), lead });
  if (p.selfAssessment) {
    add('sa-return', nextYearly(todayIso, 1, 31), 60);
    add('sa-july', nextYearly(todayIso, 7, 31), 30);
    add('sa-register', nextYearly(todayIso, 10, 5), 30);
  }
  if (p.isa) add('isa', nextYearly(todayIso, 4, 5), 45);
  if (p.councilTax) add('council-tax', nextYearly(todayIso, 4, 1), 21);
  if (p.mot) add('mot', nextFromDate(todayIso, p.mot), 30);
  if (p.carTax) add('car-tax', nextFromDate(todayIso, p.carTax), 14);
  if (p.tvLicence) add('tv-licence', nextFromDate(todayIso, p.tvLicence), 30);
  if (p.passport) add('passport', p.passport, 270);
  if (p.licence) add('licence', p.licence, 90);
  if (p.plId) add('pl-id', p.plId, 120);
  if (p.plPassport) add('pl-passport', p.plPassport, 180);
  if (p.ghic) add('ghic', p.ghic, 30);
  if (p.euss) add('euss', p.euss, 60);
  if (p.carInsurance) add('car-insurance', nextFromDate(todayIso, p.carInsurance), 28);
  if (p.homeInsurance) add('home-insurance', nextFromDate(todayIso, p.homeInsurance), 28);
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export const upcomingUkDates = (p: UkDatePrefs, todayIso: string) => allUkDates(p, todayIso).filter((d) => d.days <= d.lead);
