import assert from 'node:assert/strict';
import { findPriceRises } from '../../src/lib/priceRises';
import type { Expense } from '../../src/lib/types';

let n = 0;
const e = (date: string, amount: number, note: string): Expense => ({ id: String(++n), date, amount, note, category_id: null, created_at: '' });

const data = [
  e('2026-08-03', 10.99, 'NETFLIX.COM'), e('2026-09-03', 10.99, 'NETFLIX.COM'), e('2026-10-03', 10.99, 'NETFLIX.COM'), e('2026-11-03', 12.99, 'NETFLIX.COM'),
  // varies every time – a shop, not a subscription
  e('2026-09-01', 20, 'TESCO'), e('2026-09-08', 25, 'TESCO'), e('2026-09-15', 40, 'TESCO'),
  // price went down – no alert
  e('2026-08-10', 9.99, 'SPOTIFY'), e('2026-09-10', 9.99, 'SPOTIFY'), e('2026-10-10', 8.99, 'SPOTIFY'),
  // yearly
  e('2024-12-01', 95, 'AMAZON PRIME'), e('2025-12-01', 95, 'AMAZON PRIME'), e('2026-11-30', 105, 'AMAZON PRIME'),
  // old rise, too long ago to mention
  e('2026-01-05', 5, 'ICLOUD'), e('2026-02-05', 5, 'ICLOUD'), e('2026-03-05', 7, 'ICLOUD'),
];
const r = findPriceRises(data, '2026-12-04');
assert.deepEqual(r.map((x) => [x.name, x.from, x.to, x.cadence, x.yearlyExtra]), [
  ['NETFLIX.COM', 10.99, 12.99, 'monthly', 24],
  ['AMAZON PRIME', 95, 105, 'yearly', 10],
]);
console.log('Price-rise detection works.');
