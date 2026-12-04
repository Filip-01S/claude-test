import assert from 'node:assert/strict';
import { addTag, stripTags, tagQuery, tagTotals, tagsOf } from '../../src/lib/tags';

assert.deepEqual(tagsOf('Flights to Kraków #holiday #Holiday #2027'), ['holiday', '2027']);
assert.deepEqual(tagsOf('#wesele prezent dla Ani, #ślub.'), ['wesele', 'ślub'], 'Polish letters and punctuation');
assert.deepEqual(tagsOf('Order #12345678 from Amazon'), ['12345678']);
assert.deepEqual(tagsOf('price#notatag or mail@x.com'), [], 'needs a space before the #');
assert.deepEqual(tagsOf(null), []);

assert.equal(stripTags('Flights #holiday'), 'Flights');
assert.equal(stripTags('#holiday'), '');
assert.equal(stripTags('Dinner #trip with Sam'), 'Dinner with Sam');

assert.equal(addTag('', 'holiday'), '#holiday');
assert.equal(addTag('Flights ', 'holiday'), 'Flights #holiday');
assert.equal(addTag('Flights #Holiday', 'holiday'), 'Flights #Holiday', 'no duplicates');

assert.equal(tagQuery('#Holiday'), 'holiday');
assert.equal(tagQuery('  #ślub '), 'ślub');
assert.equal(tagQuery('holiday'), null);
assert.equal(tagQuery('#a b'), null);

const totals = tagTotals([
  { note: 'Flights #holiday', amount: 240.5, date: '2026-07-01' },
  { note: 'Hotel #holiday', amount: 410, date: '2026-07-20' },
  { note: 'Ring #wedding', amount: 900, date: '2026-05-02' },
  { note: 'No tags', amount: 5, date: '2026-08-01' },
]);
assert.deepEqual(totals, [
  { tag: 'holiday', count: 2, total: 650.5, last: '2026-07-20' },
  { tag: 'wedding', count: 1, total: 900, last: '2026-05-02' },
]);
console.log('Tags work.');
