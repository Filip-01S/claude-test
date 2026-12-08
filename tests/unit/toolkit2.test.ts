import assert from 'node:assert/strict';
import { creditProgress, normaliseCreditChecklist, reportsDue } from '../../src/lib/creditHistory';
import { normalisePensions, potTotals, statePensionEstimate } from '../../src/lib/pensions';
import { allUkDates, anyUkDates, DOCUMENT_IDS, normaliseUkDates } from '../../src/lib/ukDates';

// Credit history
const c = normaliseCreditChecklist({ electoral: '2026-01-10', reports: '2025-12-01', nonsense: '2026-01-01', bank: true });
assert.deepEqual(Object.keys(c).sort(), ['electoral', 'reports'], 'only known steps with dates');
assert.deepEqual(creditProgress(c), { done: 2, total: 11 });
assert.equal(reportsDue(c, '2026-11-30'), false);
assert.equal(reportsDue(c, '2026-12-01'), true, 'check reports again after a year');

// Pensions
const p = normalisePensions({ pots: [{ id: 'a', name: 'Nest', value: 4200, monthly: 160 }, { id: 'b', name: 'Old job', value: 1800.5, monthly: 0 }, { id: '', name: 'x', value: 1 }], niYears: 6.7, polishYears: 5 });
assert.equal(p.pots.length, 2);
assert.equal(p.niYears, 6);
assert.deepEqual(potTotals(p), { value: 6000.5, yearly: 1920 });
assert.equal(statePensionEstimate(35).weekly, 241.3, '35 years: full amount');
assert.equal(statePensionEstimate(40).weekly, 241.3, 'capped at the full amount');
assert.equal(statePensionEstimate(14).weekly, 96.52, '14/35 of the full amount');
assert.equal(statePensionEstimate(14).missing, 21);
assert.equal(statePensionEstimate(6).weekly, 0, 'under 10 years: nothing');
const viaPl = statePensionEstimate(6, 5);
assert.ok(viaPl.qualifies && viaPl.viaPoland, 'years in Poland count towards the minimum');
assert.equal(viaPl.weekly, 41.37, 'but only UK years count towards the amount');

// Documents
const d = normaliseUkDates({ plId: '2027-03-01', ghic: '2027-01-02', carInsurance: '2025-12-20', euss: 'later' });
assert.equal(anyUkDates(d), true);
assert.equal(d.euss, '');
const all = allUkDates(d, '2026-12-08');
assert.deepEqual(all.map((x) => [x.id, x.date]), [['car-insurance', '2026-12-20'], ['ghic', '2027-01-02'], ['pl-id', '2027-03-01']], 'insurance repeats yearly, documents stay put');
assert.ok(all.every((x) => DOCUMENT_IDS.includes(x.id)));

console.log('Credit, pensions and documents work.');
