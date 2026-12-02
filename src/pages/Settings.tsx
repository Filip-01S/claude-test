import { useState } from 'react';
import { Icon, errorText, useToast } from '../components/ui';
import { exportAllCSV, saveFile, toCSV } from '../lib/csv';
import { useData } from '../lib/data';
import { today, ukDate } from '../lib/format';
import { supabase } from '../lib/supabase';

export type Theme = 'system' | 'light' | 'dark';

export function Settings({ email, theme, setTheme }: { email: string; theme: Theme; setTheme: (t: Theme) => void }) {
  const data = useData();
  const toast = useToast();

  async function exportAll() {
    await saveFile(`pocket-ledger-${today()}.csv`, exportAllCSV(data));
  }
  async function exportSpending() {
    const rows = [...data.expenses]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [ukDate(e.date), e.amount.toFixed(2), data.categoryById.get(e.category_id ?? '')?.name ?? '', e.note]);
    await saveFile(`spending-${today()}.csv`, toCSV(['Date', 'Amount (GBP)', 'Category', 'Note'], rows));
  }
  async function exportIncome() {
    const rows = [...data.income]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((i) => [ukDate(i.date), i.amount.toFixed(2), data.sourceById.get(i.source_id ?? '')?.name ?? '', i.note]);
    await saveFile(`income-${today()}.csv`, toCSV(['Date', 'Amount (GBP)', 'Source', 'Note'], rows));
  }

  return (
    <div className="page">
      <section className="card">
        <h3>Appearance</h3>
        <div className="segmented">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} type="button" className={theme === t ? 'on' : ''} onClick={() => setTheme(t)}>
              {t === 'system' ? 'Auto' : t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </section>

      <ListEditor kind="categories" />
      <ListEditor kind="income_sources" />

      <section className="card">
        <h3>Export</h3>
        <p className="muted small">CSV files open in Numbers, Excel or Google Sheets. Dates are DD/MM/YYYY.</p>
        <div className="stack">
          <button type="button" className="btn primary wide" onClick={() => void exportAll().catch((e) => toast({ text: errorText(e), error: true }))}>
            <Icon name="download" size={18} /> Export all data
          </button>
          <div className="row-2">
            <button type="button" className="btn" onClick={() => void exportSpending()}>
              Spending only
            </button>
            <button type="button" className="btn" onClick={() => void exportIncome()}>
              Income only
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Account</h3>
        <p className="muted small">Signed in as {email}</p>
        <button type="button" className="btn danger wide" onClick={() => void supabase.auth.signOut()}>
          <Icon name="logout" size={18} /> Log out
        </button>
      </section>
      <p className="muted small center">Pocket Ledger · your data is private to your account</p>
    </div>
  );
}

function ListEditor({ kind }: { kind: 'categories' | 'income_sources' }) {
  const data = useData();
  const toast = useToast();
  const items = kind === 'categories' ? data.categories : data.income_sources;
  const isCat = kind === 'categories';
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('');

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      const msg = errorText(e);
      toast({ text: msg.includes('duplicate') ? 'That name already exists' : msg, error: true });
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const sort_order = items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0;
    await run(() =>
      isCat
        ? data.insert('categories', { name, emoji: newEmoji.trim() || null, sort_order })
        : data.insert('income_sources', { name, sort_order }),
    );
    setNewName('');
    setNewEmoji('');
  }

  async function rename(id: string, current: string) {
    const name = prompt('Rename to:', current)?.trim();
    if (!name || name === current) return;
    await run(() => data.update(kind, id, { name }));
  }

  async function setEmoji(id: string, current: string | null) {
    const emoji = prompt('Emoji (leave blank for none):', current ?? '');
    if (emoji === null) return;
    await run(() => data.update('categories', id, { emoji: emoji.trim() || null }));
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
    await run(() =>
      Promise.all(
        reordered.map((it, i) => (it.sort_order === i ? null : data.update(kind, it.id, { sort_order: i }))).filter(Boolean),
      ),
    );
  }

  async function del(id: string, name: string) {
    const used = isCat
      ? data.expenses.filter((e) => e.category_id === id).length
      : data.income.filter((i) => i.source_id === id).length;
    const msg = used
      ? `Delete "${name}"? ${used} existing ${used === 1 ? 'entry' : 'entries'} will become ${isCat ? 'uncategorised' : 'unassigned'} (they won't be deleted).`
      : `Delete "${name}"?`;
    if (!confirm(msg)) return;
    await run(async () => {
      await data.remove(kind, id);
      if (used) await data.reload(); // refresh rows whose reference was cleared
    });
  }

  return (
    <section className="card">
      <h3>{isCat ? 'Spending categories' : 'Income sources'}</h3>
      <ul className="list edit-list">
        {items.map((it, i) => {
          const emoji = 'emoji' in it ? (it.emoji as string | null) : null;
          return (
          <li key={it.id} className="row">
            {isCat && (
              <button type="button" className="emoji-btn" onClick={() => void setEmoji(it.id, emoji)} aria-label="Change emoji">
                {emoji || '＋'}
              </button>
            )}
            <button type="button" className="row-main as-btn" onClick={() => void rename(it.id, it.name)}>
              {it.name}
            </button>
            <button type="button" className="icon-btn" onClick={() => void move(i, -1)} disabled={i === 0} aria-label="Move up">
              <Icon name="up" size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={() => void move(i, 1)} disabled={i === items.length - 1} aria-label="Move down">
              <Icon name="down" size={18} />
            </button>
            <button type="button" className="icon-btn danger-text" onClick={() => void del(it.id, it.name)} aria-label={`Delete ${it.name}`}>
              <Icon name="trash" size={18} />
            </button>
          </li>
          );
        })}
      </ul>
      <form className="add-row" onSubmit={add}>
        {isCat && (
          <input className="emoji-input" value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)} placeholder="🙂" aria-label="Emoji" maxLength={8} />
        )}
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={isCat ? 'New category' : 'New source'} maxLength={60} />
        <button className="btn primary" disabled={!newName.trim()}>
          Add
        </button>
      </form>
      <p className="muted small">Tap a name to rename it.</p>
    </section>
  );
}
