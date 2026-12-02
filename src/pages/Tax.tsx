import { useState } from 'react';
import { Empty, Icon, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { normaliseTax, taxYear, type TaxPot } from '../lib/features';
import { money, parseAmount, today, ukDate } from '../lib/format';
import { useMeta } from '../lib/meta';
import { t, tx } from '../lib/i18n';

/** Limited-company tax pot: how much of this tax year's company income to keep aside, and how much you have. */
export function Tax() {
  const [tax, setTax] = useMeta('tax_pot', normaliseTax);
  const { income, sourceById } = useData();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [editing, setEditing] = useState(false);

  const save = async (tt: TaxPot, msg = t("Saved")) => {
    try {
      await setTax(tt);
      toast({ text: msg });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  };

  if (!tax.enabled || editing) return <TaxSetup tax={tax} onSave={(tt) => void save({ ...tt, enabled: true }, t("Tax pot set up")).then(() => setEditing(false))} onCancel={tax.enabled ? () => setEditing(false) : undefined} />;

  const ty = taxYear(today());
  const companyIncome = income.filter((i) => i.source_id && tax.sourceIds.includes(i.source_id) && i.date >= ty.start && i.date <= ty.end);
  const total = companyIncome.reduce((s, i) => s + i.amount, 0);
  const shouldHave = (total * tax.pct) / 100;
  const moves = tax.setAside.filter((m) => m.date >= ty.start && m.date <= ty.end);
  const have = moves.reduce((s, m) => s + m.amount, 0);
  const owe = Math.max(0, shouldHave - have);
  const bySource = new Map<string, number>();
  for (const i of companyIncome) bySource.set(i.source_id!, (bySource.get(i.source_id!) ?? 0) + i.amount);

  async function addMove(e: React.FormEvent) {
    e.preventDefault();
    const v = parseAmount(amount);
    if (!(v > 0)) return;
    await save({ ...tax, setAside: [...tax.setAside, { id: crypto.randomUUID(), date: today(), amount: v }] }, t("Added {0} to your tax pot", [money(v)]));
    setAmount('');
  }

  return (
    <>
      <section className="hero">
        <span className="label">{tx("Tax pot · {0} tax year", [ty.label])}</span>
        <span className="hero-amount">{money(have)}</span>
        <span className="hero-sub">
          {tx("set aside of {0} ({1}% of {2} company income)", [money(shouldHave), tax.pct, money(total)])}
        </span>
        <div className="hero-bar">
          <div className="track">
            <div className="fill" style={{ width: `${shouldHave > 0 ? Math.min(100, (have / shouldHave) * 100) : 100}%` }} />
          </div>
          <div className="caption">
            <span>{owe > 0 ? t("{0} still to set aside", [money(owe)]) : t("All caught up ✓")}</span>
            <span>{t("6 Apr – 5 Apr")}</span>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>{t("Move money to your tax pot")}</h3>
        <p className="muted small" style={{ marginTop: -4 }}>{t("Record money you've moved into a separate savings account for tax.")}</p>
        <form className="add-row" onSubmit={addMove}>
          <input inputMode="decimal" placeholder={owe > 0 ? owe.toFixed(2) : '0.00'} aria-label={t("Amount moved to tax pot")} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button className="btn primary" disabled={!amount.trim()}>
            {t("Add")}
          </button>
        </form>
        {owe > 0 && (
          <button type="button" className="link-btn" onClick={() => setAmount(owe.toFixed(2))}>
            {tx("Use {0} (what's outstanding)", [money(owe)])}
          </button>
        )}
        {moves.length > 0 && (
          <ul className="list" style={{ marginTop: 8 }}>
            {[...moves].reverse().map((m) => (
              <li key={m.id} className="row">
                <span className="row-main">
                  <span className="row-title">{money(m.amount)}</span>
                  <span className="row-sub">{ukDate(m.date)}</span>
                </span>
                <button type="button" className="icon-btn danger-text" aria-label={t("Remove")} onClick={() => void save({ ...tax, setAside: tax.setAside.filter((x) => x.id !== m.id) }, t("Removed"))}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>{t("Company income this tax year")}</h3>
          <button type="button" className="link-btn" onClick={() => setEditing(true)}>
            {t("Settings")}
          </button>
        </div>
        {bySource.size ? (
          <ul className="list">
            {[...bySource].map(([id, v]) => (
              <li key={id} className="row">
                <span className="row-main">
                  <span className="row-title">{sourceById.get(id)?.name ?? t("Source")}</span>
                  <span className="row-sub">{tx("set aside {0}", [money((v * tax.pct) / 100)])}</span>
                </span>
                <span className="row-amount income-text">{money(v)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="🏢">{tx("No income from {0} since 6 April yet.", [tax.sourceIds.map((id) => sourceById.get(id)?.name).filter(Boolean).join(' or ') || t("your company sources")])}</Empty>
        )}
      </section>
      <p className="muted small disclaimer">
        {t("A savings guide, not tax advice. What you actually owe depends on salary, dividends, allowances and your company's accounts – check with your accountant or gov.uk.")}
      </p>
    </>
  );
}

function TaxSetup({ tax, onSave, onCancel }: { tax: TaxPot; onSave: (tt: TaxPot) => void; onCancel?: () => void }) {
  const { income_sources } = useData();
  const [pct, setPct] = useState(tax.pct);
  const [ids, setIds] = useState<string[]>(tax.sourceIds.length ? tax.sourceIds : income_sources.filter((s) => /ltd|limited|company|dividend|director/i.test(s.name)).map((s) => s.id));
  return (
    <section className="card">
      <h3>{t("Tax pot for your limited company")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t("Keep a share of company income aside so tax bills (Self Assessment on dividends, or anything else you owe) are never a surprise. Pick which income counts and what percentage to keep.")}
      </p>
      <div className="form">
        <label>
          {t("Company income sources")}
          <div className="check-list">
            {income_sources.map((s) => (
              <label key={s.id} className="check">
                <input type="checkbox" checked={ids.includes(s.id)} onChange={(e) => setIds(e.target.checked ? [...ids, s.id] : ids.filter((x) => x !== s.id))} />
                {s.name}
              </label>
            ))}
          </div>
        </label>
        <label>
          {t("Set aside")}
          <select value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label={t("Percentage to set aside")}>
            {[5, 7.5, 10, 15, 20, 25, 30, 35, 40].map((p) => (
              <option key={p} value={p}>
                {tx("{0}% of company income", [p])}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          {onCancel && (
            <button type="button" className="btn ghost" onClick={onCancel}>
              {t("Cancel")}
            </button>
          )}
          <button type="button" className="btn primary" disabled={!ids.length} onClick={() => onSave({ ...tax, pct, sourceIds: ids })}>
            {onCancel ? t("Save") : t("Start tax pot")}
          </button>
        </div>
      </div>
    </section>
  );
}
