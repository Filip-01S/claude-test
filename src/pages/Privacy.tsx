import { Icon } from '../components/ui';
import { CONTACT_EMAIL, OPERATOR_NAME, POLICY_UPDATED, operatorLabel } from '../lib/legal';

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

export { POLICY_UPDATED };

export function ContactLines() {
  return (
    <ul>
      <li>
        <strong>In the app:</strong> Settings → Contact &amp; complaints (works even while your account is waiting for approval).
      </li>
      {CONTACT_EMAIL && (
        <li>
          <strong>Email:</strong> <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </li>
      )}
    </ul>
  );
}

export function Privacy({ onBack, onTerms }: { onBack: () => void; onTerms?: () => void }) {
  return (
    <div className="legal">
      <div className="legal-inner">
        <button type="button" className="link-btn legal-back" onClick={onBack}>
          <Icon name="left" size={18} /> Back
        </button>
        <h1>Privacy notice</h1>
        <p className="muted small">Last updated {POLICY_UPDATED}</p>

        <section>
          <h2>The short version</h2>
          <ul>
            <li><strong>No cookies, no analytics, no advertising, no tracking</strong> and no third-party scripts.</li>
            <li>Quid never asks for your bank login. You type entries in, or import a statement that is read on your device.</li>
            <li>Your data is used only to run the app for you. It is never sold or shared for marketing.</li>
            <li>You can export everything, or delete your account and all its data, at any time from Settings.</li>
          </ul>
        </section>

        <section>
          <h2>Who is responsible for your data</h2>
          <p>
            Quid is run by {OPERATOR_NAME ? <strong>{OPERATOR_NAME}</strong> : operatorLabel()}, who is the data controller for
            the personal data described here (“we” below). To ask anything about your data or to make a complaint:
          </p>
          <ContactLines />
        </section>

        <section>
          <h2>What we collect</h2>
          <ul>
            <li><strong>Account details:</strong> your email address, the name you give, a securely hashed password (we can't see it), whether your account is approved, the version of the terms you agreed to and when, and your confirmation that you're 18 or over.</li>
            <li><strong>What you enter:</strong> income, spending, bills, savings goals, categories, notes, and app settings such as payday, targets, account balances and tax-pot entries.</li>
            <li><strong>Two-factor sign-in:</strong> if you turn it on, a secret shared with your authenticator app (stored by our sign-in provider).</li>
            <li><strong>Messages you send us</strong> through Contact &amp; complaints, and our replies.</li>
            <li><strong>Technical logs</strong> kept by our hosting providers, such as IP addresses and sign-in times, for security and reliability.</li>
          </ul>
          <p>
            When you import a bank statement (PDF or CSV), the file is read entirely within your browser. Only the
            transactions you choose to import are saved; the file itself is never uploaded or kept.
          </p>
        </section>

        <section>
          <h2>Why we use it, and our lawful basis</h2>
          <table className="legal-table">
            <thead>
              <tr><th>Purpose</th><th>Lawful basis (UK GDPR)</th></tr>
            </thead>
            <tbody>
              <tr><td>Creating your account, storing what you enter and showing it back to you, including the analytics and suggestions</td><td>Contract – it's the service you asked for</td></tr>
              <tr><td>Deciding whether to approve an account, keeping accounts secure, logging admin actions, preventing abuse</td><td>Legitimate interests – keeping the service and everyone's data safe</td></tr>
              <tr><td>Answering your messages and complaints</td><td>Legitimate interests, and our legal duty to handle data protection complaints</td></tr>
              <tr><td>Keeping records needed by law, or responding to lawful requests</td><td>Legal obligation</td></tr>
            </tbody>
          </table>
          <p>
            We don't make decisions about you based solely on automated processing that have legal or similarly significant
            effects. Savings ideas and targets are suggestions you can ignore.
          </p>
        </section>

        <section>
          <h2>Who can see your data</h2>
          <p>
            Every record is tied to your account and protected by database-level access rules, so only you – signed in –
            can read or change it through the app. Requests made without signing in are refused.
          </p>
          <p>
            The admin screen shows us your email, name, account status, when you last signed in, how many entries you have
            and the date of the latest one – <strong>not what your entries are</strong>. Admin actions need two-factor sign-in
            and are logged.
          </p>
          <p>
            To be completely open: as the people who run the database, we have technical access to it through our hosting
            provider's dashboard. We only use that access when needed to keep the service working, to fix a problem you've
            asked us to look at, or where the law requires it – never to browse your finances.
          </p>
        </section>

        <section>
          <h2>Service providers and where data is stored</h2>
          <ul>
            <li><strong>Supabase</strong> (Supabase, Inc.) provides sign-in and the database. It stores your account and everything you enter, and keeps technical logs.</li>
            <li><strong>GitHub Pages</strong> (GitHub, Inc.) serves the app's files. Like any web host, it logs technical information such as IP addresses.</li>
          </ul>
          <p>
            They act on our instructions under data processing terms and may not use your data for their own purposes.
            These providers are based in the United States and may process data outside the UK. Where they do, the
            transfer is protected by the UK's data adequacy arrangements for the US (the UK–US data bridge) or by the
            UK International Data Transfer Addendum to the providers' standard contractual clauses.
          </p>
        </section>

        <section>
          <h2>How long we keep it</h2>
          <ul>
            <li><strong>Your account and entries:</strong> until you delete them or your account. Deleting is immediate in the live database; copies can remain in the provider's backups for a short period until they expire.</li>
            <li><strong>Messages:</strong> until your account is deleted.</li>
            <li><strong>Admin activity log</strong> (e.g. “approved account x”): up to 2 years, to show the service is run properly.</li>
            <li><strong>Accounts that are declined</strong> and never used: deleted within 6 months.</li>
          </ul>
        </section>

        <section>
          <h2>Your rights</h2>
          <p>Under UK data protection law you can:</p>
          <ul>
            <li>get a copy of your data – Settings → Export all data, or ask us;</li>
            <li>have it corrected – edit any entry, or ask us;</li>
            <li>have it deleted – Settings → Delete my account removes your sign-in and everything you've entered;</li>
            <li>take it elsewhere – exports are standard CSV files;</li>
            <li>object to, or ask us to restrict, how we use it;</li>
            <li>complain about how we handle your data.</li>
          </ul>
          <p>
            <strong>Complaints:</strong> please tell us first (see contact details above). We'll acknowledge your complaint
            within 30 days, look into it, keep you updated and tell you the outcome. You can also complain to the
            Information Commissioner's Office at any time: <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">ico.org.uk/make-a-complaint</a> or 0303 123 1113.
          </p>
        </section>

        <section>
          <h2>Cookies and storage on your device</h2>
          <p>
            Quid sets no cookies. It uses your browser's local storage only for the things below, each needed for a feature
            you use. Because this storage is strictly necessary to provide the service you ask for, consent is not required
            under the Privacy and Electronic Communications Regulations (PECR) – but you're told about it here.
          </p>
          <table className="legal-table">
            <thead>
              <tr><th>Item</th><th>Purpose</th></tr>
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
          <p>You can remove all of this by logging out and clearing this site's data in your browser (on iPhone: Settings → Safari → Advanced → Website Data).</p>
        </section>

        <section>
          <h2>Age</h2>
          <p>Quid is for adults. You must be 18 or over to use it, and we don't knowingly hold data about children.</p>
        </section>

        <section>
          <h2>Security</h2>
          <p>
            Connections are encrypted (HTTPS), passwords are hashed by our sign-in provider, access rules are enforced by the
            database itself, and you can add two-factor sign-in and a Face ID lock. If a breach ever put your data at risk,
            we would tell you and, where required, the ICO.
          </p>
        </section>

        <section>
          <h2>Changes</h2>
          <p>
            If we change how we use data, we'll update this notice and the date above, and tell you in the app if the change
            matters to you.{' '}
            {onTerms && (
              <>
                See also the{' '}
                <button type="button" className="link-btn" onClick={onTerms}>
                  terms of use
                </button>
                .
              </>
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
