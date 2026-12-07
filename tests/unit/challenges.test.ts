import assert from 'node:assert/strict';
import { noSpendDays, normaliseChallenges, roundUps, week52 } from '../../src/lib/challenges';
import { taxYear, taxYearOf } from '../../src/components/AccountantPack';
import type { Expense } from '../../src/lib/types';

const ex = (date: string, amount: number) => ({ id: date + amount, date, amount, category_id: null, note: null }) as unknown as Expense;

// 52 weeks
const c = normaliseChallenges({ items: [{ id: 'a', type: 'week52', started: '2026-01-05', ticks: [1, 2, 2, 60], unit: 1 }] })[0];
assert.deepEqual(c.ticks, [1, 2]);
const w = week52(c, '2026-01-20');
assert.equal(w.week, 3);
assert.equal(w.saved, 3);
assert.equal(w.goal, 1378);
assert.equal(w.next, 3);
assert.equal(w.behind, 1);
assert.equal(normaliseChallenges([{ id: 'x', type: 'nospend', started: '2026-01-01' }]).length, 1);
assert.equal(normaliseChallenges({ items: [{ type: 'nope', started: '2026-01-01' }, { type: 'roundup', started: 'x' }] }).length, 0);

// No-spend days
const ns = noSpendDays([ex('2026-03-02', 5), ex('2026-03-04', 1), ex('2026-02-28', 9)], '2026-03-06', '2026-01-01');
assert.equal(ns.days.length, 6);
assert.equal(ns.count, 4);
assert.equal(ns.streak, 2);
assert.equal(noSpendDays([], '2026-03-06', '2026-03-05').count, 2);

// Round-ups
const r = roundUps([ex('2026-03-02', 2.4), ex('2026-03-03', 5), ex('2026-03-04', 0.99), ex('2026-02-01', 1.5)], { id: 'r', type: 'roundup', started: '2026-03-01', moved: 0.2 });
assert.equal(r.purchases, 3);
assert.equal(r.total, 0.61);
assert.equal(r.waiting, 0.41);

// UK tax years run 6 April – 5 April
assert.equal(taxYearOf('2026-04-05'), 2025);
assert.equal(taxYearOf('2026-04-06'), 2026);
assert.deepEqual([taxYear(2025).from, taxYear(2025).to], ['2025-04-06', '2026-04-05']);

console.log('Challenges and tax years work.');
