import { useState } from 'react';
import { money, moneyShort } from '../lib/format';
import { t, tx, locale } from '../lib/i18n';

export const PALETTE = [
  'var(--c1)',
  'var(--c2)',
  'var(--c3)',
  'var(--c4)',
  'var(--c5)',
  'var(--c6)',
  'var(--c7)',
  'var(--c8)',
];

export interface Slice {
  label: string;
  value: number;
  color?: string;
}

/** Donut chart with a legend. Every category is listed; ones with nothing spent appear muted at the end. */
export function Donut({ data, centreLabel }: { data: Slice[]; centreLabel: string }) {
  const [active, setActive] = useState<number | null>(null);
  const slices = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const empty = data.filter((d) => !(d.value > 0));
  const colour = (s: Slice, i: number) => s.color ?? PALETTE[i % PALETTE.length];
  const total = slices.reduce((s, d) => s + d.value, 0);

  const r = 52;
  const C = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2.5 : 0;
  let offset = 0;

  const shown = active !== null ? slices[active] : null;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={t("Spending by category")}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--track)" strokeWidth="17" />
        {slices.map((s, i) => {
          const len = (s.value / total) * C;
          const el = (
            <circle
              key={s.label}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={colour(s, i)}
              strokeWidth={active === i ? 21 : 17}
              strokeDasharray={`${Math.max(0, len - gap)} ${C}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
              onClick={() => setActive(active === i ? null : i)}
              style={{ cursor: 'pointer', transition: 'stroke-width .15s' }}
            />
          );
          offset += len;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" className="donut-sub">
          {shown ? shown.label : centreLabel}
        </text>
        <text x="70" y="84" textAnchor="middle" className="donut-total">
          {moneyShort(shown ? shown.value : total)}
        </text>
      </svg>
      <ul className="legend">
        {slices.map((s, i) => (
          <li key={s.label} className={active === i ? 'active' : ''} onClick={() => setActive(active === i ? null : i)}>
            <span className="dot" style={{ background: colour(s, i) }} />
            <span className="legend-label">{s.label}</span>
            <span className="legend-value">{money(s.value)}</span>
            <span className="legend-pct">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
        {empty.map((s) => (
          <li key={s.label} className="zero">
            <span className="dot" style={{ background: s.color ?? 'var(--track)' }} />
            <span className="legend-label">{s.label}</span>
            <span className="legend-value">{money(0)}</span>
            <span className="legend-pct">–</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarGroup {
  label: string;
  income: number;
  spending: number;
}

/** Grouped bars: income vs spending per month. */
export function IncomeSpendBars({ data }: { data: BarGroup[] }) {
  const [active, setActive] = useState<number | null>(data.length - 1);
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.spending]));
  const W = 320;
  const H = 150;
  const pad = { top: 10, bottom: 22 };
  const groupW = W / data.length;
  const barW = Math.min(16, groupW / 3.4);
  const y = (v: number) => H - pad.bottom - (v / max) * (H - pad.top - pad.bottom);

  const sel = active !== null ? data[active] : null;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={t("Income versus spending, last 6 months")}>
        {[0.5, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={y(max * f)} y2={y(max * f)} className="gridline" />
        ))}
        <line x1="0" x2={W} y1={H - pad.bottom} y2={H - pad.bottom} className="axis" />
        {data.map((d, i) => {
          const cx = groupW * i + groupW / 2;
          return (
            <g key={d.label} onClick={() => setActive(i)} style={{ cursor: 'pointer' }}>
              <rect x={groupW * i} y="0" width={groupW} height={H} fill={active === i ? 'var(--hover)' : 'transparent'} rx="8" />
              <rect x={cx - barW - 1.5} y={y(d.income)} width={barW} height={H - pad.bottom - y(d.income)} rx="4" fill="var(--income)" />
              <rect x={cx + 1.5} y={y(d.spending)} width={barW} height={H - pad.bottom - y(d.spending)} rx="4" fill="var(--spend)" />
              <text x={cx} y={H - 6} textAnchor="middle" className={`bar-label${active === i ? ' on' : ''}`}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="bars-key">
        <span>
          {tx("{0} In {1}", [<span className="dot" style={{ background: 'var(--income)' }} />, sel ? money(sel.income) : ''])}
        </span>
        <span>
          {tx("{0} Out {1}", [<span className="dot" style={{ background: 'var(--spend)' }} />, sel ? money(sel.spending) : ''])}
        </span>
        {sel && <span className="muted">{sel.label}</span>}
      </div>
    </div>
  );
}

/** Bars for each day of a period, with a dashed daily-average line. */
export function DailyBars({ days, avg }: { days: { date: string; value: number }[]; avg: number }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 320;
  const H = 120;
  const padB = 16;
  const max = Math.max(1, ...days.map((d) => d.value), avg);
  const slot = W / Math.max(1, days.length);
  const barW = Math.max(2, Math.min(9, slot - 2.5));
  const y = (v: number) => H - padB - (v / max) * (H - padB - 6);
  const sel = active !== null ? days[active] : null;
  const label = (iso: string) => String(Number(iso.slice(8, 10)));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={t("Spending per day")}>
        <line x1="0" x2={W} y1={H - padB} y2={H - padB} className="axis" />
        {days.map((d, i) => {
          const x = slot * i + (slot - barW) / 2;
          const h = H - padB - y(d.value);
          return (
            <g key={d.date} onClick={() => setActive(active === i ? null : i)} style={{ cursor: 'pointer' }}>
              <rect x={slot * i} y="0" width={slot} height={H} fill="transparent" />
              <rect
                x={x}
                y={d.value > 0 ? y(d.value) : H - padB - 1.5}
                width={barW}
                height={d.value > 0 ? Math.max(1.5, h) : 1.5}
                rx={Math.min(3, barW / 2)}
                fill={d.value > 0 ? (active === i ? 'var(--accent)' : 'var(--spend)') : 'var(--track)'}
                opacity={active === null || active === i ? 1 : 0.45}
              />
              {(i === 0 || i === days.length - 1 || label(d.date) === '1' || (days.length <= 16 && i % 2 === 0)) && (
                <text x={slot * i + slot / 2} y={H - 3} textAnchor="middle" className="bar-label">
                  {label(d.date)}
                </text>
              )}
            </g>
          );
        })}
        {avg > 0 && <line x1="0" x2={W} y1={y(avg)} y2={y(avg)} className="avg-line" />}
      </svg>
      <div className="bars-key">
        {sel ? (
          <span>
            <strong>{ukDay(sel.date)}</strong>&nbsp;{money(sel.value)}
          </span>
        ) : (
          <span className="muted">{t("Tap a day to see its total")}</span>
        )}
        <span>
          {tx("{0} Average {1}/day", [<span className="avg-swatch" />, money(avg)])}
        </span>
      </div>
    </div>
  );
}

const ukDayFmt = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
function ukDay(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return ukDayFmt.format(new Date(y, m - 1, d));
}
