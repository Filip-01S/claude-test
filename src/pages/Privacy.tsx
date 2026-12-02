import { Icon } from '../components/ui';

/** Device-storage keys the app uses – kept here so the policy and the code stay in step. */
export const STORAGE_ITEMS: { key: string; purpose: string }[] = [
  { key: 'pocket-ledger-auth', purpose: 'Keeps you signed in on this device (removed when you log out).' },
  { key: 'theme', purpose: 'Remembers Light / Dark / Auto if you change it.' },
  { key: 'reminder-time', purpose: 'Remembers the time you picked for the daily reminder.' },
  { key: 'savings-view', purpose: 'Remembers which Savings section you last opened.' },
  { key: 'storage-notice-ok', purpose: 'Remembers that you have seen the storage notice.' },
  { key: 'pending-entries', purpose: 'Only if you add something while offline: those entries are kept here until they can be sent, then removed.' },
  { key: 'backup-month', purpose: 'Remembers the last month you backed up (or skipped), so the backup prompt only appears once a month.' },
  { key: 'lock-credential', purpose: 'If you turn on the Face ID lock: the ID of the passkey on this device (no biometric data – Face ID never leaves your phone).' },
  { key: 'lock-unlocked-at / lock-hidden-at', purpose: 'Session-only timestamps so the lock knows when to ask again. Cleared when the app closes.' },
];

export const POLICY_UPDATED = '2 December 2026';

export function Privacy({ onBack }: { onBack: () => void }) {
  return (
    <div className="legal">
      <div className="legal-inner">
        <button type="button" className="link-btn legal-back" onClick={onBack}>
          <Icon name="left" size={18} /> Back
        </button>
        <h1>Privacy &amp; cookies</h1>
        <p className="muted small">Last updated {POLICY_UPDATED}</p>

        <section>
          <h2>Summary</h2>
          <ul>
            <li><strong>No cookies, no analytics, no advertising and no tracking.</strong> There are no third-party scripts.</li>
            <li>Your financial data is private to your account and protected by sign-in and database-level access rules.</li>
            <li>Bank statements are read on your device; the file itself is never uploaded.</li>
            <li>You can export or delete all of your data at any time.</li>
          </ul>
        </section>

        <section>
          <h2>Who this app is for</h2>
          <p>
            Quid is a private personal finance app run by its owner. It isn't a public service: anyone can ask for an
            account, but nothing can be stored or seen until the owner approves it, and the owner can revoke access at any
            time.
          </p>
        </section>

        <section>
          <h2>Cookies and storage on your device</h2>
          <p>
            Quid does not set any cookies. It uses your browser's local storage only for the things below, each of
            which is needed for a feature you use. Because this storage is strictly necessary to provide the service you
            ask for, consent is not required under the UK Privacy and Electronic Communications Regulations (PECR) – but
            you're told about it here.
          </p>
          <table className="legal-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {STORAGE_ITEMS.map((s) => (
                <tr key={s.key}>
                  <td><code>{s.key}</code></td>
                  <td>{s.purpose}</td>
                </tr>
              ))}
              <tr>
                <td>Offline cache</td>
                <td>A service worker stores the app's own files (code, styles, icons) so it opens quickly and works as a home-screen app. It never stores your financial data.</td>
              </tr>
            </tbody>
          </table>
          <p>You can remove all of this at any time by logging out and clearing this site's data in your browser settings (on iPhone: Settings → Safari → Advanced → Website Data).</p>
        </section>

        <section>
          <h2>Your financial data</h2>
          <p>
            Income, spending, bills, savings goals, categories and your app settings (such as payday, targets and tax-pot entries) are
            stored in a database run by Supabase. Every record is tied to your account and protected by row-level
            security, so only you – signed in – can read or change it. Requests made without signing in are refused.
          </p>
          <p>
            When you import a bank statement (PDF or CSV), the file is read entirely within your browser. Only the
            transactions you choose to import are saved; the statement file itself is not uploaded or kept.
          </p>
        </section>

        <section>
          <h2>Accounts and the owner</h2>
          <p>
            When you ask for an account, your name, email address and account status (waiting, approved or declined) are
            stored so the owner can decide whether to approve it. The owner can also see when you last signed in, how many
            entries your account has and the date of the latest one, and can keep a private note against your account –
            but <strong>never what your entries are</strong>: your financial data is only readable by you. Admin actions
            (approvals, changes, deletions) are logged.
          </p>
        </section>

        <section>
          <h2>Service providers</h2>
          <ul>
            <li><strong>GitHub Pages</strong> (GitHub, Inc.) hosts the app's files. Like any web host, it may log technical information such as IP addresses for security and reliability.</li>
            <li><strong>Supabase</strong> (Supabase, Inc.) provides sign-in and the database. It processes your email address, a securely hashed password, the data you enter, and technical logs.</li>
          </ul>
          <p>Neither is given access for advertising or profiling by this app. Their own privacy policies apply to their services.</p>
        </section>

        <section>
          <h2>Keeping and deleting your data</h2>
          <ul>
            <li>Your data is kept until you delete it.</li>
            <li><strong>Export:</strong> Settings → Export all data (CSV).</li>
            <li><strong>Delete:</strong> Settings → Delete all my data removes every entry, bill and goal immediately.</li>
            <li>To close your account entirely (sign-in and all data), ask the app's owner, who can remove it.</li>
          </ul>
        </section>

        <section>
          <h2>Not financial advice</h2>
          <p>
            Savings ideas, targets and analytics are automatic estimates based only on the data you enter. They are for
            general information and are not financial advice. For advice about your circumstances, speak to a regulated
            adviser, or see free guidance from MoneyHelper.
          </p>
        </section>

        <section>
          <h2>Changes</h2>
          <p>If how the app stores or uses data changes, this page will be updated and the date above changed.</p>
        </section>
      </div>
    </div>
  );
}
