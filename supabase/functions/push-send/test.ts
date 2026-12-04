// Run: deno run -A --node-modules-dir=none supabase/functions/push-send/test.ts
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { sendDue } from './index.ts';

const now = new Date('2026-12-05T09:00:00Z');
const state = {
  scheduled: [
    { id: 'n1', user_id: 'u-premium', title: 'Bill due tomorrow', body: 'Rent £900', url: '#bills', tag: 'bill:1', send_at: '2026-12-05T08:55:00Z', sent_at: null },
    { id: 'n2', user_id: 'u-free', title: 'Payday', body: 'Pay day!', url: '', tag: 'pay:1', send_at: '2026-12-05T08:00:00Z', sent_at: null },
  ] as Record<string, unknown>[],
  subs: [
    { id: 's1', user_id: 'u-premium', endpoint: 'https://push.example/1', p256dh: 'k', auth: 'a' },
    { id: 's2', user_id: 'u-premium', endpoint: 'https://push.example/gone', p256dh: 'k', auth: 'a' },
    { id: 's3', user_id: 'u-free', endpoint: 'https://push.example/3', p256dh: 'k', auth: 'a' },
  ] as Record<string, unknown>[],
  settings: { paywall_enabled: true, admin_bypass: true, premium_features: ['notifications'] },
  profiles: [
    { id: 'u-premium', premium_until: '2027-01-01T00:00:00Z', premium_source: 'stripe', is_admin: false },
    { id: 'u-free', premium_until: null, premium_source: null, is_admin: false },
  ],
};
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/*' } });
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const table = u.pathname.split('/').pop();
  const method = init?.method ?? 'GET';
  if (table === 'scheduled_notifications' && method === 'GET') return json(state.scheduled.filter((n) => !n.sent_at));
  if (table === 'scheduled_notifications' && method === 'PATCH') {
    const ids = decodeURIComponent(u.searchParams.get('id') ?? '').replace(/^in\.\(|\)$/g, '').split(',');
    for (const n of state.scheduled) if (ids.includes(n.id as string)) n.sent_at = JSON.parse(String(init?.body)).sent_at;
    return new Response(null, { status: 204 });
  }
  if (table === 'app_settings') return json(state.settings);
  if (table === 'profiles') return json(state.profiles);
  if (table === 'push_subscriptions' && method === 'GET') return json(state.subs);
  if (table === 'push_subscriptions' && method === 'DELETE') {
    const ids = decodeURIComponent(u.searchParams.get('id') ?? '').replace(/^in\.\(|\)$/g, '').split(',');
    state.subs = state.subs.filter((s) => !ids.includes(s.id as string));
    return new Response(null, { status: 204 });
  }
  return new Response('not mocked ' + u, { status: 500 });
};

const db = createClient('https://db.test', 'service-role-fake', { auth: { persistSession: false } });
const pushed: { endpoint: string; payload: string }[] = [];
const send = async (sub: { endpoint: string }, payload: string) => {
  if (sub.endpoint.endsWith('/gone')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
  pushed.push({ endpoint: sub.endpoint, payload });
  return { statusCode: 201 };
};
const check = (c: boolean, m: string) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) Deno.exit(1);
};

const r = await sendDue(db, send, now);
check(pushed.length === 1 && pushed[0].endpoint === 'https://push.example/1', 'premium user gets the reminder on their device');
check(JSON.parse(pushed[0].payload).title === 'Bill due tomorrow' && JSON.parse(pushed[0].payload).url === '#bills', 'payload carries title and link');
check(r.skipped === 1 && !pushed.some((p) => p.endpoint.endsWith('/3')), 'free user is skipped while notifications are Premium');
check(state.subs.every((s) => s.id !== 's2'), 'a device that unsubscribed (410) is forgotten');
check(state.scheduled.every((n) => n.sent_at), 'due reminders are marked sent');
const again = await sendDue(db, send, now);
check(again.sent === 0 && pushed.length === 1, 'running again sends nothing twice');
state.settings.paywall_enabled = false;
state.scheduled.push({ id: 'n3', user_id: 'u-free', title: 'Payday', body: 'Pay day!', url: '', tag: 'pay:2', send_at: '2026-12-05T08:59:00Z', sent_at: null });
await sendDue(db, send, now);
check(pushed.some((p) => p.endpoint.endsWith('/3')), 'with the paywall off, everyone gets reminders');
console.log('All push tests passed.');
