import { Icon } from '../components/ui';
import { CONTACT_EMAIL, OPERATOR_NAME, POLICY_UPDATED, operatorLabel } from '../lib/legal';
import { t, tx, lang } from '../lib/i18n';

export const STORAGE_ITEMS: { key: string; purpose: string }[] = [
  { key: 'pocket-ledger-auth', purpose: t('Keeps you signed in on this device (removed when you log out).') },
  { key: 'lang', purpose: t('Remembers the language you chose.') },
  { key: 'theme', purpose: t('Remembers Light / Dark / Auto if you change it.') },
  { key: 'reminder-time', purpose: t('Remembers the time you picked for the daily reminder.') },
  { key: 'savings-view', purpose: t('Remembers which Savings section you last opened.') },
  { key: 'storage-notice-ok', purpose: t('Remembers that you have seen the storage notice.') },
  { key: 'pending-entries', purpose: t('Only if you add something while offline: those entries are kept here until they can be sent, then removed.') },
  { key: 'backup-month', purpose: t('Remembers the last month you backed up (or skipped), so the backup prompt only appears once a month.') },
  { key: 'lock-credential', purpose: t('If you turn on the app lock (Face ID, Touch ID, Windows Hello…): the ID of the passkey on this device. No biometric data – that never leaves your device.') },
  { key: 'lock-unlocked-at / lock-hidden-at', purpose: t('Session-only timestamps so the lock knows when to ask again. Cleared when the app closes.') },
];

export { POLICY_UPDATED };

export function ContactLines() {
  return (
    <ul>
      <li>
        {tx("{0} Settings → Contact & complaints (works even while your account is waiting for approval).", [<strong>{t("In the app:")}</strong>])}
      </li>
      {CONTACT_EMAIL && (
        <li>
          <strong>{t("Email:")}</strong> <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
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
          <Icon name="left" size={18} />{' '}{t("Back")}
        </button>
        <h1>{t("Privacy notice")}</h1>
        <p className="muted small">{tx("Last updated {0}", [POLICY_UPDATED])}</p>
        {lang() === 'pl' && <p className="muted small">{t('This Polish translation is provided for convenience. If it differs from the English version, the English version applies.')}</p>}

        <section>
          <h2>{t("The short version")}</h2>
          <ul>
            <li>{tx("{0} and no third-party scripts.", [<strong>{t("No cookies, no analytics, no advertising, no tracking")}</strong>])}</li>
            <li>{t("Kasa Finance never asks for your bank login. You type entries in, or import a statement that is read on your device.")}</li>
            <li>{t("Your data is used only to run the app for you. It is never sold or shared for marketing.")}</li>
            <li>{t("You can export everything, or delete your account and all its data, at any time from Settings.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("Who is responsible for your data")}</h2>
          <p>
            {tx("Kasa Finance is run by {0}, who is the data controller for the personal data described here (“we” below). To ask anything about your data or to make a complaint:", [OPERATOR_NAME ? <strong>{OPERATOR_NAME}</strong> : operatorLabel()])}
          </p>
          <ContactLines />
        </section>

        <section>
          <h2>{t("What we collect")}</h2>
          <ul>
            <li>{tx("{0} your email address, the name you give, a securely hashed password (we can't see it), whether your account is approved, the version of the terms you agreed to and when, and your confirmation that you're 18 or over.", [<strong>{t("Account details:")}</strong>])}</li>
            <li>{tx("{0} income, spending, bills, savings goals, categories, notes, and app settings such as payday, targets, account balances and tax-pot entries.", [<strong>{t("What you enter:")}</strong>])}</li>
            <li>{tx("{0} if you add them: photos of receipts, shrunk on your device and stored in a private folder only your account can open (encrypted on your device first if you use end-to-end encryption). Removing an entry, or your account, deletes its photos.", [<strong>{t("Receipt photos:")}</strong>])}</li>
            <li>{tx("{0} if you start or join one: the household's name, the name you show its members, and the shared spending its members add. Everyone in that household can see these (they aren't end-to-end encrypted); nothing else of yours is shared. Leaving removes you from it; what you added stays with the household.", [<strong>{t("Shared household:")}</strong>])}</li>
            <li>{tx("{0} if you join through someone's invite link, which account invited you, so they can get their reward when you subscribe – they never see your name or email. Gift codes you buy or redeem are kept with the account that bought or used them.", [<strong>{t("Invites and gifts:")}</strong>])}</li>
            <li>{tx("{0} if you turn it on, a secret shared with your authenticator app (stored by our sign-in provider).", [<strong>{t("Two-factor sign-in:")}</strong>])}</li>
            <li>{tx("{0} if you subscribe: your Premium status, renewal date and Stripe customer and subscription ids – never your card details.", [<strong>{t("Premium:")}</strong>])}</li>
            <li>{tx("{0} through Contact & complaints, and our replies.", [<strong>{t("Messages you send us")}</strong>])}</li>
            <li>{tx("{0} only if you turn it on: that you want it, in which language, when you changed it, and a random code for the unsubscribe link.", [<strong>{t("Newsletter:")}</strong>])}</li>
            <li>{tx("{0} kept by our hosting providers, such as IP addresses and sign-in times, for security and reliability.", [<strong>{t("Technical logs")}</strong>])}</li>
          </ul>
          <p>
            {t("When you import a bank statement (PDF or CSV), the file is read entirely within your browser. Only the transactions you choose to import are saved; the file itself is never uploaded or kept.")}
          </p>
        </section>

        <section>
          <h2>{t("Why we use it, and our lawful basis")}</h2>
          <table className="legal-table">
            <thead>
              <tr><th>{t("Purpose")}</th><th>{t("Lawful basis (UK GDPR)")}</th></tr>
            </thead>
            <tbody>
              <tr><td>{t("Creating your account, storing what you enter and showing it back to you, including the analytics and suggestions")}</td><td>{t("Contract – it's the service you asked for")}</td></tr>
              <tr><td>{t("Deciding whether to approve an account, keeping accounts secure, logging admin actions, preventing abuse")}</td><td>{t("Legitimate interests – keeping the service and everyone's data safe")}</td></tr>
              <tr><td>{t("Taking payment for Premium and keeping your subscription in step")}</td><td>{t("Contract, and legal obligation to keep sales records")}</td></tr>
              <tr><td>{t("Sending the monthly newsletter, if you turned it on")}</td><td>{t("Consent – turn it off in Settings or with the link in any newsletter")}</td></tr>
              <tr><td>{t("Answering your messages and complaints")}</td><td>{t("Legitimate interests, and our legal duty to handle data protection complaints")}</td></tr>
              <tr><td>{t("Keeping records needed by law, or responding to lawful requests")}</td><td>{t("Legal obligation")}</td></tr>
            </tbody>
          </table>
          <p>
            {t("We don't make decisions about you based solely on automated processing that have legal or similarly significant effects. Savings ideas and targets are suggestions you can ignore.")}
          </p>
        </section>

        <section>
          <h2>{t("Who can see your data")}</h2>
          <p>
            {t("Every record is tied to your account and protected by database-level access rules, so only you – signed in – can read or change it through the app. Requests made without signing in are refused.")}
          </p>
          <p>
            {tx("The admin screen shows us your email, name, account status, when you last signed in, how many entries you have and the date of the latest one – {0}. Admin actions need two-factor sign-in and are logged.", [<strong>{t("not what your entries are")}</strong>])}
          </p>
          <p>
            {t("To be completely open: as the people who run the database, we have technical access to it through our hosting provider's dashboard. We only use that access when needed to keep the service working, to fix a problem you've asked us to look at, or where the law requires it – never to browse your finances.")}
          </p>
        </section>

        <section>
          <h2>{t("Service providers and where data is stored")}</h2>
          <ul>
            <li>{tx("{0} (Supabase, Inc.) provides sign-in and the database. It stores your account and everything you enter, and keeps technical logs.", [<strong>{t("Supabase")}</strong>])}</li>
            <li>{tx("{0} (GitHub, Inc.) serves the app's files. Like any web host, it logs technical information such as IP addresses.", [<strong>{t("GitHub Pages")}</strong>])}</li>
            <li>{tx("{0} (Stripe Payments Europe / Stripe, Inc.) takes payment if you subscribe to Premium. Stripe handles your card details – we never see them – and is itself responsible for the payment data it must keep by law. We receive your Stripe customer and subscription ids and whether your subscription is active.", [<strong>{t("Stripe")}</strong>])}</li>
            {import.meta.env.VITE_EMAILS && <li>{tx("{0} (Resend, Inc.) sends our emails, such as telling you your account is ready or that we replied to your message. It sees your email address and the email's text, never your entries.", [<strong>{t("Resend")}</strong>])}</li>}
            <li>{tx("{0} publishes the exchange rates Kasa Finance uses when you enter an amount in złoty. Your device asks the NBP's public website for the pound rate on a date – nothing about you or your money is sent, though like any website it sees your IP address.", [<strong>{t("Narodowy Bank Polski (NBP)")}</strong>])}</li>
          </ul>
          <p>
            {t("They act on our instructions under data processing terms and may not use your data for their own purposes. These providers are based in the United States and may process data outside the UK. Where they do, the transfer is protected by the UK's data adequacy arrangements for the US (the UK–US data bridge) or by the UK International Data Transfer Addendum to the providers' standard contractual clauses.")}
          </p>
        </section>

        <section>
          <h2>{t("How long we keep it")}</h2>
          <ul>
            <li>{tx("{0} until you delete them or your account. Deleting is immediate in the live database; copies can remain in the provider's backups for a short period until they expire.", [<strong>{t("Your account and entries:")}</strong>])}</li>
            <li>{tx("{0} until your account is deleted.", [<strong>{t("Messages:")}</strong>])}</li>
            <li>{tx("{0} (e.g. “approved account x”): up to 2 years, to show the service is run properly.", [<strong>{t("Admin activity log")}</strong>])}</li>
            <li>{tx("{0} and never used: deleted within 6 months.", [<strong>{t("Accounts that are declined")}</strong>])}</li>
          </ul>
        </section>

        <section>
          <h2>{t("Your rights")}</h2>
          <p>{t("Under UK data protection law you can:")}</p>
          <ul>
            <li>{t("get a copy of your data – Settings → Export all data, or ask us;")}</li>
            <li>{t("have it corrected – edit any entry, or ask us;")}</li>
            <li>{t("have it deleted – Settings → Delete my account removes your sign-in and everything you've entered;")}</li>
            <li>{t("take it elsewhere – exports are standard CSV files;")}</li>
            <li>{t("object to, or ask us to restrict, how we use it;")}</li>
            <li>{t("complain about how we handle your data.")}</li>
          </ul>
          <p>
            {tx("{0} please tell us first (see contact details above). We'll acknowledge your complaint within 30 days, look into it, keep you updated and tell you the outcome. You can also complain to the Information Commissioner's Office at any time: {1} or 0303 123 1113.", [<strong>{t("Complaints:")}</strong>, <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">{t("ico.org.uk/make-a-complaint")}</a>])}
          </p>
        </section>

        <section>
          <h2>{t("Cookies and storage on your device")}</h2>
          <p>
            {t("Kasa Finance sets no cookies. It uses your browser's local storage only for the things below, each needed for a feature you use. Because this storage is strictly necessary to provide the service you ask for, consent is not required under the Privacy and Electronic Communications Regulations (PECR) – but you're told about it here.")}
          </p>
          <table className="legal-table">
            <thead>
              <tr><th>{t("Item")}</th><th>{t("Purpose")}</th></tr>
            </thead>
            <tbody>
              {STORAGE_ITEMS.map((s) => (
                <tr key={s.key}>
                  <td><code>{s.key}</code></td>
                  <td>{s.purpose}</td>
                </tr>
              ))}
              <tr>
                <td>{t("Offline cache")}</td>
                <td>{t("A service worker stores the app's own files (code, styles, icons) so it opens quickly and works as a home-screen app. It never stores your financial data.")}</td>
              </tr>
            </tbody>
          </table>
          <p>{t("You can remove all of this by logging out and clearing this site's data in your browser (on iPhone: Settings → Safari → Advanced → Website Data).")}</p>
        </section>

        <section>
          <h2>{t("Age")}</h2>
          <p>{t("Kasa Finance is for adults. You must be 18 or over to use it, and we don't knowingly hold data about children.")}</p>
        </section>

        <section>
          <h2>{t("Security")}</h2>
          <p>
            {t("Connections are encrypted (HTTPS), passwords are hashed by our sign-in provider, access rules are enforced by the database itself, and you can add two-factor sign-in and a Face ID lock. If a breach ever put your data at risk, we would tell you and, where required, the ICO.")}
          </p>
        </section>

        <section>
          <h2>{t("Changes")}</h2>
          <p>
            {tx("If we change how we use data, we'll update this notice and the date above, and tell you in the app if the change matters to you. {0}", [onTerms && (
              <>
                {tx("See also the {0}.", [<button type="button" className="link-btn" onClick={onTerms}>
                  {t("terms of use")}
                </button>])}
              </>
            )])}
          </p>
        </section>
      </div>
    </div>
  );
}
