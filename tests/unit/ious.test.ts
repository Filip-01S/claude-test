import assert from 'node:assert/strict';
import { balances, knownPeople, splitShare, totalsOf, type Iou } from '../../src/lib/iouBalances';

let n = 0;
const iou = (person: string, amount: number, direction: Iou['direction'], date = '2026-11-01', settled_on: string | null = null): Iou => ({
  id: String(++n), person, amount, direction, date, note: null, settled_on, created_at: date,
});

const list = [
  iou('Sam', 25, 'owed_to_me'),
  iou(' sam ', 10.5, 'owed_to_me', '2026-11-20'), // same person, different spelling
  iou('Sam', 5, 'i_owe'),
  iou('Ola', 40, 'i_owe'),
  iou('Kuba', 12, 'owed_to_me', '2026-10-01', '2026-10-05'), // settled: ignored
  iou('Ania', 20, 'owed_to_me'),
  iou('Ania', 20, 'i_owe'),
];
const b = balances(list);
assert.deepEqual(b.map((x) => [x.person, x.net, x.open.length]), [
  ['Ola', -40, 1],
  ['Sam', 30.5, 3],
  ['Ania', 0, 2],
]);
assert.deepEqual(totalsOf(list), { owedToMe: 30.5, iOwe: 40 });

assert.equal(splitShare(100, 3), 33.33, 'rounded down so shares never add up to more than the bill');
assert.equal(splitShare(60, 2), 30);
assert.equal(splitShare(60, 1), 0, 'need at least two people');
assert.equal(splitShare(0, 4), 0);

assert.deepEqual(knownPeople(list), ['sam', 'Ola', 'Ania', 'Kuba'], 'most recent first, one per person');
console.log('IOU sums work.');
