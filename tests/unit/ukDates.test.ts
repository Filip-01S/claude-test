import assert from 'node:assert/strict';
import { allUkDates, anyUkDates, normaliseUkDates, upcomingUkDates } from '../../src/lib/ukDates';

const off = normaliseUkDates(undefined);
assert.equal(anyUkDates(off), false);
assert.deepEqual(allUkDates(off, '2026-12-04'), []);
assert.equal(normaliseUkDates({ mot: 'soon', selfAssessment: 'yes' }).mot, '', 'bad values ignored');

const p = normaliseUkDates({ selfAssessment: true, isa: true, councilTax: true, mot: '2025-12-20', carTax: '2026-03-01', passport: '2027-06-30', licence: '2031-01-01' });
assert.equal(anyUkDates(p), true);

const all = allUkDates(p, '2026-12-04');
const by = Object.fromEntries(all.map((d) => [d.id, d]));
assert.equal(by['sa-return'].date, '2027-01-31');
assert.equal(by['sa-return'].days, 58);
assert.equal(by['sa-july'].date, '2027-07-31');
assert.equal(by['sa-register'].date, '2027-10-05');
assert.equal(by['isa'].date, '2027-04-05');
assert.equal(by['council-tax'].date, '2027-04-01');
assert.equal(by['mot'].date, '2026-12-20', 'yearly date moves to its next occurrence');
assert.equal(by['car-tax'].date, '2027-03-01');
assert.equal(by['passport'].date, '2027-06-30', 'one-off dates stay put');
assert.deepEqual(all.map((d) => d.date), [...all.map((d) => d.date)].sort(), 'soonest first');

// Close enough to show: MOT (16 days, lead 30), Self Assessment (58 days, lead 60), passport (208 days, lead 270).
assert.deepEqual(upcomingUkDates(p, '2026-12-04').map((d) => d.id), ['mot', 'sa-return', 'passport']);

// On the day itself it still shows; the day after, yearly dates roll over.
assert.equal(upcomingUkDates(p, '2027-01-31').find((d) => d.id === 'sa-return')?.days, 0);
assert.equal(allUkDates(p, '2027-02-01').find((d) => d.id === 'sa-return')?.date, '2028-01-31');

// An expired passport keeps showing (negative days) until you update it.
assert.equal(upcomingUkDates(normaliseUkDates({ passport: '2026-11-01' }), '2026-12-04')[0].days, -33);

// 29 February in a non-leap year.
assert.equal(allUkDates(normaliseUkDates({ mot: '2024-02-29' }), '2026-12-04')[0].date, '2027-02-28');

console.log('UK dates work.');
