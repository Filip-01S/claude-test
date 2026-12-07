/**
 * Simple A4 report PDFs drawn on the device (nothing is uploaded): the monthly report
 * and the accountant pack. Loaded only when someone downloads one.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { lang, t } from './i18n';

const INK = rgb(0.043, 0.043, 0.047);
const MUTED = rgb(0.45, 0.45, 0.5);
const LINE = rgb(0.88, 0.88, 0.9);
const GREEN = rgb(0.07, 0.72, 0.42);
const SOFT = rgb(0.96, 0.96, 0.97);
export const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string; muted?: boolean }
  /** Big figures side by side, e.g. income / spending / kept. */
  | { kind: 'figures'; items: { label: string; value: string }[] }
  /** A table; numbers right-aligned in columns after the first. */
  | { kind: 'table'; head: string[]; rows: string[][]; total?: string[] };

export interface Report {
  title: string;
  subtitle: string;
  blocks: Block[];
  footer?: string;
}

async function font(name: string) {
  const res = await fetch(`${import.meta.env.BASE_URL}fonts/${name}`);
  if (!res.ok) throw new Error(t('Could not load the report font – check your connection.'));
  return new Uint8Array(await res.arrayBuffer());
}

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

/** Shorten text to fit a width, with an ellipsis. */
function fit(s: string, f: PDFFont, size: number, width: number) {
  if (f.widthOfTextAtSize(s, size) <= width) return s;
  let out = s;
  while (out.length > 1 && f.widthOfTextAtSize(`${out}…`, size) > width) out = out.slice(0, -1);
  return `${out}…`;
}

export async function reportPdf(r: Report): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([font('Manrope-Regular.ttf'), font('Manrope-Bold.ttf')]);
  const R = await doc.embedFont(regular, { subset: true });
  const B = await doc.embedFont(bold, { subset: true });
  doc.setTitle(r.title);
  doc.setAuthor('Kasa');
  doc.setCreator('Kasa');
  doc.setLanguage(lang() === 'pl' ? 'pl-PL' : 'en-GB');

  const W = 595.28, H = 841.89, M = 48, CW = W - M * 2;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (s: string, x: number, yy: number, o: { f?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => {
    const f = o.f ?? R, size = o.size ?? 10;
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: o.right ? x - w : x, y: yy, size, font: f, color: o.color ?? INK });
  };
  const room = (need: number) => {
    if (y - need < M + 20) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };

  // Header
  text('kasa', M, y - 4, { f: B, size: 18 });
  page.drawCircle({ x: M + B.widthOfTextAtSize('kasa', 18) + 4, y: y - 2, size: 2.6, color: GREEN });
  text(r.subtitle, W - M, y - 2, { size: 9, color: MUTED, right: true });
  y -= 40;
  for (const l of wrap(r.title, B, 20, CW)) {
    text(l, M, y, { f: B, size: 20 });
    y -= 26;
  }
  page.drawRectangle({ x: M, y: y + 12, width: 36, height: 3, color: GREEN });
  y -= 14;

  for (const b of r.blocks) {
    if (b.kind === 'heading') {
      room(50);
      y -= 8;
      text(b.text, M, y, { f: B, size: 13 });
      y -= 20;
    } else if (b.kind === 'text') {
      for (const l of wrap(b.text, R, 9.5, CW)) {
        room(14);
        text(l, M, y, { size: 9.5, color: b.muted ? MUTED : INK });
        y -= 13.5;
      }
      y -= 6;
    } else if (b.kind === 'figures') {
      room(60);
      const w = CW / b.items.length;
      b.items.forEach((it, i) => {
        const x = M + i * w;
        page.drawRectangle({ x: x + (i ? 4 : 0), y: y - 34, width: w - (i ? 4 : 0) - (i < b.items.length - 1 ? 4 : 0), height: 50, color: SOFT });
        text(it.label, x + 12 + (i ? 4 : 0), y, { size: 8.5, color: MUTED });
        text(it.value, x + 12 + (i ? 4 : 0), y - 22, { f: B, size: 15 });
      });
      y -= 58;
    } else if (b.kind === 'table') {
      const n = b.head.length;
      const first = n === 2 ? CW - 110 : CW - (n - 1) * 90;
      const colX = (i: number) => (i === 0 ? M + 8 : M + first + i * ((CW - first) / (n - 1)) - 8);
      const header = () => {
        room(40);
        page.drawRectangle({ x: M, y: y - 6, width: CW, height: 20, color: SOFT });
        b.head.forEach((h, i) => text(h, colX(i), y, { f: B, size: 8.5, right: i > 0 }));
        y -= 22;
      };
      header();
      const row = (cells: string[], strong = false) => {
        if (y < M + 40) {
          page = doc.addPage([W, H]);
          y = H - M;
          header();
        }
        cells.forEach((c, i) => text(i === 0 ? fit(c, strong ? B : R, 9.5, first - 16) : c, colX(i), y, { f: strong ? B : R, size: 9.5, right: i > 0 }));
        y -= 8;
        page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: strong ? 1 : 0.5, color: strong ? INK : LINE });
        y -= 11;
      };
      if (!b.rows.length) row([t('Nothing in this period.')]);
      for (const cells of b.rows) row(cells);
      if (b.total) row(b.total, true);
      y -= 10;
    }
  }

  // Footer on every page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const foot = `${r.footer ?? t('Made with Kasa')} · ${t('Page {0} of {1}', [i + 1, pages.length])}`;
    p.drawText(foot, { x: M, y: M - 20, size: 8, font: R, color: MUTED });
  });
  return doc.save();
}
