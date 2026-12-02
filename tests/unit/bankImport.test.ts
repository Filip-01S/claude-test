// Bank CSV formats: one small sample per bank. Run with `npm run test:unit`.
import assert from 'node:assert/strict';
import { parseBankCSV } from '../../src/lib/bankImport';

const samples: Record<string, { csv: string; format: string; rows: [string, 'in' | 'out', number][]; skipped?: number; balance?: number }> = {
  lloyds: {
    format: 'Lloyds / Halifax',
    csv: `Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance
01/12/2026,DEB,'30-00-00,12345678,TESCO STORES 1234,12.50,,987.50
30/11/2026,FPI,'30-00-00,12345678,ACME LTD SALARY,,1000.00,1000.00`,
    rows: [['2026-12-01', 'out', 12.5], ['2026-11-30', 'in', 1000]],
    balance: 987.5,
  },
  monzo: {
    format: 'Monzo',
    csv: `Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Local amount,Local currency,Notes and #tags,Address,Receipt,Description,Category split,Money Out,Money In
tx_1,01/12/2026,08:01:02,Card payment,Pret A Manger,🥪,Eating out,-4.50,GBP,-4.50,GBP,,,,PRET A MANGER LONDON,,-4.50,
tx_2,30/11/2026,09:00:00,Faster payment,ACME LTD,,Income,2500.00,GBP,2500.00,GBP,,,,ACME SALARY,,,2500.00`,
    rows: [['2026-12-01', 'out', 4.5], ['2026-11-30', 'in', 2500]],
  },
  starling: {
    format: 'Starling',
    csv: `Date,Counter Party,Reference,Type,Amount (GBP),Balance (GBP),Spending Category,Notes
01/12/2026,Tesco,TESCO STORES 1234,CONTACTLESS,-23.10,976.90,GROCERIES,
30/11/2026,Acme Ltd,SALARY,FASTER PAYMENT,1000.00,1000.00,INCOME,`,
    rows: [['2026-12-01', 'out', 23.1], ['2026-11-30', 'in', 1000]],
    balance: 976.9,
  },
  revolut: {
    format: 'Revolut',
    csv: `Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-01 10:05:00,Netflix,-10.99,0.00,GBP,COMPLETED,89.01
CARD_PAYMENT,Current,2026-12-01 11:00:00,,Amazon,-5.00,0.00,GBP,REVERTED,
TOPUP,Current,2026-11-30 09:00:00,2026-11-30 09:00:00,Top-up,100.00,0.00,GBP,COMPLETED,100.00`,
    rows: [['2026-12-01', 'out', 10.99], ['2026-11-30', 'in', 100]],
    skipped: 1,
  },
  barclays: {
    format: 'Barclays',
    csv: `Number,Date,Account,Amount,Subcategory,Memo
,01/12/2026,20-00-00 12345678,-12.00,PAYMENT,TFL TRAVEL CH
,30/11/2026,20-00-00 12345678,300.00,CREDIT,REFUND`,
    rows: [['2026-12-01', 'out', 12], ['2026-11-30', 'in', 300]],
  },
  nationwide: {
    format: 'Nationwide',
    csv: `"Account Name:","FlexAccount ****1234"
"Account Balance:","£1,000.00"

"Date","Transaction type","Description","Paid out","Paid in","Balance"
"01 Dec 2026","Visa purchase","SAINSBURYS","£45.20","","£954.80"
"30 Nov 2026","Bank credit","ACME","","£1,000.00","£1,000.00"`,
    rows: [['2026-12-01', 'out', 45.2], ['2026-11-30', 'in', 1000]],
    balance: 954.8,
  },
  hsbc: {
    format: 'Bank CSV',
    csv: `01/12/2026,CO-OP GROUP,-8.40
30/11/2026,ACME LTD SALARY,"1,800.00"`,
    rows: [['2026-12-01', 'out', 8.4], ['2026-11-30', 'in', 1800]],
  },
};

let n = 0;
for (const [bank, s] of Object.entries(samples)) {
  const r = parseBankCSV(s.csv);
  assert.equal(r.format, s.format, `${bank}: format`);
  assert.deepEqual(r.txns.map((t) => [t.date, t.direction, t.amount]), s.rows, `${bank}: rows`);
  assert.equal(r.skipped, s.skipped ?? 0, `${bank}: skipped`);
  if (s.balance !== undefined) assert.equal(r.closingBalance, s.balance, `${bank}: closing balance`);
  n++;
}
assert.throws(() => parseBankCSV('hello,world\nfoo,bar'), /header row/);
console.log(`All ${n} bank formats parsed correctly.`);
