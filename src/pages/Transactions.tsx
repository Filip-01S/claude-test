import { useMemo, useState } from 'react';
import type { EntryTarget } from '../components/EntrySheet';
import { ImportSheet } from '../components/ImportSheet';
import { usePremium, LockBadge } from '../lib/premium';
import { Empty, Icon, MonthPicker } from '../components/ui';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import { currentMonth, friendlyDate, money, monthOf, ukDate } from '../lib/format';
import { t, tx, tp } from '../lib/i18n';
import { noteTitle, tagQuery, tagTotals, tagsOf } from '../lib/tags';
import { plnOf } from '../lib/fx';
import { plnFmt } from '../components/EntrySheet';

/** List of spending or income with month + category/source filters. Tap a row to edit. */
export function Transactions({ kind, onEdit }: { kind: 'expense' | 'income'; onEdit: (t: EntryTarget) => void }) {
  const { expenses, income, categories, income_sources, categoryById, sourceById, categoryColor } = useData();
  const { incomeMonth, expenseMonth } = useMonths();
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const tagQ = tagQuery(query);
  const [importing, setImporting] = useState(false);
  const { locked, enabled, openUpgrade } = usePremium();

  const isSpend = kind === 'expense';
  const options = isSpend ? categories : income_sources;

  const rows = useMemo(() => {
    const list = isSpend
      ? expenses.map((e) => ({ id: e.id, amount: e.amount, date: e.date, note: e.note, ref: e.category_id, raw: e, bm: expenseMonth(e) }))
      : income.map((i) => ({ id: i.id, amount: i.amount, date: i.date, note: i.note, ref: i.source_id, raw: i, bm: incomeMonth(i) }));
    const nameOf = (ref: string | null) => (ref ? (isSpend ? categoryById.get(ref)?.name : sourceById.get(ref)?.name) ?? '' : '');
    return list.filter(
      (r) =>
        // Searching looks across every month.
        (q ? true : month === 'all' || r.bm === month) &&
        (filter === 'all' || (filter === 'none' ? !r.ref : r.ref === filter)) &&
        (tagQ ? tagsOf(r.note).includes(tagQ) : !q || `${r.note ?? ''} ${nameOf(r.ref)} ${r.amount.toFixed(2)}`.toLowerCase().includes(q)),
    );
  }, [isSpend, expenses, income, month, filter, q, tagQ, incomeMonth, expenseMonth, categoryById, sourceById]);

  // Tags used in the month on screen (or everywhere when searching / showing all months).
  const tags = useMemo(() => {
    const list = isSpend ? expenses.map((e) => ({ ...e, bm: expenseMonth(e) })) : income.map((i) => ({ ...i, bm: incomeMonth(i) }));
    return tagTotals(list.filter((r) => q || month === 'all' || r.bm === month)).slice(0, 12);
  }, [isSpend, expenses, income, month, q, expenseMonth, incomeMonth]);

  const total = rows.reduce((s, r) => s + r.amount, 0);
  // Entries typed in złoty: what they came to in zł and in £.
  const pln = useMemo(() => {
    let zl = 0, gbp = 0, n = 0;
    for (const r of rows) {
      const p = plnOf(r.note);
      if (p) { zl += p.pln; gbp += r.amount; n++; }
    }
    return { zl, gbp, n };
  }, [rows]);

  // Group by day
  const groups = useMemo(() => {
    const g: { date: string; items: typeof rows; total: number }[] = [];
    for (const r of rows) {
      const last = g[g.length - 1];
      if (last && last.date === r.date) {
        last.items.push(r);
        last.total += r.amount;
      } else g.push({ date: r.date, items: [r], total: r.amount });
    }
    return g;
  }, [rows]);

  return (
    <div className="page">
      <div className="search">
        <input
          type="search"
          inputMode="search"
          placeholder={isSpend ? t("Search spending – e.g. Amazon") : t("Search income")}
          aria-label={t("Search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {q ? <p className="muted small search-note">{t("Searching all months")}</p> : <MonthPicker value={month} onChange={setMonth} allowAll />}
      {importing && <ImportSheet onClose={() => setImporting(false)} />}

      {tags.length > 0 && (
        <div className="tag-strip" role="group" aria-label={t('Tags')}>
          {tags.map((tg) => (
            <button
              key={tg.tag}
              type="button"
              className={`tag-chip${tagQ === tg.tag ? ' on' : ''}`}
              aria-pressed={tagQ === tg.tag}
              onClick={() => setQuery(tagQ === tg.tag ? '' : `#${tg.tag}`)}
            >
              #{tg.tag} <span className="muted">{money(tg.total)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="filter-bar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={isSpend ? t("Filter by category") : t("Filter by source")}>
          <option value="all">{isSpend ? t("All categories") : t("All sources")}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {'emoji' in o && o.emoji ? `${o.emoji} ` : ''}
              {o.name}
            </option>
          ))}
          <option value="none">{isSpend ? t("Uncategorised") : t("No source")}</option>
        </select>
        {enabled('import') && <button type="button" className="btn small ghost" onClick={() => (locked('import') ? openUpgrade('import') : setImporting(true))} title={t("Import a bank statement (PDF or CSV)")}>
          {t("Import")}
          <LockBadge feature="import" />
        </button>}
        <div className="total-pill">
          <span className="muted small">{tp(rows.length, '{n} entry', '{n} entries')}</span>
          <strong className={isSpend ? 'spend-text' : 'income-text'}>{money(total)}</strong>
        </div>
      </div>

      {pln.n > 0 && (
        <p className="muted small pln-summary">
          {tx('In złoty: {0} ({1}) · {2}', [<strong key="z">{plnFmt(pln.zl)}</strong>, money(pln.gbp), tp(pln.n, '{n} entry', '{n} entries')])}
        </p>
      )}

      {groups.length === 0 ? (
        <section className="card">
          <Empty icon={isSpend ? '🧾' : '💷'}>
            {q ? t("Nothing matches “{0}”.", [query.trim()]) : t(
                    month === 'all'
                      ? isSpend ? 'Nothing here. Tap + to add spending.' : 'Nothing here. Tap + to add income.'
                      : isSpend ? 'Nothing here for this month. Tap + to add spending.' : 'Nothing here for this month. Tap + to add income.',
                  )}
          </Empty>
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.date} className="day-group">
            <div className="day-head">
              <span>
                {friendlyDate(g.date)} <span className="muted">· {ukDate(g.date)}</span>
              </span>
              <span className="muted">{money(g.total)}</span>
            </div>
            <ul className="list card flush">
              {g.items.map((r) => {
                const cat = isSpend && r.ref ? categoryById.get(r.ref) : undefined;
                const src = !isSpend && r.ref ? sourceById.get(r.ref) : undefined;
                const name = isSpend ? (cat?.name ?? t("Uncategorised")) : (src?.name ?? t("Income"));
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="row tappable"
                      onClick={() =>
                        onEdit(isSpend ? { kind: 'expense', existing: r.raw as never } : { kind: 'income', existing: r.raw as never })
                      }
                    >
                      <span
                        className="row-icon"
                        style={{ ['--cat' as string]: isSpend ? categoryColor(r.ref) : 'var(--income)' }}
                      >
                        {isSpend ? (cat?.emoji ?? '•') : '£'}
                      </span>
                      <span className="row-main">
                        <span className="row-title">
                          {noteTitle(r.note) || name}
                          {(r.raw as { receipt?: string | null }).receipt && (
                            <span className="receipt-mark" title={t('Has a receipt photo')} aria-label={t('Has a receipt photo')}>
                              <Icon name="clip" size={14} />
                            </span>
                          )}
                        </span>
                        {(r.note || r.bm !== r.date.slice(0, 7)) && (
                          <span className="row-sub">
                            {noteTitle(r.note) ? name : ''}
                            {plnOf(r.note) && <span className="tag-mini pln-mini">{plnFmt(plnOf(r.note)!.pln)}</span>}
                            {tagsOf(r.note).map((tg) => (
                              <span key={tg} className="tag-mini">#{tg}</span>
                            ))}
                            {r.note && r.bm !== r.date.slice(0, 7) ? ' · ' : ''}
                            {r.bm !== r.date.slice(0, 7) && <span className="rolled">{tx("counts for {0}", [monthOf(r.bm, false)])}</span>}
                          </span>
                        )}
                      </span>
                      <span className={`row-amount ${isSpend ? '' : 'income-text'}`}>
                        {isSpend ? '−' : '+'}
                        {money(r.amount)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
