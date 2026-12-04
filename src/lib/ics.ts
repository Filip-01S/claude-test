import type { Bill } from './types';
import { t } from './i18n';

const RRULE: Record<string, string | null> = {
  weekly: 'FREQ=WEEKLY',
  fortnightly: 'FREQ=WEEKLY;INTERVAL=2',
  monthly: 'FREQ=MONTHLY',
  quarterly: 'FREQ=MONTHLY;INTERVAL=3',
  yearly: 'FREQ=YEARLY',
  once: null,
};

/** Escape text for iCalendar and fold long lines. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (line: string) => {
  const out: string[] = [];
  let l = line;
  while (l.length > 74) {
    out.push(l.slice(0, 74));
    l = ' ' + l.slice(74);
  }
  out.push(l);
  return out.join('\r\n');
};

/** One all-day repeating event per bill, with an alert at 9am the day before. */
export function billsToICS(bills: Bill[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kasa//Bills//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${t('Kasa bills')}`];
  for (const b of bills) {
    const day = b.next_due.replace(/-/g, '');
    const amount = `£${b.amount.toFixed(2)}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:quid-bill-${b.id}@quid`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `SUMMARY:${esc(t("{0} – {1} due", [b.name, amount]))}`,
      `DESCRIPTION:${esc(t("{0} due. Tick it off in Kasa when paid.", [amount]))}`,
      ...(RRULE[b.frequency] ? [`RRULE:${RRULE[b.frequency]}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(t("{0} ({1}) is due tomorrow", [b.name, amount]))}`,
      'TRIGGER:-PT15H',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR', '');
  return lines.map(fold).join('\r\n');
}
