import { useState } from 'react';
import { ACCOUNT_TYPES, netWorth, normaliseAccounts, type Account, type AccountType } from '../lib/features';
import { money, parseAmount, today, ukDate } from '../lib/format';
import { useMeta } from '../lib/meta';
import { Icon, Sheet, errorText, useToast } from './ui';

export function useAccounts() {
  return useMeta('accounts', normaliseAccounts);
}

export function NetWorthCard() {
  const [accounts] = useAccounts();
  const [open, setOpen] = useState(false);
  return (
    <>
      {accounts.length === 0 ? (
        <button type="button" className="card payday setup" onClick={() => setOpen(true)}>
          <span className="payday-icon" aria-hidden="true">🏦</span>
          <span className="row-main">
            <span className="row-title">Track your net worth</span>
            <span className="row-sub">Add your accounts – statement imports keep balances up to date</span>
          </span>
        </button>
      ) : (
        <section className="card networth">
          <div className="card-head">
            <h3>Net worth</h3>
            <button type="button" className="link-btn" onClick={() => setOpen(true)}>
              Edit
            </button>
          </div>
          <span className={`networth-total ${netWorth(accounts) < 0 ? 'spend-text' : ''}`}>{money(netWorth(accounts))}</span>
          <ul className="list">
            {accounts.map((a) => {
              const t = ACCOUNT_TYPES[a.type];
              return (
                <li key={a.id} className="row">
                  <span className="row-icon sm">{t.icon}</span>
                  <span className="row-main">
                    <span className="row-title">{a.name}</span>
                    <span className="row-sub">
                      {t.label}
                      {a.updated ? ` · updated ${ukDate(a.updated)}` : ''}
                    </span>
                  </span>
                  <span className={`row-amount ${t.owed ? 'spend-text' : ''}`}>{t.owed ? `−${money(Math.abs(a.balance))}` : money(a.balance)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {open && <AccountsSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function AccountsSheet({ onClose }: { onClose: () => void }) {
  const [accounts, setAccounts] = useAccounts();
  const toast = useToast();
  const [rows, setRows] = useState<(Account & { input: string })[]>(() => accounts.map((a) => ({ ...a, input: a.balance.toFixed(2) })));
  const [busy, setBusy] = useState(false);

  const add = () =>
    setRows((r) => [...r, { id: crypto.randomUUID(), name: r.length ? 'Savings' : 'Current account', type: r.length ? 'savings' : 'current', balance: 0, updated: today(), input: '' }]);
  const patch = (id: string, p: Partial<Account & { input: string }>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function save() {
    setBusy(true);
    try {
      const next: Account[] = rows
        .filter((r) => r.name.trim())
        .map((r) => {
          const v = r.input.trim() ? parseAmount(r.input) : 0;
          const balance = Number.isFinite(v) ? v : 0;
          const old = accounts.find((a) => a.id === r.id);
          return { id: r.id, name: r.name.trim(), type: r.type, balance, updated: !old || old.balance !== balance ? today() : old.updated };
        });
      await setAccounts(next);
      toast({ text: 'Accounts saved' });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  return (
    <Sheet title="Your accounts" onClose={onClose}>
      <div className="form">
        <p className="muted small" style={{ margin: 0 }}>
          Add each account and its current balance. For credit cards and loans, enter what you owe. Importing a statement can update
          a balance for you.
        </p>
        {rows.map((r) => (
          <div key={r.id} className="account-edit">
            <div className="row-2">
              <input value={r.name} onChange={(e) => patch(r.id, { name: e.target.value })} aria-label="Account name" placeholder="Name" maxLength={60} />
              <select value={r.type} onChange={(e) => patch(r.id, { type: e.target.value as AccountType })} aria-label="Account type">
                {Object.entries(ACCOUNT_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.icon} {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="account-bal">
              <label className="target-input wide">
                <span>£</span>
                <input inputMode="decimal" value={r.input} onChange={(e) => patch(r.id, { input: e.target.value })} aria-label={`${r.name || 'Account'} balance`} placeholder="0.00" />
              </label>
              <button type="button" className="icon-btn danger-text" aria-label={`Remove ${r.name}`} onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}>
                <Icon name="trash" size={18} />
              </button>
            </div>
          </div>
        ))}
        <button type="button" className="btn ghost wide" onClick={add}>
          <Icon name="plus" size={18} /> Add account
        </button>
        <button type="button" className="btn primary wide" disabled={busy} onClick={() => void save()}>
          Save
        </button>
      </div>
    </Sheet>
  );
}
