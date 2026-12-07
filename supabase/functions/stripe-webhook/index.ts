import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

const ACTIVE = new Set(['active', 'trialing', 'past_due']);
const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

function statusOf(sub: Stripe.Subscription) {
  if ((sub.status === 'active' || sub.status === 'trialing') && (sub.cancel_at_period_end || sub.cancel_at)) return 'cancel_at_period_end';
  return sub.status;
}

async function applySubscription(subId: string, userId?: string | null) {
  const sub = await stripe.subscriptions.retrieve(subId);
  const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const active = ACTIVE.has(sub.status);
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const price = sub.items?.data?.[0]?.price;
  const patch = {
    premium_tier: await tierOf(price),
    premium_interval: price?.recurring?.interval === 'year' ? 'year' : 'month',
    stripe_customer_id: customer,
    stripe_subscription_id: sub.id,
    stripe_status: statusOf(sub),
    premium_source: 'stripe',
    premium_until: active ? iso(periodEnd) : new Date().toISOString(),
  };
  const uid = [userId, sub.metadata?.kasa_user_id].find((x) => x && UUID.test(x));
  const attempts = [
    ...(uid ? [(q: ReturnType<typeof update>) => q.eq('id', uid)] : []),
    (q: ReturnType<typeof update>) => q.eq('stripe_subscription_id', sub.id),
    (q: ReturnType<typeof update>) => q.eq('stripe_customer_id', customer),
  ];
  for (const where of attempts) {
    const { data, error, count } = await where(update(patch)).select('id');
    if (error) throw error;
    if (count) {
      if (sub.status === 'active' && data?.[0]?.id) await rewardReferral(data[0].id as string);
      return;
    }
  }
  console.warn('No profile matched subscription', sub.id);
}

async function rewardReferral(referred: string) {
  const { data, error } = await db.rpc('reward_referral', { referred_user: referred });
  if (error) {
    if (!/reward_referral|function/i.test(error.message)) console.warn('Referral reward failed', error.message);
    return;
  }
  const r = data as { reward?: string; customer?: string; amount?: number } | null;
  if (r?.reward === 'credit' && r.customer && Number(r.amount) > 0) {
    await stripe.customers.createBalanceTransaction(
      r.customer,
      { amount: -Math.round(Number(r.amount) * 100), currency: 'gbp', description: 'Kasa Finance: thanks for inviting a friend' },
      { idempotencyKey: `kasa-referral-${referred}` },
    );
  }
}
async function tierOf(price?: Stripe.Price | null): Promise<'plus' | 'pro'> {
  const meta = price?.metadata?.kasa_tier;
  if (meta === 'plus' || meta === 'pro') return meta;
  if (price?.id) {
    const { data } = await db.from('app_settings').select('plans').eq('id', 1).maybeSingle();
    const pro = data?.plans?.pro ?? {};
    if (price.id === pro.monthly_price || price.id === pro.yearly_price) return 'pro';
  }
  return 'plus';
}
const update = (patch: Record<string, unknown>) => db.from('profiles').update(patch, { count: 'exact' });
const UUID = /^[0-9a-f-]{36}$/;
const subIdOf = (inv: Stripe.Invoice) =>
  (inv as unknown as { subscription?: string }).subscription ??
  (inv as unknown as { parent?: { subscription_details?: { subscription?: string } } }).parent?.subscription_details?.subscription;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const signature = req.headers.get('Stripe-Signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '', undefined, cryptoProvider);
  } catch (e) {
    console.warn('Bad signature', (e as Error).message);
    return new Response('Bad signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === 'payment' && s.metadata?.kasa_gift === '1' && s.payment_status === 'paid') {
          const months = Number(s.metadata.kasa_months);
          const { error } = await db.rpc('create_gift', {
            session: s.id,
            buyer_id: UUID.test(s.metadata.kasa_user_id ?? '') ? s.metadata.kasa_user_id : null,
            gift_tier: s.metadata.kasa_tier === 'pro' ? 'pro' : 'plus',
            gift_months: [1, 3, 12].includes(months) ? months : 1,
            paid: (s.amount_total ?? 0) / 100,
          });
          if (error) throw error;
          break;
        }
        if (s.mode === 'subscription' && s.subscription) {
          await applySubscription(typeof s.subscription === 'string' ? s.subscription : s.subscription.id, s.client_reference_id);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await applySubscription((event.data.object as Stripe.Subscription).id);
        break;
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const subId = subIdOf(event.data.object as Stripe.Invoice);
        if (subId) await applySubscription(subId);
        break;
      }
    }
  } catch (e) {
    console.error('Webhook handling failed', e);
    return new Response('Error', { status: 500 });
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
});
