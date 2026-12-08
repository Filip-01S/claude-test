import { cautiousIncome, normaliseVariableIncome } from '../lib/variableIncome';
import { NewsletterCard } from '../components/Newsletter';
import { ChangePasswordCard } from '../components/Password';
import { AccountantPack } from '../components/AccountantPack';
import { GiftCard, ReferralCard } from '../components/Growth';
import { removeAllReceipts } from '../lib/receipts';
import { AccentPicker } from '../components/AccentPicker';
import { useState } from 'react';
import { ImportSheet } from '../components/ImportSheet';
import { PremiumCard, usePremium, LockBadge } from '../lib/premium';
import { NotificationSettings } from '../components/NotificationSettings';
import { EncryptionSettings } from '../components/Encryption';
import { unlockName } from '../lib/unlockName';
import { LockSettings, PaydaySettings, ShortcutSettings } from './SettingsExtras';
import { RulesSettings } from './RulesSettings';
import { Icon, Sheet, errorText, useToast } from '../components/ui';
import { exportAllCSV, saveFile, toCSV } from '../lib/csv';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import { currentMonth, money, shiftMonth, today, ukDate } from '../lib/format';
import { useMeta } from '../lib/meta';
import { supabase } from '../lib/supabase';
import { TwoFactorSettings, useMfa } from '../components/TwoFactor';
import { ContactCard } from '../components/Contact';
import { ShareKasa } from './Install';
import { LanguagePicker } from '../components/LanguagePicker';
import { useProfile } from '../lib/profile';
import { PlnSetting } from '../components/PlnSetting';
import { lang, t, tx, tp } from '../lib/i18n';

export type Theme = 'system' | 'light' | 'dark';

export function Settings({ email, theme, setTheme, onPrivacy, onTerms }: { email: string; theme: Theme; setTheme: (tt: Theme) => void; onPrivacy: () => void; onTerms: () => void }) {
  const data = useData();
  const months = useMonths();
  const toast = useToast();
  const [confirmClear, setConfirmClear] = useState(false);
  const [importing, setImporting] = useState(false);
  const { locked, enabled, openUpgrade } = usePremium();
  const [deleting, setDeleting] = useState(false);
  const mfa = useMfa();
  const { legacy, profile } = useProfile();
  const canDeleteAccount = !legacy && profile?.terms_version !== undefined;

  async function exportAll() {
    await saveFile(`kasa-${today()}.csv`, exportAllCSV({ ...data, incomeMonth: months.incomeMonth, expenseMonth: months.expenseMonth }));
  }
  async function exportSpending() {
    const rows = [...data.expenses]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [ukDate(e.date), e.amount.toFixed(2), data.categoryById.get(e.category_id ?? '')?.name ?? '', e.note]);
    await saveFile(`spending-${today()}.csv`, toCSV([t("Date"), t("Amount (GBP)"), t("Category"), t("Note")], rows));
  }
  async function exportIncome() {
    const rows = [...data.income]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((i) => [ukDate(i.date), i.amount.toFixed(2), data.sourceById.get(i.source_id ?? '')?.name ?? '', i.note]);
    await saveFile(`income-${today()}.csv`, toCSV([t("Date"), t("Amount (GBP)"), t("Source"), t("Note")], rows));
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
          <h3>{t("Appearance")}</h3>
          <div className="segmented small">
            {(['system', 'light', 'dark'] as Theme[]).map((tt) => (
              <button key={tt} type="button" className={theme === tt ? 'on' : ''} onClick={() => setTheme(tt)}>
                {tt === 'system' ? t("Auto") : tt === 'light' ? t("Light") : t("Dark")}
              </button>
            ))}
          </div>
          <AccentPicker />
        </section>
        <section className="card appearance-row lang-row">
          <h3>{t("Language")}</h3>
          <LanguagePicker />
          <PlnSetting />
        </section>

        <PremiumCard />
        <ReferralCard />
        <GiftCard />

        <SettingsGroup id="pay" icon="income" title={t("Pay & months")} sub={t("Paydays, when your months start")}>
          <PaydaySettings />
          <MonthSettings />
        </SettingsGroup>

        <SettingsGroup id="lists" icon="spend" title={t("Categories & sources")} sub={t("Spending categories, auto-sorting rules, income sources")}>
          <ListEditor kind="categories" />
          <RulesSettings />
          <ListEditor kind="income_sources" />
        </SettingsGroup>

        <SettingsGroup id="data" icon="download" title={t("Import & export")} sub={t("Bank statements in, CSV files out")}>
          {enabled('import') && (
          <section className="card">
            <h3>{t("Import a bank statement")}</h3>
            <p className="muted small" style={{ marginTop: -4 }}>
              {t("Lloyds or Halifax PDF, or a CSV from Monzo, Starling, Revolut and most UK banks. You check everything first; duplicates are skipped.")}
            </p>
            <button type="button" className="btn soft wide" onClick={() => (locked('import') ? openUpgrade('import') : setImporting(true))}>
              {t("Choose a statement")}
              <LockBadge feature="import" />
            </button>
          </section>
          )}
          <section className="card">
            <h3>{t("Export")}</h3>
            <div className="stack">
              <button type="button" className="btn primary wide" onClick={() => void exportAll().catch((e) => toast({ text: errorText(e), error: true }))}>
                <Icon name="download" size={18} />{' '}{t("Export all data (CSV)")}
              </button>
              <div className="row-2">
                <button type="button" className="btn" onClick={() => void exportSpending()}>
                  {t("Spending only")}
                </button>
                <button type="button" className="btn" onClick={() => void exportIncome()}>
                  {t("Income only")}
                </button>
              </div>
            </div>
          </section>
          <AccountantPack />
        </SettingsGroup>

        <SettingsGroup id="reminders" icon="bills" title={t("Reminders & Siri")} sub={t("Notifications, daily nudge in your calendar, log by voice")}>
          <NotificationSettings />
          <NewsletterCard />
          <ReminderCard />
          <ShortcutSettings />
        </SettingsGroup>

        <SettingsGroup id="security" icon="lock" title={t("Security")} sub={mfa.enrolled ? t('Two-factor on · {0} lock', [unlockName()]) : t('{0} lock, two-factor sign-in', [unlockName()])}>
          <ChangePasswordCard />
          <LockSettings email={email} />
          <TwoFactorSettings mfa={mfa} />
          <EncryptionSettings />
        </SettingsGroup>

        <SettingsGroup id="help" icon="bulb" title={t("Help & privacy")} sub={t("Contact us, share Kasa Finance, privacy and terms")}>
          <ContactCard />
          <ShareKasa />
          <section className="card">
            <div className="row-2">
              <button type="button" className="btn ghost" onClick={onPrivacy}>{t("Privacy notice")}</button>
              <button type="button" className="btn ghost" onClick={onTerms}>{t("Terms of use")}</button>
            </div>
          </section>
        </SettingsGroup>

        <SettingsGroup id="account" icon="settings" title={t("Account")} sub={email}>
          <section className="card">
            <button type="button" className="btn ghost wide" onClick={() => void supabase.auth.signOut()}>
              <Icon name="logout" size={18} />{' '}{t("Log out")}
            </button>
          </section>
          <section className="card danger-zone">
            <h3>{t("Delete all data")}</h3>
            <p className="muted small" style={{ marginTop: -4 }}>{t("Removes every entry, bill and goal and resets your lists. Your login stays.")}</p>
            <button type="button" className="btn danger wide" onClick={() => setConfirmClear(true)}>
              <Icon name="trash" size={18} />{' '}{t("Delete all my data")}
            </button>
            {canDeleteAccount && (
              <>
                <h3 style={{ marginTop: 18 }}>{t("Delete my account")}</h3>
                <p className="muted small" style={{ marginTop: -4 }}>{t("Closes your account for good, with everything in it.")}</p>
                <button type="button" className="btn danger wide" onClick={() => setDeleting(true)}>
                  <Icon name="trash" size={18} />{' '}{t("Delete my account")}
                </button>
              </>
            )}
          </section>
        </SettingsGroup>
      </div>
      <p className="muted small center">
        {tx("Kasa Finance · no cookies or tracking · {0} · {1}", [<button type="button" className="link-btn small" onClick={onPrivacy}>
          {t("Privacy")}
        </button>, <button type="button" className="link-btn small" onClick={onTerms}>
          {t("Terms")}
        </button>])}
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

export const OPEN_SETTING_KEY = 'open-setting';
function SettingsGroup({ id, icon, title, sub, children }: { id: string; icon: string; title: string; sub: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => {
    try {
      if (sessionStorage.getItem(OPEN_SETTING_KEY) === id) {
        sessionStorage.removeItem(OPEN_SETTING_KEY);
        return true;
      }
    } catch {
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
    try {
      await removeAllReceipts();
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
      return;
    }
    const { error } = await supabase.rpc('delete_my_account', { confirm_email: typed.trim() });
    if (error) {
      setErr(errorText(error));
      setBusy(false);
      return;
    }
    for (const k of ['pending-entries', 'lock-credential', 'backup-month', 'savings-view', 'reminder-time']) {
      try {
        localStorage.removeItem(k);
      } catch {
      }
    }
    await supabase.auth.signOut({ scope: 'local' });
  }

  return (
    <Sheet title={t("Delete your account?")} onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={run}>
        <div className="warn-box">
          <Icon name="alert" size={20} />
          <div>
            {tx("This permanently deletes your sign-in and {0} in Kasa Finance – entries, bills, goals, settings and messages. It can't be undone, and you'd need to request a new account to come back.", [<strong>{t("everything")}</strong>])}
          </div>
        </div>
        <button type="button" className="btn ghost wide" onClick={onExport} disabled={busy}>
          <Icon name="download" size={18} />{' '}{t("Export a copy first")}
        </button>
        <label>
          {t("Type your email address to confirm")}
          <input
            type="email"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={email}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label={t("Type your email address to confirm")}
          />
        </label>
        {err && <p className="error-text small">{err}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            {t("Cancel")}
          </button>
          <button type="submit" className="btn danger solid" disabled={!armed || busy}>
            {busy ? t("Deleting…") : t("Delete for good")}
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
      toast({ text: t("All data deleted") });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
      setBusy(false);
    }
  }

  return (
    <Sheet title={t("Delete all data?")} onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={run}>
        <div className="warn-box">
          <Icon name="alert" size={20} />
          <div>
            {tx("This permanently deletes {0}, {1} and {2}. It can't be undone.", [<strong>{tp(counts.entries, '{n} entry', '{n} entries')}</strong>, <strong>{tp(counts.bills, '{n} bill', '{n} bills')}</strong>, <strong>{tp(counts.goals, '{n} goal', '{n} goals')}</strong>])}
          </div>
        </div>
        <button type="button" className="btn ghost wide" onClick={onExport} disabled={busy}>
          <Icon name="download" size={18} />{' '}{t("Export a backup first")}
        </button>
        <label>
          {t("Type DELETE to confirm")}
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={t("Type DELETE to confirm")}
          />
        </label>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            {t("Cancel")}
          </button>
          <button type="submit" className="btn danger solid" disabled={!armed || busy}>
            {busy ? t("Deleting…") : t("Delete everything")}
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
  const label = (tt: string) => `${tt.slice(0, 2)}:${tt.slice(2)}`;
  const href = `${import.meta.env.BASE_URL}reminders/daily-${time}.ics`;

  return (
    <section className="card">
      <h3>{t("Daily reminder")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {t("Adds a repeating event to your iPhone Calendar that alerts you every day to log your spending. No account or app permissions needed – you can delete it from Calendar any time.")}
      </p>
      <div className="row-2">
        <select
          aria-label={t("Reminder time")}
          value={time}
          onChange={(e) => {
            setTime(e.target.value);
            try {
              localStorage.setItem('reminder-time', e.target.value);
            } catch {
            }
          }}
        >
          {times.map((tt) => (
            <option key={tt} value={tt}>
              {tx("Every day at {0}", [label(tt)])}
            </option>
          ))}
        </select>
        <a className="btn primary" href={href} target="_blank" rel="noopener">
          {t("Add to Calendar")}
        </a>
      </div>
      <details className="howto" style={{ marginTop: 12 }}>
        <summary>{t("How it works on iPhone")}</summary>
        <ol>
          <li>{tx("Tap {0}; Safari shows the event – tap {1} (or Add to Calendar).", [<strong>{t("Add to Calendar")}</strong>, <strong>{t("Add All")}</strong>])}</li>
          <li>{t("Make sure Calendar notifications are on: Settings → Notifications → Calendar.")}</li>
          <li>{t("To change the time, delete the event in Calendar and add a new one.")}</li>
        </ol>
      </details>
    </section>
  );
}

function VariableIncomeRow() {
  const [vi, setVi] = useMeta('variable_income', normaliseVariableIncome);
  const { summary } = useMonths();
  const toast = useToast();
  const ym = currentMonth();
  const planned = cautiousIncome(Array.from({ length: 6 }, (_, i) => summary(shiftMonth(ym, -(i + 1))).income), vi.basis);
  const save = (v: typeof vi) =>
    void setVi(v).then(
      () => toast({ text: t("Saved") }),
      (e) => toast({ text: errorText(e), error: true }),
    );
  return (
    <>
      <div className="setting-row" id="variable-income">
        <div className="text">
          <strong>{t("My income changes month to month")}</strong>
          <span className="muted small">
            {vi.enabled
              ? planned === null
                ? t("On. Safe to spend switches to a cautious figure once you have two months of income here.")
                : t("Safe to spend plans each month on {0}, not on what has arrived so far.", [money(planned)])
              : t("For agency, shift or self-employed work: plan each month on a cautious income from past months.")}
          </span>
        </div>
        <button type="button" role="switch" aria-checked={vi.enabled} aria-label={t("My income changes month to month")} className={`switch${vi.enabled ? ' on' : ''}`} onClick={() => save({ ...vi, enabled: !vi.enabled })} />
      </div>
      {vi.enabled && (
        <div className="setting-row">
          <div className="text">
            <strong>{t("Plan on")}</strong>
          </div>
          <select aria-label={t("Plan on")} value={vi.basis} onChange={(e) => save({ ...vi, basis: e.target.value as typeof vi.basis })}>
            <option value="lowest3">{t("Lowest of the last 3 months")}</option>
            <option value="avg3">{t("Average of the last 3 months")}</option>
            <option value="avg6">{t("Average of the last 6 months")}</option>
          </select>
        </div>
      )}
    </>
  );
}

function MonthSettings() {
  const { prefs, setPrefs } = useMonths();
  const toast = useToast();
  const save = (p: typeof prefs) =>
    void setPrefs(p).then(
      () => toast({ text: t("Saved") }),
      (e) => toast({ text: errorText(e), error: true }),
    );
  const ord = (n: number) => lang() === 'pl' ? String(n) : `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

  return (
    <section className="card">
      <h3>{t("Months & pay day")}</h3>
      <div className="setting-row">
        <div className="text">
          <strong>{t("Pay counts towards next month")}</strong>
          <span className="muted small">
            {prefs.rollDay > 1
              ? t("Income on or after the {0} counts for the following month – e.g. paid 30 Nov → December.", [ord(prefs.rollDay)])
              : t("Off – income counts in the month it arrives.")}
          </span>
        </div>
        <select
          aria-label={t("Day income rolls into next month")}
          value={prefs.rollDay}
          onChange={(e) => save({ ...prefs, rollDay: Number(e.target.value) })}
        >
          <option value={0}>{t("Off")}</option>
          {Array.from({ length: 18 }, (_, i) => i + 14).map((d) => (
            <option key={d} value={d}>
              {tx("From the {0}", [ord(d)])}
            </option>
          ))}
        </select>
      </div>
      {prefs.rollDay > 1 && (
        <div className="setting-row">
          <div className="text">
            <strong>{t("Same for spending")}</strong>
            <span className="muted small">{t("Run each month from pay day to pay day, so spending after pay day counts for the next month too.")}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.rollSpending}
            aria-label={t("Same for spending")}
            className={`switch${prefs.rollSpending ? ' on' : ''}`}
            onClick={() => save({ ...prefs, rollSpending: !prefs.rollSpending })}
          />
        </div>
      )}
      <div className="setting-row">
        <div className="text">
          <strong>{t("Carry leftover into next month")}</strong>
          <span className="muted small">{t("Money left (or overspent) at the end of a month rolls into the next month's total.")}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.carryOver}
          aria-label={t("Carry leftover into next month")}
          className={`switch${prefs.carryOver ? ' on' : ''}`}
          onClick={() => save({ ...prefs, carryOver: !prefs.carryOver })}
        />
      </div>
      <VariableIncomeRow />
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
      toast({ text: msg.includes('duplicate') ? t("That name already exists") : msg, error: true });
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
    const name = prompt(t("Rename to:"), current)?.trim();
    if (!name || name === current) return;
    await run(() => data.update(kind, id, { name }));
  }

  async function setEmoji(id: string, current: string | null) {
    const emoji = prompt(t("Emoji (leave blank for none):"), current ?? '');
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
      ? (isCat ? tp(used, 'Delete "{name}"? {n} existing entry will become uncategorised (it won\'t be deleted).', 'Delete "{name}"? {n} existing entries will become uncategorised (they won\'t be deleted).', { name }) : tp(used, 'Delete "{name}"? {n} existing entry will become unassigned (it won\'t be deleted).', 'Delete "{name}"? {n} existing entries will become unassigned (they won\'t be deleted).', { name }))
      : t("Delete \"{0}\"?", [name]);
    if (!confirm(msg)) return;
    await run(async () => {
      await data.remove(kind, id);
      if (used) await data.reload();
    });
  }

  return (
    <section className="card">
      <h3>{isCat ? t("Spending categories") : t("Income sources")}</h3>
      <ul className="list edit-list">
        {items.map((it, i) => {
          const emoji = 'emoji' in it ? (it.emoji as string | null) : null;
          return (
          <li key={it.id} className="row">
            {isCat && (
              <button type="button" className="emoji-btn" onClick={() => void setEmoji(it.id, emoji)} aria-label={t("Change emoji")}>
                {emoji || '＋'}
              </button>
            )}
            <button type="button" className="row-main as-btn" onClick={() => void rename(it.id, it.name)}>
              {it.name}
            </button>
            <button type="button" className="icon-btn" onClick={() => void move(i, -1)} disabled={i === 0} aria-label={t("Move up")}>
              <Icon name="up" size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={() => void move(i, 1)} disabled={i === items.length - 1} aria-label={t("Move down")}>
              <Icon name="down" size={18} />
            </button>
            <button type="button" className="icon-btn danger-text" onClick={() => void del(it.id, it.name)} aria-label={t("Delete {0}", [it.name])}>
              <Icon name="trash" size={18} />
            </button>
          </li>
          );
        })}
      </ul>
      <form className="add-row" onSubmit={add}>
        {isCat && (
          <input className="emoji-input" value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)} placeholder="🙂" aria-label={t("Emoji")} maxLength={8} />
        )}
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={isCat ? t("New category") : t("New source")} maxLength={60} />
        <button className="btn primary" disabled={!newName.trim()}>
          {t("Add")}
        </button>
      </form>
      <p className="muted small">{t("Tap a name to rename it.")}</p>
    </section>
  );
}
