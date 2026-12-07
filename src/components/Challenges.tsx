import { useState } from 'react';
import { useData } from '../lib/data';
import { useMeta } from '../lib/meta';
import { LockBadge, PremiumTeaser, usePremium } from '../lib/premium';
import { noSpendDays, normaliseChallenges, roundUps, week52, type Challenge, type ChallengeType } from '../lib/challenges';
import { money, today, ukDate } from '../lib/format';
import { t, tp } from '../lib/i18n';
import { Icon, Sheet, errorText, useToast } from './ui';

const read = (raw: unknown) => normaliseChallenges(raw);
const TYPES: { type: ChallengeType; title: () => string; about: () => string }[] = [
  { type: 'week52', title: () => t('52-week challenge'), about: () => t('Save £1 in week 1, £2 in week 2 and so on. After a year you’ll have £1,378.') },
  { type: 'nospend', title: () => t('No-spend days'), about: () => t('Count the days you don’t spend anything. Kasa ticks them off from your entries.') },
  { type: 'roundup', title: () => t('Round-ups'), about: () => t('Round every purchase up to the next pound and put the change into a goal.') },
];

/** Goals page: savings challenges. */
export function Challenges() {
  const { locked, enabled } = usePremium();
  const [list, setList] = useMeta('challenges', read);
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  if (!enabled('challenges')) return null;
  if (locked('challenges')) return <PremiumTeaser feature="challenges" compact />;

  const save = (next: Challenge[], msg?: string) =>
    setList(next).then(
      () => msg && toast({ text: msg }),
      (e) => toast({ text: errorText(e), error: true }),
    );
  const patch = (id: string, p: Partial<Challenge>, msg?: string) => save(list.map((c) => (c.id === id ? { ...c, ...p } : c)), msg);
  const stop = (c: Challenge) => {
    if (confirm(t('Stop this challenge? Its progress will be removed.'))) void save(list.filter((x) => x.id !== c.id), t('Challenge stopped'));
  };

  return (
    <section className="card challenges" id="challenges">
      <div className="card-head">
        <h3>
          {t('Savings challenges')} <LockBadge feature="challenges" />
        </h3>
        {list.length < 3 && (
          <button type="button" className="btn small soft" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} /> {t('Start one')}
          </button>
        )}
      </div>
      {!list.length && <p className="muted small" style={{ margin: 0 }}>{t('A little game that makes saving a habit. Pick one to start.')}</p>}
      <div className="challenge-list">
        {list.map((c) =>
          c.type === 'week52' ? (
            <Week52 key={c.id} c={c} onTick={(n) => patch(c.id, { ticks: [...(c.ticks ?? []), n] }, t('Week {0} done – nice!', [n]))} onStop={() => stop(c)} />
          ) : c.type === 'nospend' ? (
            <NoSpend key={c.id} c={c} onTarget={(n) => patch(c.id, { target: n })} onStop={() => stop(c)} />
          ) : (
            <RoundUp key={c.id} c={c} onMoved={(amount) => patch(c.id, { moved: (c.moved ?? 0) + amount })} onStop={() => stop(c)} />
          ),
        )}
      </div>
      {adding && (
        <Sheet title={t('Start a challenge')} onClose={() => setAdding(false)}>
          <div className="stack">
            {TYPES.filter((x) => !list.some((c) => c.type === x.type)).map((x) => (
              <button
                key={x.type}
                type="button"
                className="card challenge-pick"
                onClick={() => {
                  setAdding(false);
                  void save([...list, { id: `ch-${Date.now().toString(36)}`, type: x.type, started: today(), unit: 1, ticks: [], target: 8, moved: 0 }], t('Challenge started'));
                }}
              >
                <strong>{x.title()}</strong>
                <span className="muted small">{x.about()}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </section>
  );
}

function Head({ title, sub, onStop }: { title: string; sub: string; onStop: () => void }) {
  return (
    <div className="challenge-head">
      <div>
        <strong>{title}</strong>
        <span className="muted small">{sub}</span>
      </div>
      <button type="button" className="icon-btn" aria-label={t('Stop {0}', [title])} onClick={onStop}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="track">
      <div className="fill" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </div>
  );
}

function Week52({ c, onTick, onStop }: { c: Challenge; onTick: (n: number) => void; onStop: () => void }) {
  const w = week52(c, today());
  return (
    <div className="challenge" data-type="week52">
      <Head title={t('52-week challenge')} sub={t('Week {0} of 52 · started {1}', [w.week, ukDate(c.started)])} onStop={onStop} />
      <div className="challenge-figures">
        <span className="challenge-big">{money(w.saved)}</span>
        <span className="muted small">{t('of {0}', [money(w.goal)])}</span>
      </div>
      <Bar value={w.saved / w.goal} />
      {w.done ? (
        <p className="small" style={{ margin: 0 }}>{t('All 52 weeks done. Amazing!')}</p>
      ) : (
        <>
          {w.behind > 1 && <p className="muted small" style={{ margin: 0 }}>{tp(w.behind, '{n} week to catch up on', '{n} weeks to catch up on')}</p>}
          <button type="button" className="btn primary small" onClick={() => w.next && onTick(w.next)}>
            {t('I’ve saved {0} for week {1}', [money(w.nextAmount), w.next ?? ''])}
          </button>
        </>
      )}
    </div>
  );
}

function NoSpend({ c, onTarget, onStop }: { c: Challenge; onTarget: (n: number) => void; onStop: () => void }) {
  const { expenses } = useData();
  const d = noSpendDays(expenses, today(), c.started);
  const target = c.target ?? 8;
  return (
    <div className="challenge" data-type="nospend">
      <Head title={t('No-spend days')} sub={t('This month · goal {0} days', [target])} onStop={onStop} />
      <div className="challenge-figures">
        <span className="challenge-big">{tp(d.count, '{n} day', '{n} days')}</span>
        {d.streak > 1 && <span className="pill ok">{t('{0}-day streak', [d.streak])}</span>}
      </div>
      <Bar value={d.count / target} />
      <div className="nospend-dots" aria-hidden="true">
        {d.days.map((x) => (
          <i key={x.date} className={x.spent ? '' : 'on'} title={ukDate(x.date)} />
        ))}
      </div>
      <label className="inline-field small">
        {t('Goal per month')}
        <select value={target} onChange={(e) => onTarget(Number(e.target.value))}>
          {[4, 6, 8, 10, 12, 15, 20].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

function RoundUp({ c, onMoved, onStop }: { c: Challenge; onMoved: (n: number) => void; onStop: () => void }) {
  const { expenses, savings_goals, update } = useData();
  const toast = useToast();
  const r = roundUps(expenses, c);
  const [goal, setGoal] = useState(savings_goals[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  async function move() {
    const g = savings_goals.find((x) => x.id === goal);
    if (!g || r.waiting <= 0) return;
    setBusy(true);
    try {
      await update('savings_goals', g.id, { saved_amount: Math.round((g.saved_amount + r.waiting) * 100) / 100 });
      onMoved(r.waiting);
      toast({ text: t('{0} added to {1}', [money(r.waiting), g.name]) });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="challenge" data-type="roundup">
      <Head title={t('Round-ups')} sub={tp(r.purchases, '{n} purchase since {0}', '{n} purchases since {0}').replace('{0}', ukDate(c.started))} onStop={onStop} />
      <div className="challenge-figures">
        <span className="challenge-big">{money(r.waiting)}</span>
        <span className="muted small">{t('ready to save · {0} saved so far', [money(c.moved ?? 0)])}</span>
      </div>
      {savings_goals.length ? (
        <div className="add-row" style={{ marginTop: 0 }}>
          <select value={goal} aria-label={t('Goal')} onChange={(e) => setGoal(e.target.value)}>
            {savings_goals.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <button type="button" className="btn primary" disabled={busy || r.waiting <= 0} onClick={() => void move()}>
            {t('Add to goal')}
          </button>
        </div>
      ) : (
        <p className="muted small" style={{ margin: 0 }}>{t('Create a goal to put your round-ups in.')}</p>
      )}
      <p className="muted small" style={{ margin: 0 }}>{t('Move the money in your banking app too – Kasa only keeps track.')}</p>
    </div>
  );
}
