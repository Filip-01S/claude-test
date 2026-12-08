import { useState, type ReactNode } from 'react';
import { Icon } from '../components/ui';
import { PremiumTeaser, usePremium, LockBadge, type FeatureId } from '../lib/premium';
import { TaxRefunds } from '../components/tools/TaxRefunds';
import { BillCheck } from '../components/tools/BillCheck';
import { MoneyHome } from '../components/tools/MoneyHome';
import { CreditHistory } from '../components/tools/CreditHistory';
import { Documents } from '../components/tools/Documents';
import { Pensions } from '../components/tools/Pensions';
import { EmergencyFund } from '../components/tools/EmergencyFund';
import { RentDeposit } from '../components/tools/RentDeposit';
import { t } from '../lib/i18n';

export type ToolId = 'tax_refunds' | 'bill_check' | 'money_home' | 'credit_history' | 'documents' | 'pensions' | 'emergency_fund' | 'rent';

interface Tool {
  id: ToolId & FeatureId;
  emoji: string;
  title: () => string;
  sub: () => string;
  render: () => ReactNode;
}

const TOOLS: Tool[] = [
  { id: 'tax_refunds', emoji: '💷', title: () => t('Tax refund finder'), sub: () => t('Tax relief people often miss – uniforms, mileage, Marriage Allowance and more.'), render: () => <TaxRefunds /> },
  { id: 'bill_check', emoji: '🔎', title: () => t('Bill check'), sub: () => t('Ways to cut the bills you already pay.'), render: () => <BillCheck /> },
  { id: 'money_home', emoji: '🇵🇱', title: () => t('Sending money home'), sub: () => t('What your transfers to Poland really cost, against the NBP rate.'), render: () => <MoneyHome /> },
  { id: 'emergency_fund', emoji: '🛟', title: () => t('Emergency fund'), sub: () => t('How much to keep aside, and a goal to get there.'), render: () => <EmergencyFund /> },
  { id: 'rent', emoji: '🏠', title: () => t('Rent and deposit'), sub: () => t('Deposit protection, legal limits and your tenancy dates.'), render: () => <RentDeposit /> },
  { id: 'credit_history', emoji: '📈', title: () => t('Credit history builder'), sub: () => t('Build a UK credit file step by step.'), render: () => <CreditHistory /> },
  { id: 'documents', emoji: '🪪', title: () => t('Documents'), sub: () => t('Passports, Polish ID, GHIC, insurance and settled status – never let one lapse.'), render: () => <Documents /> },
  { id: 'pensions', emoji: '🏦', title: () => t('Pensions'), sub: () => t('Your pots, State Pension estimate and ZUS.'), render: () => <Pensions /> },
];

const KEY = 'toolkit-open';

export function Toolkit() {
  const { locked, enabled } = usePremium();
  const [open, setOpen] = useState<ToolId | null>(() => {
    try {
      const v = sessionStorage.getItem(KEY);
      return TOOLS.some((x) => x.id === v) ? (v as ToolId) : null;
    } catch {
      return null;
    }
  });
  const pick = (id: ToolId | null) => {
    setOpen(id);
    try {
      if (id) sessionStorage.setItem(KEY, id);
      else sessionStorage.removeItem(KEY);
    } catch {
    }
    window.scrollTo({ top: 0 });
  };
  const tools = TOOLS.filter((x) => enabled(x.id));
  const tool = tools.find((x) => x.id === open);

  if (tool)
    return (
      <div className="toolkit" data-tool={tool.id}>
        <button type="button" className="link-btn tool-back" onClick={() => pick(null)}>
          <Icon name="left" size={18} /> {t('All tools')}
        </button>
        <h2 className="tool-title">
          <span aria-hidden="true">{tool.emoji}</span> {tool.title()}
        </h2>
        {locked(tool.id) ? <PremiumTeaser feature={tool.id} /> : tool.render()}
      </div>
    );

  return (
    <div className="toolkit">
      <p className="muted small">{t('Practical tools for money in the UK. Everything you enter stays in your account.')}</p>
      <ul className="tool-list">
        {tools.map((x) => (
          <li key={x.id}>
            <button type="button" className="card tool-card" id={`tool-${x.id}`} onClick={() => pick(x.id)}>
              <span className="tool-emoji" aria-hidden="true">{x.emoji}</span>
              <span className="row-main">
                <span className="row-title">
                  {x.title()} <LockBadge feature={x.id} />
                </span>
                <span className="row-sub">{x.sub()}</span>
              </span>
              <Icon name="right" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
