import { stripPln } from './fx';

/**
 * Tags are #words in an entry's note ("Flights #holiday"). They're read on the
 * device, so they work across categories and with end-to-end encryption.
 */
const TAG_RE = /(^|\s)#([\p{L}\p{N}_-]{1,30})(?=$|[\s.,;:!?)])/gu;

/** Tags in a note, lower-case, without the #, in order and without repeats. */
export function tagsOf(note: string | null | undefined): string[] {
  if (!note) return [];
  const out: string[] = [];
  for (const m of note.matchAll(TAG_RE)) {
    const tag = m[2].toLocaleLowerCase();
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

/** The note as a row title: no tags, no złoty marker. */
export const noteTitle = (note: string | null | undefined) => stripTags(stripPln(note));

/** The note without its tags (for the row title). */
export function stripTags(note: string | null | undefined): string {
  return (note ?? '').replace(TAG_RE, '$1').replace(/\s{2,}/g, ' ').trim();
}

/** Add a tag to a note, unless it's already there. */
export function addTag(note: string, tag: string): string {
  if (tagsOf(note).includes(tag.toLocaleLowerCase())) return note;
  return `${note.trimEnd()}${note.trim() ? ' ' : ''}#${tag}`;
}

/** Is a search box query a single tag ("#holiday")? Returns the tag or null. */
export function tagQuery(q: string): string | null {
  const m = /^#([\p{L}\p{N}_-]{1,30})$/u.exec(q.trim());
  return m ? m[1].toLocaleLowerCase() : null;
}

export interface TagTotal {
  tag: string;
  count: number;
  total: number;
  last: string; // most recent date used
}

/** Totals per tag, most recently used first. */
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
