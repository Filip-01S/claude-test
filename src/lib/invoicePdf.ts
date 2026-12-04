/**
 * Draws an A4 invoice PDF on the device (nothing is uploaded). Loaded only when
 * someone downloads an invoice, so the app itself stays small.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { totals, type Invoice, type InvoiceProfile } from './invoices';
import { lang, t } from './i18n';
import { ukDate } from './format';

const INK = rgb(0.043, 0.043, 0.047);
const MUTED = rgb(0.45, 0.45, 0.5);
const LINE = rgb(0.88, 0.88, 0.9);
const GREEN = rgb(0.07, 0.72, 0.42);
const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

async function font(name: string) {
  const res = await fetch(`${import.meta.env.BASE_URL}fonts/${name}`);
  if (!res.ok) throw new Error(t('Could not load the invoice font – check your connection.'));
  return new Uint8Array(await res.arrayBuffer());
}

/** Split text into lines that fit `width`. */
function wrap(text: string, f: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (f.widthOfTextAtSize(next, size) > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

export async function invoicePdf(inv: Invoice, me: InvoiceProfile): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([font('Manrope-Regular.ttf'), font('Manrope-Bold.ttf')]);
  const R = await doc.embedFont(regular, { subset: true });
  const B = await doc.embedFont(bold, { subset: true });
  doc.setTitle(`${t('Invoice')} ${inv.number}`);
  doc.setAuthor(me.name || 'Kasa');
  doc.setLanguage(lang() === 'pl' ? 'pl-PL' : 'en-GB');

  const W = 595.28, H = 841.89, M = 48;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (s: string, x: number, yy: number, o: { f?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => {
    const f = o.f ?? R, size = o.size ?? 10;
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: o.right ? x - w : x, y: yy, size, font: f, color: o.color ?? INK });
  };
  const block = (lines: string[], x: number, yy: number, size = 10, f = R, color = INK) => {
    lines.forEach((l, i) => text(l, x, yy - i * (size + 4), { f, size, color }));
    return yy - lines.length * (size + 4);
  };

  // Header
  text(t('INVOICE'), M, y - 4, { f: B, size: 24 });
  page.drawRectangle({ x: M, y: y - 14, width: 36, height: 3, color: GREEN });
  let ry = y;
  for (const [label, value] of [
    [t('Invoice no.'), inv.number],
    [t('Date'), ukDate(inv.issue_date)],
    [t('Due'), ukDate(inv.due_date)],
  ]) {
    text(label, W - M - 120, ry, { size: 9, color: MUTED });
    text(value, W - M, ry, { f: B, size: 10, right: true });
    ry -= 15;
  }
  y -= 70;

  // From / To
  const colW = (W - M * 2 - 24) / 2;
  text(t('From'), M, y, { size: 9, color: MUTED });
  text(t('Bill to'), M + colW + 24, y, { size: 9, color: MUTED });
  y -= 15;
  const from = [me.name, ...wrap(me.address, R, 10, colW), me.email, me.companyNumber && `${t('Company no.')} ${me.companyNumber}`, me.vatNumber && `${t('VAT no.')} ${me.vatNumber}`].filter(Boolean) as string[];
  const to = [inv.client_name, ...wrap(inv.client_address ?? '', R, 10, colW), inv.client_email ?? ''].filter(Boolean);
  const y1 = block(from.slice(0, 1), M, y, 11, B);
  const yFrom = block(from.slice(1), M, y1, 10);
  const y2 = block(to.slice(0, 1), M + colW + 24, y, 11, B);
  const yTo = block(to.slice(1), M + colW + 24, y2, 10);
  y = Math.min(yFrom, yTo) - 24;

  // Items table
  const cols = { desc: M, qty: W - M - 190, unit: W - M - 100, amt: W - M };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 6, width: W - M * 2, height: 22, color: rgb(0.96, 0.96, 0.97) });
    text(t('Description'), cols.desc + 8, y, { f: B, size: 9 });
    text(t('Qty'), cols.qty, y, { f: B, size: 9, right: true });
    text(t('Unit price'), cols.unit, y, { f: B, size: 9, right: true });
    text(t('Amount'), cols.amt - 8, y, { f: B, size: 9, right: true });
    y -= 26;
  };
  header();
  for (const it of inv.items) {
    const lines = wrap(it.description || '—', R, 10, cols.qty - cols.desc - 60);
    if (y - lines.length * 14 < M + 140) {
      page = doc.addPage([W, H]);
      y = H - M;
      header();
    }
    block(lines, cols.desc + 8, y, 10);
    text(String(it.qty), cols.qty, y, { right: true });
    text(gbp.format(it.unit), cols.unit, y, { right: true });
    text(gbp.format(it.qty * it.unit), cols.amt - 8, y, { right: true });
    y -= lines.length * 14 + 6;
    page.drawLine({ start: { x: M, y: y + 4 }, end: { x: W - M, y: y + 4 }, thickness: 0.5, color: LINE });
    y -= 6;
  }

  // Totals
  const tt = totals(inv);
  y -= 6;
  const row = (label: string, value: string, strong = false) => {
    text(label, cols.unit, y, { f: strong ? B : R, size: strong ? 12 : 10, right: true, color: strong ? INK : MUTED });
    text(value, cols.amt - 8, y, { f: strong ? B : R, size: strong ? 12 : 10, right: true });
    y -= strong ? 20 : 15;
  };
  if (inv.vat_rate > 0) {
    row(t('Subtotal'), gbp.format(tt.subtotal));
    row(t('VAT ({0}%)', [inv.vat_rate]), gbp.format(tt.vat));
  }
  page.drawLine({ start: { x: cols.qty - 40, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 1, color: INK });
  y -= 4;
  row(t('Total due'), gbp.format(tt.total), true);
  y -= 10;

  // Payment details and notes
  if (me.bank) {
    text(t('How to pay'), M, y, { f: B, size: 10 });
    y = block(wrap(me.bank, R, 10, W - M * 2), M, y - 15, 10) - 6;
    text(t('Please use {0} as the payment reference.', [inv.number]), M, y, { size: 9, color: MUTED });
    y -= 22;
  }
  if (inv.notes) {
    text(t('Notes'), M, y, { f: B, size: 10 });
    y = block(wrap(inv.notes, R, 10, W - M * 2), M, y - 15, 10) - 10;
  }
  if (me.footer) block(wrap(me.footer, R, 8, W - M * 2), M, M + 20, 8, R, MUTED);
  if (inv.vat_rate === 0 && !me.vatNumber) text(t('Not registered for VAT.'), M, M + 6, { size: 8, color: MUTED });

  return doc.save();
}
