import { useState } from 'react';
import { useData } from '../lib/data';
import { bool, useMeta } from '../lib/meta';
import { newPayday, normalisePaydays, paydayIn } from '../lib/features';
import { currentMonth, money, parseAmount, shiftMonth, today } from '../lib/format';
import { useTargets } from '../lib/targets';
import { normaliseAutoBills } from '../lib/autoLog';
import { Icon, errorText, useToast } from './ui';
import { t, tx } from '../lib/i18n';
import { canonicalName } from '../lib/defaults';

const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const COMMON_BILLS = [t('Rent or mortgage'), t('Council tax'), t('Energy'), t('Phone'), t('Broadband'), t('Streaming')];

/** Has this person finished (or skipped) set-up? Existing users with data never see it. */
export function useNeedsOnboarding() {
  const [done] = useMeta('onboarded', (v) => bool(v, false));
  const { income, expenses, bills } = useData();
  return !done && income.length === 0 && expenses.length === 0 && bills.length === 0;
}

/** First-run set-up: payday, regular bills and a savings goal – about a minute. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [, setDone] = useMeta('onboarded', (v) => bool(v, false));
  const [paydays, setPaydays] = useMeta('payday', normalisePaydays);
  const [autoBills, setAutoBills] = useMeta('auto_bills', normaliseAutoBills);
  const { targets, setTargets } = useTargets();
  const { insert, categories, income_sources } = useData();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  // payday
  const [payDay, setPayDay] = useState(28);
  const [payAmount, setPayAmount] = useState('');
  const [payAuto, setPayAuto] = useState(true);
  const [noPayday, setNoPayday] = useState(false);
  // bills
  const [bills, setBills] = useState(COMMON_BILLS.map((name) => ({ name, amount: '', day: '1', auto: true })));
  // savings
  const [keep, setKeep] = useState(targets.keepPct);

  const finish = async () => {
    setBusy(true);
    try {
      await setDone(true);
      onDone();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  };

  async function savePayday() {
    if (noPayday) return setStep(2);
    setBusy(true);
    try {
      const amount = payAmount.trim() ? parseAmount(payAmount) : 0;
      const salary = income_sources.find((s) => canonicalName(s.name) === 'salary')?.id ?? null;
      const p = { ...newPayday(payDay), amount: Number.isFinite(amount) && amount > 0 ? amount : 0, sourceId: salary };
      const auto = payAuto && p.amount > 0;
      await setPaydays({ enabled: true, items: [...paydays.items, { ...p, auto, autoFrom: auto ? today() : null }].slice(-8) });
      setStep(2);
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }

  async function saveBills() {
    setBusy(true);
    try {
      const billsCat = categories.find((c) => canonicalName(c.name) === 'bills')?.id ?? null;
      const subsCat = categories.find((c) => canonicalName(c.name) === 'subscriptions')?.id ?? billsCat;
      const added: string[] = [];
      for (const b of bills) {
        const amount = parseAmount(b.amount);
        if (!b.name.trim() || !(amount > 0)) continue;
        const day = Math.min(31, Math.max(1, Number(b.day) || 1));
        // Next time it's due: this month if the day hasn't passed yet, otherwise next month.
        let due = paydayIn(currentMonth(), { day, weekend: 'none' });
        if (due < today()) due = paydayIn(shiftMonth(currentMonth(), 1), { day, weekend: 'none' });
        const row = await insert('bills', {
          name: b.name.trim().slice(0, 80),
          amount,
          frequency: 'monthly',
          next_due: due,
          category_id: /stream/i.test(b.name) ? subsCat : billsCat,
          note: null,
        });
        if (b.auto) added.push(row.id);
      }
      if (added.length) await setAutoBills([...autoBills, ...added]);
      setStep(3);
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }

  async function saveKeep() {
    setBusy(true);
    try {
      if (keep !== targets.keepPct) await setTargets({ ...targets, keepPct: keep });
      setStep(4);
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }

  const steps = 5;
  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label={t("Set up Kasa")}>
      <div className="onboarding-card">
        <div className="onboarding-top">
          <div className="dots" aria-label={t("Step {0} of {1}", [step + 1, steps])}>
            {Array.from({ length: steps }, (_, i) => (
              <span key={i} className={i <= step ? 'on' : ''} />
            ))}
          </div>
          {step < 4 && (
            <button type="button" className="link-btn" onClick={() => void finish()} disabled={busy}>
              {t("Skip set-up")}
            </button>
          )}
        </div>

        {step === 0 && (
          <div className="stack">
            <h2>{t("Welcome to Kasa")}</h2>
            <p className="muted">{t("Three quick questions so your dashboard is useful from day one. You can change any of it later in Settings.")}</p>
            <ul className="onboarding-list">
              <li>{t("When you're paid – your months follow your payday.")}</li>
              <li>{t("Your regular bills – so you know what's really left.")}</li>
              <li>{t("How much you'd like to keep each month.")}</li>
            </ul>
            <button type="button" className="btn primary wide" onClick={() => setStep(1)}>
              {t("Let's go")}
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            <h2>{t("When are you paid?")}</h2>
            {!noPayday && (
              <>
                <div className="row-2">
                  <label className="field">
                    <span>{t("Day of the month")}</span>
                    <select value={payDay} onChange={(e) => setPayDay(Number(e.target.value))} aria-label={t("Payday")}>
                      {Array.from({ length: 31 }, (_, d) => d + 1).map((d) => (
                        <option key={d} value={d}>
                          {ord(d)}
                          {d >= 29 ? t(" (or last day)") : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>{t("Take-home pay (£)")}</span>
                    <input inputMode="decimal" placeholder={t("Optional")} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} aria-label={t("Take-home pay")} />
                  </label>
                </div>
                <label className="check-row">
                  <input type="checkbox" checked={payAuto} onChange={(e) => setPayAuto(e.target.checked)} />
                  <span>{t("Log my pay automatically each payday")}</span>
                </label>
              </>
            )}
            <label className="check-row">
              <input type="checkbox" checked={noPayday} onChange={(e) => setNoPayday(e.target.checked)} />
              <span>{t("I'm not paid on a set day each month")}</span>
            </label>
            <button type="button" className="btn primary wide" disabled={busy} onClick={() => void savePayday()}>
              {t("Next")}
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <h2>{t("Regular bills")}</h2>
            <p className="muted small" style={{ margin: 0 }}>{t("Fill in the ones you pay – leave the rest blank. Ticked bills are logged as spending automatically on the day.")}</p>
            <div className="onboarding-bills">
              {bills.map((b, i) => (
                <div key={i} className="onboarding-bill">
                  <input aria-label={t("Bill name")} value={b.name} onChange={(e) => setBills((xs) => xs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <input aria-label={`${b.name} amount`} inputMode="decimal" placeholder="£" value={b.amount} onChange={(e) => setBills((xs) => xs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
                  <select aria-label={`${b.name} day`} value={b.day} onChange={(e) => setBills((xs) => xs.map((x, j) => (j === i ? { ...x, day: e.target.value } : x)))}>
                    {Array.from({ length: 31 }, (_, d) => d + 1).map((d) => (
                      <option key={d} value={d}>
                        {ord(d)}
                      </option>
                    ))}
                  </select>
                  <input type="checkbox" className="mini-check" aria-label={t("Log {0} automatically", [b.name])} checked={b.auto} onChange={(e) => setBills((xs) => xs.map((x, j) => (j === i ? { ...x, auto: e.target.checked } : x)))} />
                </div>
              ))}
            </div>
            <button type="button" className="btn ghost small" onClick={() => setBills((xs) => [...xs, { name: '', amount: '', day: '1', auto: true }])}>
              <Icon name="plus" size={16} />{' '}{t("Another bill")}
            </button>
            <button type="button" className="btn primary wide" disabled={busy} onClick={() => void saveBills()}>
              {t("Next")}
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <h2>{t("How much would you like to keep?")}</h2>
            <p className="muted small" style={{ margin: 0 }}>
              {t("A share of each month's income to save. It's taken off your “safe to spend” figure so you don't spend it by accident.")}
            </p>
            <div className="keep-options">
              {[0, 5, 10, 15, 20, 25, 30].map((p) => (
                <button key={p} type="button" className={`chip${keep === p ? ' on' : ''}`} onClick={() => setKeep(p)}>
                  {p}%
                </button>
              ))}
            </div>
            {payAmount && parseAmount(payAmount) > 0 && keep > 0 && (
              <p className="muted small" style={{ margin: 0 }}>
                {tx("That's about {0} a month.", [money((parseAmount(payAmount) * keep) / 100)])}
              </p>
            )}
            <button type="button" className="btn primary wide" disabled={busy} onClick={() => void saveKeep()}>
              {t("Next")}
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="stack">
            <h2>{t("You're set")}</h2>
            <ul className="onboarding-list">
              <li>{tx("Tap {0} to log spending – it takes a couple of seconds.", [<strong>+</strong>])}</li>
              <li>{tx("Have a statement? Settings → {0} brings in past months.", [<strong>{t("Import a bank statement")}</strong>])}</li>
              <li>{tx("On iPhone, Share → {0} makes Kasa an app.", [<strong>{t("Add to Home Screen")}</strong>])}</li>
            </ul>
            <button type="button" className="btn primary wide" disabled={busy} onClick={() => void finish()}>
              {t("Start using Kasa")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
