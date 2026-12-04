import assert from 'node:assert/strict';
import { effectiveStatus, nextNumber, totals, type Invoice } from '../../src/lib/invoices';

assert.deepEqual(totals({ items: [{ description: 'Design', qty: 2, unit: 250 }, { description: 'Hosting', qty: 1, unit: 19.99 }], vat_rate: 0 }), { subtotal: 519.99, vat: 0, total: 519.99 });
assert.deepEqual(totals({ items: [{ description: 'Work', qty: 3, unit: 33.33 }], vat_rate: 20 }), { subtotal: 99.99, vat: 20, total: 119.99 });
assert.equal(nextNumber([], 'INV-'), 'INV-001');
assert.equal(nextNumber(['INV-001', 'INV-009', 'OTHER-50'], 'INV-'), 'INV-010');
assert.equal(nextNumber(['INV-0099'], 'INV-'), 'INV-0100', 'keeps zero padding width');
const inv = { status: 'sent', due_date: '2026-12-01' } as Invoice;
assert.equal(effectiveStatus(inv, '2026-12-04'), 'overdue');
assert.equal(effectiveStatus({ ...inv, status: 'paid' }, '2026-12-04'), 'paid');
console.log('Invoice totals and numbering work.');
