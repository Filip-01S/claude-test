import { useEffect, useState } from 'react';
import { errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { nextPayday, normalisePayday, type Payday } from '../lib/features';
import { fromISODate, parseAmount, today } from '../lib/format';
import { disableLock, enableLock, lockEnabled, lockSupported } from '../lib/lock';
import { useMeta } from '../lib/meta';

const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export function PaydaySettings() {
  const [payday, setPayday] = useMeta('payday', normalisePayday);
  const { income_sources } = useData();
  const toast = useToast();
  const [amount, setAmount] = useState(payday.amount ? String(payday.amount) : '');
  const save = (p: Payday) =>
    void setPayday(p).then(
      () => toast({ text: 'Saved' }),
      (e) => toast({ text: errorText(e), error: true }),
    );

  return (
    <section className="card" id="payday-settings">
      <div className="setting-row">
        <div className="text">
          <strong>Payday countdown</strong>
          <span className="muted small">Shows days to payday and how much you can spend per day.</span>
        </div>
        <button type="button" role="switch" aria-checked={payday.enabled} aria-label="Payday countdown" className={`switch${payday.enabled ? ' on' : ''}`} onClick={() => save({ ...payday, enabled: !payday.enabled })} />
      </div>
      {payday.enabled && (
        <div className="form" style={{ marginTop: 8 }}>
          <div className="row-2">
            <label>
              Paid on the
              <select aria-label="Payday" value={payday.day} onChange={(e) => save({ ...payday, day: Number(e.target.value) })}>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {ord(d)}
                    {d >= 29 ? ' (or last day)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              If it's a weekend
              <select aria-label="Weekend rule" value={payday.weekend} onChange={(e) => save({ ...payday, weekend: e.target.value as Payday['weekend'] })}>
                <option value="before">Friday before</option>
                <option value="after">Monday after</option>
                <option value="none">Same day</option>
              </select>
            </label>
          </div>
          <div className="row-2">
            <label>
              Usual take-home (£)
              <input
                inputMode="decimal"
                placeholder="Optional"
                aria-label="Usual take-home pay"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onBlur={() => {
                  const v = amount.trim() ? parseAmount(amount) : 0;
                  if (Number.isFinite(v) && v !== payday.amount) save({ ...payday, amount: Math.max(0, v) });
                }}
              />
            </label>
            <label>
              Paid as
              <select aria-label="Pay income source" value={payday.sourceId ?? ''} onChange={(e) => save({ ...payday, sourceId: e.target.value || null })}>
                <option value="">Any income</option>
                {income_sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            Next payday: <strong>{longDate.format(fromISODate(nextPayday(today(), payday)))}</strong>
            {payday.amount > 0 ? '. If it isn’t logged by then, the dashboard offers a one-tap “Log it”.' : ''}
          </p>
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
        toast({ text: 'Face ID lock turned off' });
      } else {
        await enableLock(email);
        setOn(true);
        toast({ text: 'Face ID lock on' });
      }
    } catch (e) {
      const msg = errorText(e);
      toast({ text: /NotAllowed|abort|cancel/i.test(msg) ? 'Face ID setup was cancelled' : msg, error: true });
    }
  }

  return (
    <section className="card">
      <div className="setting-row">
        <div className="text">
          <strong>Lock with Face ID</strong>
          <span className="muted small">
            {supported === false
              ? 'Not available on this device or browser.'
              : 'Asks for Face ID (or your passcode) when you open Quid, and again after a minute in the background.'}
          </span>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label="Lock with Face ID" disabled={supported === false} className={`switch${on ? ' on' : ''}`} onClick={() => void toggle()} />
      </div>
      <p className="muted small" style={{ margin: '6px 0 0' }}>Set up separately on each device. Your data is still protected by your sign-in either way.</p>
    </section>
  );
}

export function ShortcutSettings() {
  const toast = useToast();
  const base = `${location.origin}${import.meta.env.BASE_URL}`;
  const example = `${base}#add?amount=4.50&note=Coffee`;
  const template = `${base}#add?amount=[Amount]&note=[Note]&save=1`;
  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      toast({ text: 'Copied' });
    } catch {
      toast({ text: 'Copy failed – press and hold to copy', error: true });
    }
  };
  return (
    <section className="card">
      <h3>Log with Siri</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        Make an iPhone Shortcut so you can say <em>“Hey Siri, log spending”</em>, tell it the amount and what it was, and it's saved
        – categorised automatically from the note.
      </p>
      <details className="howto">
        <summary>Set it up (2 minutes)</summary>
        <ol>
          <li>Open the <strong>Shortcuts</strong> app → <strong>+</strong> → name it <strong>Log spending</strong>.</li>
          <li>Add <strong>Ask for Input</strong> → type <strong>Number</strong>, prompt “How much?”.</li>
          <li>Add another <strong>Ask for Input</strong> → type <strong>Text</strong>, prompt “What for?”.</li>
          <li>
            Add <strong>URL</strong> and paste the link below, then replace <code>[Amount]</code> and <code>[Note]</code> with the two
            “Provided Input” variables.
          </li>
          <li>Add <strong>Open URLs</strong>. Done – try “Hey Siri, log spending”.</li>
        </ol>
        <div className="copy-box">
          <code>{template}</code>
          <button type="button" className="btn small" onClick={() => void copy(template)}>
            Copy
          </button>
        </div>
        <p className="muted small">
          Shortcuts open links in Safari, which keeps its own sign-in – log in to Quid in Safari once and it stays signed in.
          Leave off <code>&amp;save=1</code> if you'd rather check before saving. You can also add <code>&amp;category=Groceries</code>.
        </p>
        <a className="btn ghost small" href={example}>
          Try it: open a £4.50 coffee entry
        </a>
      </details>
    </section>
  );
}
