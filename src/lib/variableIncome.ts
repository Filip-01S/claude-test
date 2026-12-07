// Variable income mode: for agency, shift and self-employed work, safe-to-spend uses a cautious
// monthly income worked out from past months instead of what has arrived so far.

export type IncomeBasis = 'lowest3' | 'avg3' | 'avg6';

export interface VariableIncome {
  enabled: boolean;
  basis: IncomeBasis;
}

export const normaliseVariableIncome = (raw: unknown): VariableIncome => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    enabled: r.enabled === true,
    basis: r.basis === 'avg3' || r.basis === 'avg6' ? r.basis : 'lowest3',
  };
};

/**
 * A cautious monthly income from the months before this one (newest first).
 * Months with no income at all count as zero once there's an earlier month with income,
 * so a gap isn't skipped over. Needs at least two months with records, otherwise null.
 */
export function cautiousIncome(pastMonths: number[], basis: IncomeBasis): number | null {
  const n = basis === 'avg6' ? 6 : 3;
  // Trim months before the first one with any income (the account didn't exist yet).
  let last = pastMonths.length - 1;
  while (last >= 0 && !(pastMonths[last] > 0)) last--;
  const used = pastMonths.slice(0, last + 1).slice(0, n).map((x) => (x > 0 ? x : 0));
  if (used.length < 2) return null;
  const value = basis === 'lowest3' ? Math.min(...used) : used.reduce((s, x) => s + x, 0) / used.length;
  return Math.round(value * 100) / 100;
}
