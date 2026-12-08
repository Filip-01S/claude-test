// Tax refund finder: common tax reliefs employees in the UK often don't claim.
// Figures for the 2026/27 tax year. Expense claims can go back 4 tax years plus the current one;
// Marriage Allowance can be backdated 4 years too. Update the numbers each April.

export const RELIEF = {
  uniformFlatRate: 60, // standard flat-rate expense for uniforms, work clothing and tools (some jobs have higher rates)
  wfhWeekly: 6, // only when the employer requires working from home
  mileage: { first: 0.45, after: 0.25, threshold: 10_000 }, // approved mileage rates for cars and vans
  marriageTransfer: 1_260, // 10% of the personal allowance
  backYears: 4,
} as const;

export type RefundId = 'uniform' | 'mileage' | 'wfh' | 'fees' | 'marriage' | 'pension' | 'emergency' | 'leaving';

export interface RefundAnswers {
  rate: 20 | 40;
  uniform: boolean;
  mileage: boolean;
  miles: number;
  paidPence: number;
  wfh: boolean;
  fees: boolean;
  feesAmount: number;
  marriage: boolean;
  pension: boolean;
  pensionAmount: number;
  emergency: boolean;
  leaving: boolean;
}

export const EMPTY_ANSWERS: RefundAnswers = {
  rate: 20, uniform: false, mileage: false, miles: 0, paidPence: 0, wfh: false, fees: false, feesAmount: 0,
  marriage: false, pension: false, pensionAmount: 0, emergency: false, leaving: false,
};

const num = (v: unknown, max = 1e7) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0);
export function normaliseRefundAnswers(raw: unknown): RefundAnswers {
  const r = (raw ?? {}) as Record<string, unknown>;
  const b = (k: keyof RefundAnswers) => r[k] === true;
  return {
    rate: r.rate === 40 ? 40 : 20,
    uniform: b('uniform'), mileage: b('mileage'), miles: num(r.miles, 200_000), paidPence: num(r.paidPence, 100),
    wfh: b('wfh'), fees: b('fees'), feesAmount: num(r.feesAmount), marriage: b('marriage'),
    pension: b('pension'), pensionAmount: num(r.pensionAmount), emergency: b('emergency'), leaving: b('leaving'),
  };
}

export interface Refund {
  id: RefundId;
  /** Estimated tax back for one year, or null when it depends on your payslips. */
  perYear: number | null;
  /** How many earlier tax years can also be claimed. */
  backYears: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Yearly mileage relief: the approved rate minus what the employer paid, at your tax rate. */
export function mileageRelief(miles: number, paidPence: number, rate: number): number {
  const m = RELIEF.mileage;
  const approved = Math.min(miles, m.threshold) * m.first + Math.max(0, miles - m.threshold) * m.after;
  return r2(Math.max(0, approved - (miles * paidPence) / 100) * (rate / 100));
}

export function findRefunds(a: RefundAnswers): Refund[] {
  const rate = a.rate / 100;
  const out: Refund[] = [];
  if (a.uniform) out.push({ id: 'uniform', perYear: r2(RELIEF.uniformFlatRate * rate), backYears: RELIEF.backYears });
  if (a.mileage && a.miles > 0) {
    const v = mileageRelief(a.miles, a.paidPence, a.rate);
    if (v > 0) out.push({ id: 'mileage', perYear: v, backYears: RELIEF.backYears });
  }
  if (a.wfh) out.push({ id: 'wfh', perYear: r2(RELIEF.wfhWeekly * 52 * rate), backYears: RELIEF.backYears });
  if (a.fees && a.feesAmount > 0) out.push({ id: 'fees', perYear: r2(a.feesAmount * rate), backYears: RELIEF.backYears });
  if (a.marriage) out.push({ id: 'marriage', perYear: r2(RELIEF.marriageTransfer * 0.2), backYears: RELIEF.backYears });
  // Relief at source adds basic rate; higher-rate payers claim the extra 20% of the gross contribution.
  if (a.pension && a.rate === 40 && a.pensionAmount > 0) out.push({ id: 'pension', perYear: r2((a.pensionAmount / 0.8) * 0.2), backYears: RELIEF.backYears });
  if (a.emergency) out.push({ id: 'emergency', perYear: null, backYears: 0 });
  if (a.leaving) out.push({ id: 'leaving', perYear: null, backYears: 0 });
  return out;
}

/** Total for this year, and including the earlier years that can be claimed. */
export function refundTotals(list: Refund[]): { thisYear: number; withPast: number } {
  const known = list.filter((r) => r.perYear !== null);
  const thisYear = r2(known.reduce((s, r) => s + (r.perYear ?? 0), 0));
  const withPast = r2(known.reduce((s, r) => s + (r.perYear ?? 0) * (1 + r.backYears), 0));
  return { thisYear, withPast };
}

export const REFUND_LINKS: Record<RefundId, string> = {
  uniform: 'https://www.gov.uk/tax-relief-for-employees/uniforms-work-clothing-and-tools',
  mileage: 'https://www.gov.uk/tax-relief-for-employees/vehicles-you-use-for-work',
  wfh: 'https://www.gov.uk/tax-relief-for-employees/working-at-home',
  fees: 'https://www.gov.uk/tax-relief-for-employees/professional-fees-and-subscriptions',
  marriage: 'https://www.gov.uk/marriage-allowance',
  pension: 'https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief',
  emergency: 'https://www.gov.uk/claim-tax-refund',
  leaving: 'https://www.gov.uk/tax-right-retire-abroad-return-to-uk',
};
