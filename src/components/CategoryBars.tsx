import { money } from '../lib/format';
import { t, tx } from '../lib/i18n';

/** Compact "where it went": one stacked bar, then the top categories with their share. */
export function CategoryBars({ data, onMore, top = 5 }: { data: { label: string; value: number; color: string }[]; onMore?: () => void; top?: number }) {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, c) => s + c.value, 0);
  const shown = sorted.slice(0, top);
  const rest = sorted.slice(top);
  const restTotal = rest.reduce((s, c) => s + c.value, 0);
  return (
    <div className="catbars">
      <div className="catbars-total">{money(total)}</div>
      <div className="catbars-stack" role="img" aria-label={t("Share of spending by category")}>
        {sorted.map((c) => (
          <span key={c.label} style={{ width: `${(c.value / total) * 100}%`, background: c.color }} />
        ))}
      </div>
      <ul className="catbars-list">
        {shown.map((c) => (
          <li key={c.label}>
            <span className="dot" style={{ background: c.color }} />
            <span className="name">{c.label}</span>
            <span className="pct">{Math.round((c.value / total) * 100)}%</span>
            <span className="amt">{money(c.value)}</span>
          </li>
        ))}
        {rest.length > 0 && (
          <li className="more">
            <span className="dot" />
            <span className="name">
              {onMore ? (
                <button type="button" className="link-btn" onClick={onMore}>
                  {tx("{0} more", [rest.length])}
                </button>
              ) : (
                `${rest.length} more`
              )}
            </span>
            <span className="pct">{Math.round((restTotal / total) * 100)}%</span>
            <span className="amt">{money(restTotal)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
