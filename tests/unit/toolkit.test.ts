import assert from 'node:assert/strict';
import { EMPTY_ANSWERS, findRefunds, mileageRelief, normaliseRefundAnswers, refundTotals } from '../../src/lib/taxRefunds';
import { billTips } from '../../src/lib/billCheck';
import { normaliseTransfers, transferCost, transferSummary } from '../../src/lib/moneyHome';
import type { Bill } from '../../src/lib/types';

// Tax refunds
assert.deepEqual(findRefunds(EMPTY_ANSWERS), [], 'nothing ticked, nothing found');
const basic = findRefunds({ ...EMPTY_ANSWERS, uniform: true, wfh: true, marriage: true });
assert.deepEqual(basic.map((r) => [r.id, r.perYear]), [['uniform', 12], ['wfh', 62.4], ['marriage', 252]]);
assert.deepEqual(refundTotals(basic), { thisYear: 326.4, withPast: 1632 }, 'this year plus 4 earlier years');
assert.equal(findRefunds({ ...EMPTY_ANSWERS, rate: 40, uniform: true })[0].perYear, 24, 'higher rate doubles it');
assert.equal(mileageRelief(4000, 25, 20), 160, '4,000 miles at 25p: (45p-25p) x 4,000 x 20%');
assert.equal(mileageRelief(12000, 0, 20), 1000, 'above 10,000 miles the rate drops to 25p');
assert.equal(mileageRelief(5000, 45, 20), 0, 'paid the full rate, nothing to claim');
assert.equal(findRefunds({ ...EMPTY_ANSWERS, pension: true, pensionAmount: 2400 }).length, 0, 'basic-rate payers already get pension relief');
assert.equal(findRefunds({ ...EMPTY_ANSWERS, rate: 40, pension: true, pensionAmount: 2400 })[0].perYear, 600, 'higher rate: extra 20% of the gross contribution');
const odd = findRefunds({ ...EMPTY_ANSWERS, emergency: true, leaving: true });
assert.deepEqual(refundTotals(odd), { thisYear: 0, withPast: 0 }, 'unknown amounts are not added up');
assert.equal(normaliseRefundAnswers({ rate: 33, miles: -5, uniform: 'yes' }).rate, 20);
assert.equal(normaliseRefundAnswers({ miles: -5 }).miles, 0);

// Bill check
const bill = (name: string, amount: number, frequency: Bill['frequency'] = 'monthly'): Bill => ({ id: name, name, amount, frequency, next_due: '2026-12-20', category_id: null, note: null });
const bills = [bill('Council tax', 150), bill('Virgin Media broadband', 45), bill('EE mobile', 20), bill('Octopus Energy', 110), bill('TV licence', 174.5, 'yearly'), bill('Car insurance', 600, 'yearly')];
const tips = billTips(bills, { livesAlone: true, onBenefits: false, noLiveTv: false });
assert.deepEqual(tips.map((x) => x.id), ['council_single', 'council_band', 'broadband', 'mobile', 'energy', 'insurance']);
assert.equal(tips[0].saving, 450, '25% off £1,800 a year');
const tips2 = billTips(bills, { livesAlone: false, onBenefits: true, noLiveTv: true });
assert.ok(!tips2.some((x) => x.id === 'council_single'), 'discount only when living alone');
assert.equal(tips2.find((x) => x.id === 'tv_licence')?.saving, 174.5, 'no live TV: licence not needed');
assert.ok(tips2.some((x) => x.id === 'social_tariff'), 'social tariffs for people on benefits');
assert.deepEqual(billTips([], { livesAlone: true, onBenefits: true, noLiveTv: true }), [], 'no bills, no tips');

// Money home
const mid = 5.0;
assert.deepEqual(transferCost({ gbp: 200, pln: 980 }, mid), { cost: 4, pct: 2, yourRate: 4.9 }, '£4 hidden in the rate');
const list = normaliseTransfers([
  { id: 'a', date: '2026-11-01', gbp: 200, pln: 980, provider: 'Bank' },
  { id: 'b', date: '2026-10-01', gbp: 300, pln: 1497, provider: 'Wise' },
  { id: 'c', date: '2025-01-01', gbp: 300, pln: 1000, provider: 'Old' },
  { id: 'd', date: 'bad', gbp: 1, pln: 1 },
]);
assert.equal(list.length, 3, 'bad rows dropped');
const s = transferSummary(list, () => mid, '2026-12-08');
assert.equal(s.count, 2, 'only the last 12 months');
assert.equal(s.cost, 4.6);
assert.deepEqual(s.providers.map((p) => p.provider), ['Wise', 'Bank'], 'cheapest first');

console.log('Toolkit works.');
