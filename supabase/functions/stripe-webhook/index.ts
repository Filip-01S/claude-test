// Kasa – Stripe webhook (Supabase Edge Function, Deno).
//
// Stripe calls this when someone subscribes, renews, changes or cancels. It updates
// the person's Premium status in `profiles`. Secrets live only in Supabase
// (Edge Functions → Secrets), never in the app or this repository:
//   STRIPE_SECRET_KEY      – Stripe → Developers → API keys (restricted key with
//                            read access to Subscriptions is enough)
//   STRIPE_WEBHOOK_SECRET  – Stripe → Developers → Webhooks → your endpoint → Signing secret
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
//
// Deploy with "Verify JWT" turned OFF (Stripe can't send a Supabase login); every
// request is instead checked against Stripe's signature.
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

const ACTIVE = new Set(['active', 'trialing', 'past_due']);
const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

/** Copy a subscription's state onto the matching profile. */
async function applySubscription(sub: Stripe.Subscription, userId?: string | null) {
  // Current period end lives on the subscription items in newer API versions.
  const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const active = ACTIVE.has(sub.status);
  const patch = {
    stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    stripe_status: sub.status,
    premium_source: 'stripe',
    // Keep access until the end of the paid period, even after cancelling.
    premium_until: active || sub.cancel_at_period_end ? iso(periodEnd) : new Date().toISOString(),
  };
  const q = db.from('profiles').update(patch);
  const { error, count } = await (userId ? q.eq('id', userId) : q.eq('stripe_subscription_id', sub.id)).select('id', { count: 'exact', head: true });
  if (error) throw error;
  if (!count) console.warn('No profile matched subscription', sub.id, userId);
}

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
        // The app sends the person's account id as client_reference_id.
        const userId = s.client_reference_id;
        if (s.mode === 'subscription' && s.subscription && userId && /^[0-9a-f-]{36}$/.test(userId)) {
          const sub = await stripe.subscriptions.retrieve(typeof s.subscription === 'string' ? s.subscription : s.subscription.id);
          await applySubscription(sub, userId);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await applySubscription(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.paid': {
        const inv = event.data.object as Stripe.Invoice & { subscription?: string };
        const subId = inv.subscription ?? (inv as unknown as { parent?: { subscription_details?: { subscription?: string } } }).parent?.subscription_details?.subscription;
        if (subId) await applySubscription(await stripe.subscriptions.retrieve(subId));
        break;
      }
    }
  } catch (e) {
    console.error('Webhook handling failed', e);
    return new Response('Error', { status: 500 }); // Stripe retries
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
});
