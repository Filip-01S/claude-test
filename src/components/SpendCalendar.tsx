import { useState } from 'react';
import { addDays, fromISODate, money, toISODate, today } from '../lib/format';

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** Month calendar (Mon–Sun) shaded by how much was spent each day. */
export function SpendCalendar({ start, end, perDay }: { start: string; end: string; perDay: Map<string, number> }) {
  const [sel, setSel] = useState<string | null>(null);
  const first = fromISODate(start);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const days: string[] = [];
  for (let d = first; toISODate(d) <= end; d = addDays(d, 1)) days.push(toISODate(d));
  const max = Math.max(1, ...days.map((d) => perDay.get(d) ?? 0));
  const t = today();
  const level = (v: number) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const shown = sel ?? null;

  return (
    <div className="cal">
      <div className="cal-grid" role="grid" aria-label="Spending calendar">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="cal-head">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((d) => {
          const v = perDay.get(d) ?? 0;
          const future = d > t;
          return (
            <button
              key={d}
              type="button"
              className={`cal-day l${future ? 'f' : level(v)}${d === t ? ' today' : ''}${sel === d ? ' sel' : ''}`}
              onClick={() => setSel(sel === d ? null : d)}
              aria-label={`${dayFmt.format(fromISODate(d))}: ${future ? 'future' : money(v)}`}
              disabled={future}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="cal-foot">
        {shown ? (
          <span>
            <strong>{dayFmt.format(fromISODate(shown))}</strong> · {(perDay.get(shown) ?? 0) > 0 ? money(perDay.get(shown)!) : 'no spending 🌱'}
          </span>
        ) : (
          <span className="muted">Tap a day for its total</span>
        )}
        <span className="cal-key" aria-hidden="true">
          less <i className="l0" />
          <i className="l1" />
          <i className="l2" />
          <i className="l3" />
          <i className="l4" /> more
        </span>
      </div>
    </div>
  );
}
