// Bill savings check: looks at the user's bills and suggests where money can be saved.
// Only the council tax single-person discount has a firm figure (25% off); the rest are tips.
import { monthlyEquivalent } from './format';
import type { Bill } from './types';

export type BillTipId = 'council_single' | 'council_band' | 'broadband' | 'mobile' | 'energy' | 'insurance' | 'tv_licence' | 'water' | 'social_tariff';

export interface BillTip {
  id: BillTipId;
  bill?: string;
  /** Yearly saving, only where it can be worked out. */
  saving?: number;
}

export interface BillAnswers {
  livesAlone: boolean;
  onBenefits: boolean;
  noLiveTv: boolean;
}

export const normaliseBillAnswers = (raw: unknown): BillAnswers => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return { livesAlone: r.livesAlone === true, onBenefits: r.onBenefits === true, noLiveTv: r.noLiveTv === true };
};

const MATCH: [Exclude<BillTipId, 'council_single' | 'council_band' | 'social_tariff'>, RegExp][] = [
  ['broadband', /broadband|internet|fibre|wi-?fi|virgin media|plusnet|hyperoptic|community fibre|talktalk|\bbt\b|\bsky\b/i],
  ['mobile', /mobile|phone|sim\b|\bee\b|vodafone|\bo2\b|three|giffgaff|lebara|lyca|voxi|smarty|tesco mobile|id mobile/i],
  ['energy', /energy|electric|\bgas\b|octopus|british gas|\bedf\b|e\.?on|\bovo\b|scottish power|so energy|utilita/i],
  ['insurance', /insurance|insure|aviva|admiral|direct line|\baxa\b|lv=|hastings|churchill/i],
  ['tv_licence', /tv licen[cs]e|tv licensing/i],
  ['water', /water|thames|severn trent|anglian|united utilities|yorkshire water|southern water|affinity/i],
];

const r2 = (n: number) => Math.round(n * 100) / 100;
const yearly = (b: Bill) => r2(monthlyEquivalent(b.amount, b.frequency) * 12);

export function billTips(bills: Bill[], a: BillAnswers): BillTip[] {
  const live = bills.filter((b) => b.frequency !== 'once');
  const out: BillTip[] = [];
  const council = live.find((b) => /council tax/i.test(b.name));
  if (council) {
    if (a.livesAlone) out.push({ id: 'council_single', bill: council.name, saving: r2(yearly(council) * 0.25) });
    out.push({ id: 'council_band', bill: council.name });
  }
  const seen = new Set<BillTipId>();
  for (const b of live) {
    for (const [id, re] of MATCH) {
      if (seen.has(id) || !re.test(b.name)) continue;
      if (id === 'tv_licence' && !a.noLiveTv) continue;
      seen.add(id);
      out.push({ id, bill: b.name, saving: id === 'tv_licence' ? yearly(b) : undefined });
      break;
    }
  }
  if (a.onBenefits && (seen.has('broadband') || seen.has('mobile') || seen.has('water') || seen.has('energy'))) out.push({ id: 'social_tariff' });
  return out;
}

export const BILL_LINKS: Partial<Record<BillTipId, string>> = {
  council_single: 'https://www.gov.uk/council-tax/discounts-for-people-who-live-alone',
  council_band: 'https://www.gov.uk/council-tax-bands',
  broadband: 'https://www.ofcom.org.uk/phones-and-broadband/bills-and-charges/',
  social_tariff: 'https://www.ofcom.org.uk/phones-and-broadband/bills-and-charges/social-tariffs',
  energy: 'https://www.ofgem.gov.uk/information-consumers/energy-advice-households',
  tv_licence: 'https://www.tvlicensing.co.uk/check-if-you-need-one',
  water: 'https://www.ccw.org.uk/save-money/',
};
