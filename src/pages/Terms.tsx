import { Icon } from '../components/ui';
import { OPERATOR_NAME, TERMS_UPDATED, TERMS_VERSION, operatorLabel } from '../lib/legal';
import { ContactLines } from './Privacy';

export function Terms({ onBack, onPrivacy }: { onBack: () => void; onPrivacy?: () => void }) {
  const who = OPERATOR_NAME || operatorLabel();
  return (
    <div className="legal">
      <div className="legal-inner">
        <button type="button" className="link-btn legal-back" onClick={onBack}>
          <Icon name="left" size={18} /> Back
        </button>
        <h1>Terms of use</h1>
        <p className="muted small">
          Version {TERMS_VERSION} · last updated {TERMS_UPDATED}
        </p>

        <section>
          <h2>1. About these terms</h2>
          <p>
            These terms are an agreement between you and {who} (“we”), who runs Quid. By creating an account you agree to
            them. They're written to be read – if anything's unclear, ask us.
          </p>
        </section>

        <section>
          <h2>2. Who can use Quid</h2>
          <ul>
            <li>You must be 18 or over and use Quid for your own personal finances, not for a business you run for others.</li>
            <li>Accounts are approved by hand. We can decline a request without giving a reason.</li>
            <li>Keep your sign-in details safe and don't share your account. Tell us straight away if you think someone else has used it.</li>
          </ul>
        </section>

        <section>
          <h2>3. What Quid is – and isn't</h2>
          <ul>
            <li>Quid is a tool for recording and understanding your own money. It works only with what you type in or import.</li>
            <li>
              <strong>It is not financial, tax, legal or investment advice.</strong> Totals, projections, savings ideas, targets
              and the tax pot are automatic estimates and may be wrong or incomplete. Check anything important against your
              bank and, for decisions about your circumstances, speak to a regulated adviser or see free guidance from
              MoneyHelper.
            </li>
            <li>Quid is not a bank. It never holds money, makes payments or connects to your bank accounts.</li>
          </ul>
        </section>

        <section>
          <h2>4. Your data</h2>
          <ul>
            <li>What you enter is yours. You let us store and process it only so we can provide Quid to you, as described in the privacy notice.</li>
            <li>You can export it at any time, and delete it – or your whole account – whenever you like.</li>
            <li>Keep your own copy of anything important: use Settings → Export, or the monthly backup.</li>
          </ul>
        </section>

        <section>
          <h2>5. Acceptable use</h2>
          <p>Don't:</p>
          <ul>
            <li>try to access anyone else's account or data, or get round the app's security;</li>
            <li>overload, probe or disrupt the service, or use automated tools to sign up or send messages;</li>
            <li>use Quid for anything unlawful, or upload content that isn't yours to share.</li>
          </ul>
        </section>

        <section>
          <h2>6. The service</h2>
          <ul>
            <li>Quid is currently free. If paid features are added, you'll see the price and terms clearly before you pay, and nothing that is free today will start charging without your agreement.</li>
            <li>We work to keep Quid running and your data safe, but it may sometimes be unavailable, and features may change. We'll give reasonable notice of changes that affect you significantly.</li>
          </ul>
        </section>

        <section>
          <h2>7. Ending your account</h2>
          <ul>
            <li>You can stop using Quid and delete your account at any time in Settings.</li>
            <li>We may suspend or close an account that breaks these terms or puts the service or other people at risk. Unless it's urgent, we'll tell you first.</li>
            <li>If we ever close Quid entirely, we'll give you at least 30 days' notice so you can export your data.</li>
          </ul>
        </section>

        <section>
          <h2>8. Our responsibility to you</h2>
          <ul>
            <li>We'll provide Quid with reasonable care and skill. If something we're responsible for goes wrong, tell us and we'll try to put it right.</li>
            <li>We're not responsible for losses caused by decisions you make based on Quid's figures or suggestions, for losses we couldn't reasonably have foreseen, or for business losses (Quid is for personal use).</li>
            <li>Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or anything else the law doesn't allow us to limit – and nothing affects your legal rights as a consumer.</li>
          </ul>
        </section>

        <section>
          <h2>9. Changes to these terms</h2>
          <p>
            If we change these terms in a way that matters, we'll update the version above and ask you to agree to the new
            version next time you open the app. If you don't agree, you can export your data and delete your account.
          </p>
        </section>

        <section>
          <h2>10. Law and disputes</h2>
          <p>
            These terms are governed by the law of England and Wales. If you live in Scotland or Northern Ireland, you can
            also bring proceedings in your local courts. Please contact us first – most things can be sorted out quickly.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <ContactLines />
          {onPrivacy && (
            <p>
              How your data is handled is explained in the{' '}
              <button type="button" className="link-btn" onClick={onPrivacy}>
                privacy notice
              </button>
              .
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
