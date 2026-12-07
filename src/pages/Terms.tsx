import { Icon } from '../components/ui';
import { OPERATOR_NAME, TERMS_UPDATED, TERMS_VERSION, operatorLabel } from '../lib/legal';
import { ContactLines } from './Privacy';
import { t, tx, lang } from '../lib/i18n';

export function Terms({ onBack, onPrivacy }: { onBack: () => void; onPrivacy?: () => void }) {
  const who = OPERATOR_NAME || operatorLabel();
  return (
    <div className="legal">
      <div className="legal-inner">
        <button type="button" className="link-btn legal-back" onClick={onBack}>
          <Icon name="left" size={18} />{' '}{t("Back")}
        </button>
        <h1>{t("Terms of use")}</h1>
        <p className="muted small">
          {tx("Version {0} · last updated {1}", [TERMS_VERSION, TERMS_UPDATED])}
        </p>
        {lang() === 'pl' && <p className="muted small">{t('This Polish translation is provided for convenience. If it differs from the English version, the English version applies.')}</p>}

        <section>
          <h2>{t("1. About these terms")}</h2>
          <p>
            {tx("These terms are an agreement between you and {0} (“we”), who runs Kasa Finance. By creating an account you agree to them. They're written to be read – if anything's unclear, ask us.", [who])}
          </p>
        </section>

        <section>
          <h2>{t("2. Who can use Kasa Finance")}</h2>
          <ul>
            <li>{t("You must be 18 or over and use Kasa Finance for your own personal finances, not for a business you run for others.")}</li>
            <li>{t("We may approve accounts by hand, and can decline or close an account without giving a reason.")}</li>
            <li>{t("Keep your sign-in details safe and don't share your account. Tell us straight away if you think someone else has used it.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("3. What Kasa Finance is – and isn't")}</h2>
          <ul>
            <li>{t("Kasa Finance is a tool for recording and understanding your own money. It works only with what you type in or import.")}</li>
            <li>
              {tx("{0} Totals, projections, savings ideas, targets and the tax pot are automatic estimates and may be wrong or incomplete. Check anything important against your bank and, for decisions about your circumstances, speak to a regulated adviser or see free guidance from MoneyHelper.", [<strong>{t("It is not financial, tax, legal or investment advice.")}</strong>])}
            </li>
            <li>{t("Kasa Finance is not a bank. It never holds money, makes payments or connects to your bank accounts.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("4. Your data")}</h2>
          <ul>
            <li>{t("What you enter is yours. You let us store and process it only so we can provide Kasa Finance to you, as described in the privacy notice.")}</li>
            <li>{t("You can export it at any time, and delete it – or your whole account – whenever you like.")}</li>
            <li>{t("Keep your own copy of anything important: use Settings → Export, or the monthly backup.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("5. Acceptable use")}</h2>
          <p>{t("Don't:")}</p>
          <ul>
            <li>{t("try to access anyone else's account or data, or get round the app's security;")}</li>
            <li>{t("overload, probe or disrupt the service, or use automated tools to sign up or send messages;")}</li>
            <li>{t("use Kasa Finance for anything unlawful, or upload content that isn't yours to share.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("6. The service and Premium")}</h2>
          <ul>
            <li>{t("Kasa Finance's core features are free. Some extra features are part of Kasa Finance Premium, a monthly subscription. The price and what's included are shown before you pay.")}</li>
            <li>{t("Premium renews every month and is charged to your card through Stripe until you cancel. You can cancel any time from Settings → Premium; you keep Premium until the end of the month you've already paid for, and you won't be charged again.")}</li>
            <li>{t("You have 14 days from subscribing to cancel and get a refund. Because Premium starts straight away at your request, the refund is reduced by the part of the month you've already had. To use this right, cancel in Settings or contact us.")}</li>
            <li>{t("If we change the price, we'll tell you at least 30 days before it applies to you, so you can cancel first. Features that are free today won't start charging without your agreement.")}</li>
            <li>{t("We work to keep Kasa Finance running and your data safe, but it may sometimes be unavailable, and features may change. We'll give reasonable notice of changes that affect you significantly.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("7. Ending your account")}</h2>
          <ul>
            <li>{t("You can stop using Kasa Finance and delete your account at any time in Settings.")}</li>
            <li>{t("We may suspend or close an account that breaks these terms or puts the service or other people at risk. Unless it's urgent, we'll tell you first.")}</li>
            <li>{t("If we ever close Kasa Finance entirely, we'll give you at least 30 days' notice so you can export your data, and refund any Premium you've paid for but not used.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("8. Our responsibility to you")}</h2>
          <ul>
            <li>{t("We'll provide Kasa Finance with reasonable care and skill. If something we're responsible for goes wrong, tell us and we'll try to put it right.")}</li>
            <li>{t("We're not responsible for losses caused by decisions you make based on Kasa Finance's figures or suggestions, for losses we couldn't reasonably have foreseen, or for business losses (Kasa Finance is for personal use).")}</li>
            <li>{t("Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or anything else the law doesn't allow us to limit – and nothing affects your legal rights as a consumer.")}</li>
          </ul>
        </section>

        <section>
          <h2>{t("9. Changes to these terms")}</h2>
          <p>
            {t("If we change these terms in a way that matters, we'll update the version above and ask you to agree to the new version next time you open the app. If you don't agree, you can export your data and delete your account.")}
          </p>
        </section>

        <section>
          <h2>{t("10. Law and disputes")}</h2>
          <p>
            {t("These terms are governed by the law of England and Wales. If you live in Scotland or Northern Ireland, you can also bring proceedings in your local courts. Please contact us first – most things can be sorted out quickly.")}
          </p>
        </section>

        <section>
          <h2>{t("Contact")}</h2>
          <ContactLines />
          {onPrivacy && (
            <p>
              {tx("How your data is handled is explained in the {0}.", [<button type="button" className="link-btn" onClick={onPrivacy}>
                {t("Privacy notice")}
              </button>])}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
