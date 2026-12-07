// Payslip checker: estimates what a UK payslip should show for one pay period.
// Figures are for the 2026/27 tax year (6 April 2026 – 5 April 2027). Update RATES each April.
// It's an estimate: it works each period on its own (like an emergency code), ignores benefits in kind,
// and rounds less strictly than payroll software, so a few pence or pounds of difference is normal.

export const RATES = {
  taxYear: '2026/27',
  personalAllowance: 12_570,
  // Bands are on taxable pay (after the allowance), as payroll uses them.
  ruk: [
    { upTo: 37_700, rate: 0.2 },
    { upTo: 125_140, rate: 0.4 },
    { upTo: Infinity, rate: 0.45 },
  ],
  // Scotland 2026/27: starter £12,571–£16,537, basic to £29,526, intermediate to £43,662, higher to £75,000, advanced to £125,140.
  scotland: [
    { upTo: 3_967, rate: 0.19 },
    { upTo: 16_956, rate: 0.2 },
    { upTo: 31_092, rate: 0.21 },
    { upTo: 62_430, rate: 0.42 },
    { upTo: 125_140, rate: 0.45 },
    { upTo: Infinity, rate: 0.48 },
  ],
  ni: { primaryThreshold: 12_570, upperEarningsLimit: 50_270, main: 0.08, upper: 0.02 },
  studentLoans: {
    plan1: { threshold: 26_900, rate: 0.09 },
    plan2: { threshold: 29_385, rate: 0.09 },
    plan4: { threshold: 33_795, rate: 0.09 },
    plan5: { threshold: 25_000, rate: 0.09 },
    postgrad: { threshold: 21_000, rate: 0.06 },
  },
} as const;

export type Frequency = 'weekly' | 'fortnightly' | 'four_weekly' | 'monthly';
export const PERIODS: Record<Frequency, number> = { weekly: 52, fortnightly: 26, four_weekly: 13, monthly: 12 };

export type LoanPlan = 'plan1' | 'plan2' | 'plan4' | 'plan5';
export type PensionType = 'none' | 'net_pay' | 'sacrifice' | 'relief_at_source';

export interface TaxCode {
  raw: string;
  valid: boolean;
  region: 'ruk' | 'scotland' | 'wales';
  /** Tax-free allowance for the year. Negative for K codes. */
  allowance: number;
  /** Set for BR, D0, D1, SD2 and so on: every pound taxed at this rate. */
  flatRate: number | null;
  noTax: boolean;
  /** W1, M1 or X: worked out on each payslip alone. */
  emergency: boolean;
  suffix: string;
}

/** Reads a tax code like 1257L, S1257L M1, K475, BR, 0T W1 or NT. */
export function parseTaxCode(input: string): TaxCode {
  const raw = input.toUpperCase().replace(/\s+/g, ' ').trim();
  let s = raw.replace(/\s|\//g, '');
  let emergency = false;
  const em = s.match(/(W1|M1|X)$/);
  if (em && s.length > em[1].length) {
    emergency = true;
    s = s.slice(0, -em[1].length);
  }
  let region: TaxCode['region'] = 'ruk';
  if (/^S(?=\d|K|BR|D\d|0T|NT)/.test(s)) {
    region = 'scotland';
    s = s.slice(1);
  } else if (/^C(?=\d|K|BR|D\d|0T|NT)/.test(s)) {
    region = 'wales';
    s = s.slice(1);
  }
  const base: TaxCode = { raw, valid: true, region, allowance: 0, flatRate: null, noTax: false, emergency, suffix: '' };
  if (s === 'NT') return { ...base, noTax: true };
  if (s === 'BR') return { ...base, flatRate: 0.2 };
  const d = s.match(/^D([0-3])$/);
  if (d) {
    const n = Number(d[1]);
    const rates = region === 'scotland' ? [0.21, 0.42, 0.45, 0.48] : [0.4, 0.45];
    if (n < rates.length) return { ...base, flatRate: rates[n] };
    return { ...base, valid: false };
  }
  if (s === '0T') return { ...base, suffix: 'T' };
  const k = s.match(/^K(\d{1,4})$/);
  if (k) return { ...base, allowance: -(Number(k[1]) * 10) };
  const n = s.match(/^(\d{1,4})([LMNT])$/);
  if (n) return { ...base, allowance: Number(n[1]) * 10, suffix: n[2] };
  return { ...base, valid: false };
}

function bandTax(taxable: number, bands: readonly { upTo: number; rate: number }[]) {
  let tax = 0;
  let from = 0;
  for (const b of bands) {
    if (taxable <= from) break;
    tax += (Math.min(taxable, b.upTo) - from) * b.rate;
    from = b.upTo;
  }
  return tax;
}

export interface PayslipInput {
  gross: number;
  frequency: Frequency;
  taxCode: string;
  pensionPct: number;
  pensionType: PensionType;
  loans: LoanPlan[];
  postgrad: boolean;
}

export interface PayslipResult {
  code: TaxCode;
  gross: number;
  pension: number;
  tax: number;
  ni: number;
  studentLoan: number;
  postgradLoan: number;
  takeHome: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Estimated deductions for one pay period. */
export function estimatePayslip(i: PayslipInput): PayslipResult {
  const periods = PERIODS[i.frequency];
  const code = parseTaxCode(i.taxCode || '1257L');
  const gross = Math.max(0, i.gross);
  const pension = i.pensionType === 'none' ? 0 : (gross * Math.max(0, i.pensionPct)) / 100;
  // Salary sacrifice lowers pay for tax, NI and student loans; net pay only for tax;
  // relief at source comes out after tax at 80% (the provider adds the other 20%).
  const niPay = i.pensionType === 'sacrifice' ? gross - pension : gross;
  const taxPay = i.pensionType === 'sacrifice' || i.pensionType === 'net_pay' ? gross - pension : gross;
  const pensionTaken = i.pensionType === 'relief_at_source' ? pension * 0.8 : pension;

  let tax = 0;
  if (!code.noTax) {
    const annual = taxPay * periods;
    if (code.flatRate !== null) tax = (annual * code.flatRate) / periods;
    else {
      const taxable = Math.max(0, annual - code.allowance);
      tax = bandTax(taxable, code.region === 'scotland' ? RATES.scotland : RATES.ruk) / periods;
    }
  }

  const pt = RATES.ni.primaryThreshold / periods;
  const uel = RATES.ni.upperEarningsLimit / periods;
  const ni = Math.max(0, Math.min(niPay, uel) - pt) * RATES.ni.main + Math.max(0, niPay - uel) * RATES.ni.upper;

  // Only one undergraduate plan is collected at a time: the one with the lowest threshold.
  const plan = [...i.loans].sort((a, b) => RATES.studentLoans[a].threshold - RATES.studentLoans[b].threshold)[0];
  const studentLoan = plan ? Math.floor(Math.max(0, niPay - RATES.studentLoans[plan].threshold / periods) * RATES.studentLoans[plan].rate) : 0;
  const pg = RATES.studentLoans.postgrad;
  const postgradLoan = i.postgrad ? Math.floor(Math.max(0, niPay - pg.threshold / periods) * pg.rate) : 0;

  const out = {
    code,
    gross: r2(gross),
    pension: r2(pensionTaken),
    tax: r2(tax),
    ni: r2(ni),
    studentLoan,
    postgradLoan,
    takeHome: 0,
  };
  const deductedBeforePay = i.pensionType === 'sacrifice' ? pension : pensionTaken;
  out.takeHome = r2(gross - deductedBeforePay - out.tax - out.ni - studentLoan - postgradLoan);
  return out;
}

export type WarningId =
  | 'invalid'
  | 'emergency'
  | 'no_allowance'
  | 'flat_rate'
  | 'k_code'
  | 'no_tax'
  | 'taper'
  | 'odd_allowance'
  | 'marriage'
  | 'overpaying'
  | 'underpaying'
  | 'take_home_low';

export interface Warning {
  id: WarningId;
  level: 'warn' | 'info';
  amount?: number;
}

/** Things worth flagging about a tax code and, if given, what the payslip actually shows. */
export function payslipWarnings(i: PayslipInput, r: PayslipResult, actual?: { tax?: number; takeHome?: number }): Warning[] {
  const w: Warning[] = [];
  const c = r.code;
  if (!c.valid) return [{ id: 'invalid', level: 'warn' }];
  const annual = i.gross * PERIODS[i.frequency];
  if (c.emergency) w.push({ id: 'emergency', level: 'warn' });
  if (c.noTax) w.push({ id: 'no_tax', level: 'info' });
  else if (c.flatRate !== null) w.push({ id: 'flat_rate', level: 'warn' });
  else if (c.allowance === 0) w.push({ id: 'no_allowance', level: 'warn' });
  else if (c.allowance < 0) w.push({ id: 'k_code', level: 'info' });
  else if (c.suffix === 'M' || c.suffix === 'N') w.push({ id: 'marriage', level: 'info' });
  else if (c.allowance !== RATES.personalAllowance) w.push({ id: 'odd_allowance', level: 'info', amount: c.allowance });
  if (annual > 100_000 && c.allowance >= RATES.personalAllowance) w.push({ id: 'taper', level: 'info' });
  if (actual?.tax !== undefined && !Number.isNaN(actual.tax)) {
    const diff = r2(actual.tax - r.tax);
    if (diff > Math.max(5, r.tax * 0.05)) w.push({ id: 'overpaying', level: 'warn', amount: diff });
    else if (diff < -Math.max(5, r.tax * 0.05)) w.push({ id: 'underpaying', level: 'info', amount: -diff });
  }
  if (actual?.takeHome !== undefined && !Number.isNaN(actual.takeHome)) {
    const diff = r2(r.takeHome - actual.takeHome);
    if (diff > Math.max(5, r.takeHome * 0.03) && !w.some((x) => x.id === 'overpaying')) w.push({ id: 'take_home_low', level: 'warn', amount: diff });
  }
  return w;
}
