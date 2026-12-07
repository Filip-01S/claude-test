import assert from 'node:assert/strict';
import { balancesOf, settleUp, shareOf, type HouseholdEntry } from '../../src/lib/householdBalances';

const e = (paid_by: string, amount: number, shared_with: string[], kind: 'expense' | 'settle' = 'expense') =>
  ({ id: Math.random().toString(), household_id: 'h', kind, paid_by, shared_with, amount, date: '2026-12-01', note: null, category: null, created_by: paid_by, created_at: '' }) as HouseholdEntry;

const list = [e('ann', 60, ['ann', 'ben', 'cat']), e('ben', 10, ['ben', 'cat'])];
let b = balancesOf(list);
assert.equal(b.get('ann'), 40);
assert.equal(b.get('ben'), -15);
assert.equal(b.get('cat'), -25);
assert.deepEqual(settleUp(b), [
  { from: 'cat', to: 'ann', amount: 25 },
  { from: 'ben', to: 'ann', amount: 15 },
]);
b = balancesOf([...list, e('cat', 25, ['ann'], 'settle'), e('ben', 15, ['ann'], 'settle')]);
assert.deepEqual(settleUp(b), []);
assert.ok([...b.values()].every((v) => v === 0));

const odd = e('ann', 10, ['cat', 'ann', 'ben']);
assert.equal(shareOf(odd, 'ann'), 3.34);
assert.equal(shareOf(odd, 'ben'), 3.33);
assert.equal(shareOf(odd, 'cat'), 3.33);
assert.equal(shareOf(odd, 'dan'), 0);
const ob = balancesOf([odd]);
assert.equal(Math.round([...ob.values()].reduce((s, v) => s + v, 0) * 100), 0);

console.log('Household balances work.');
