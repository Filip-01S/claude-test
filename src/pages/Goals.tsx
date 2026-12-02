import { NetWorthCard } from '../components/NetWorth';
import { useState } from 'react';
import { Empty, Icon, Progress, Sheet, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { fromISODate, money, parseAmount, today, ukDate } from '../lib/format';
import type { SavingsGoal } from '../lib/types';

function monthsBetween(fromIso: string, toIso: string) {
  const a = fromISODate(fromIso);
  const b = fromISODate(toIso);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + (b.getDate() >= a.getDate() ? 0 : -1);
}

export function Goals({ embedded = false }: { embedded?: boolean } = {}) {
  const { savings_goals } = useData();
  const [editing, setEditing] = useState<SavingsGoal | 'new' | null>(null);
  const [topUp, setTopUp] = useState<SavingsGoal | null>(null);
  const totalSaved = savings_goals.reduce((s, g) => s + g.saved_amount, 0);
  const totalTarget = savings_goals.reduce((s, g) => s + g.target_amount, 0);

  return (
    <div className={embedded ? 'embedded-stack' : 'page'}>
      <NetWorthCard />
      {savings_goals.length > 0 && (
        <section className="hero">
          <span className="label">Saved across all goals</span>
          <span className="hero-amount">{money(totalSaved)}</span>
          <span className="hero-sub">of {money(totalTarget)} target</span>
          <div className="hero-bar">
            <div className="track">
              <div className="fill" style={{ width: `${Math.min(100, totalTarget ? (totalSaved / totalTarget) * 100 : 0)}%` }} />
            </div>
          </div>
        </section>
      )}

      <button type="button" className="btn soft wide" onClick={() => setEditing('new')}>
        <Icon name="plus" size={18} /> New goal
      </button>

      {savings_goals.length === 0 && (
        <section className="card">
          <Empty icon="🎯">No goals yet. A car fund or a holiday is a good place to start.</Empty>
        </section>
      )}

      <div className="goals-grid">
        {savings_goals.map((g) => {
          const left = Math.max(0, g.target_amount - g.saved_amount);
          const pct = Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100));
          const months = g.target_date ? monthsBetween(today(), g.target_date) : null;
          const perMonth = months !== null && months > 0 && left > 0 ? left / months : null;
          return (
            <section key={g.id} className="card goal">
              <button type="button" className="goal-head as-btn" onClick={() => setEditing(g)}>
                <h3>{g.name}</h3>
                <span className={`goal-pct${left <= 0 ? ' done' : ''}`}>{pct}%</span>
              </button>
              <span className="goal-amount">
                {money(g.saved_amount)} <span className="muted small" style={{ fontWeight: 550, letterSpacing: 0 }}>of {money(g.target_amount)}</span>
              </span>
              <Progress value={g.saved_amount} max={g.target_amount} />
              <div className="goal-meta">
                {left > 0 ? (
                  <span>
                    {money(left)} to go
                    {perMonth ? ` · ${money(perMonth)}/month` : months !== null && months <= 0 ? ' · date passed' : ''}
                  </span>
                ) : (
                  <span className="ok-text">Goal reached</span>
                )}
                {g.target_date && <span>by {ukDate(g.target_date)}</span>}
              </div>
              <div className="goal-actions">
                <button type="button" className="btn small soft" onClick={() => setTopUp(g)}>
                  + Add money
                </button>
                <button type="button" className="btn small ghost" onClick={() => setEditing(g)}>
                  Edit
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {editing && <GoalSheet goal={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {topUp && <TopUpSheet goal={topUp} onClose={() => setTopUp(null)} />}
    </div>
  );
}

function TopUpSheet({ goal, onClose }: { goal: SavingsGoal; onClose: () => void }) {
  const { update } = useData();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [withdraw, setWithdraw] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = parseAmount(amount);
    if (!(v > 0)) return;
    const saved = Math.max(0, Math.round((goal.saved_amount + (withdraw ? -v : v)) * 100) / 100);
    try {
      await update('savings_goals', goal.id, { saved_amount: saved });
      toast({ text: `${goal.name}: ${money(saved)}` });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
  }

  return (
    <Sheet title={goal.name} onClose={onClose}>
      <form className="entry" onSubmit={save}>
        <div className="segmented">
          <button type="button" className={!withdraw ? 'on income' : ''} onClick={() => setWithdraw(false)}>
            Add
          </button>
          <button type="button" className={withdraw ? 'on spend' : ''} onClick={() => setWithdraw(true)}>
            Take out
          </button>
        </div>
        <label className="amount-field">
          <span className="currency">£</span>
          <input autoFocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" />
        </label>
        <div className="chips">
          {[10, 25, 50, 100].map((n) => (
            <button key={n} type="button" className="chip" onClick={() => setAmount(String(n))}>
              £{n}
            </button>
          ))}
        </div>
        <button className="btn primary wide">{withdraw ? 'Take out' : 'Add to goal'}</button>
      </form>
    </Sheet>
  );
}

function GoalSheet({ goal, onClose }: { goal: SavingsGoal | null; onClose: () => void }) {
  const { insert, update, remove } = useData();
  const toast = useToast();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? goal.target_amount.toFixed(2) : '');
  const [saved, setSaved] = useState(goal ? goal.saved_amount.toFixed(2) : '0');
  const [date, setDate] = useState(goal?.target_date ?? '');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = parseAmount(target);
    const s = parseAmount(saved || '0');
    if (!name.trim() || !(t > 0) || !(s >= 0)) return toast({ text: 'Enter a name, target and amount saved', error: true });
    setBusy(true);
    const row = { name: name.trim(), target_amount: t, saved_amount: s, target_date: date || null };
    try {
      if (goal) await update('savings_goals', goal.id, row);
      else await insert('savings_goals', row);
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  async function del() {
    if (!goal || !confirm(`Delete "${goal.name}"?`)) return;
    try {
      await remove('savings_goals', goal.id);
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
  }

  return (
    <Sheet title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Car fund" required maxLength={80} />
        </label>
        <div className="row-2">
          <label>
            Target (£)
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0.00" required />
          </label>
          <label>
            Saved so far (£)
            <input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0.00" />
          </label>
        </div>
        <label>
          Target date (optional)
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="actions">
          {goal && (
            <button type="button" className="btn danger" onClick={del} disabled={busy}>
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}
