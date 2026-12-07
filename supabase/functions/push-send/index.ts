// Kasa – send due reminders as push notifications (Supabase Edge Function, Deno).
//
// Called every few minutes by a scheduled job (see docs/notifications-setup.md). It
// sends reminders whose time has come to each of the person's devices, marks them
// sent, and forgets devices that have unsubscribed. It never reads anyone's finances:
// the app on the person's device writes the reminder text.
//
// Secrets (Supabase → Edge Functions → Secrets; never in the app or repository):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY – from `npx web-push generate-vapid-keys`
//   VAPID_SUBJECT                        – mailto:you@example.com (contact for push services)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
//
// Calling it early or twice is harmless: it only ever sends what's due, once.
import webpush from 'npm:web-push@3.6.7';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<{ statusCode: number }>;

export async function sendDue(db: SupabaseClient, send: Sender, now = new Date()) {
  const { data: due, error } = await db
    .from('scheduled_notifications')
    .select('id, user_id, title, body, url, tag')
    .is('sent_at', null)
    .lte('send_at', now.toISOString())
    .gte('send_at', new Date(now.getTime() - 2 * 86_400_000).toISOString()) // don't send very stale ones
    .limit(500);
  if (error) throw error;
  if (!due?.length) return { sent: 0, skipped: 0, removed: 0 };

  // Respect the paywall: if notifications need a plan, only accounts on that plan get them.
  // (select * so this works before and after the plans migration, 011.)
  const { data: settings } = await db.from('app_settings').select('*').eq('id', 1).maybeSingle();
  const tiers = (settings?.feature_tiers ?? null) as Record<string, string> | null;
  const needs = tiers ? tiers.notifications : (settings?.premium_features as string[] | undefined)?.includes('notifications') ? 'plus' : undefined;
  const switchedOff = ((settings?.disabled_features ?? []) as string[]).includes('notifications');
  const gated = !!settings?.paywall_enabled && !!needs;
  const users = [...new Set(due.map((d) => d.user_id as string))];
  const allowed = new Set<string>(switchedOff ? [] : users);
  if (gated && !switchedOff) {
    const { data: profiles } = await db.from('profiles').select('*').in('id', users);
    allowed.clear();
    for (const p of profiles ?? []) {
      const paid = p.premium_source === 'lifetime' || (p.premium_until && Date.parse(p.premium_until) > now.getTime());
      const tier = p.is_admin && settings!.admin_bypass ? 'pro' : paid ? (p.premium_tier ?? 'plus') : null;
      if (tier && (needs === 'plus' || tier === 'pro')) allowed.add(p.id);
    }
    // Family plan (migration 014): someone paying for Pro covers their household.
    for (const id of users.filter((u) => !allowed.has(u))) {
      const { data: covered, error } = await db.rpc('household_pro', { uid: id });
      if (!error && covered) allowed.add(id);
    }
  }
  const { data: subs } = await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').in('user_id', users);

  let sent = 0, skipped = 0;
  const dead = new Set<string>();
  for (const n of due) {
    if (allowed.has(n.user_id)) {
      const payload = JSON.stringify({ title: n.title, body: n.body, url: n.url ?? '', tag: n.tag });
      for (const s of (subs ?? []).filter((x) => x.user_id === n.user_id)) {
        try {
          await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) dead.add(s.id); // the device unsubscribed
          else console.warn('push failed', code, (e as Error).message);
        }
      }
    } else skipped++;
  }
  await db.from('scheduled_notifications').update({ sent_at: now.toISOString() }).in('id', due.map((d) => d.id));
  if (dead.size) await db.from('push_subscriptions').delete().in('id', [...dead]);
  return { sent, skipped, removed: dead.size };
}

if (import.meta.main) {
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', Deno.env.get('VAPID_PUBLIC_KEY') ?? '', Deno.env.get('VAPID_PRIVATE_KEY') ?? '');
  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
  Deno.serve(async (req) => {
    // Optional: with a PUSH_SECRET secret set, only calls carrying it (the scheduled job) run.
    const secret = Deno.env.get('PUSH_SECRET');
    if (secret && req.headers.get('x-kasa-secret') !== secret) return new Response('Forbidden', { status: 403 });
    try {
      const r = await sendDue(db, (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: 'normal' }));
      return new Response(JSON.stringify(r), { headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      console.error(e);
      return new Response('Error', { status: 500 });
    }
  });
}
