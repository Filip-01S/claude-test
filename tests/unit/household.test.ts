import assert from 'node:assert/strict';
import { balancesOf, settleUp, shareOf, type HouseholdEntry } from '../../src/lib/householdBalances';

const e = (paid_by: string, amount: number, shared_with: string[], kind: 'expense' | 'settle' = 'expense') =>
  ({ id: Math.random().toString(), household_id: 'h', kind, paid_by, shared_with, amount, date: '2026-12-01', note: null, category: null, created_by: paid_by, created_at: '' }) as HouseholdEntry;

// Ann pays £60 for all three; Ben pays £10 split with Cat.
const list = [e('ann', 60, ['ann', 'ben', 'cat']), e('ben', 10, ['ben', 'cat'])];
let b = balancesOf(list);
assert.equal(b.get('ann'), 40);
assert.equal(b.get('ben'), -15);
assert.equal(b.get('cat'), -25);
assert.deepEqual(settleUp(b), [
  { from: 'cat', to: 'ann', amount: 25 },
  { from: 'ben', to: 'ann', amount: 15 },
]);
// Settling clears it.
b = balancesOf([...list, e('cat', 25, ['ann'], 'settle'), e('ben', 15, ['ann'], 'settle')]);
assert.deepEqual(settleUp(b), []);
assert.ok([...b.values()].every((v) => v === 0));

// Odd pennies: £10 three ways = 3.34 + 3.33 + 3.33, and the total still adds up.
const odd = e('ann', 10, ['cat', 'ann', 'ben']);
assert.equal(shareOf(odd, 'ann'), 3.34);
assert.equal(shareOf(odd, 'ben'), 3.33);
assert.equal(shareOf(odd, 'cat'), 3.33);
assert.equal(shareOf(odd, 'dan'), 0);
const ob = balancesOf([odd]);
assert.equal(Math.round([...ob.values()].reduce((s, v) => s + v, 0) * 100), 0);

console.log('Household balances work.');
