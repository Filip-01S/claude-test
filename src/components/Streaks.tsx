import { useMemo } from 'react';
import { useData } from '../lib/data';
import { addDays, currentMonth, fromISODate, toISODate, today } from '../lib/format';
import { tp } from '../lib/i18n';

/** Gentle motivation: in a row logged and no-spend days this month. */
export function Streaks() {
  const { expenses, income } = useData();
  const s = useMemo(() => {
    const logged = new Set<string>([...expenses.map((e) => e.date), ...income.map((i) => i.date)]);
    const spent = new Set(expenses.map((e) => e.date));
    const t = today();
    // Logging streak: consecutive days with something logged, ending today (or yesterday if today is still empty).
    let d = fromISODate(t);
    if (!logged.has(t)) d = addDays(d, -1);
    let streak = 0;
    while (logged.has(toISODate(d)) && streak < 3650) {
      streak++;
      d = addDays(d, -1);
    }
    // No-spend days so far this calendar month (only counts once you've started logging).
    const ym = currentMonth();
    const firstLog = [...logged].sort()[0];
    let noSpend = 0;
    for (let x = fromISODate(`${ym}-01`); toISODate(x) <= t; x = addDays(x, 1)) {
      const iso = toISODate(x);
      if (firstLog && iso >= firstLog && !spent.has(iso) && iso < t) noSpend++;
    }
    return { streak, noSpend };
  }, [expenses, income]);

  if (!expenses.length && !income.length) return null;
  return (
    <div className="streaks">
      <div className={`streak${s.streak >= 3 ? ' hot' : ''}`}>
        <span className="streak-n">{s.streak}</span>
        <span className="streak-l">{tp(s.streak, 'day in a row logged', 'days in a row logged')}</span>
      </div>
      <div className="streak">
        <span className="streak-n">{s.noSpend}</span>
        <span className="streak-l">{tp(s.noSpend, 'no-spend day this month', 'no-spend days this month')}</span>
      </div>
    </div>
  );
}
