/**
 * Bank statement CSV import: Lloyds/Halifax, Monzo, Starling, Revolut, Barclays,
 * Nationwide, HSBC (no header row) and most other UK layouts; and Polish banks
 * (PKO BP, mBank, ING, Santander, Pekao, Millennium) – semicolon files, Windows-1250,
 * "-1 234,56" amounts. Złoty statements are flagged so the caller can convert them.
 *
 * Lloyds online banking "Download transactions" (CSV) columns:
 *   Transaction Date, Transaction Type, Sort Code, Account Number,
 *   Transaction Description, Debit Amount, Credit Amount, Balance
 * Dates are DD/MM/YYYY.
 */
import { parseAmount } from './format';
import type { Category, Expense, Income, IncomeSource } from './types';
import { t } from './i18n';
import { canonicalName } from './defaults';
import { stripPln } from './fx';

export interface BankTxn {
  key: string; // stable id for this row within the file
  date: string; // YYYY-MM-DD
  description: string; // cleaned, human-readable
  raw: string; // original description
  type: string; // bank's transaction type code, e.g. DEB, DD, FPI
  amount: number; // always positive
  direction: 'out' | 'in';
  /** Set when the statement was in złoty and converted to pounds. */
  pln?: { pln: number; rate: number };
}

export interface ParseResult {
  txns: BankTxn[];
  format: string;
  skipped: number;
  /** Totals printed on the statement itself (PDFs), used to double-check the import. */
  statementTotals?: { in: number | null; out: number | null };
  /** Account balance after the newest transaction, if the statement shows balances. */
  closingBalance?: number;
  /** The statement's currency, when it isn't pounds (amounts are still in that currency). */
  currency?: 'PLN';
}

// ---------------------------------------------------------------- CSV

/** RFC 4180-ish CSV parser (handles quotes, escaped quotes, CRLF, BOM). */
export function parseCSV(text: string, delim = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

/** Comma, semicolon or tab – whichever splits the first lines most consistently. */
export function detectDelimiter(text: string): string {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).slice(0, 30);
  let best = ',', bestScore = -1;
  for (const d of [',', ';', '\t']) {
    const counts = lines.map((l) => l.replace(/"[^"]*"/g, '').split(d).length - 1).filter((n) => n > 0);
    if (!counts.length) continue;
    // The most common count, weighted by how many lines have it.
    const freq = new Map<number, number>();
    for (const n of counts) freq.set(n, (freq.get(n) ?? 0) + 1);
    const [n, times] = [...freq].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    const score = times * 100 + n;
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  return best;
}

/** Bank files are UTF-8, or Windows-1250 from older Polish banking (PKO, mBank). */
export function decodeStatement(buf: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1250').decode(buf);
  }
}

/** "−1 234,56 PLN", "1.234,56", "-12.50", "+1500,00 zł" → number (NaN if not an amount). */
export function bankAmount(input: string): number {
  const s = input.replace(/[\s\u00a0\u202f]/g, '').replace(/^(.*?)(PLN|zł|GBP|£)$/i, '$1').replace(/^(PLN|GBP|£)/i, '').replace(/^\u2212/, '-');
  if (/^[+-]?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^[+-]?\d+,\d{1,2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^[+-]?\d+(\.\d+)?$/.test(s)) return Number(s);
  return parseAmount(s);
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, '0');

/** UK-first date parsing: DD/MM/YYYY, DD/MM/YY, DD-MM-YYYY, YYYY-MM-DD, "01 Dec 2026". */
export function parseUKDate(input: string): string | null {
  const s = input.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3,4})[a-z]*[\s-](\d{2,4})$/);
  if (m && MONTHS[m[2].toLowerCase()]) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}
function valid(y: number, mo: number, d: number): string | null {
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** "TESCO STORES 2345   CD 1234" → "Tesco Stores 2345" */
export function cleanDescription(raw: string): string {
  let s = raw
    .replace(/\s+CD\s+\d{4}\b.*$/i, '') // Lloyds card suffix
    .replace(/\s+\d{2}[A-Z]{3}\d{2}\b/g, '') // e.g. 30NOV26
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!s) s = raw.trim();
  return s
    .toLowerCase()
    .replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase())
    .replace(/\b(Uk|Gb|Ltd|Plc|Tfl|Bp|Dvla|Hmrc|Ee|O2|Kfc|Asos|Co-Op)\b/gi, (w) => w.toUpperCase())
    .slice(0, 200);
}

// Lower-case letters only, Polish letters folded ("Tytuł" → "tytul", "Data księgowania" → "dataksiegowania").
const norm = (h: string) => h.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[^a-z]/g, '');

/** Which bank a CSV came from, judging by its column names (only used as a label). */
function detectBank(h: string[]): string {
  if (h.includes('transactiondescription') && h.includes('debitamount') && h.includes('sortcode')) return t("Lloyds / Halifax");
  if (h.includes('emoji') && h.includes('transactionid')) return 'Monzo';
  if (h.includes('counterparty') && h.includes('spendingcategory')) return 'Starling';
  if (h.includes('starteddate') && h.includes('completeddate')) return 'Revolut';
  if (h.includes('subcategory') && h.includes('memo')) return 'Barclays';
  if (h.includes('paidout') && h.includes('paidin') && h.includes('transactiontype')) return 'Nationwide';
  if (h.includes('typtransakcji') && h.includes('saldopotransakcji') && h.includes('opistransakcji')) return 'PKO BP';
  if (h.includes('danekontrahenta') && h.includes('kwotatransakcjiwalutarachunku')) return 'ING Bank Śląski';
  if (h.includes('dataoperacji') && h.includes('opisoperacji')) return 'mBank';
  if (h.includes('nadawcaodbiorca') && h.includes('kwotaoperacji')) return 'Pekao';
  if (h.includes('obciazenia') && h.includes('uznania')) return 'Millennium';
  if (h.some((x) => x.startsWith('data'))) return t("Polish bank CSV");
  return t("Bank CSV");
}

/** HSBC and some others export just "date, description, amount" with no header row. */
function headerless(rows: string[][]): string[][] | null {
  const looks = rows.filter((r) => r.length >= 3 && parseUKDate(r[0] ?? '') && Number.isFinite(bankAmount(r[r.length - 1] ?? '')));
  if (looks.length < Math.max(1, rows.length * 0.8)) return null;
  return [['Date', 'Description', 'Amount'], ...rows.map((r) => [r[0], r.slice(1, -1).join(', '), r[r.length - 1]])];
}

const GENERIC_PL = /^(płatność kartą|zakup przy użyciu karty|przelew( wychodzący| przychodzący| na telefon)?|blik|transakcja kartą)(?=$|[^\p{L}])/iu;
function pkoName(cell: string): string | undefined {
  const c = cell.trim();
  const m = /^Nazwa (?:odbiorcy|nadawcy):\s*(.+)$/i.exec(c) ?? /^Lokalizacja:\s*Adres:\s*(.+?)(?:\s+Miasto:.*)?$/i.exec(c);
  return m?.[1].trim() || undefined;
}

export function parseBankCSV(text: string): ParseResult {
  let rows = parseCSV(text, detectDelimiter(text));
  if (rows.length < 1) throw new Error('That file has no transactions in it.');

  // Find the header row (some banks put account info above it).
  const findHeader = (rs: string[][]) =>
    rs.findIndex((r) => r.some((c) => /date|data/i.test(c)) && r.some((c) => /desc|details|narrative|payee|reference|memo|name|counter ?party|opis|tytu|kontrahent|odbiorc|nadawc/i.test(c)));
  let hIdx = findHeader(rows);
  if (hIdx < 0) {
    const h = headerless(rows);
    if (h) {
      rows = h;
      hIdx = 0;
    }
  }
  if (hIdx < 0) throw new Error("Couldn't find a header row with Date and Description columns. Is this a bank statement CSV?");
  const header = rows[hIdx].map(norm);
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));

  const iDate = col('transactiondate', 'date', 'postingdate', 'bookingdate', 'completeddate', 'dataoperacji', 'datatransakcji', 'dataksiegowania');
  const iDesc = col(
    'transactiondescription', 'description', 'details', 'narrative', 'payee', 'name', 'counterparty', 'memo', 'reference', 'merchant',
    'danekontrahenta', 'nadawcaodbiorca', 'odbiorcazleceniodawca', 'opisoperacji', 'opistransakcji', 'opis', 'tytul', 'tytulem',
  );
  // A second text column worth adding when the first is empty (e.g. ING card payments put the shop in Tytuł).
  const iDesc2 = ['tytul', 'tytulem', 'opis', 'opistransakcji', 'szczegoly'].map((n) => header.indexOf(n)).find((i) => i >= 0 && i !== iDesc) ?? -1;
  const iState = col('state', 'status');
  const iType = col('transactiontype', 'type', 'typtransakcji', 'typoperacji', 'rodzajtransakcji');
  const iDebit = col('debitamount', 'debit', 'paidout', 'moneyout', 'out', 'withdrawals', 'spent', 'obciazenia');
  const iCredit = col('creditamount', 'credit', 'paidin', 'moneyin', 'in', 'deposits', 'received', 'uznania');
  const iAmount = col('amount', 'value', 'amountgbp', 'transactionamount', 'kwota', 'kwotaoperacji', 'kwotatransakcjiwalutarachunku', 'kwotatransakcji');
  const iBalance = col('balance', 'runningbalance', 'balancegbp', 'saldo', 'saldopooperacji', 'saldopotransakcji');
  const iCurrency = col('currency', 'waluta');
  const pko = detectBank(header) === 'PKO BP';
  const currencies = new Set<string>();
  const balances: { date: string; balance: number }[] = [];

  if (iDate < 0 || iDesc < 0 || (iAmount < 0 && iDebit < 0 && iCredit < 0)) {
    throw new Error('This CSV needs Date, Description and amount columns (Debit/Credit, Paid out/Paid in, or a signed Amount).');
  }

  const txns: BankTxn[] = [];
  let skipped = 0;
  const seen = new Map<string, number>();
  for (const r of rows.slice(hIdx + 1)) {
    // Revolut and others list declined / reverted / pending payments – they never left the account.
    if (iState >= 0 && /revert|declin|fail|cancel|pending/i.test(r[iState] ?? '')) {
      skipped++;
      continue;
    }
    // Drop any time of day ("2026-12-01 10:15:00", "01/12/2026 10:15").
    const date = parseUKDate((r[iDate] ?? '').trim().replace(/[ T]\d{1,2}:\d{2}(:\d{2})?.*$/, ''));
    let raw = (r[iDesc] ?? '').trim();
    // Generic wording ("ZAKUP PRZY UŻYCIU KARTY") – the shop is in the title column instead (mBank, Santander).
    const second = iDesc2 >= 0 && iDesc2 !== iDesc ? (r[iDesc2] ?? '').trim() : '';
    if ((!raw || GENERIC_PL.test(raw)) && second) raw = second;
    // PKO puts the payee in later, unnamed columns: "Nazwa odbiorcy: Biedronka", "Lokalizacja: Adres: ŻABKA Z1234 Miasto: …".
    if (pko || !raw || GENERIC_PL.test(raw)) {
      const named = r.map(pkoName).find(Boolean);
      if (named) raw = named;
      else raw = raw.replace(/^Tytuł:\s*/i, '');
    }
    let amount = NaN;
    let direction: 'out' | 'in' = 'out';
    // Millennium shows debits as negative numbers in the Obciążenia column.
    const debit = iDebit >= 0 ? Math.abs(bankAmount(r[iDebit] ?? '')) : NaN;
    const credit = iCredit >= 0 ? bankAmount(r[iCredit] ?? '') : NaN;
    if (debit > 0) amount = debit;
    else if (credit > 0) {
      amount = credit;
      direction = 'in';
    } else if (iAmount >= 0) {
      const v = bankAmount((r[iAmount] ?? '').replace(/^\((.*)\)$/, '-$1'));
      if (Number.isFinite(v) && v !== 0) {
        amount = Math.abs(v);
        direction = v < 0 ? 'out' : 'in';
      }
    }
    if (!date || !raw || !(amount > 0)) {
      skipped++;
      continue;
    }
    if (iBalance >= 0) {
      const b = bankAmount(r[iBalance] ?? '');
      if (Number.isFinite(b)) balances.push({ date, balance: b });
    }
    const cur = iCurrency >= 0 ? (r[iCurrency] ?? '').trim().toUpperCase() : /PLN|zł/i.test(r[iAmount] ?? r[iDebit] ?? '') ? 'PLN' : '';
    if (cur) currencies.add(cur);
    const base = `${date}|${direction}|${amount.toFixed(2)}|${raw}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    txns.push({
      key: `${base}|${n}`,
      date,
      description: cleanDescription(raw),
      raw,
      type: iType >= 0 ? (r[iType] ?? '').trim().toUpperCase() : '',
      amount: Math.round(amount * 100) / 100,
      direction,
    });
  }
  if (!txns.length) throw new Error('No transactions could be read from that file.');
  txns.sort((a, b) => b.date.localeCompare(a.date));
  // Closing balance: banks list newest-first or oldest-first – take the balance from the newest end.
  let closingBalance: number | undefined;
  if (balances.length) {
    const newestFirst = balances[0].date >= balances[balances.length - 1].date;
    closingBalance = (newestFirst ? balances[0] : balances[balances.length - 1]).balance;
  }
  const format = detectBank(header);
  const polish = ['PKO BP', 'ING Bank Śląski', 'mBank', 'Pekao', 'Millennium', t("Polish bank CSV")].includes(format);
  if (currencies.size > 1) throw new Error(t('This statement mixes currencies. Export one account at a time.'));
  const currency = currencies.has('PLN') || (polish && !currencies.size) ? 'PLN' : undefined;
  if (currencies.size === 1 && !currencies.has('PLN') && !currencies.has('GBP')) throw new Error(t('Kasa can import statements in pounds or złoty.'));
  // A złoty balance can't go into a pounds account.
  return { txns, format, skipped, closingBalance: currency ? undefined : closingBalance, currency };
}

// ---------------------------------------------------------------- Categorising

// Order matters: first match wins. Short tokens use word boundaries so e.g.
// "NETFLIX" doesn't match "TFL" and "PARENT" doesn't match "RENT".
const RULES: [RegExp, string][] = [
  [/netflix|spotify|disney\s?plus|disney\+|apple\.com|itunes|amazon prime|prime video|youtube|google (one|storage)|icloud|now tv|xbox|playstation|chatgpt|openai|patreon|audible|dazn|\bsky\b/i, 'subscriptions'],
  [/tesco|sainsbury|\basda\b|\baldi\b|\blidl\b|morrisons|waitrose|\bco-?op\b|iceland|ocado|m ?& ?s food|\bspar\b|farmfoods|budgens|\bgroceries\b|food shop|\bmilk\b|\bbread\b|biedronka|żabka|zabka|lewiatan|carrefour|auchan|kaufland|netto|dino\b|stokrotka|polomarket|delikatesy/i, 'groceries'],
  [/\bshell\b|\bbp\b|\besso\b|texaco|jet petrol|\bgulf\b|\bmurco\b|petrol|\bfuel\b|applegreen|\bmfg\b|\bser\b|\bs\/?stn\b|service station|filling station|\bmotor ?fuel|\bdiesel\b|orlen|lotos|\bmol\b|\bcircle k\b|amic/i, 'fuel'],
  [/mcdonald|\bkfc\b|burger king|greggs|nando|deliveroo|just ?eat|uber ?eats|\bcosta\b|starbucks|\bpret\b|subway|domino|pizza|wagamama|five guys|tim hortons|caffe nero|\bleon\b|wetherspoon|restaurant|\bcafe\b|takeaway|chipotle|\bcoffee\b|\blunch\b|\bdinner\b|\bbreakfast\b|\bsnacks?\b|\bmeal deal\b|pyszne\.pl|glovo|wolt|restauracja|kawiarnia|pizzeria/i, 'eating out'],
  [/\btfl\b|trainline|national rail|\blner\b|avanti|\bgwr\b|northern rail|scotrail|stagecoach|arriva|first bus|\buber\b(?! ?eats)|bolt\.eu|addison lee|\bpkp\b|intercity|koleo|jakdojade|mpk\b|ztm\b|skycash|parking|ringgo|paybyphone|\bdvla\b|\blime\b/i, 'transport'],
  [/council tax|octopus energy|british gas|\bedf\b|e\.on|\bovo\b|thames water|severn trent|united utilities|anglian water|tv licen|vodafone|\bee\b|\bo2\b|\bthree\b|giffgaff|virgin media|\bbt\b|plusnet|insurance|admiral|aviva|direct line|hastings|\blv=|churchill|\brent\b|mortgage|\bhmrc\b/i, 'bills'],
  [/amazon|\bamzn\b|\bargos\b|primark|\bnext\b|\basos\b|\bzara\b|h ?& ?m\b|jd sports|currys|\bebay\b|\bikea\b|tk ?maxx|shein|vinted|\betsy\b|john lewis|\bb ?& ?q\b|\bwilko\b|the range|allegro|\bccc\b|pepco|rossmann|media ?markt|\brtv euro agd|empik|reserved|sinsay|\baction\b|temu/i, 'shopping'],
  [/\bboots\b|superdrug|pharmacy|chemist|dentist|optician|specsavers|\bgym\b|puregym|\bnhs\b|apteka|luxmed|lux med|medicover|enel-med/i, 'health'],
  [/\bpub\b|\bbar\b|\bclub\b|cinema|\bodeon\b|\bvue\b|cineworld|ticketmaster|bowling|eventbrite|skiddle/i, 'going out'],
  [/moonpig|card factory|interflora|funky pigeon/i, 'gifts'],
];

export function merchantKey(s: string) {
  return s.toLowerCase().replace(/\d+/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
}

/** Same merchant? "Netflix" (a bill name) matches "NETFLIX.COM" (a bank description). */
export function sameMerchant(a: string, b: string): boolean {
  const x = merchantKey(a).split(' ')[0], y = merchantKey(b).split(' ')[0];
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)));
}

/** A rule you set: if the description contains `match`, use `categoryId`. */
export interface CategoryRule {
  id: string;
  match: string;
  categoryId: string;
}

export const normaliseRules = (raw: unknown): CategoryRule[] =>
  Array.isArray(raw)
    ? raw
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.match === 'string' && x.match.trim() && typeof x.categoryId === 'string')
        .map((x) => ({ id: typeof x.id === 'string' ? x.id : String(Math.random()), match: (x.match as string).trim().slice(0, 60), categoryId: x.categoryId as string }))
    : [];

/** Does a user rule match this text? (case-insensitive "contains") */
export function ruleFor(text: string, rules: CategoryRule[], categories: Category[]): string | null {
  const t = text.toLowerCase();
  for (const r of rules) if (t.includes(r.match.toLowerCase()) && categories.some((c) => c.id === r.categoryId)) return r.categoryId;
  return null;
}

export function makeCategoriser(categories: Category[], expenses: Expense[], rules: CategoryRule[] = []) {
  const byName = new Map(categories.map((c) => [canonicalName(c.name), c.id]));
  // Learn from the past: merchant → last category you used for it.
  const learned = new Map<string, string>();
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    if (e.note && e.category_id) learned.set(merchantKey(e.note), e.category_id);
  }
  const other = byName.get('other') ?? null;
  return (t: BankTxn): string | null => {
    // 1. Your own rules always win.
    const own = ruleFor(`${t.raw} ${t.description}`, rules, categories);
    if (own) return own;
    // 2. Whatever you chose for this merchant last time.
    const k = merchantKey(t.description);
    if (k && learned.has(k)) return learned.get(k)!;
    // 3. Built-in merchant rules.
    for (const [re, name] of RULES) if (re.test(t.raw) && byName.has(name)) return byName.get(name)!;
    if (['DD', 'SO'].includes(t.type) && byName.has('bills')) return byName.get('bills')!;
    return other;
  };
}

export function makeSourcer(sources: IncomeSource[], income: Income[]) {
  const learned = new Map<string, string>();
  for (const i of [...income].sort((a, b) => a.date.localeCompare(b.date))) {
    if (i.note && i.source_id) learned.set(merchantKey(i.note), i.source_id);
  }
  const other = sources.find((s) => canonicalName(s.name) === 'other')?.id ?? null;
  return (t: BankTxn): string | null => {
    const k = merchantKey(t.description);
    if (k && learned.has(k)) return learned.get(k)!;
    const desc = t.raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const s of sources) {
      const first = s.name.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
      if (first.length >= 4 && first !== 'other' && desc.includes(first)) return s.id;
    }
    return other;
  };
}

/** Is this bank row already in the app? exact = same date, amount and description; likely = same amount within a day. */
export function findDuplicate(
  t: BankTxn,
  existing: { date: string; amount: number; note: string | null }[],
): 'exact' | 'likely' | null {
  const near = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= 86_400_000;
  let likely = false;
  for (const e of existing) {
    if (Math.abs(e.amount - t.amount) > 0.004) continue;
    if (e.date === t.date && e.note && stripPln(e.note).toLowerCase() === t.description.toLowerCase()) return 'exact';
    if (near(e.date, t.date)) likely = true;
  }
  return likely ? 'likely' : null;
}
