import { useMemo, useState } from 'react';
import { Empty, Icon } from '../components/ui';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import {
  currentMonth,
  daysUntil,
  friendlyDate,
  lastDayOfMonth,
  money,
  monthIn,
  monthLabel,
  monthShort,
  nextDueDate,
  shiftMonth,
  today,
} from '../lib/format';
import { BillRow } from './Bills';
import { useAnalysis } from './Savings';
import { ExpectedPay, SafeBreakdown } from '../components/PaydayCard';
import { useSafeToSpend } from '../lib/safeSpend';
import { CategoryBars } from '../components/CategoryBars';
import { PriceRiseAlerts } from '../components/PriceRises';
import { ForecastCard } from '../components/Forecast';
import { InvoiceAlert } from './Invoices';
import { daysBetween, normalisePaydays, upcomingPaydays } from '../lib/features';
import { useMeta } from '../lib/meta';
import { NetWorthCard, useAccounts } from '../components/NetWorth';
import { BackupNudge } from '../components/BackupNudge';
import { MonthReviewCard } from '../components/MonthReview';
import { noteTitle } from '../lib/tags';
import { t, tx, tp } from '../lib/i18n';

export function Dashboard({
  onOpenBills,
  onOpenSpending,
  onOpenSavings,
  onOpenSettings,
  onOpenInvoices,
}: {
  onOpenBills: () => void;
  onOpenSpending: () => void;
  onOpenSavings: () => void;
  onOpenSettings: () => void;
  onOpenInvoices: () => void;
}) {
  const savings = useAnalysis();
  const [paydays] = useMeta('payday', normalisePaydays);
  const [accounts] = useAccounts();
  const safe = useSafeToSpend();
  const [why, setWhy] = useState(false);
  const hasPayday = paydays.enabled && paydays.items.length > 0;
  const payDays = hasPayday ? daysBetween(today(), upcomingPaydays(today(), paydays.items)[0].date) : 0;
  const setupPayday = () => {
    try {
      sessionStorage.setItem('open-setting', 'pay');
    } catch {
      /* ignore */
    }
    onOpenSettings();
    setTimeout(() => document.getElementById('payday-settings')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  };
  const { expenses, bills, categories, categoryById, categoryColor } = useData();
  const { summary, expenseMonth, prefs } = useMonths();
  const [month, setMonth] = useState(currentMonth());
  const isCurrent = month === currentMonth();

  const stats = useMemo(() => {
    const sum = summary(month);
    const inc = sum.income;
    const out = sum.spending;

    // Start with every category at £0 so none go missing from the breakdown.
    const byCat = new Map<string, { label: string; value: number; color: string }>(
      categories.map((c) => [c.id, { label: c.name, value: 0, color: categoryColor(c.id) }]),
    );
    for (const e of expenses) {
      if (expenseMonth(e) !== month) continue;
      const key = e.category_id ?? 'none';
      const cur = byCat.get(key) ?? {
        label: (e.category_id && categoryById.get(e.category_id)?.name) || t("Uncategorised"),
        value: 0,
        color: categoryColor(e.category_id),
      };
      cur.value += e.amount;
      byCat.set(key, cur);
    }

    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
    const bars = months.map((m) => {
      const ms = summary(m);
      return { label: monthShort(m), income: ms.income, spending: ms.spending };
    });

    // Bills still to pay before the end of this month (incl. overdue), counting repeats of weekly bills.
    let billsLeft = 0;
    if (month === currentMonth()) {
      const end = lastDayOfMonth(month);
      for (const b of bills) {
        let due = b.next_due;
        for (let n = 0; due <= end && n < 60; n++) {
          billsLeft += b.amount;
          if (b.frequency === 'once') break;
          due = nextDueDate(due, b.frequency);
        }
      }
    }

    return { inc, out, carried: sum.carriedIn, left: sum.left, byCat: [...byCat.values()], bars, billsLeft };
  }, [summary, expenses, expenseMonth, bills, month, categories, categoryById, categoryColor]);

  const upcoming = bills.filter((b) => daysUntil(b.next_due) <= 14).slice(0, 3);
  const spentPct = stats.inc > 0 ? (stats.out / stats.inc) * 100 : stats.out > 0 ? 100 : 0;

  return (
    <div className="page">
      <div className="dash">
        <div className="dash-col dash-left">
          <section className="hero a-hero">
            <div className="hero-top">
              <span className="label">{isCurrent ? t("Left this month") : t("Left in {0}", [monthIn(month)])}</span>
              <div className="month-switch">
                <button type="button" className="arrow" aria-label={t("Previous month")} onClick={() => setMonth(shiftMonth(month, -1))}>
                  <Icon name="left" size={18} />
                </button>
                <button type="button" className="name" onClick={() => setMonth(currentMonth())} title={t("Back to this month")}>
                  {monthShort(month)}
                </button>
                <button type="button" className="arrow" aria-label={t("Next month")} onClick={() => setMonth(shiftMonth(month, 1))}>
                  <Icon name="right" size={18} />
                </button>
              </div>
            </div>
            <span className="hero-amount">{money(stats.left)}</span>
            {(stats.inc === 0 && stats.out === 0) || (prefs.carryOver && Math.abs(stats.carried) >= 0.005) ? (
              <span className="hero-sub">
                {stats.inc === 0 && stats.out === 0
                  ? t("Nothing in yet – tap + to add something")
                  : stats.carried >= 0
                    ? t('Includes {0} carried over', [money(stats.carried)])
                    : t('After {0} overspent before', [money(-stats.carried)])}
              </span>
            ) : null}
            <div className="hero-bar">
              <div className="track">
                <div className={`fill${spentPct > 100 ? ' over' : ''}`} style={{ width: `${Math.min(100, spentPct)}%` }} />
              </div>
              <div className="caption">
                <span>{tx("Spent {0}% of income", [Math.round(spentPct)])}</span>
                <span>{tx("{0} of {1}", [money(stats.out), money(stats.inc)])}</span>
              </div>
            </div>
            {isCurrent && (
              <>
                <div className="hero-tiles">
                  <button type="button" className="hero-tile" aria-expanded={why} onClick={() => setWhy(!why)}>
                    <span className="t-label">{t("Safe today")}</span>
                    <span className={`t-value${safe.today < 0 ? ' neg' : ''}`}>{money(Math.max(0, safe.today))}</span>
                  </button>
                  {hasPayday ? (
                    <div className="hero-tile">
                      <span className="t-label">{t("Payday")}</span>
                      <span className="t-value">{payDays === 0 ? t("Today") : tp(payDays, '{n} day', '{n} days')}</span>
                    </div>
                  ) : (
                    <button type="button" className="hero-tile" onClick={setupPayday}>
                      <span className="t-label">{t("Payday")}</span>
                      <span className="t-value t-link">{t("Set up")}</span>
                    </button>
                  )}
                  <button type="button" className="hero-tile" onClick={onOpenBills}>
                    <span className="t-label">{t("Bills due")}</span>
                    <span className="t-value">{money(safe.billsDue)}</span>
                  </button>
                </div>
                {why && <SafeBreakdown safe={safe} />}
              </>
            )}
          </section>

          {/* Reminders and tips: most urgent first, never more than two at once (see .nudge-stack). */}
          <div className="a-payday nudge-stack">
            <InvoiceAlert onOpen={onOpenInvoices} />
            <ExpectedPay />
            <MonthReviewCard />
            <PriceRiseAlerts />
            <BackupNudge />
            {savings.potentialMonthly >= 5 && expenses.length >= 3 && (
              <button type="button" className="card save-nudge" onClick={onOpenSavings}>
                <span className="idea-icon" aria-hidden="true"><Icon name="bulb" size={19} /></span>
                <span className="row-main">
                  <span className="row-title">{tx("About {0} a month to be found", [money(savings.potentialMonthly)])}</span>
                  <span className="row-sub">{savings.suggestions[0]?.title ?? t("Have a look")}</span>
                </span>
                <Icon name="right" size={18} />
              </button>
            )}
          </div>

          <div className="a-forecast">
            <ForecastCard />
          </div>

          <section className="card a-bills">
            <div className="card-head">
              <h3>{t("Upcoming bills")}</h3>
              <button type="button" className="link-btn" onClick={onOpenBills}>
                {t("See all")}
              </button>
            </div>
            {upcoming.length ? (
              <ul className="list">
                {upcoming.map((b) => (
                  <BillRow key={b.id} bill={b} compact />
                ))}
              </ul>
            ) : (
              <Empty icon="🗓️">{t("Nothing due in the next two weeks.")}</Empty>
            )}
          </section>
        </div>
        <div className="dash-col dash-right">
          {accounts.length > 0 && (
            <div className="a-worth">
              <NetWorthCard />
            </div>
          )}

          <section className="card a-cats">
            <div className="card-head">
              <h3>{t("Where it went")}</h3>
              <span className="muted small">{isCurrent ? t("This month") : monthLabel(month)}</span>
            </div>
            {stats.byCat.some((c) => c.value > 0) ? (
              <CategoryBars data={stats.byCat.filter((c) => c.value > 0)} onMore={onOpenSpending} top={4} />
            ) : (
              <Empty icon="🍩">{tx("No spending logged {0}.", [isCurrent ? t("this month yet") : t("in this month")])}</Empty>
            )}
          </section>

          <RecentList onOpenSpending={onOpenSpending} />
        </div>
      </div>
    </div>
  );
}

function RecentList({ onOpenSpending }: { onOpenSpending: () => void }) {
  const { expenses, categoryById, categoryColor } = useData();
  const recent = expenses.slice(0, 3);
  return (
    <section className="card a-recent">
      <div className="card-head">
        <h3>{t("Recent spending")}</h3>
        {recent.length > 0 && (
          <button type="button" className="link-btn" onClick={onOpenSpending}>
            {t("See all")}
          </button>
        )}
      </div>
      {recent.length ? (
        <ul className="list">
          {recent.map((e) => {
            const c = e.category_id ? categoryById.get(e.category_id) : undefined;
            return (
              <li key={e.id} className="row">
                <span className="row-icon" style={{ ['--cat' as string]: categoryColor(e.category_id) }}>
                  {c?.emoji ?? '•'}
                </span>
                <span className="row-main">
                  <span className="row-title">{noteTitle(e.note) || c?.name || t("Uncategorised")}</span>
                  <span className="row-sub">
                    {noteTitle(e.note) ? `${c?.name ?? t("Uncategorised")} · ` : ''}
                    {friendlyDate(e.date)}
                  </span>
                </span>
                <span className="row-amount">−{money(e.amount)}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty icon="🧾">{t("Your latest spending will show here.")}</Empty>
      )}
    </section>
  );
}
