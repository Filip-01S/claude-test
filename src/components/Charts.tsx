import { useState } from 'react';
import { money, moneyShort } from '../lib/format';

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

/** Donut chart with a legend. Small slices beyond 7 are grouped as "Everything else". */
export function Donut({ data, centreLabel }: { data: Slice[]; centreLabel: string }) {
  const [active, setActive] = useState<number | null>(null);
  const sorted = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const slices: Slice[] = sorted.length > 8 ? [...sorted.slice(0, 7), { label: 'Everything else', value: sorted.slice(7).reduce((s, d) => s + d.value, 0), color: 'var(--c10)' }] : sorted;
  const colour = (s: Slice, i: number) => s.color ?? PALETTE[i % PALETTE.length];
  const total = slices.reduce((s, d) => s + d.value, 0);

  const r = 52;
  const C = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2.5 : 0;
  let offset = 0;

  const shown = active !== null ? slices[active] : null;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label="Spending by category">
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
      <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label="Income versus spending, last 6 months">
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
          <span className="dot" style={{ background: 'var(--income)' }} /> In {sel ? money(sel.income) : ''}
        </span>
        <span>
          <span className="dot" style={{ background: 'var(--spend)' }} /> Out {sel ? money(sel.spending) : ''}
        </span>
        {sel && <span className="muted">{sel.label}</span>}
      </div>
    </div>
  );
}
