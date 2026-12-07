// Invite friends (referrals) and gift codes (migration 015).
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { money, plansOf, usePremium, type Tier } from '../lib/premium';
import { useProfile } from '../lib/profile';
import { t, tp, lang } from '../lib/i18n';
import { ukDate } from '../lib/format';
import { Icon, Sheet, errorText, useToast } from './ui';

const APP = `${location.origin}${import.meta.env.BASE_URL}`;

async function shareText(text: string, url: string | undefined, copied: string, toast: ReturnType<typeof useToast>) {
  try {
    if (navigator.share) await navigator.share({ text, ...(url ? { url } : {}) });
    else {
      await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
      toast({ text: copied });
    }
  } catch {
    /* cancelled */
  }
}

/** After signing in: claim the invite link this person arrived with, once. */
export function ClaimReferral() {
  const { profile } = useProfile();
  useEffect(() => {
    if (!profile?.approved) return;
    let code: string | null = null;
    try {
      code = localStorage.getItem('kasa-ref');
    } catch {
      return;
    }
    if (!code) return;
    void supabase.rpc('claim_referral', { code }).then(({ error }) => {
      // Keep it for next time only if the request didn't get through.
      if (!error || !/fetch|network/i.test(error.message)) {
        try {
          localStorage.removeItem('kasa-ref');
        } catch {
          /* ignore */
        }
      }
    });
  }, [profile?.approved]);
  return null;
}

/** Settings: your invite link. */
export function ReferralCard() {
  const { settings } = usePremium();
  const toast = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [stats, setStats] = useState<{ joined: number; rewarded: number } | null>(null);
  const days = settings?.referral_days ?? 0;
  const on = !!settings?.paywall_enabled && days > 0;
  useEffect(() => {
    if (!on) return;
    void supabase.rpc('my_referral_code').then(({ data }) => typeof data === 'string' && setCode(data));
    void supabase
      .from('referrals')
      .select('referrer, rewarded_at')
      .then(({ data }) => {
        const mine = (data ?? []) as { referrer: string; rewarded_at: string | null }[];
        // Rows where I'm the one who was invited don't count.
        void supabase.auth.getSession().then(({ data: s }) => {
          const me = s.session?.user.id;
          const list = mine.filter((r) => r.referrer === me);
          setStats({ joined: list.length, rewarded: list.filter((r) => r.rewarded_at).length });
        });
      });
  }, [on]);
  if (!on || !code) return null;
  const link = `${APP}?signup&ref=${code}`;
  return (
    <section className="card growth-card" id="invite-friends">
      <h3>{t('Invite friends')}</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        {days === 30
          ? t('When a friend you invite starts paying for Premium, you get a month of Plus free – or a month off your bill if you already pay.')
          : t('When a friend you invite starts paying for Premium, you get {0} days of Plus free – or a month off your bill if you already pay.', [days])}
      </p>
      <div className="invite-link">
        <code>{link.replace(/^https?:\/\//, '')}</code>
      </div>
      <button type="button" className="btn primary wide" onClick={() => void shareText(t('I use Kasa to keep on top of my money – try it:'), link, t('Link copied'), toast)}>
        <Icon name="up" size={16} /> {t('Share my invite link')}
      </button>
      {stats && stats.joined > 0 && (
        <p className="muted small" style={{ margin: 0 }}>
          {tp(stats.joined, '{n} friend joined', '{n} friends joined')} · {tp(stats.rewarded, '{n} reward earned', '{n} rewards earned')}
        </p>
      )}
    </section>
  );
}

interface Gift {
  code: string;
  tier: Tier;
  months: number;
  buyer: string | null;
  created_at: string;
  redeemed_at: string | null;
  redeemed_by: string | null;
}

async function myGifts(): Promise<Gift[]> {
  const { data } = await supabase.from('gifts').select('code, tier, months, buyer, created_at, redeemed_at, redeemed_by').order('created_at', { ascending: false });
  return (data as Gift[]) ?? [];
}

const monthsText = (n: number) => tp(n, '{n} month', '{n} months');

/** Settings: buy a gift, see codes you bought, or redeem one. */
export function GiftCard() {
  const { settings, reload } = usePremium();
  const { profile, refresh } = useProfile();
  const toast = useToast();
  const [buying, setBuying] = useState(false);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const on = !!settings?.paywall_enabled && !!settings?.gifts_enabled;
  useEffect(() => {
    if (on) void myGifts().then(setGifts);
  }, [on]);
  if (!on || !settings) return null;
  const bought = gifts.filter((g) => g.buyer === profile?.id);
  const plans = plansOf(settings);

  async function redeem() {
    setBusy(true);
    const { data, error } = await supabase.rpc('redeem_gift', { gift_code: code });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    const g = data as { tier: Tier; months: number };
    setCode('');
    await Promise.all([refresh(), reload()]);
    toast({ text: t('Gift redeemed: {0} for {1}. Enjoy!', [plans[g.tier].name, monthsText(g.months)]) });
  }

  return (
    <section className="card growth-card" id="gifts">
      <h3>{t('Gifts')}</h3>
      <button type="button" className="btn soft wide" onClick={() => setBuying(true)}>
        <Icon name="star" size={16} /> {t('Give Kasa Premium as a gift')}
      </button>
      {bought.length > 0 && (
        <ul className="gift-list">
          {bought.map((g) => (
            <GiftRow key={g.code} g={g} name={plans[g.tier].name} />
          ))}
        </ul>
      )}
      <label className="field" style={{ marginTop: 6 }}>
        <span>{t('Got a gift code?')}</span>
        <div className="add-row" style={{ marginTop: 0 }}>
          <input aria-label={t('Gift code')} placeholder="XXXX XXXX XXXX" autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="btn primary" disabled={busy || code.replace(/\W/g, '').length < 12} onClick={() => void redeem()}>
            {t('Redeem')}
          </button>
        </div>
      </label>
      {buying && <BuyGift onClose={() => setBuying(false)} />}
    </section>
  );
}

function GiftRow({ g, name }: { g: Gift; name: string }) {
  const toast = useToast();
  const pretty = g.code.replace(/(.{4})(?=.)/g, '$1 ');
  return (
    <li className={`gift-row${g.redeemed_at ? ' used' : ''}`}>
      <div>
        <strong>{t('{0} · {1}', [name, monthsText(g.months)])}</strong>
        <span className="muted small">{g.redeemed_at ? t('Redeemed {0}', [ukDate(g.redeemed_at.slice(0, 10))]) : t('Bought {0} · not used yet', [ukDate(g.created_at.slice(0, 10))])}</span>
      </div>
      {!g.redeemed_at && (
        <>
          <code className="gift-code">{pretty}</code>
          <button
            type="button"
            className="btn small soft"
            onClick={() => void shareText(t('A gift for you: {0} of Kasa {1}. Open Kasa → Settings → Gifts and enter {2}', [monthsText(g.months), name, pretty]), APP, t('Code copied'), toast)}
          >
            {t('Share')}
          </button>
        </>
      )}
    </li>
  );
}

function BuyGift({ onClose }: { onClose: () => void }) {
  const { settings } = usePremium();
  const toast = useToast();
  const plans = plansOf(settings);
  const proOn = plans.pro.enabled !== false && !!settings?.plans;
  const [tier, setTier] = useState<Tier>('plus');
  const [months, setMonths] = useState(3);
  const [busy, setBusy] = useState(false);
  const p = plans[tier];
  const price = months === 12 && (p.yearly_amount ?? 0) > 0 ? p.yearly_amount! : (p.monthly_amount ?? 0) * months;

  async function go() {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('stripe-billing', { body: { action: 'gift', plan: tier, months, lang: lang() } });
    if (!error && data?.url) {
      location.href = data.url as string;
      return;
    }
    setBusy(false);
    toast({ text: t('Gifts aren’t available right now. Please try again later.'), error: true });
  }

  return (
    <Sheet title={t('Give Kasa Premium')} onClose={onClose}>
      <div className="stack">
        {proOn && (
          <div className="segmented" role="radiogroup" aria-label={t('Plan')}>
            {(['plus', 'pro'] as const).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={tier === x} className={tier === x ? 'on' : ''} onClick={() => setTier(x)}>
                {plans[x].name}
              </button>
            ))}
          </div>
        )}
        <div className="segmented" role="radiogroup" aria-label={t('How long')}>
          {[1, 3, 12].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={months === n} className={months === n ? 'on' : ''} onClick={() => setMonths(n)}>
              {monthsText(n)}
            </button>
          ))}
        </div>
        <p className="gift-price">
          <strong>{money(Math.round(price * 100) / 100)}</strong> <span className="muted small">{t('one payment – no subscription')}</span>
        </p>
        <p className="muted small" style={{ margin: 0 }}>{t('After paying you get a code to pass on. Whoever enters it gets {0} for {1}. Codes don’t expire.', [p.name, monthsText(months)])}</p>
        <button type="button" className="btn primary wide" disabled={busy} onClick={() => void go()}>
          {t('Continue to secure payment')}
        </button>
      </div>
    </Sheet>
  );
}

/** Back from paying for a gift: show the new code once the webhook has made it. */
export function GiftThanks() {
  const { settings } = usePremium();
  const [open, setOpen] = useState(() => location.hash === '#gift-thanks');
  const [gift, setGift] = useState<Gift | null>(null);
  useEffect(() => {
    if (!open) return;
    history.replaceState(null, '', location.pathname);
    let n = 0;
    const check = async () => {
      const list = await myGifts();
      const fresh = list.find((g) => !g.redeemed_at && Date.now() - Date.parse(g.created_at) < 30 * 60e3);
      if (fresh) setGift(fresh);
      return !!fresh;
    };
    void check();
    const id = setInterval(() => {
      void check().then((done) => (done || ++n > 10) && clearInterval(id));
    }, 3000);
    return () => clearInterval(id);
  }, [open]);
  if (!open) return null;
  const name = gift ? plansOf(settings)[gift.tier].name : '';
  return (
    <Sheet title={t('Thank you!')} onClose={() => setOpen(false)}>
      <div className="stack">
        {gift ? (
          <>
            <p>{t('Here’s your gift code for {0} of {1}:', [monthsText(gift.months), name])}</p>
            <ul className="gift-list">
              <GiftRow g={gift} name={name} />
            </ul>
            <p className="muted small">{t('You can find it again any time in Settings → Gifts.')}</p>
          </>
        ) : (
          <p className="muted">{t('Payment received – making your gift code…')}</p>
        )}
        <button type="button" className="btn primary wide" onClick={() => setOpen(false)}>
          {t('Done')}
        </button>
      </div>
    </Sheet>
  );
}
