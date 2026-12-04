// Bank CSV formats: one small sample per bank. Run with `npm run test:unit`.
import assert from 'node:assert/strict';
import { bankAmount, decodeStatement, detectDelimiter, parseBankCSV } from '../../src/lib/bankImport';

const samples: Record<string, { csv: string; format: string; rows: [string, 'in' | 'out', number][]; skipped?: number; balance?: number; desc?: string[]; currency?: 'PLN' }> = {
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
  // ---- Polish banks (layouts from their "export to CSV" files; amounts stay in złoty here).
  pko: {
    format: 'PKO BP',
    currency: 'PLN',
    csv: `"Data operacji","Data waluty","Typ transakcji","Kwota","Waluta","Saldo po transakcji","Opis transakcji","","",""
"2026-12-01","2026-12-01","Płatność kartą","-45.99","PLN","+1254.01","Tytuł: 00000012345678","Lokalizacja: Adres: BIEDRONKA 1234 Miasto: WARSZAWA Kraj: POLSKA","Data wykonania operacji: 2026-12-01",""
"2026-11-30","2026-11-30","Przelew na konto","+1300.00","PLN","+1300.00","Rachunek nadawcy: 12 3456","Nazwa nadawcy: ACME SP. Z O.O.","Tytuł: Wynagrodzenie",""`,
    rows: [['2026-12-01', 'out', 45.99], ['2026-11-30', 'in', 1300]],
    desc: ['Biedronka 1234', 'Acme Sp. Z O.O.'],
  },
  mbank: {
    format: 'mBank',
    currency: 'PLN',
    csv: `mBank S.A. Bankowość Detaliczna;
Lista operacji;

#Data operacji;#Opis operacji;#Rachunek;#Kategoria;#Kwota;
2026-12-01;"ZAKUP PRZY UŻYCIU KARTY";"eKonto 1111 ... 2222";"Jedzenie";-1 234,56 PLN;
2026-11-29;"ŻABKA Z5678 KRAKÓW";"eKonto 1111 ... 2222";"Jedzenie";-12,50 PLN;
2026-11-28;"PRZELEW PRZYCHODZĄCY";"eKonto 1111 ... 2222";"Wpływy";2 000,00 PLN;
`,
    rows: [['2026-12-01', 'out', 1234.56], ['2026-11-29', 'out', 12.5], ['2026-11-28', 'in', 2000]],
  },
  ing: {
    format: 'ING Bank Śląski',
    currency: 'PLN',
    csv: `"Lista transakcji"
"Dokument ma charakter informacyjny"

"Data transakcji";"Data księgowania";"Dane kontrahenta";"Tytuł";"Nr rachunku";"Nazwa banku";"Szczegóły";"Nr transakcji";"Kwota transakcji (waluta rachunku)";"Waluta";"Kwota blokady/zwolnienie blokady";"Waluta";"Kwota płatności w walucie";"Waluta";"Saldo po transakcji";"Waluta";
2026-12-01;2026-12-02;"ORLEN STACJA NR 123 GDANSK";"Płatność kartą 01.12.2026 Nr karty 4246xx1234";;;"TR.KART";"'123'";-250,00;PLN;;;;;1 750,00;PLN;
2026-11-30;2026-11-30;"";"Zwrot za obiad";"'12 3456'";"mBank";"PRZELEW";"'124'";45,00;PLN;;;;;2 000,00;PLN;
"Dokument ma charakter informacyjny"
`,
    rows: [['2026-12-01', 'out', 250], ['2026-11-30', 'in', 45]],
    desc: ['Orlen Stacja Nr 123 Gdansk', 'Zwrot Za Obiad'],
    skipped: 1,
  },
  pekao: {
    format: 'Pekao',
    currency: 'PLN',
    csv: `Data księgowania;Data waluty;Nadawca / Odbiorca;Adres nadawcy / odbiorcy;Rachunek źródłowy;Rachunek docelowy;Tytułem;Kwota operacji;Waluta;Numer referencyjny;Typ operacji;Kategoria
01.12.2026;01.12.2026;ROSSMANN 123;WROCŁAW;'11 1111';;Zakup kartą;-89,97;PLN;C123;TRANSAKCJA KARTĄ PŁATNICZĄ;Zdrowie
30.11.2026;30.11.2026;JAN KOWALSKI;;;'11 1111';Za bilety;150,00;PLN;C124;PRZELEW PRZYCHODZĄCY;Wpływy`,
    rows: [['2026-12-01', 'out', 89.97], ['2026-11-30', 'in', 150]],
  },
  millennium: {
    format: 'Millennium',
    currency: 'PLN',
    csv: `Numer rachunku/karty,Data transakcji,Data rozliczenia,Rodzaj transakcji,Na konto/Z konta,Odbiorca/Zleceniodawca,Opis,Obciążenia,Uznania,Saldo,Waluta
"PL11 1111",2026-12-01,2026-12-02,"TRANSAKCJA KARTĄ","","LIDL SP. Z O.O.","Zakupy",-64.20,,935.80,PLN
"PL11 1111",2026-11-30,2026-11-30,"PRZELEW PRZYCHODZĄCY","PL22 2222","ACME","Pensja",,1000.00,1000.00,PLN`,
    rows: [['2026-12-01', 'out', 64.2], ['2026-11-30', 'in', 1000]],
  },
  santander: {
    format: 'Polish bank CSV',
    currency: 'PLN',
    csv: `Data operacji;Data waluty;Opis;Tytuł;Kwota;Saldo
01-12-2026;01-12-2026;TRANSAKCJA KARTĄ;CARREFOUR EXPRESS POZNAN;-23,40;976,60
30-11-2026;30-11-2026;PRZELEW PRZYCHODZĄCY;Zwrot;100,00;1000,00`,
    rows: [['2026-12-01', 'out', 23.4], ['2026-11-30', 'in', 100]],
    desc: ['Carrefour Express Poznan', 'Zwrot'],
  },
};

let n = 0;
for (const [bank, s] of Object.entries(samples)) {
  const r = parseBankCSV(s.csv);
  assert.equal(r.format, s.format, `${bank}: format`);
  assert.deepEqual(r.txns.map((t) => [t.date, t.direction, t.amount]), s.rows, `${bank}: rows`);
  assert.equal(r.skipped, s.skipped ?? 0, `${bank}: skipped`);
  if (s.balance !== undefined) assert.equal(r.closingBalance, s.balance, `${bank}: closing balance`);
  assert.equal(r.currency, s.currency, `${bank}: currency`);
  if (s.currency) assert.equal(r.closingBalance, undefined, `${bank}: a złoty balance never updates a pounds account`);
  if (s.desc) assert.deepEqual(r.txns.map((t) => t.description), s.desc, `${bank}: descriptions`);
  n++;
}
assert.throws(() => parseBankCSV('hello,world\nfoo,bar'), /header row/);

// Amounts, separators and encodings.
assert.equal(bankAmount('-1 234,56 PLN'), -1234.56);
assert.equal(bankAmount('1.234,56'), 1234.56);
assert.equal(bankAmount('+1500,00 zł'), 1500);
assert.equal(bankAmount('−12,5'), -12.5);
assert.equal(bankAmount('£1,000.00'), 1000);
assert.equal(bankAmount('-12.50'), -12.5);
assert.equal(detectDelimiter('a;b;c\n1;2,5;3'), ';');
assert.equal(detectDelimiter('a,b,c\n1,"2;5",3'), ',');
const cp1250 = new Uint8Array([0x53, 0xb3, 0x6f, 0x77, 0x6f, 0x3a, 0x20, 0xbf, 0xf3, 0xb3, 0x74, 0x79]); // "Słowo: żółty"
assert.equal(decodeStatement(cp1250.buffer), 'Słowo: żółty');
assert.equal(decodeStatement(new TextEncoder().encode('Zażółć').buffer as ArrayBuffer), 'Zażółć');
assert.throws(() => parseBankCSV('Date,Description,Amount,Currency\n01/12/2026,Shop,-5,EUR'), /pounds or złoty/);
console.log(`All ${n} bank formats parsed correctly.`);
