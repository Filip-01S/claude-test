import { useState } from 'react';
import { ImportSheet } from '../components/ImportSheet';
import { LockSettings, PaydaySettings, ShortcutSettings } from './SettingsExtras';
import { RulesSettings } from './RulesSettings';
import { Icon, Sheet, errorText, useToast } from '../components/ui';
import { exportAllCSV, saveFile, toCSV } from '../lib/csv';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import { today, ukDate } from '../lib/format';
import { supabase } from '../lib/supabase';
import { TwoFactorSettings, useMfa } from '../components/TwoFactor';
import { ContactCard } from '../components/Contact';
import { ShareQuid } from './Install';
import { useProfile } from '../lib/profile';

export type Theme = 'system' | 'light' | 'dark';

export function Settings({ email, theme, setTheme, onPrivacy, onTerms }: { email: string; theme: Theme; setTheme: (t: Theme) => void; onPrivacy: () => void; onTerms: () => void }) {
  const data = useData();
  const months = useMonths();
  const toast = useToast();
  const [confirmClear, setConfirmClear] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const mfa = useMfa();
  const { legacy, profile } = useProfile();
  // Account deletion arrives with migration 004 (which also adds terms_version).
  const canDeleteAccount = !legacy && profile?.terms_version !== undefined;

  async function exportAll() {
    await saveFile(`quid-${today()}.csv`, exportAllCSV({ ...data, incomeMonth: months.incomeMonth, expenseMonth: months.expenseMonth }));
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

  const counts = {
    entries: data.expenses.length + data.income.length,
    bills: data.bills.length,
    goals: data.savings_goals.length,
  };

  return (
    <div className="page">
      <div className="settings-list">
        <section className="card appearance-row">
          <h3>Appearance</h3>
          <div className="segmented small">
            {(['system', 'light', 'dark'] as Theme[]).map((t) => (
              <button key={t} type="button" className={theme === t ? 'on' : ''} onClick={() => setTheme(t)}>
                {t === 'system' ? 'Auto' : t === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
        </section>

        <SettingsGroup id="pay" icon="income" title="Pay & months" sub="Paydays, when your months start">
          <PaydaySettings />
          <MonthSettings />
        </SettingsGroup>

        <SettingsGroup id="lists" icon="spend" title="Categories & sources" sub="Spending categories, auto-sorting rules, income sources">
          <ListEditor kind="categories" />
          <RulesSettings />
          <ListEditor kind="income_sources" />
        </SettingsGroup>

        <SettingsGroup id="data" icon="download" title="Import & export" sub="Bank statements in, CSV files out">
          <section className="card">
            <h3>Import a bank statement</h3>
            <p className="muted small" style={{ marginTop: -4 }}>
              Lloyds or Halifax PDF, or a CSV from Monzo, Starling, Revolut and most UK banks. You check everything first; duplicates are skipped.
            </p>
            <button type="button" className="btn soft wide" onClick={() => setImporting(true)}>
              Choose a statement
            </button>
          </section>
          <section className="card">
            <h3>Export</h3>
            <div className="stack">
              <button type="button" className="btn primary wide" onClick={() => void exportAll().catch((e) => toast({ text: errorText(e), error: true }))}>
                <Icon name="download" size={18} /> Export all data (CSV)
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
        </SettingsGroup>

        <SettingsGroup id="reminders" icon="bills" title="Reminders & Siri" sub="Daily nudge in your calendar, log by voice">
          <ReminderCard />
          <ShortcutSettings />
        </SettingsGroup>

        <SettingsGroup id="security" icon="lock" title="Security" sub={mfa.enrolled ? 'Two-factor on · Face ID lock' : 'Face ID lock, two-factor sign-in'}>
          <LockSettings email={email} />
          <TwoFactorSettings mfa={mfa} />
        </SettingsGroup>

        <SettingsGroup id="help" icon="bulb" title="Help & privacy" sub="Contact us, share Quid, privacy and terms">
          <ContactCard />
          <ShareQuid />
          <section className="card">
            <div className="row-2">
              <button type="button" className="btn ghost" onClick={onPrivacy}>Privacy notice</button>
              <button type="button" className="btn ghost" onClick={onTerms}>Terms of use</button>
            </div>
          </section>
        </SettingsGroup>

        <SettingsGroup id="account" icon="settings" title="Account" sub={email}>
          <section className="card">
            <button type="button" className="btn ghost wide" onClick={() => void supabase.auth.signOut()}>
              <Icon name="logout" size={18} /> Log out
            </button>
          </section>
          <section className="card danger-zone">
            <h3>Delete all data</h3>
            <p className="muted small" style={{ marginTop: -4 }}>Removes every entry, bill and goal and resets your lists. Your login stays.</p>
            <button type="button" className="btn danger wide" onClick={() => setConfirmClear(true)}>
              <Icon name="trash" size={18} /> Delete all my data
            </button>
            {canDeleteAccount && (
              <>
                <h3 style={{ marginTop: 18 }}>Delete my account</h3>
                <p className="muted small" style={{ marginTop: -4 }}>Closes your account for good, with everything in it.</p>
                <button type="button" className="btn danger wide" onClick={() => setDeleting(true)}>
                  <Icon name="trash" size={18} /> Delete my account
                </button>
              </>
            )}
          </section>
        </SettingsGroup>
      </div>
      <p className="muted small center">
        Quid · no cookies or tracking ·{' '}
        <button type="button" className="link-btn small" onClick={onPrivacy}>
          Privacy
        </button>{' '}
        ·{' '}
        <button type="button" className="link-btn small" onClick={onTerms}>
          Terms
        </button>
      </p>

      {importing && <ImportSheet onClose={() => setImporting(false)} />}
      {deleting && (
        <DeleteAccountSheet
          email={email}
          onExport={() => void exportAll().catch((e) => toast({ text: errorText(e), error: true }))}
          onClose={() => setDeleting(false)}
        />
      )}
      {confirmClear && (
        <ClearAllSheet
          counts={counts}
          onExport={() => void exportAll().catch((e) => toast({ text: errorText(e), error: true }))}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}

/** A collapsible group of settings. Opens itself if something asked for it (e.g. "Set up payday" on Home). */
export const OPEN_SETTING_KEY = 'open-setting';
function SettingsGroup({ id, icon, title, sub, children }: { id: string; icon: string; title: string; sub: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => {
    try {
      if (sessionStorage.getItem(OPEN_SETTING_KEY) === id) {
        sessionStorage.removeItem(OPEN_SETTING_KEY);
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  });
  return (
    <section className={`card sgroup${open ? ' open' : ''}`} id={`settings-${id}`}>
      <button type="button" className="sgroup-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="sgroup-icon" aria-hidden="true"><Icon name={icon} size={19} /></span>
        <span className="row-main">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <span className="sgroup-chev" aria-hidden="true"><Icon name="right" size={18} /></span>
      </button>
      {open && <div className="sgroup-body">{children}</div>}
    </section>
  );
}

function DeleteAccountSheet({ email, onExport, onClose }: { email: string; onExport: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const armed = typed.trim().toLowerCase() === email.toLowerCase();

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!armed) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.rpc('delete_my_account', { confirm_email: typed.trim() });
    if (error) {
      setErr(errorText(error));
      setBusy(false);
      return;
    }
    // The account no longer exists – clear this device too.
    for (const k of ['pending-entries', 'lock-credential', 'backup-month', 'savings-view', 'reminder-time']) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
    await supabase.auth.signOut({ scope: 'local' });
  }

  return (
    <Sheet title="Delete your account?" onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={run}>
        <div className="warn-box">
          <Icon name="alert" size={20} />
          <div>
            This permanently deletes your sign-in and <strong>everything</strong> in Quid – entries, bills, goals, settings and
            messages. It can't be undone, and you'd need to request a new account to come back.
          </div>
        </div>
        <button type="button" className="btn ghost wide" onClick={onExport} disabled={busy}>
          <Icon name="download" size={18} /> Export a copy first
        </button>
        <label>
          Type your email address to confirm
          <input
            type="email"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={email}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Type your email address to confirm"
          />
        </label>
        {err && <p className="error-text small">{err}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn danger solid" disabled={!armed || busy}>
            {busy ? 'Deleting…' : 'Delete for good'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function ClearAllSheet({
  counts,
  onExport,
  onClose,
}: {
  counts: { entries: number; bills: number; goals: number };
  onExport: () => void;
  onClose: () => void;
}) {
  const { clearAll } = useData();
  const toast = useToast();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const armed = typed.trim().toUpperCase() === 'DELETE';

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!armed) return;
    setBusy(true);
    try {
      await clearAll();
      toast({ text: 'All data deleted' });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  return (
    <Sheet title="Delete all data?" onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={run}>
        <div className="warn-box">
          <Icon name="alert" size={20} />
          <div>
            This permanently deletes <strong>{counts.entries}</strong> {counts.entries === 1 ? 'entry' : 'entries'},{' '}
            <strong>{counts.bills}</strong> {counts.bills === 1 ? 'bill' : 'bills'} and <strong>{counts.goals}</strong>{' '}
            {counts.goals === 1 ? 'goal' : 'goals'}. It can't be undone.
          </div>
        </div>
        <button type="button" className="btn ghost wide" onClick={onExport} disabled={busy}>
          <Icon name="download" size={18} /> Export a backup first
        </button>
        <label>
          Type DELETE to confirm
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Type DELETE to confirm"
          />
        </label>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn danger solid" disabled={!armed || busy}>
            {busy ? 'Deleting…' : 'Delete everything'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function ReminderCard() {
  const [time, setTime] = useState(() => {
    try {
      return localStorage.getItem('reminder-time') || '2000';
    } catch {
      return '2000';
    }
  });
  const times = Array.from({ length: 36 }, (_, i) => {
    const h = 6 + Math.floor(i / 2);
    return `${String(h).padStart(2, '0')}${i % 2 ? '30' : '00'}`;
  });
  const label = (t: string) => `${t.slice(0, 2)}:${t.slice(2)}`;
  const href = `${import.meta.env.BASE_URL}reminders/daily-${time}.ics`;

  return (
    <section className="card">
      <h3>Daily reminder</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        Adds a repeating event to your iPhone Calendar that alerts you every day to log your spending. No account or app
        permissions needed – you can delete it from Calendar any time.
      </p>
      <div className="row-2">
        <select
          aria-label="Reminder time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value);
            try {
              localStorage.setItem('reminder-time', e.target.value);
            } catch {
              /* ignore */
            }
          }}
        >
          {times.map((t) => (
            <option key={t} value={t}>
              Every day at {label(t)}
            </option>
          ))}
        </select>
        <a className="btn primary" href={href} target="_blank" rel="noopener">
          Add to Calendar
        </a>
      </div>
      <details className="howto" style={{ marginTop: 12 }}>
        <summary>How it works on iPhone</summary>
        <ol>
          <li>Tap <strong>Add to Calendar</strong>; Safari shows the event – tap <strong>Add All</strong> (or Add to Calendar).</li>
          <li>Make sure Calendar notifications are on: Settings → Notifications → Calendar.</li>
          <li>To change the time, delete the event in Calendar and add a new one.</li>
        </ol>
      </details>
    </section>
  );
}

function MonthSettings() {
  const { prefs, setPrefs } = useMonths();
  const toast = useToast();
  const save = (p: typeof prefs) =>
    void setPrefs(p).then(
      () => toast({ text: 'Saved' }),
      (e) => toast({ text: errorText(e), error: true }),
    );
  const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

  return (
    <section className="card">
      <h3>Months &amp; pay day</h3>
      <div className="setting-row">
        <div className="text">
          <strong>Pay counts towards next month</strong>
          <span className="muted small">
            {prefs.rollDay > 1
              ? `Income on or after the ${ord(prefs.rollDay)} counts for the following month – e.g. paid 30 Nov → December.`
              : 'Off – income counts in the month it arrives.'}
          </span>
        </div>
        <select
          aria-label="Day income rolls into next month"
          value={prefs.rollDay}
          onChange={(e) => save({ ...prefs, rollDay: Number(e.target.value) })}
        >
          <option value={0}>Off</option>
          {Array.from({ length: 18 }, (_, i) => i + 14).map((d) => (
            <option key={d} value={d}>
              From the {ord(d)}
            </option>
          ))}
        </select>
      </div>
      {prefs.rollDay > 1 && (
        <div className="setting-row">
          <div className="text">
            <strong>Same for spending</strong>
            <span className="muted small">Run each month from pay day to pay day, so spending after pay day counts for the next month too.</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.rollSpending}
            aria-label="Same for spending"
            className={`switch${prefs.rollSpending ? ' on' : ''}`}
            onClick={() => save({ ...prefs, rollSpending: !prefs.rollSpending })}
          />
        </div>
      )}
      <div className="setting-row">
        <div className="text">
          <strong>Carry leftover into next month</strong>
          <span className="muted small">Money left (or overspent) at the end of a month rolls into the next month's total.</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.carryOver}
          aria-label="Carry leftover into next month"
          className={`switch${prefs.carryOver ? ' on' : ''}`}
          onClick={() => save({ ...prefs, carryOver: !prefs.carryOver })}
        />
      </div>
    </section>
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
