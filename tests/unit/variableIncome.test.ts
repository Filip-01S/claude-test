import assert from 'node:assert/strict';
import { cautiousIncome, normaliseVariableIncome } from '../../src/lib/variableIncome';

assert.deepEqual(normaliseVariableIncome(undefined), { enabled: false, basis: 'lowest3' });
assert.deepEqual(normaliseVariableIncome({ enabled: true, basis: 'avg6' }), { enabled: true, basis: 'avg6' });
assert.equal(normaliseVariableIncome({ basis: 'nonsense' }).basis, 'lowest3');

assert.equal(cautiousIncome([2100, 1800, 2400, 900], 'lowest3'), 1800, 'lowest of the last three');
assert.equal(cautiousIncome([2100, 1800, 2400], 'avg3'), 2100, 'average of three');
assert.equal(cautiousIncome([1000, 2000, 3000, 4000, 5000, 6000, 7000], 'avg6'), 3500, 'average of six');
assert.equal(cautiousIncome([2000, 0, 1500], 'lowest3'), 0, 'a month with nothing counts');
assert.equal(cautiousIncome([2000, 1500, 0, 0, 0], 'avg6'), 1750, 'months before the first income are ignored');
assert.equal(cautiousIncome([2000], 'lowest3'), null, 'one month is not enough');
assert.equal(cautiousIncome([0, 0, 0], 'avg3'), null, 'no history');

console.log('Variable income works.');
