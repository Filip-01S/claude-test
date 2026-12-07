import { stripPln } from './fx';

const TAG_RE = /(^|\s)#([\p{L}\p{N}_-]{1,30})(?=$|[\s.,;:!?)])/gu;

export function tagsOf(note: string | null | undefined): string[] {
  if (!note) return [];
  const out: string[] = [];
  for (const m of note.matchAll(TAG_RE)) {
    const tag = m[2].toLocaleLowerCase();
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

export const noteTitle = (note: string | null | undefined) => stripTags(stripPln(note));

export function stripTags(note: string | null | undefined): string {
  return (note ?? '').replace(TAG_RE, '$1').replace(/\s{2,}/g, ' ').trim();
}

export function addTag(note: string, tag: string): string {
  if (tagsOf(note).includes(tag.toLocaleLowerCase())) return note;
  return `${note.trimEnd()}${note.trim() ? ' ' : ''}#${tag}`;
}

export function tagQuery(q: string): string | null {
  const m = /^#([\p{L}\p{N}_-]{1,30})$/u.exec(q.trim());
  return m ? m[1].toLocaleLowerCase() : null;
}

export interface TagTotal {
  tag: string;
  count: number;
  total: number;
  last: string;
}

export function tagTotals(entries: { note: string | null; amount: number; date: string }[]): TagTotal[] {
  const map = new Map<string, TagTotal>();
  for (const e of entries)
    for (const tag of tagsOf(e.note)) {
      const x = map.get(tag) ?? { tag, count: 0, total: 0, last: '' };
      x.count++;
      x.total = Math.round((x.total + e.amount) * 100) / 100;
      if (e.date > x.last) x.last = e.date;
      map.set(tag, x);
    }
  return [...map.values()].sort((a, b) => b.last.localeCompare(a.last) || b.total - a.total);
}
