// Credit history checklist: steps that help build a UK credit file, ticked off by the user.

export type CreditStepId = 'electoral' | 'reports' | 'bank' | 'bills' | 'builder' | 'on_time' | 'utilisation' | 'applications' | 'associations' | 'old_address' | 'mistakes';

export const CREDIT_STEPS: CreditStepId[] = ['electoral', 'reports', 'bank', 'bills', 'on_time', 'builder', 'utilisation', 'applications', 'associations', 'old_address', 'mistakes'];

export type CreditChecklist = Partial<Record<CreditStepId, string>>;

/** Keeps known steps with the date they were ticked. */
export const normaliseCreditChecklist = (raw: unknown): CreditChecklist => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: CreditChecklist = {};
  for (const id of CREDIT_STEPS) {
    const v = r[id];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[id] = v;
  }
  return out;
};

export const creditProgress = (c: CreditChecklist) => ({ done: CREDIT_STEPS.filter((id) => c[id]).length, total: CREDIT_STEPS.length });

/** Checking the three reports is worth repeating; flag it again after a year. */
export const reportsDue = (c: CreditChecklist, todayIso: string) => {
  if (!c.reports) return false;
  const [y, m, d] = c.reports.split('-').map(Number);
  return todayIso >= `${y + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
