import { useState } from 'react';
import { Icon, errorText, useToast } from '../components/ui';
import { normaliseRules, ruleFor, type CategoryRule } from '../lib/bankImport';
import { useData } from '../lib/data';
import { useMeta } from '../lib/meta';
import { t, tp } from '../lib/i18n';

/** "Anything containing GREGGS → Eating out" – applied to imports, Siri logging and (on request) existing entries. */
export function RulesSettings() {
  const { categories, expenses, update } = useData();
  const [rules, setRules] = useMeta('category_rules', normaliseRules);
  const toast = useToast();
  const [match, setMatch] = useState('');
  const [cat, setCat] = useState(categories[0]?.id ?? '');
  const [busy, setBusy] = useState(false);

  const save = (next: CategoryRule[], msg: string) =>
    setRules(next).then(
      () => toast({ text: msg }),
      (e) => toast({ text: errorText(e), error: true }),
    );

  function add(e: React.FormEvent) {
    e.preventDefault();
    const m = match.trim();
    if (!m || !cat) return;
    void save([...rules.filter((r) => r.match.toLowerCase() !== m.toLowerCase()), { id: crypto.randomUUID(), match: m, categoryId: cat }], t("Rule added"));
    setMatch('');
  }

  const affected = expenses.filter((e) => e.note && (() => {
    const c = ruleFor(e.note!, rules, categories);
    return c && c !== e.category_id;
  })());

  async function applyExisting() {
    setBusy(true);
    try {
      for (const e of affected) await update('expenses', e.id, { category_id: ruleFor(e.note!, rules, categories) });
      toast({ text: tp(affected.length, 'Recategorised {n} entry', 'Recategorised {n} entries') });
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h3>{t("Categorisation rules")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t("If a description or note contains the text, it goes in that category. Rules beat the built-in guesses for imports and Siri.")}
      </p>
      {rules.length > 0 && (
        <ul className="list edit-list">
          {rules.map((r) => {
            const c = categories.find((x) => x.id === r.categoryId);
            return (
              <li key={r.id} className="row">
                <span className="row-main">
                  <span className="row-title">“{r.match}”</span>
                  <span className="row-sub">→ {c ? `${c.emoji ?? ''} ${c.name}` : t("deleted category")}</span>
                </span>
                <button type="button" className="icon-btn danger-text" aria-label={t("Delete rule {0}", [r.match])} onClick={() => void save(rules.filter((x) => x.id !== r.id), t("Rule removed"))}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form className="rule-add" onSubmit={add}>
        <input value={match} onChange={(e) => setMatch(e.target.value)} placeholder={t("Contains… e.g. GREGGS")} aria-label={t("Rule text")} maxLength={60} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t("Rule category")}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji ? `${c.emoji} ` : ''}
              {c.name}
            </option>
          ))}
        </select>
        <button className="btn primary" disabled={!match.trim()}>
          {t("Add")}
        </button>
      </form>
      {affected.length > 0 && (
        <button type="button" className="btn soft wide" style={{ marginTop: 10 }} disabled={busy} onClick={() => void applyExisting()}>
          {busy ? t("Updating…") : tp(affected.length, 'Apply to {n} existing entry', 'Apply to {n} existing entries')}
        </button>
      )}
    </section>
  );
}
