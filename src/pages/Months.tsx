import { useMemo, useState } from 'react';
import { MonthReviewButton } from '../components/MonthReview';
import { MonthReportButton } from '../components/MonthReport';
import { IncomeSpendBars } from '../components/Charts';
import { Empty, Icon, MonthPicker } from '../components/ui';
import { noteTitle } from '../lib/tags';
import { useData } from '../lib/data';
import { addDays, currentMonth, friendlyDate, fromISODate, money, monthIn, monthOf, monthShort, shiftMonth, toISODate, today } from '../lib/format';
import { useMonths } from '../lib/months';
import { SpendCalendar } from '../components/SpendCalendar';
import { YearReview } from './YearReview';
import { PremiumTeaser, usePremium, LockBadge } from '../lib/premium';
import { t, tx, locale, tp } from '../lib/i18n';

const shortDate = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' });
const fmtRange = (r: { start: string; end: string }) =>
  `${shortDate.format(fromISODate(r.start))} – ${shortDate.format(fromISODate(r.end))}`;

/** % change, or null when there's nothing to compare against. */
function change(now: number, before: number): number | null {
  if (before <= 0.005) return null;
  return ((now - before) / before) * 100;
}

function Delta({ pct, goodWhenUp, short }: { pct: number | null; goodWhenUp: boolean; short?: boolean }) {
  if (pct === null) return short ? null : <span className="delta muted">–</span>;
  const r = Math.round(pct);
  if (r === 0) return short ? null : <span className="delta muted">{t("same as last month")}</span>;
  const good = r > 0 === goodWhenUp;
  // Short form ("▼ 7%") for lists; the full wording is kept for screen readers.
  return (
    <span className={`delta ${good ? 'good' : 'bad'}`} aria-label={short ? t("{0}% {1} than last month", [Math.abs(r), r > 0 ? t("more") : t("less")]) : undefined}>
      {short ? `${r > 0 ? '▲' : '▼'} ${Math.abs(r)}%` : tx("{0} {1}% vs last month", [r > 0 ? '▲' : '▼', Math.abs(r)])}
    </span>
  );
}

export function Months() {
  const { locked, enabled } = usePremium();
  const { expenses, income, categories, categoryById, categoryColor, sourceById } = useData();
  const { summary, expenseMonth, incomeMonth, spendingRange, incomeRange, activeMonths, prefs } = useMonths();
  const [month, setMonth] = useState(currentMonth());
  const [view, setView] = useState<'month' | 'year'>('month');
  const [allCats, setAllCats] = useState(false);

  const data = useMemo(() => {
    const cur = summary(month);
    const prev = summary(shiftMonth(month, -1));
    const monthExp = expenses.filter((e) => expenseMonth(e) === month);
    const prevExp = expenses.filter((e) => expenseMonth(e) === shiftMonth(month, -1));
    const monthInc = income.filter((i) => incomeMonth(i) === month);

    // Category breakdown with change vs previous month
    const catTotals = (list: typeof expenses) => {
      const m = new Map<string, number>();
      for (const e of list) m.set(e.category_id ?? 'none', (m.get(e.category_id ?? 'none') ?? 0) + e.amount);
      return m;
    };
    const nowCats = catTotals(monthExp);
    const prevCats = catTotals(prevExp);
    const ids = new Set<string>([...categories.map((c) => c.id), ...nowCats.keys()]);
    const cats = [...ids]
      .map((id) => [id, nowCats.get(id) ?? 0] as const)
      .map(([id, value]) => ({
        id,
        name: id === 'none' ? 'Uncategorised' : (categoryById.get(id)?.name ?? 'Deleted category'),
        emoji: id === 'none' ? '•' : (categoryById.get(id)?.emoji ?? '•'),
        color: categoryColor(id === 'none' ? null : id),
        value,
        pct: cur.spending ? (value / cur.spending) * 100 : 0,
        change: change(value, prevCats.get(id) ?? 0),
      }))
      .sort((a, b) => b.value - a.value || (categoryById.get(a.id)?.sort_order ?? 99) - (categoryById.get(b.id)?.sort_order ?? 99));

    // Income by source
    const srcMap = new Map<string, number>();
    for (const i of monthInc) srcMap.set(i.source_id ?? 'none', (srcMap.get(i.source_id ?? 'none') ?? 0) + i.amount);
    const sources = [...srcMap.entries()]
      .map(([id, value]) => ({ id, name: id === 'none' ? 'No source' : (sourceById.get(id)?.name ?? 'Deleted source'), value }))
      .sort((a, b) => b.value - a.value);

    // Spending per day across the period (up to today for the current month)
    const range = spendingRange(month);
    const last = range.end < today() ? range.end : today() >= range.start ? today() : range.end;
    const perDay = new Map<string, number>();
    for (const e of monthExp) perDay.set(e.date, (perDay.get(e.date) ?? 0) + e.amount);
    const days: { date: string; value: number }[] = [];
    for (let d = fromISODate(range.start); toISODate(d) <= range.end; d = addDays(d, 1)) {
      const iso = toISODate(d);
      days.push({ date: iso, value: perDay.get(iso) ?? 0 });
    }
    const daysSoFar = Math.max(1, days.filter((d) => d.date <= last).length);
    const avg = cur.spending / daysSoFar;
    const pr = spendingRange(shiftMonth(month, -1));
    const prevDays = Math.round((fromISODate(pr.end).getTime() - fromISODate(pr.start).getTime()) / 86_400_000) + 1;
    const prevAvg = prev.spending / Math.max(1, prevDays);

    const biggest = [...monthExp].sort((a, b) => b.amount - a.amount).slice(0, 3);
    const rolledIn = monthInc.filter((i) => i.date.slice(0, 7) !== month);
    const savingsRate = cur.income > 0 ? (cur.net / cur.income) * 100 : null;
    const prevRate = prev.income > 0 ? (prev.net / prev.income) * 100 : null;

    return { cur, prev, cats, sources, days, avg, prevAvg, biggest, rolledIn, savingsRate, prevRate, monthExp, perDay, range };
  }, [month, summary, expenses, income, expenseMonth, incomeMonth, spendingRange, categories, categoryById, categoryColor, sourceById]);

  const { cur, prev } = data;
  const empty = cur.income === 0 && cur.spending === 0;
  const maxCat = Math.max(1, ...data.cats.map((c) => c.value));

  const toggle = (
    <div className="segmented" role="tablist">
      <button type="button" role="tab" aria-selected={view === 'month'} className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>
        {t("Month")}
      </button>
      {enabled('year_review') && (
        <button type="button" role="tab" aria-selected={view === 'year'} className={view === 'year' ? 'on' : ''} onClick={() => setView('year')}>
          {t("Year in review")}
          <LockBadge feature="year_review" />
        </button>
      )}
    </div>
  );
  if (view === 'year' && enabled('year_review'))
    return (
      <div className="page">
        {toggle}
        {locked('year_review') ? <PremiumTeaser feature="year_review" /> : <YearReview />}
      </div>
    );

  const spentCats = data.cats.filter((c) => c.value > 0);
  return (
    <div className="page">
      {toggle}
      <MonthPicker value={month} onChange={setMonth} />
      <p className="period muted small">
        {tx("Income {0} · Spending {1}", [fmtRange(incomeRange(month)), fmtRange(spendingRange(month))])}
      </p>

      <div className="months-grid">
        <div className="months-col">
          <section className="card m-summary">
            <span className="label">{tx("Left over in {0}", [monthIn(month)])}</span>
            <span className={`big-num ${cur.net < 0 ? 'spend-text' : ''}`}>{money(cur.net)}</span>
            {prefs.carryOver && (
              <div className="carry-line">
                <span>{tx("Carried in {0}", [money(cur.carriedIn)])}</span>
                <span>→</span>
                <span>
                  {tx("Carries out {0}", [<strong>{money(cur.left)}</strong>])}
                </span>
              </div>
            )}
            <div className="kpis">
              <div className="kpi">
                <span className="label">{t("Income")}</span>
                <span className="kpi-value income-text">{money(cur.income)}</span>
                <Delta pct={change(cur.income, prev.income)} goodWhenUp />
              </div>
              <div className="kpi">
                <span className="label">{t("Spending")}</span>
                <span className="kpi-value spend-text">{money(cur.spending)}</span>
                <Delta pct={change(cur.spending, prev.spending)} goodWhenUp={false} />
              </div>
            </div>
            <p className="muted small kpi-line">
              {data.savingsRate === null
                ? t("{0} a day on average", [money(data.avg)])
                : t("You kept {0}% of income · {1} a day on average", [Math.round(data.savingsRate), money(data.avg)])}
            </p>
            {data.rolledIn.length > 0 && (
              <p className="muted small rolled-note">
                {tp(data.rolledIn.length, 'Includes {n} payment received in {prev} ({sum}) that counts towards {cur}.', 'Includes {n} payments received in {prev} ({sum}) that count towards {cur}.', { prev: monthIn(shiftMonth(month, -1), false), sum: money(data.rolledIn.reduce((s, i) => s + i.amount, 0)), cur: monthOf(month, false) })}
              </p>
            )}
          </section>

          <div className="month-actions">
            <MonthReviewButton month={month} />
            <MonthReportButton
              month={month}
              cur={data.cur}
              cats={data.cats}
              sources={data.sources}
              biggest={data.biggest}
              range={data.range}
              catName={(id) => (id ? (categoryById.get(id)?.name ?? t('Deleted category')) : t('Uncategorised'))}
            />
          </div>

          <section className="card m-cats">
            <h3>{t("By category")}</h3>
            {data.cats.some((c) => c.value > 0) ? (
              <ul className="cat-bars">
                {spentCats.slice(0, allCats ? undefined : 5).map((c) => (
                  <li key={c.id}>
                    <div className="cat-bar-top">
                      <span className="row-icon sm" style={{ ['--cat' as string]: c.color }}>{c.emoji}</span>
                      <span className="cat-name">{c.name}</span>
                      <Delta pct={c.change} goodWhenUp={false} short />
                      <span className="cat-amount">{money(c.value)}</span>
                    </div>
                    <div className="cat-bar-track" title={t("{0}% of spending", [Math.round(c.pct)])}>
                      <div className="cat-bar-fill" style={{ width: `${(c.value / maxCat) * 100}%`, background: c.color }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="🍩">{t("No spending this month.")}</Empty>
            )}
            {spentCats.length > 5 && (
              <button type="button" className="link-btn show-more" onClick={() => setAllCats(!allCats)}>
                {allCats ? t("Show fewer") : t("Show all {0}", [spentCats.length])}
              </button>
            )}
          </section>
        </div>
        <div className="months-col">
          <details className="card m-daily fold">
            <summary>
              <h3>{t("Spending calendar")}</h3>
              <Icon name="right" size={18} />
            </summary>
            <SpendCalendar start={data.range.start} end={data.range.end} perDay={data.perDay} />
          </details>

          <section className="card m-side">
            <h3>{t("Income by source")}</h3>
            {data.sources.length ? (
              <ul className="list">
                {data.sources.map((s) => (
                  <li key={s.id} className="row">
                    <span className="row-main">
                      <span className="row-title">{s.name}</span>
                    </span>
                    <span className="row-amount income-text">{money(s.value)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="💷">{t("No income counted towards this month.")}</Empty>
            )}

            <h3 style={{ marginTop: 18 }}>{t("Biggest purchases")}</h3>
            {data.biggest.length ? (
              <ul className="list">
                {data.biggest.map((e) => {
                  const c = e.category_id ? categoryById.get(e.category_id) : undefined;
                  return (
                    <li key={e.id} className="row">
                      <span className="row-icon sm" style={{ ['--cat' as string]: categoryColor(e.category_id) }}>{c?.emoji ?? '•'}</span>
                      <span className="row-main">
                        <span className="row-title">{noteTitle(e.note) || c?.name || t("Uncategorised")}</span>
                        <span className="row-sub">{friendlyDate(e.date)}</span>
                      </span>
                      <span className="row-amount">{money(e.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>{t("Nothing yet.")}</Empty>
            )}
          </section>
        </div>
      </div>

      <section className="card">
        <h3>{t("All months")}</h3>
        {activeMonths.length > 1 && (
          <IncomeSpendBars
            data={Array.from({ length: 6 }, (_, i) => shiftMonth(currentMonth(), i - 5)).map((ym) => {
              const ms = summary(ym);
              return { label: monthShort(ym), income: ms.income, spending: ms.spending };
            })}
          />
        )}
        {activeMonths.length ? (
          <details className="fold table-fold" open={activeMonths.length < 2}>
          <summary>
            <span>{t("Month by month")}</span>
            <Icon name="right" size={18} />
          </summary>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Month by month")}>
            <table className="months-table">
              <thead>
                <tr>
                  <th>{t("Month")}</th>
                  <th>{t("In")}</th>
                  <th>{t("Out")}</th>
                  <th>{t("Left")}</th>
                  <th className="hide-sm">{t("Kept")}</th>
                </tr>
              </thead>
              <tbody>
                {activeMonths.map((m) => {
                  const s = summary(m);
                  return (
                    <tr key={m} className={m === month ? 'on' : ''} onClick={() => setMonth(m)}>
                      <td>{monthShort(m)} {m.slice(2, 4)}</td>
                      <td className="income-text">{money(s.income)}</td>
                      <td>{money(s.spending)}</td>
                      <td className={s.net < 0 ? 'spend-text' : ''}>{money(s.net)}</td>
                      <td className="hide-sm muted">{s.income > 0 ? `${Math.round((s.net / s.income) * 100)}%` : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </details>
        ) : (
          <Empty icon="📊">{t("Add some income or spending to see monthly analytics.")}</Empty>
        )}
        {!empty && prev.income === 0 && prev.spending === 0 && (
          <p className="muted small" style={{ marginBottom: 0 }}>{t("Comparisons appear once you have a previous month logged.")}</p>
        )}
      </section>
    </div>
  );
}
