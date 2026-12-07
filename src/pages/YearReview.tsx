import { Streaks } from '../components/Streaks';
import { useMemo, useState } from 'react';
import { IncomeSpendBars } from '../components/Charts';
import { Empty } from '../components/ui';
import { merchantKey } from '../lib/bankImport';
import { useData } from '../lib/data';
import { addDays, fromISODate, money, monthLabel, monthShort, toISODate, today, ukDate } from '../lib/format';
import { useMonths } from '../lib/months';
import { useAnalysis } from './Savings';
import { noteTitle } from '../lib/tags';
import { t, tx, tp } from '../lib/i18n';

/** Totals and highlights for one calendar year, used by the year review and the December story. */
export function useYearStats(year: string) {
  const { expenses, income } = useData();
  const { summary, expenseMonth } = useMonths();
  return useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const sums = months.map((m) => ({ m, ...summary(m) }));
    const totalIn = sums.reduce((s, x) => s + x.income, 0);
    const totalOut = sums.reduce((s, x) => s + x.spending, 0);
    const active = sums.filter((x) => x.income || x.spending);
    const best = [...active].sort((a, b) => b.net - a.net)[0];
    const priciest = [...active].sort((a, b) => b.spending - a.spending)[0];

    const yearExp = expenses.filter((e) => expenseMonth(e).startsWith(year));
    const catTotals = new Map<string, number>();
    for (const e of yearExp) catTotals.set(e.category_id ?? 'none', (catTotals.get(e.category_id ?? 'none') ?? 0) + e.amount);
    const cats = [...catTotals].sort((a, b) => b[1] - a[1]).slice(0, 5);

    const shops = new Map<string, { name: string; total: number; count: number }>();
    for (const e of yearExp) {
      const shop = noteTitle(e.note);
      if (!shop) continue;
      const k = merchantKey(shop);
      if (!k) continue;
      const cur = shops.get(k) ?? { name: shop, total: 0, count: 0 };
      cur.total += e.amount;
      cur.count++;
      shops.set(k, cur);
    }
    const topShops = [...shops.values()].sort((a, b) => b.total - a.total).slice(0, 5);
    const biggest = [...yearExp].sort((a, b) => b.amount - a.amount)[0];

    const spentDays = new Set(yearExp.map((e) => e.date));
    const firstLog = [...yearExp.map((e) => e.date), ...income.filter((i) => i.date.startsWith(year)).map((i) => i.date)].sort()[0];
    const stop = `${year}-12-31` < today() ? `${year}-12-31` : today();
    let noSpend = 0;
    if (firstLog) for (let d = fromISODate(firstLog); toISODate(d) < stop; d = addDays(d, 1)) if (!spentDays.has(toISODate(d))) noSpend++;

    return {
      bars: sums.map((x) => ({ label: monthShort(x.m).slice(0, 1), income: x.income, spending: x.spending })),
      totalIn,
      totalOut,
      kept: totalIn - totalOut,
      keptPct: totalIn > 0 ? ((totalIn - totalOut) / totalIn) * 100 : null,
      best,
      priciest,
      cats,
      topShops,
      biggest,
      noSpend,
      count: yearExp.length,
      activeMonths: active.length,
    };
  }, [year, summary, expenses, income, expenseMonth]);
}

export function YearReview() {
  const { expenses, income, categoryById, categoryColor, savings_goals } = useData();
  const { expenseMonth, incomeMonth } = useMonths();
  const analysis = useAnalysis();
  const years = useMemo(() => {
    const ys = new Set<string>([today().slice(0, 4)]);
    for (const e of expenses) ys.add(expenseMonth(e).slice(0, 4));
    for (const i of income) ys.add(incomeMonth(i).slice(0, 4));
    return [...ys].sort().reverse();
  }, [expenses, income, expenseMonth, incomeMonth]);
  const [year, setYear] = useState(years[0]);

  const r = useYearStats(year);

  const saved = savings_goals.reduce((s, g) => s + g.saved_amount, 0);

  return (
    <>
      <Streaks />
      <div className="year-pick">
        {years.map((y) => (
          <button key={y} type="button" className={`chip${y === year ? ' on' : ''}`} onClick={() => setYear(y)}>
            {y}
          </button>
        ))}
      </div>

      {!r.activeMonths ? (
        <section className="card">
          <Empty icon="📅">{tx("Nothing logged in {0} yet.", [year])}</Empty>
        </section>
      ) : (
        <>
          <section className="hero">
            <span className="label">{tx("{0}, all told", [year])}</span>
            <span className="hero-amount">{money(r.kept)}</span>
            <span className="hero-sub">
              {tx("kept{0}", [r.keptPct !== null ? t(" – {0}% of everything you earned", [Math.max(0, Math.round(r.keptPct))]) : ''])}
            </span>
            <div className="year-split">
              <span>
                {tx("In {0}", [<strong>{money(r.totalIn)}</strong>])}
              </span>
              <span>
                {tx("Out {0}", [<strong>{money(r.totalOut)}</strong>])}
              </span>
              <span>
                {tx("{0} purchases", [<strong>{r.count}</strong>])}
              </span>
            </div>
          </section>

          <section className="card">
            <h3>{t("Month by month")}</h3>
            <IncomeSpendBars data={r.bars} />
          </section>

          <div className="wrapped">
            {r.best && (
              <div className="wrap-tile">
                <span className="wrap-k">{t("Best month")}</span>
                <span className="wrap-v">{monthLabel(r.best.m).split(' ')[0]}</span>
                <span className="wrap-s">{tx("kept {0}", [money(r.best.net)])}</span>
              </div>
            )}
            {r.priciest && (
              <div className="wrap-tile">
                <span className="wrap-k">{t("Priciest month")}</span>
                <span className="wrap-v">{monthLabel(r.priciest.m).split(' ')[0]}</span>
                <span className="wrap-s">{tx("spent {0}", [money(r.priciest.spending)])}</span>
              </div>
            )}
            <div className="wrap-tile">
              <span className="wrap-k">{t("No-spend days")}</span>
              <span className="wrap-v">{r.noSpend}</span>
              <span className="wrap-s">{t("days with nothing spent")}</span>
            </div>
            {r.biggest && (
              <div className="wrap-tile">
                <span className="wrap-k">{t("Biggest purchase")}</span>
                <span className="wrap-v">{money(r.biggest.amount)}</span>
                <span className="wrap-s">{noteTitle(r.biggest.note) || categoryById.get(r.biggest.category_id ?? '')?.name || t("Uncategorised")} · {ukDate(r.biggest.date)}</span>
              </div>
            )}
            {analysis.recurringMonthly > 0 && (
              <div className="wrap-tile">
                <span className="wrap-k">{t("Repeat payments")}</span>
                <span className="wrap-v">{money(analysis.recurringMonthly * 12)}</span>
                <span className="wrap-s">{t("a year at today's prices")}</span>
              </div>
            )}
            {saved > 0 && (
              <div className="wrap-tile">
                <span className="wrap-k">{t("In your goals")}</span>
                <span className="wrap-v">{money(saved)}</span>
                <span className="wrap-s">{t("saved towards goals")}</span>
              </div>
            )}
          </div>

          <section className="card">
            <h3>{t("Top categories")}</h3>
            <ul className="list">
              {r.cats.map(([id, v], i) => {
                const c = categoryById.get(id);
                return (
                  <li key={id} className="row">
                    <span className="rank">{i + 1}</span>
                    <span className="row-icon sm" style={{ ['--cat' as string]: categoryColor(id === 'none' ? null : id) }}>{c?.emoji ?? '•'}</span>
                    <span className="row-main">
                      <span className="row-title">{c?.name ?? t("Uncategorised")}</span>
                      <span className="row-sub">{tx("{0}% of spending", [r.totalOut ? Math.round((v / r.totalOut) * 100) : 0])}</span>
                    </span>
                    <span className="row-amount">{money(v)}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          {r.topShops.length > 0 && (
            <section className="card">
              <h3>{t("Where you spent most")}</h3>
              <ul className="list">
                {r.topShops.map((s, i) => (
                  <li key={s.name} className="row">
                    <span className="rank">{i + 1}</span>
                    <span className="row-main">
                      <span className="row-title">{s.name}</span>
                      <span className="row-sub">
                        {tp(s.count, '{n} time · avg {avg}', '{n} times · avg {avg}', { avg: money(s.total / s.count) })}
                      </span>
                    </span>
                    <span className="row-amount">{money(s.total)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
