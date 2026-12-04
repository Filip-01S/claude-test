import { useMemo, useRef, useState } from 'react';
import { decodeStatement, findDuplicate, makeCategoriser, makeSourcer, merchantKey, normaliseRules, parseBankCSV, type BankTxn, type ParseResult } from '../lib/bankImport';
import { gbpRates, plnToGbp, withPln } from '../lib/fx';
import { plnFmt } from './EntrySheet';
import { useMeta } from '../lib/meta';
import { useData } from '../lib/data';
import { fromISODate, money, ukDate } from '../lib/format';
import { Icon, Sheet, errorText, useToast } from './ui';
import { useAccounts } from './NetWorth';
import { today } from '../lib/format';
import { t, tx, locale, tp } from '../lib/i18n';

interface RowState {
  include: boolean;
  ref: string | null; // category id (spending) or source id (income)
  dup: 'exact' | 'likely' | null;
}

const shortDate = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' });

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { categories, income_sources, expenses, income, insertMany } = useData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<(ParseResult & { file: string }) | null>(null);
  const [rows, setRows] = useState<Map<string, RowState>>(new Map());
  const [view, setView] = useState<'out' | 'in'>('out');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [accounts, setAccounts] = useAccounts();
  const [rules] = useMeta('category_rules', normaliseRules);
  const [balAcct, setBalAcct] = useState<string>(() => accounts.find((a) => a.type === 'current')?.id ?? accounts[0]?.id ?? '');
  const [updateBal, setUpdateBal] = useState(true);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(null);
    try {
      if (f.size > 15_000_000) throw new Error('That file is too big (over 15 MB).');
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      setReading(isPdf);
      let res = isPdf
        ? await (await import('../lib/pdfImport')).parseBankPDF(await f.arrayBuffer())
        : parseBankCSV(decodeStatement(await f.arrayBuffer()));
      if (res.currency === 'PLN') {
        // Convert at the NBP rate for each day, keeping the złoty amount in the note.
        const dates = res.txns.map((x) => x.date).sort();
        let rateOn: (d: string) => number;
        try {
          rateOn = await gbpRates(dates[0], dates[dates.length - 1], today());
        } catch {
          throw new Error(t('This is a złoty statement, and the NBP exchange rates needed to convert it could not be fetched. Check your connection and try again.'));
        }
        res = {
          ...res,
          txns: res.txns.map((x) => {
            const rate = rateOn(x.date);
            return { ...x, amount: plnToGbp(x.amount, rate), pln: { pln: x.amount, rate } };
          }),
        };
      }
      const categorise = makeCategoriser(categories, expenses, rules);
      const source = makeSourcer(income_sources, income);
      const state = new Map<string, RowState>();
      for (const tt of res.txns) {
        const dup = findDuplicate(tt, tt.direction === 'out' ? expenses : income);
        state.set(tt.key, { include: dup === null, ref: tt.direction === 'out' ? categorise(tt) : source(tt), dup });
      }
      setRows(state);
      setParsed({ ...res, file: f.name });
      setView(res.txns.some((tt) => tt.direction === 'out') ? 'out' : 'in');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const lists = useMemo(() => {
    const tt = parsed?.txns ?? [];
    return { out: tt.filter((x) => x.direction === 'out'), in: tt.filter((x) => x.direction === 'in') };
  }, [parsed]);

  const chosen = (list: BankTxn[]) => list.filter((tt) => rows.get(tt.key)?.include);
  const outChosen = chosen(lists.out);
  const inChosen = chosen(lists.in);
  const total = outChosen.length + inChosen.length;

  function setRow(key: string, patch: Partial<RowState>) {
    setRows((m) => new Map(m).set(key, { ...m.get(key)!, ...patch }));
  }
  /** Changing a row's category also updates other rows from the same merchant in this import. */
  function setRef(tt: BankTxn, ref: string | null) {
    const k = merchantKey(tt.description);
    setRows((m) => {
      const n = new Map(m);
      for (const o of lists[tt.direction]) if (o.key === tt.key || (k && merchantKey(o.description) === k)) n.set(o.key, { ...n.get(o.key)!, ref });
      return n;
    });
  }
  function setAll(include: boolean) {
    setRows((m) => {
      const n = new Map(m);
      for (const tt of lists[view]) n.set(tt.key, { ...n.get(tt.key)!, include: include && n.get(tt.key)!.dup !== 'exact' });
      return n;
    });
  }

  async function runImport() {
    if (!total) return;
    setBusy(true);
    try {
      if (outChosen.length)
        await insertMany(
          'expenses',
          outChosen.map((tt) => ({ amount: tt.amount, date: tt.date, note: noteFor(tt), category_id: rows.get(tt.key)!.ref })),
        );
      if (inChosen.length)
        await insertMany(
          'income',
          inChosen.map((tt) => ({ amount: tt.amount, date: tt.date, note: noteFor(tt), source_id: rows.get(tt.key)!.ref })),
        );
      let balMsg = '';
      if (parsed?.closingBalance !== undefined && updateBal && balAcct) {
        const acct = accounts.find((a) => a.id === balAcct);
        if (acct) {
          await setAccounts(accounts.map((a) => (a.id === balAcct ? { ...a, balance: parsed.closingBalance!, updated: today() } : a)));
          balMsg = t(" · {0} balance updated", [acct.name]);
        }
      }
      toast({ text: tp(total, 'Imported {n} entry', 'Imported {n} entries') + balMsg });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  const list = lists[view];
  const first = parsed?.txns[parsed.txns.length - 1]?.date;
  const last = parsed?.txns[0]?.date;

  return (
    <Sheet title={t("Import bank statement")} onClose={busy ? () => {} : onClose}>
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,application/pdf,.csv,text/csv,text/comma-separated-values,application/vnd.ms-excel"
        className="visually-hidden"
        aria-label={t("Choose a statement file")}
        onChange={(e) => void onFile(e.target.files?.[0])}
      />

      {!parsed ? (
        <div className="form">
          <div className="import-hero">
            <p>
              {tx("Import a {0}, or a {1} export from Monzo, Starling, Revolut, Barclays, Nationwide, HSBC and most other UK banks. The file is read on this device – only the transactions you choose are saved.", [<strong>{t("Lloyds or Halifax PDF statement")}</strong>, <strong>{t("CSV")}</strong>])}
            </p>
          </div>
          <button type="button" className="btn gradient wide" onClick={() => fileRef.current?.click()} disabled={reading}>
            <Icon name="download" size={18} /> {reading ? t("Reading statement…") : t("Choose statement (PDF or CSV)")}
          </button>
          {error && <p className="error-text small">{error}</p>}
          <details className="howto">
            <summary>{t("How to get your statement")}</summary>
            <p className="muted small" style={{ margin: '8px 0 4px' }}><strong>{t("Lloyds / Halifax (PDF)")}</strong></p>
            <ol>
              <li>{tx("In the Lloyds app or internet banking, open your current account and go to {0}.", [<strong>{t("Statements")}</strong>])}</li>
              <li>{tx("Pick a month and {0} (in the app: Share → Save to Files).", [<strong>{t("download/save it as a PDF")}</strong>])}</li>
              <li>{tx("Come back here, tap {0} and pick the PDF from Files.", [<strong>{t("Choose statement")}</strong>])}</li>
              <li>{tx("Check the list, untick anything you don't want, and tap {0}.", [<strong>{t("Import")}</strong>])}</li>
            </ol>
            <p className="muted small" style={{ margin: '8px 0 4px' }}><strong>{t("CSV from other banks")}</strong></p>
            <ul className="muted small">
              <li>{tx("{0} Account → Statements → Export → CSV.", [<strong>{t("Monzo:")}</strong>])}</li>
              <li>{tx("{0} Account → Statements → Download → CSV.", [<strong>{t("Starling:")}</strong>])}</li>
              <li>{tx("{0} Account → Statement → Excel/CSV.", [<strong>{t("Revolut:")}</strong>])}</li>
              <li>{tx("{0} in online banking, look for “Export” or “Download transactions” and choose CSV.", [<strong>{t("Barclays, Nationwide, HSBC and others:")}</strong>])}</li>
              <li>{tx("{0} transaction history → export as CSV. Złoty amounts are converted to pounds at the NBP rate for each day.", [<strong>{t("PKO BP, mBank, ING, Santander, Pekao, Millennium:")}</strong>])}</li>
            </ul>
            <p className="muted small">{t("Scanned or password-protected PDFs can't be read.")}</p>
          </details>
        </div>
      ) : (
        <div className="form">
          <div className="import-summary">
            <div>
              <strong>{tx("{0} transactions", [parsed.txns.length])}</strong>
              <span className="muted small">
                {parsed.format} · {first && last ? `${shortDate.format(fromISODate(first))} – ${shortDate.format(fromISODate(last))}` : ''}
                {parsed.skipped ? ' · ' + tp(parsed.skipped, '{n} row skipped', '{n} rows skipped') : ''}
              </span>
            </div>
            <button type="button" className="link-btn" onClick={() => fileRef.current?.click()} disabled={busy}>
              {t("Change file")}
            </button>
          </div>

          {parsed.statementTotals && (() => {
            const sum = (d: 'in' | 'out') => parsed.txns.filter((tt) => tt.direction === d).reduce((s, tt) => s + tt.amount, 0);
            const st = parsed.statementTotals;
            const okIn = st.in === null || Math.abs(sum('in') - st.in) < 0.01;
            const okOut = st.out === null || Math.abs(sum('out') - st.out) < 0.01;
            return okIn && okOut ? (
              <p className="totals-check ok">{tx("✓ Matches your statement's totals{0}{1}", [st.in !== null ? t(" · in {0}", [money(st.in)]) : '', st.out !== null ? t(" · out {0}", [money(st.out)]) : ''])}</p>
            ) : (
              <p className="totals-check warn">
                {tx("⚠ Read {0} in / {1} out, but the statement says{2}{3}. Some rows may be missing – check before importing.", [money(sum('in')), money(sum('out')), st.in !== null ? ` ${money(st.in)} in` : '', st.out !== null ? ` / ${money(st.out)} out` : ''])}
              </p>
            );
          })()}

          <div className="segmented">
            <button type="button" className={view === 'out' ? 'on spend' : ''} onClick={() => setView('out')}>
              {tx("Spending {0}/{1}", [outChosen.length, lists.out.length])}
            </button>
            <button type="button" className={view === 'in' ? 'on income' : ''} onClick={() => setView('in')}>
              {tx("Income {0}/{1}", [inChosen.length, lists.in.length])}
            </button>
          </div>

          <div className="import-tools">
            <span className="muted small">{t("Untick anything you don't want (e.g. transfers to your savings).")}</span>
            <span>
              <button type="button" className="link-btn" onClick={() => setAll(true)}>{t("All")}</button>
              {' · '}
              <button type="button" className="link-btn" onClick={() => setAll(false)}>{t("None")}</button>
            </span>
          </div>

          {list.length === 0 ? (
            <p className="empty">{tx("No {0} in this file.", [view === 'out' ? 'spending' : 'income'])}</p>
          ) : (
            <ul className="import-list">
              {list.map((tt) => {
                const r = rows.get(tt.key)!;
                return (
                  <li key={tt.key} className={`imp-row${r.include ? '' : ' off'}`}>
                    <label className="imp-check">
                      <input
                        type="checkbox"
                        checked={r.include}
                        onChange={(e) => setRow(tt.key, { include: e.target.checked })}
                        aria-label={t("Import {0}", [tt.description])}
                      />
                    </label>
                    <div className="imp-main">
                      <div className="imp-top">
                        <span className="imp-desc" title={tt.raw}>{tt.description}</span>
                        <span className={`imp-amount ${tt.direction === 'in' ? 'income-text' : ''}`}>
                          {tt.direction === 'in' ? '+' : '−'}
                          {money(tt.amount)}
                          {tt.pln && <span className="muted small block">{plnFmt(tt.pln.pln)}</span>}
                        </span>
                      </div>
                      <div className="imp-bottom">
                        <span className="muted small">
                          {ukDate(tt.date)}
                          {tt.type ? ` · ${tt.type}` : ''}
                        </span>
                        {r.dup && (
                          <span className={`pill ${r.dup === 'exact' ? 'overdue' : 'soon'}`}>
                            {r.dup === 'exact' ? t("Already added") : t("Possible duplicate")}
                          </span>
                        )}
                        <select
                          className="imp-select"
                          value={r.ref ?? ''}
                          onChange={(e) => setRef(tt, e.target.value || null)}
                          aria-label={view === 'out' ? t("Category") : t("Source")}
                        >
                          <option value="">{view === 'out' ? t("Uncategorised") : t("No source")}</option>
                          {(view === 'out' ? categories : income_sources).map((c) => (
                            <option key={c.id} value={c.id}>
                              {'emoji' in c && c.emoji ? `${c.emoji} ` : ''}
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="import-footer">
            {parsed.closingBalance !== undefined && accounts.length > 0 && (
              <label className="balance-update">
                <input type="checkbox" checked={updateBal} onChange={(e) => setUpdateBal(e.target.checked)} className="imp-check-input" />
                {t("Set")}
                <select value={balAcct} onChange={(e) => setBalAcct(e.target.value)} aria-label={t("Account to update")}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {tx("balance to {0}", [<strong>{money(parsed.closingBalance)}</strong>])}
              </label>
            )}
            <button type="button" className="btn primary wide" disabled={!total || busy} onClick={() => void runImport()}>
              {busy
                ? t("Importing…")
                : total
                  ? t("Import {0}{1}{2}", [outChosen.length ? `${outChosen.length} spending` : '', outChosen.length && inChosen.length ? ' + ' : '', inChosen.length ? `${inChosen.length} income` : ''])
                  : t("Nothing selected")}
            </button>
            {total > 0 && (
              <p className="muted small center" style={{ margin: '6px 0 0' }}>
                {tx("{0} out · {1} in", [money(outChosen.reduce((s, tt) => s + tt.amount, 0)), money(inChosen.reduce((s, tt) => s + tt.amount, 0))])}
              </p>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

const noteFor = (tt: BankTxn) => (tt.pln ? withPln(tt.description, tt.pln.pln, tt.pln.rate) : tt.description);
