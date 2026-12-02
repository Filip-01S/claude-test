/**
 * PDF bank statement import (Lloyds layout first, generic UK statements second).
 *
 * Lloyds statements are tables with headings like:
 *   Date | Description | Type | Money In (£) | Money Out (£) | Balance (£)
 * (older layout: Date | Payment type | Details | Paid out | Paid in | Balance).
 * A PDF has no real table, just text placed at x/y positions, so we:
 *   1. extract every text item with its position (PDF.js, on the device),
 *   2. group items into lines by y position,
 *   3. find the heading line and remember where each column sits,
 *   4. read each following line, assigning amounts to In/Out by x position.
 */
import { cleanDescription, parseUKDate, type BankTxn, type ParseResult } from './bankImport';

interface Item {
  str: string;
  x: number; // left
  r: number; // right
  y: number;
}
type Line = Item[];

interface Columns {
  date: number; // right edge of date column area
  descL: number;
  type?: { l: number; r: number };
  in: { l: number; r: number };
  out: { l: number; r: number };
  balance?: { l: number; r: number };
}

const AMOUNT = /^-?£?\d{1,3}(,\d{3})*(\.\d{2})$|^-?£?\d+\.\d{2}$/;
const SKIP = /balance (brought|carried) forward|opening balance|closing balance|statement (opening|closing)|^total|page \d+ of/i;
/** Text that marks the end of the transactions table (legends, footers). */
const TABLE_END = /^(transaction types|key to|important information|if you think something is incorrect|please (check|keep)|your deposit is (eligible|protected)|fscs)/i;
const TYPE_CODES = new Set(['DEB', 'DD', 'SO', 'FPI', 'FPO', 'BGC', 'TFR', 'CPT', 'PAY', 'CHQ', 'DEP', 'BP', 'COR', 'CHG', 'FEE', 'INT', 'BNS', 'MPI', 'MPO', 'CSH', 'TF']);

async function loadPdfjs() {
  // Legacy build: works on older iPhones (the modern build needs iOS 18.2+).
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  return pdfjs;
}

async function extractLines(data: ArrayBuffer): Promise<Line[][]> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  const pages: Line[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items: Item[] = [];
    for (const it of content.items) {
      if (!('str' in it) || !it.str.trim()) continue;
      // Lloyds/Halifax statements include invisible, zero-width text for screen readers
      // (cell labels like "Date"/"Money In (£)", "blank." and "." separators) – skip it.
      if (!(it.width > 0.5)) continue;
      const x = it.transform[4];
      const y = it.transform[5];
      items.push({ str: it.str.trim(), x, r: x + (it.width ?? 0), y });
    }
    // Group by y (top to bottom), tolerance ~3pt
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: Line[] = [];
    for (const it of items) {
      const line = lines[lines.length - 1];
      if (line && Math.abs(line[0].y - it.y) <= 3) line.push(it);
      else lines.push([it]);
    }
    for (const l of lines) l.sort((a, b) => a.x - b.x);
    pages.push(lines);
  }
  await task.destroy();
  return pages;
}

const text = (l: Line) => l.map((i) => i.str).join(' ');
const span = (items: Item[]) => ({ l: Math.min(...items.map((i) => i.x)), r: Math.max(...items.map((i) => i.r)) });

/** Find the column headings in a line, if it is a heading line. */
function findColumns(line: Line): Columns | null {
  const tt = text(line).toLowerCase();
  const hasIn = /money in|paid in|credits?\b|receipts/.test(tt);
  const hasOut = /money out|paid out|debits?\b|payments|withdrawals/.test(tt);
  if (!(/\bdate\b/.test(tt) && hasIn && hasOut)) return null;

  // Headings can be split across several text items ("Money", "In", "(£)") – merge neighbours.
  const words = line.map((i) => ({ ...i, s: i.str.toLowerCase() }));
  const pick = (re: RegExp) => {
    for (let a = 0; a < words.length; a++) {
      let s = '';
      for (let b = a; b < Math.min(words.length, a + 4); b++) {
        s = (s + ' ' + words[b].s).trim();
        if (re.test(s)) return span(words.slice(a, b + 1));
      }
    }
    return undefined;
  };
  const inCol = pick(/^(money in|paid in|credits?|receipts)/);
  const outCol = pick(/^(money out|paid out|debits?|payments|withdrawals)/);
  const date = pick(/^date/);
  const desc = pick(/^(description|details|transaction|particulars|payee)/);
  const type = pick(/^(type|payment type)$/);
  const balance = pick(/^balance/);
  if (!inCol || !outCol || !date) return null;
  return {
    date: date.r,
    descL: desc ? desc.l : date.r + 4,
    type,
    in: inCol,
    out: outCol,
    balance,
  };
}

/** Which money column does an amount item belong to? Amounts are usually right-aligned under the heading. */
function columnFor(it: Item, c: Columns): 'in' | 'out' | 'balance' | null {
  const cand: ['in' | 'out' | 'balance', { l: number; r: number }][] = [
    ['in', c.in],
    ['out', c.out],
  ];
  if (c.balance) cand.push(['balance', c.balance]);
  let best: 'in' | 'out' | 'balance' | null = null;
  let bestD = Infinity;
  for (const [k, col] of cand) {
    const centre = (it.x + it.r) / 2;
    const d = Math.min(Math.abs(it.r - col.r), Math.abs(centre - (col.l + col.r) / 2), centre >= col.l && centre <= col.r ? 0 : Infinity);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return bestD < 60 ? best : null;
}

/** Dates like "01 Dec 26", "01 Dec 2026", "01/12/2026", or "01 Dec" (year inferred). */
function readDate(s: string, fallbackYear: number): string | null {
  const full = parseUKDate(s);
  if (full) return full;
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})$/);
  if (m) return parseUKDate(`${m[1]} ${m[2].slice(0, 3)} ${fallbackYear}`);
  return null;
}

export async function parseBankPDF(data: ArrayBuffer): Promise<ParseResult> {
  let pages: Line[][];
  try {
    pages = await extractLines(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/password/i.test(msg)) throw new Error('That PDF is password-protected. Download it again without a password, or open it and "Save as PDF" first.');
    throw new Error("Couldn't read that PDF.");
  }
  const all = pages.flat();
  if (!all.length) throw new Error('No text found in that PDF – it may be a scanned image. Try downloading the statement again from online banking.');

  // Year for dates printed without one: take the latest 4-digit year mentioned near the top.
  const years = text(all.slice(0, 40).flat()).match(/\b20\d{2}\b/g)?.map(Number) ?? [];
  const fallbackYear = years.length ? Math.max(...years) : new Date().getFullYear();

  const txns: BankTxn[] = [];
  const seen = new Map<string, number>();
  let skipped = 0;
  let lastBalance: number | null = null;
  let foundHeader = false;
  const totals: { in: number | null; out: number | null } = { in: null, out: null };
  const toNum = (v: string) => Number(v.replace(/,/g, ''));

  // Column positions carry over to later pages in case the headings aren't repeated.
  let cols: Columns | null = null;
  for (const lines of pages) {
    let lastDate: string | null = null;
    let inTable = cols !== null;
    let lastRowY = Infinity;
    let current: (BankTxn & { balance?: number }) | null = null;
    let pending = ''; // description seen on a dated line whose amount is on the next line

    const finish = () => {
      if (!current) return;
      const base = `${current.date}|${current.direction}|${current.amount.toFixed(2)}|${current.raw}`;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      current.key = `${base}|${n}`;
      current.description = cleanDescription(current.raw);
      txns.push(current);
      current = null;
    };

    for (const line of lines) {
      const hdr = findColumns(line);
      if (hdr) {
        finish();
        cols = hdr;
        foundHeader = true;
        inTable = true;
        continue;
      }
      if (!cols) {
        // Before the table: pick up the statement's own summary totals, e.g. "Money In £298.17".
        const t0 = text(line);
        const mi = t0.match(/(?:money|paid) in\s*£\s?([\d,]+\.\d{2})/i);
        const mo = t0.match(/(?:money|paid) out\s*£\s?([\d,]+\.\d{2})/i);
        if (mi && totals.in === null) totals.in = toNum(mi[1]);
        if (mo && totals.out === null) totals.out = toNum(mo[1]);
        continue;
      }
      if (!inTable) continue;
      const tt = text(line);
      if (TABLE_END.test(tt)) {
        finish();
        inTable = false;
        continue;
      }
      if (SKIP.test(tt)) {
        finish();
        const bal = line.filter((i) => AMOUNT.test(i.str)).pop();
        if (bal) lastBalance = Number(bal.str.replace(/[£,]/g, ''));
        continue;
      }

      // Split the line into date / description / type / amounts by x position.
      const dateParts: string[] = [];
      const descParts: string[] = [];
      let type = '';
      const amounts: { col: 'in' | 'out' | 'balance'; v: number }[] = [];
      for (const it of line) {
        if (AMOUNT.test(it.str)) {
          const col = columnFor(it, cols);
          if (col) {
            amounts.push({ col, v: Number(it.str.replace(/[£,]/g, '')) });
            continue;
          }
        }
        const code = it.str.toUpperCase();
        const inTypeCol = cols.type ? it.x >= cols.type.l - 8 && it.x <= cols.type.r + 8 : it.x < cols.descL || it.x > cols.descL + 120;
        if (!type && TYPE_CODES.has(code) && inTypeCol) type = code;
        else if (it.x < cols.descL - 2 && !(cols.type && it.x >= cols.type.l - 8 && it.x <= cols.type.r + 8)) dateParts.push(it.str);
        else descParts.push(it.str);
      }
      const date = dateParts.length ? readDate(dateParts.join(' '), fallbackYear) : null;
      const money = amounts.find((a) => a.col === 'in' || a.col === 'out');
      const bal = amounts.find((a) => a.col === 'balance');

      if (money) {
        finish();
        const d: string | null = date ?? lastDate;
        if (!d) {
          skipped++;
          continue;
        }
        lastDate = d;
        let direction: 'in' | 'out' = money.col === 'in' ? 'in' : 'out';
        // Sanity check against the running balance when we have one.
        if (bal && lastBalance !== null) {
          const diff = Math.round((bal.v - lastBalance) * 100) / 100;
          if (Math.abs(Math.abs(diff) - money.v) < 0.01) direction = diff > 0 ? 'in' : 'out';
        }
        if (bal) lastBalance = bal.v;
        lastRowY = line[0].y;
        const raw = descParts.join(' ').trim() || pending;
        pending = '';
        current = {
          key: '',
          date: d,
          raw,
          description: '',
          type,
          amount: Math.round(Math.abs(money.v) * 100) / 100,
          direction,
        };
        if (!current.raw) current.raw = type || 'Transaction';
      } else if (date && !descParts.length) {
        lastDate = date;
      } else if (descParts.length && current && !date && lastRowY - line[0].y < 16) {
        // Wrapped description continues on the line just below.
        lastRowY = line[0].y;
        current.raw = `${current.raw} ${descParts.join(' ')}`.trim();
        if (type && !current.type) current.type = type;
      } else if (date) {
        // A dated line with text but the amount appears on the following line.
        finish();
        lastDate = date;
        pending = descParts.join(' ').trim();
      }
    }
    finish();
  }

  if (!foundHeader)
    throw new Error("Couldn't find the transactions table (looking for headings like Date, Description, Money In, Money Out). Is this a bank statement PDF?");
  if (!txns.length) throw new Error('No transactions could be read from that PDF.');
  txns.sort((a, b) => b.date.localeCompare(a.date));
  return {
    txns,
    format: 'PDF statement',
    skipped,
    statementTotals: totals.in !== null || totals.out !== null ? totals : undefined,
    closingBalance: lastBalance ?? undefined,
  };
}
