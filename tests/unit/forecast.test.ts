import assert from 'node:assert/strict';
import { forecast } from '../../src/lib/forecast';

const f = forecast({
  start: 500,
  today: '2026-12-04',
  days: 30,
  dailySpend: 10,
  events: [
    { date: '2026-12-10', amount: -700, label: 'Rent' },
    { date: '2026-12-24', amount: 1500, label: 'Pay' },
  ],
});
assert.equal(f.points.length, 31);
assert.equal(f.points.find((p) => p.date === '2026-12-09')!.balance, 450);
assert.equal(f.points.find((p) => p.date === '2026-12-10')!.balance, -260, 'rent day');
assert.equal(f.overdrawn?.date, '2026-12-10', 'warns about the first overdrawn day');
assert.equal(f.low.date, '2026-12-23', 'lowest point is the day before payday');
assert.equal(f.end.balance, 500 - 700 + 1500 - 300);
console.log('Cash-flow forecast works.');
