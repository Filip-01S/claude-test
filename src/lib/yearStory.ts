// "Your year" story: shown on the home screen in December (for this year) and January (for last year).

/** The year the story is about on this date, or null outside December and January. */
export function storyYear(todayISO: string): string | null {
  const y = Number(todayISO.slice(0, 4));
  const m = Number(todayISO.slice(5, 7));
  if (m === 12) return String(y);
  if (m === 1) return String(y - 1);
  return null;
}

export interface ShareFacts {
  year: string;
  keptPct: number | null;
  noSpend: number;
  count: number;
  activeMonths: number;
  topCategory: string | null;
  bestMonth: string | null;
}

/** Lines for the shareable image. Deliberately has no money amounts, only counts and percentages. */
export function shareLines(f: ShareFacts, t: (s: string) => string): { big: string; label: string }[] {
  const out: { big: string; label: string }[] = [];
  if (f.keptPct !== null && f.keptPct > 0) out.push({ big: `${Math.round(f.keptPct)}%`, label: t('of what came in, kept') });
  out.push({ big: String(f.noSpend), label: t('no-spend days') });
  if (f.topCategory) out.push({ big: f.topCategory, label: t('top category') });
  if (f.bestMonth) out.push({ big: f.bestMonth, label: t('best month') });
  out.push({ big: String(f.count), label: t('purchases tracked') });
  return out.slice(0, 4);
}
