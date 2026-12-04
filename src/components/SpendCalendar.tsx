import { useState } from 'react';
import { addDays, fromISODate, money, toISODate, today } from '../lib/format';
import { t, tx, locale } from '../lib/i18n';

const dayFmt = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

/** Month calendar (Mon–Sun) shaded by how much was spent each day. */
/** Monday-first weekday initials in the app's language. */
const WEEKDAYS = () => {
  const f = new Intl.DateTimeFormat(locale(), { weekday: 'narrow' });
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(2024, 0, 1 + i))); // 1 Jan 2024 was a Monday
};

export function SpendCalendar({ start, end, perDay }: { start: string; end: string; perDay: Map<string, number> }) {
  const [sel, setSel] = useState<string | null>(null);
  const first = fromISODate(start);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const days: string[] = [];
  for (let d = first; toISODate(d) <= end; d = addDays(d, 1)) days.push(toISODate(d));
  const max = Math.max(1, ...days.map((d) => perDay.get(d) ?? 0));
  const tt = today();
  const level = (v: number) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const shown = sel ?? null;

  return (
    <div className="cal">
      <div className="cal-grid" role="group" aria-label={t("Spending calendar")}>
        {WEEKDAYS().map((d, i) => (
          <span key={i} className="cal-head" aria-hidden="true">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} aria-hidden="true" />
        ))}
        {days.map((d) => {
          const v = perDay.get(d) ?? 0;
          const future = d > tt;
          return (
            <button
              key={d}
              type="button"
              className={`cal-day l${future ? 'f' : level(v)}${d === tt ? ' today' : ''}${sel === d ? ' sel' : ''}`}
              onClick={() => setSel(sel === d ? null : d)}
              aria-label={`${dayFmt.format(fromISODate(d))}: ${future ? t('not yet') : money(v)}`}
              aria-pressed={sel === d}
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
            <strong>{dayFmt.format(fromISODate(shown))}</strong> · {(perDay.get(shown) ?? 0) > 0 ? money(perDay.get(shown)!) : t("nothing spent")}
          </span>
        ) : (
          <span className="muted">{t("Tap a day for its total")}</span>
        )}
        <span className="cal-key" aria-hidden="true">
          {tx("less {0}{1}{2}{3}{4} more", [<i className="l0" />, <i className="l1" />, <i className="l2" />, <i className="l3" />, <i className="l4" />])}
        </span>
      </div>
    </div>
  );
}
