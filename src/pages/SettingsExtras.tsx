import { useEffect, useState } from 'react';
import { Icon, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { newPayday, nextPayday, normalisePaydays, type Payday, type PaydaySettings } from '../lib/features';
import { fromISODate, parseAmount, today } from '../lib/format';
import { disableLock, enableLock, lockEnabled, lockSupported } from '../lib/lock';
import { useMeta } from '../lib/meta';
import { t, tx, locale } from '../lib/i18n';
import { usePremium } from '../lib/premium';
import { unlockName } from '../lib/unlockName';

const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const longDate = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

export function PaydaySettings() {
  const { locked, enabled, openUpgrade } = usePremium();
  const [settings, setSettings] = useMeta('payday', normalisePaydays);
  const { income_sources } = useData();
  const toast = useToast();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const save = (next: PaydaySettings, msg = t("Saved")) =>
    void setSettings(next).then(
      () => toast({ text: msg }),
      (e) => toast({ text: errorText(e), error: true }),
    );
  const patch = (id: string, p: Partial<Payday>, msg?: string) => save({ ...settings, items: settings.items.map((x) => (x.id === id ? { ...x, ...p } : x)) }, msg);

  function toggle() {
    // Turning on for the first time starts you with one payday.
    if (!settings.enabled && !settings.items.length) save({ enabled: true, items: [newPayday()] });
    else save({ ...settings, enabled: !settings.enabled });
  }

  return (
    <section className="card" id="payday-settings">
      <div className="setting-row">
        <div className="text">
          <strong>{t("Paydays")}</strong>
          <span className="muted small">{t("Countdown to your next pay and how much you can spend per day. Add one for each way you're paid.")}</span>
        </div>
        <button type="button" role="switch" aria-checked={settings.enabled} aria-label={t("Payday countdown")} className={`switch${settings.enabled ? ' on' : ''}`} onClick={toggle} />
      </div>
      {settings.enabled && (
        <div className="form" style={{ marginTop: 8 }}>
          {settings.items.map((p, i) => (
            <div key={p.id} className="payday-edit">
              <div className="payday-edit-head">
                <strong>{tx("Payday {0}", [i + 1])}</strong>
                {settings.items.length > 1 && (
                  <button type="button" className="icon-btn danger-text" aria-label={t("Remove payday {0}", [i + 1])} onClick={() => save({ ...settings, items: settings.items.filter((x) => x.id !== p.id) }, t("Payday removed"))}>
                    <Icon name="trash" size={18} />
                  </button>
                )}
              </div>
              <div className="row-2">
                <label>
                  {t("Paid on the")}
                  <select aria-label={t("Payday {0} day", [i + 1])} value={p.day} onChange={(e) => patch(p.id, { day: Number(e.target.value) })}>
                    {Array.from({ length: 31 }, (_, d) => d + 1).map((d) => (
                      <option key={d} value={d}>
                        {ord(d)}
                        {d >= 29 ? t(" (or last day)") : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("If it's a weekend")}
                  <select aria-label={t("Payday {0} weekend rule", [i + 1])} value={p.weekend} onChange={(e) => patch(p.id, { weekend: e.target.value as Payday['weekend'] })}>
                    <option value="before">{t("Friday before")}</option>
                    <option value="after">{t("Monday after")}</option>
                    <option value="none">{t("Same day")}</option>
                  </select>
                </label>
              </div>
              <div className="row-2">
                <label>
                  {t("Usual amount (£)")}
                  <input
                    inputMode="decimal"
                    placeholder={t("Optional")}
                    aria-label={t("Payday {0} amount", [i + 1])}
                    value={amounts[p.id] ?? (p.amount ? String(p.amount) : '')}
                    onChange={(e) => setAmounts((a) => ({ ...a, [p.id]: e.target.value }))}
                    onBlur={() => {
                      const raw = amounts[p.id];
                      if (raw === undefined) return;
                      const v = raw.trim() ? parseAmount(raw) : 0;
                      if (Number.isFinite(v) && v !== p.amount) patch(p.id, { amount: Math.max(0, v) });
                    }}
                  />
                </label>
                <label>
                  {t("Paid as")}
                  <select aria-label={t("Payday {0} source", [i + 1])} value={p.sourceId ?? ''} onChange={(e) => patch(p.id, { sourceId: e.target.value || null })}>
                    <option value="">{t("Any income")}</option>
                    {income_sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {enabled('auto_entries') && <label className="check-row">
                <input
                  type="checkbox"
                  checked={p.auto && !locked('auto_entries')}
                  disabled={!(p.amount > 0)}
                  onChange={(e) =>
                    locked('auto_entries')
                      ? openUpgrade('auto_entries')
                      : patch(p.id, { auto: e.target.checked, autoFrom: e.target.checked ? today() : null }, e.target.checked ? t("Pay will be logged automatically") : t("Saved"))
                  }
                />
                <span>{p.amount > 0 ? t("Log this pay as income automatically on payday") : t("Add the usual amount to log it automatically on payday")}</span>
              </label>}
              <p className="muted small" style={{ margin: 0 }}>
                {tx("Next: {0}", [<strong>{longDate.format(fromISODate(nextPayday(today(), p)))}</strong>])}
              </p>
            </div>
          ))}
          {settings.items.length < 8 && (
            <button
              type="button"
              className="btn ghost wide"
              onClick={() => save({ ...settings, items: [...settings.items, newPayday(settings.items.some((x) => x.day === 15) ? 28 : 15)] }, t("Payday added"))}
            >
              <Icon name="plus" size={18} />{' '}{t("Add another payday")}
            </button>
          )}
          <p className="muted small" style={{ margin: 0 }}>{t("With an amount set, the dashboard offers a one-tap “Log it” if that pay isn't logged by payday.")}</p>
        </div>
      )}
    </section>
  );
}

export function LockSettings({ email }: { email: string }) {
  const toast = useToast();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [on, setOn] = useState(lockEnabled);
  useEffect(() => {
    void lockSupported().then(setSupported);
  }, []);

  async function toggle() {
    try {
      if (on) {
        disableLock();
        setOn(false);
        toast({ text: t('{0} lock turned off', [unlockName()]) });
      } else {
        await enableLock(email);
        setOn(true);
        toast({ text: t('{0} lock on', [unlockName()]) });
      }
    } catch (e) {
      const msg = errorText(e);
      toast({ text: /NotAllowed|abort|cancel/i.test(msg) ? t('Lock setup was cancelled') : msg, error: true });
    }
  }

  return (
    <section className="card">
      <div className="setting-row">
        <div className="text">
          <strong>{t('Lock with {0}', [unlockName()])}</strong>
          <span className="muted small">
            {supported === false
              ? t("Not available on this device or browser.")
              : t('Asks for {0} when you open Kasa, and again after a minute in the background.', [unlockName()])}
          </span>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label={t('Lock with {0}', [unlockName()])} disabled={supported === false} className={`switch${on ? ' on' : ''}`} onClick={() => void toggle()} />
      </div>
      <p className="muted small" style={{ margin: '6px 0 0' }}>{t("Set up separately on each device. Your data is still protected by your sign-in either way.")}</p>
    </section>
  );
}

export function ShortcutSettings() {
  const toast = useToast();
  const base = `${location.origin}${import.meta.env.BASE_URL}`;
  const example = `${base}#add?amount=4.50&note=Coffee`;
  const template = `${base}#add?amount=[Amount]&note=[Note]&save=1`;
  const copy = async (tt: string) => {
    try {
      await navigator.clipboard.writeText(tt);
      toast({ text: t("Copied") });
    } catch {
      toast({ text: t("Copy failed – press and hold to copy"), error: true });
    }
  };
  return (
    <section className="card">
      <h3>{t("Log with Siri")}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {tx("Make an iPhone Shortcut so you can say {0}, tell it the amount and what it was, and it's saved – categorised automatically from the note.", [<em>{t("“Hey Siri, log spending”")}</em>])}
      </p>
      <details className="howto">
        <summary>{t("Set it up (2 minutes)")}</summary>
        <ol>
          <li>{tx("Open the {0} app → {1} → name it {2}.", [<strong>{t("Shortcuts")}</strong>, <strong>+</strong>, <strong>{t("Log spending")}</strong>])}</li>
          <li>{tx("Add {0} → type {1}, prompt “How much?”.", [<strong>{t("Ask for Input")}</strong>, <strong>{t("Number")}</strong>])}</li>
          <li>{tx("Add another {0} → type {1}, prompt “What for?”.", [<strong>{t("Ask for Input")}</strong>, <strong>{t("Text")}</strong>])}</li>
          <li>
            {tx("Add {0} and paste the link below, then replace {1} and {2} with the two “Provided Input” variables.", [<strong>{t("URL")}</strong>, <code>{t("[Amount]")}</code>, <code>{t("[Note]")}</code>])}
          </li>
          <li>{tx("Add {0}. Done – try “Hey Siri, log spending”.", [<strong>{t("Open URLs")}</strong>])}</li>
        </ol>
        <div className="copy-box">
          <code>{template}</code>
          <button type="button" className="btn small" onClick={() => void copy(template)}>
            {t("Copy")}
          </button>
        </div>
        <p className="muted small">
          {tx("Shortcuts open links in Safari, which keeps its own sign-in – log in to Kasa in Safari once and it stays signed in. Leave off {0} if you'd rather check before saving. You can also add {1}.", [<code>{t("&save=1")}</code>, <code>{t("&category=Groceries")}</code>])}
        </p>
        <a className="btn ghost small" href={example}>
          {t("Try it: open a £4.50 coffee entry")}
        </a>
      </details>
    </section>
  );
}
