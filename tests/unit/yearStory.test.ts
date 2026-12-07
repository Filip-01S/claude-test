import assert from 'node:assert/strict';
import { shareLines, storyYear } from '../../src/lib/yearStory';

assert.equal(storyYear('2026-12-07'), '2026', 'December is about this year');
assert.equal(storyYear('2027-01-20'), '2026', 'January looks back at last year');
assert.equal(storyYear('2026-11-30'), null, 'not shown in November');
assert.equal(storyYear('2027-02-01'), null, 'gone by February');

const id = (s: string) => s;
const lines = shareLines({ year: '2026', keptPct: 12.4, noSpend: 41, count: 380, activeMonths: 11, topCategory: 'Groceries', bestMonth: 'March' }, id);
assert.equal(lines.length, 4, 'four lines fit the image');
assert.deepEqual(lines[0], { big: '12%', label: 'of what came in, kept' });
assert.ok(lines.every((l) => !/£|zł|\d+\.\d\d/.test(l.big)), 'no money amounts on the share image');
const lean = shareLines({ year: '2026', keptPct: -5, noSpend: 3, count: 20, activeMonths: 2, topCategory: null, bestMonth: null }, id);
assert.deepEqual(lean.map((l) => l.label), ['no-spend days', 'purchases tracked'], 'a negative year shows no percentage');

console.log('Year story works.');
