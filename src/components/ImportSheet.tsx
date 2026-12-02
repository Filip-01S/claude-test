import { useMemo, useRef, useState } from 'react';
import { findDuplicate, makeCategoriser, makeSourcer, merchantKey, normaliseRules, parseBankCSV, type BankTxn, type ParseResult } from '../lib/bankImport';
import { useMeta } from '../lib/meta';
import { useData } from '../lib/data';
import { fromISODate, money, ukDate } from '../lib/format';
import { Icon, Sheet, errorText, useToast } from './ui';
import { useAccounts } from './NetWorth';
import { today } from '../lib/format';

interface RowState {
  include: boolean;
  ref: string | null; // category id (spending) or source id (income)
  dup: 'exact' | 'likely' | null;
}

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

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
      const res = isPdf
        ? await (await import('../lib/pdfImport')).parseBankPDF(await f.arrayBuffer())
        : parseBankCSV(await f.text());
      const categorise = makeCategoriser(categories, expenses, rules);
      const source = makeSourcer(income_sources, income);
      const state = new Map<string, RowState>();
      for (const t of res.txns) {
        const dup = findDuplicate(t, t.direction === 'out' ? expenses : income);
        state.set(t.key, { include: dup === null, ref: t.direction === 'out' ? categorise(t) : source(t), dup });
      }
      setRows(state);
      setParsed({ ...res, file: f.name });
      setView(res.txns.some((t) => t.direction === 'out') ? 'out' : 'in');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const lists = useMemo(() => {
    const t = parsed?.txns ?? [];
    return { out: t.filter((x) => x.direction === 'out'), in: t.filter((x) => x.direction === 'in') };
  }, [parsed]);

  const chosen = (list: BankTxn[]) => list.filter((t) => rows.get(t.key)?.include);
  const outChosen = chosen(lists.out);
  const inChosen = chosen(lists.in);
  const total = outChosen.length + inChosen.length;

  function setRow(key: string, patch: Partial<RowState>) {
    setRows((m) => new Map(m).set(key, { ...m.get(key)!, ...patch }));
  }
  /** Changing a row's category also updates other rows from the same merchant in this import. */
  function setRef(t: BankTxn, ref: string | null) {
    const k = merchantKey(t.description);
    setRows((m) => {
      const n = new Map(m);
      for (const o of lists[t.direction]) if (o.key === t.key || (k && merchantKey(o.description) === k)) n.set(o.key, { ...n.get(o.key)!, ref });
      return n;
    });
  }
  function setAll(include: boolean) {
    setRows((m) => {
      const n = new Map(m);
      for (const t of lists[view]) n.set(t.key, { ...n.get(t.key)!, include: include && n.get(t.key)!.dup !== 'exact' });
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
          outChosen.map((t) => ({ amount: t.amount, date: t.date, note: t.description, category_id: rows.get(t.key)!.ref })),
        );
      if (inChosen.length)
        await insertMany(
          'income',
          inChosen.map((t) => ({ amount: t.amount, date: t.date, note: t.description, source_id: rows.get(t.key)!.ref })),
        );
      let balMsg = '';
      if (parsed?.closingBalance !== undefined && updateBal && balAcct) {
        const acct = accounts.find((a) => a.id === balAcct);
        if (acct) {
          await setAccounts(accounts.map((a) => (a.id === balAcct ? { ...a, balance: parsed.closingBalance!, updated: today() } : a)));
          balMsg = ` · ${acct.name} balance updated`;
        }
      }
      toast({ text: `Imported ${total} ${total === 1 ? 'entry' : 'entries'}${balMsg}` });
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
    <Sheet title="Import bank statement" onClose={busy ? () => {} : onClose}>
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,application/pdf,.csv,text/csv,text/comma-separated-values,application/vnd.ms-excel"
        className="visually-hidden"
        aria-label="Choose a statement file"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />

      {!parsed ? (
        <div className="form">
          <div className="import-hero">
            <p>
              Import a <strong>Lloyds or Halifax PDF statement</strong>, or a <strong>CSV</strong> export from Monzo, Starling, Revolut,
              Barclays, Nationwide, HSBC and most other UK banks. The file is read on this device – only the transactions you
              choose are saved.
            </p>
          </div>
          <button type="button" className="btn gradient wide" onClick={() => fileRef.current?.click()} disabled={reading}>
            <Icon name="download" size={18} /> {reading ? 'Reading statement…' : 'Choose statement (PDF or CSV)'}
          </button>
          {error && <p className="error-text small">{error}</p>}
          <details className="howto">
            <summary>How to get your statement</summary>
            <p className="muted small" style={{ margin: '8px 0 4px' }}><strong>Lloyds / Halifax (PDF)</strong></p>
            <ol>
              <li>In the Lloyds app or internet banking, open your current account and go to <strong>Statements</strong>.</li>
              <li>Pick a month and <strong>download/save it as a PDF</strong> (in the app: Share → Save to Files).</li>
              <li>Come back here, tap <strong>Choose statement</strong> and pick the PDF from Files.</li>
              <li>Check the list, untick anything you don't want, and tap <strong>Import</strong>.</li>
            </ol>
            <p className="muted small" style={{ margin: '8px 0 4px' }}><strong>CSV from other banks</strong></p>
            <ul className="muted small">
              <li><strong>Monzo:</strong> Account → Statements → Export → CSV.</li>
              <li><strong>Starling:</strong> Account → Statements → Download → CSV.</li>
              <li><strong>Revolut:</strong> Account → Statement → Excel/CSV.</li>
              <li><strong>Barclays, Nationwide, HSBC and others:</strong> in online banking, look for “Export” or “Download transactions” and choose CSV.</li>
            </ul>
            <p className="muted small">Scanned or password-protected PDFs can't be read.</p>
          </details>
        </div>
      ) : (
        <div className="form">
          <div className="import-summary">
            <div>
              <strong>{parsed.txns.length} transactions</strong>
              <span className="muted small">
                {parsed.format} · {first && last ? `${shortDate.format(fromISODate(first))} – ${shortDate.format(fromISODate(last))}` : ''}
                {parsed.skipped ? ` · ${parsed.skipped} row${parsed.skipped === 1 ? '' : 's'} skipped` : ''}
              </span>
            </div>
            <button type="button" className="link-btn" onClick={() => fileRef.current?.click()} disabled={busy}>
              Change file
            </button>
          </div>

          {parsed.statementTotals && (() => {
            const sum = (d: 'in' | 'out') => parsed.txns.filter((t) => t.direction === d).reduce((s, t) => s + t.amount, 0);
            const st = parsed.statementTotals;
            const okIn = st.in === null || Math.abs(sum('in') - st.in) < 0.01;
            const okOut = st.out === null || Math.abs(sum('out') - st.out) < 0.01;
            return okIn && okOut ? (
              <p className="totals-check ok">✓ Matches your statement's totals{st.in !== null ? ` · in ${money(st.in)}` : ''}{st.out !== null ? ` · out ${money(st.out)}` : ''}</p>
            ) : (
              <p className="totals-check warn">
                ⚠ Read {money(sum('in'))} in / {money(sum('out'))} out, but the statement says
                {st.in !== null ? ` ${money(st.in)} in` : ''}{st.out !== null ? ` / ${money(st.out)} out` : ''}. Some rows may be missing – check before importing.
              </p>
            );
          })()}

          <div className="segmented">
            <button type="button" className={view === 'out' ? 'on spend' : ''} onClick={() => setView('out')}>
              Spending {outChosen.length}/{lists.out.length}
            </button>
            <button type="button" className={view === 'in' ? 'on income' : ''} onClick={() => setView('in')}>
              Income {inChosen.length}/{lists.in.length}
            </button>
          </div>

          <div className="import-tools">
            <span className="muted small">Untick anything you don't want (e.g. transfers to your savings).</span>
            <span>
              <button type="button" className="link-btn" onClick={() => setAll(true)}>All</button>
              {' · '}
              <button type="button" className="link-btn" onClick={() => setAll(false)}>None</button>
            </span>
          </div>

          {list.length === 0 ? (
            <p className="empty">No {view === 'out' ? 'spending' : 'income'} in this file.</p>
          ) : (
            <ul className="import-list">
              {list.map((t) => {
                const r = rows.get(t.key)!;
                return (
                  <li key={t.key} className={`imp-row${r.include ? '' : ' off'}`}>
                    <label className="imp-check">
                      <input
                        type="checkbox"
                        checked={r.include}
                        onChange={(e) => setRow(t.key, { include: e.target.checked })}
                        aria-label={`Import ${t.description}`}
                      />
                    </label>
                    <div className="imp-main">
                      <div className="imp-top">
                        <span className="imp-desc" title={t.raw}>{t.description}</span>
                        <span className={`imp-amount ${t.direction === 'in' ? 'income-text' : ''}`}>
                          {t.direction === 'in' ? '+' : '−'}
                          {money(t.amount)}
                        </span>
                      </div>
                      <div className="imp-bottom">
                        <span className="muted small">
                          {ukDate(t.date)}
                          {t.type ? ` · ${t.type}` : ''}
                        </span>
                        {r.dup && (
                          <span className={`pill ${r.dup === 'exact' ? 'overdue' : 'soon'}`}>
                            {r.dup === 'exact' ? 'Already added' : 'Possible duplicate'}
                          </span>
                        )}
                        <select
                          className="imp-select"
                          value={r.ref ?? ''}
                          onChange={(e) => setRef(t, e.target.value || null)}
                          aria-label={view === 'out' ? 'Category' : 'Source'}
                        >
                          <option value="">{view === 'out' ? 'Uncategorised' : 'No source'}</option>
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
                Set
                <select value={balAcct} onChange={(e) => setBalAcct(e.target.value)} aria-label="Account to update">
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                balance to <strong>{money(parsed.closingBalance)}</strong>
              </label>
            )}
            <button type="button" className="btn primary wide" disabled={!total || busy} onClick={() => void runImport()}>
              {busy
                ? 'Importing…'
                : total
                  ? `Import ${outChosen.length ? `${outChosen.length} spending` : ''}${outChosen.length && inChosen.length ? ' + ' : ''}${inChosen.length ? `${inChosen.length} income` : ''}`
                  : 'Nothing selected'}
            </button>
            {total > 0 && (
              <p className="muted small center" style={{ margin: '6px 0 0' }}>
                {money(outChosen.reduce((s, t) => s + t.amount, 0))} out · {money(inChosen.reduce((s, t) => s + t.amount, 0))} in
              </p>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
