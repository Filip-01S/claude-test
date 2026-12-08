// Pension pots tracker, plus a rough UK State Pension estimate from qualifying National Insurance years.

export const STATE_PENSION = {
  /** Full new State Pension, 2026/27, per week. */
  fullWeekly: 241.3,
  fullYears: 35,
  minYears: 10,
  taxYear: '2026/27',
};

export interface PensionPot {
  id: string;
  name: string;
  value: number;
  /** Total paid in each month: you, your employer and tax relief. */
  monthly: number;
}

export interface Pensions {
  pots: PensionPot[];
  niYears: number;
  polishYears: number;
}

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);

export const normalisePensions = (raw: unknown): Pensions => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const pots = Array.isArray(r.pots)
    ? r.pots
        .map((x) => x as Record<string, unknown>)
        .map((x) => ({ id: String(x.id ?? ''), name: typeof x.name === 'string' ? x.name.slice(0, 60) : '', value: num(x.value, 1e8), monthly: num(x.monthly, 1e6) }))
        .filter((x) => x.id && x.name)
        .slice(0, 30)
    : [];
  return { pots, niYears: Math.floor(num(r.niYears, 60)), polishYears: Math.floor(num(r.polishYears, 60)) };
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export const potTotals = (p: Pensions) => ({
  value: r2(p.pots.reduce((s, x) => s + x.value, 0)),
  yearly: r2(p.pots.reduce((s, x) => s + x.monthly, 0) * 12),
});

/**
 * Rough State Pension in today's money: 1/35 of the full amount per qualifying year, nothing under 10.
 * Under the UK–EU agreement, years in Poland can count towards the 10-year minimum (but not the amount).
 */
export function statePensionEstimate(niYears: number, polishYears = 0) {
  const years = Math.min(niYears, STATE_PENSION.fullYears);
  const qualifies = niYears >= STATE_PENSION.minYears || (niYears > 0 && niYears + polishYears >= STATE_PENSION.minYears);
  const weekly = qualifies ? r2((STATE_PENSION.fullWeekly * years) / STATE_PENSION.fullYears) : 0;
  return { weekly, yearly: r2(weekly * 52), missing: Math.max(0, STATE_PENSION.fullYears - niYears), qualifies, viaPoland: qualifies && niYears < STATE_PENSION.minYears };
}
