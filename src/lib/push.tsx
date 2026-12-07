/**
 * Push notifications on this device, and the reminder schedule the app keeps up to date.
 * The app writes the reminder text and time; a server function just delivers what's due.
 */
import { useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { bool, num, useMeta } from './meta';
import { useData } from './data';
import { normalisePaydays, paydayIn } from './features';
import { addDays, currentMonth, fromISODate, money, nextDueDate, shiftMonth, toISODate, ukDate } from './format';
import { allUkDates, normaliseUkDates } from './ukDates';
import { ukDateText } from '../components/UkDates';
import { useInvoices, totals } from './invoices';
import { usePremium } from './premium';
import { e2eOn } from './e2eHooks';
import { t } from './i18n';
import { isStandalone } from '../pages/Install';

export const VAPID_PUBLIC_KEY = (import.meta.env?.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() || '';

export interface NotifyPrefs {
  enabled: boolean;
  bills: boolean;
  payday: boolean;
  invoices: boolean;
  dates: boolean; // UK paperwork dates
  hour: number; // local hour to send day-before reminders
}
export const normaliseNotify = (raw: unknown): NotifyPrefs => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return { enabled: bool(r.enabled, false), bills: bool(r.bills, true), payday: bool(r.payday, true), invoices: bool(r.invoices, true), dates: bool(r.dates, true), hour: num(r.hour, 9, 6, 21) };
};

export type PushSupport = 'ok' | 'install-first' | 'unsupported' | 'not-configured';
export function pushSupport(): PushSupport {
  if (!VAPID_PUBLIC_KEY) return 'not-configured';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // On iPhone, web push only works once the app is on the Home Screen.
  if (ios && !isStandalone()) return 'install-first';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'ok';
}

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** Ask permission and register this device. */
export async function enablePush(): Promise<void> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(t('Notifications are blocked – allow them for Kasa in your device settings.'));
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' });
  if (error) throw error;
}

/** Stop notifications on this device and clear the schedule. */
export async function disablePush(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
  } finally {
    await supabase.from('scheduled_notifications').delete().is('sent_at', null);
  }
}

export interface Reminder {
  send_at: string;
  title: string;
  body: string;
  url: string;
  tag: string;
}

const at = (iso: string, hour: number) => {
  const d = fromISODate(iso);
  d.setHours(hour, 0, 0, 0);
  return d;
};

/** Reminders for the next 30 days. Generic wording when end-to-end encryption is on. */
export function buildReminders(a: {
  prefs: NotifyPrefs;
  bills: { id: string; name: string; amount: number; frequency: Parameters<typeof nextDueDate>[1]; next_due: string }[];
  paydays: ReturnType<typeof normalisePaydays>;
  sourceName: (id: string | null) => string;
  invoices: { id: string; number: string; client_name: string; due_date: string; status: string; items: { description: string; qty: number; unit: number }[]; vat_rate: number }[];
  now: Date;
  privateText: boolean;
  ukDates?: { id: string; date: string; title: string }[];
}): Reminder[] {
  const out: Reminder[] = [];
  const tday = toISODate(a.now);
  const end = toISODate(addDays(a.now, 31));
  const push = (when: Date, r: Omit<Reminder, 'send_at'>) => {
    if (when > a.now && toISODate(when) <= end) out.push({ ...r, send_at: when.toISOString() });
  };
  if (a.prefs.bills)
    for (const b of a.bills) {
      let due = b.next_due;
      for (let n = 0; due <= end && n < 10; n++) {
        if (due > tday)
          push(at(toISODate(addDays(fromISODate(due), -1)), a.prefs.hour), {
            title: t('Bill due tomorrow'),
            body: a.privateText ? t('A bill is due tomorrow – open Kasa to see it.') : t('{0} – {1}', [b.name, money(b.amount)]),
            url: '#bills',
            tag: `bill:${b.id}:${due}`,
          });
        if (b.frequency === 'once') break;
        due = nextDueDate(due, b.frequency);
      }
    }
  if (a.prefs.payday && a.paydays.enabled)
    for (const p of a.paydays.items)
      for (let m = 0; m <= 1; m++) {
        const d = paydayIn(shiftMonth(currentMonth(), m), p);
        push(at(d, Math.max(7, a.prefs.hour - 1)), {
          title: t('Payday 💷'),
          body: a.privateText || !(p.amount > 0) ? t('It’s payday – log your pay in Kasa.') : t('Expecting {0} from {1} today.', [money(p.amount), a.sourceName(p.sourceId)]),
          url: '',
          tag: `pay:${p.id}:${d}`,
        });
      }
  if (a.prefs.invoices)
    for (const inv of a.invoices) {
      if (inv.status !== 'sent') continue;
      const when = at(toISODate(addDays(fromISODate(inv.due_date), 1)), a.prefs.hour);
      push(when, {
        title: t('Invoice overdue'),
        body: a.privateText ? t('An invoice is overdue – time for a reminder?') : t('{0} for {1} – {2} was due yesterday.', [inv.number, inv.client_name, money(totals(inv).total)]),
        url: '#income',
        tag: `inv:${inv.id}:${inv.due_date}`,
      });
    }
  if (a.prefs.dates)
    for (const d of a.ukDates ?? [])
      for (const before of [7, 1]) {
        push(at(toISODate(addDays(fromISODate(d.date), -before)), a.prefs.hour), {
          title: before === 1 ? t('Tomorrow: {0}', [d.title]) : t('In a week: {0}', [d.title]),
          body: t('Due {0}. Open Kasa for what to do.', [ukDate(d.date)]),
          url: '#bills',
          tag: `uk:${d.id}:${d.date}:${before}`,
        });
      }
  return out.slice(0, 150);
}

/** Keep the server's reminder list in step with your bills, paydays and invoices. */
export function useReminderSync() {
  const [prefs] = useMeta('notify_prefs', normaliseNotify);
  const [paydays] = useMeta('payday', normalisePaydays);
  const [ukPrefs] = useMeta('uk_dates', normaliseUkDates);
  const { bills, sourceById, loading } = useData();
  const { invoices, loading: invLoading } = useInvoices();
  const { locked, enabled, ready } = usePremium();
  const last = useRef('');
  useEffect(() => {
    if (!prefs.enabled || loading || invLoading || !ready || locked('notifications') || !enabled('notifications') || pushSupport() !== 'ok') return;
    const reminders = buildReminders({
      prefs,
      bills,
      paydays,
      sourceName: (id) => (id && sourceById.get(id)?.name) || t('your pay'),
      invoices,
      now: new Date(),
      privateText: e2eOn(),
      ukDates: allUkDates(ukPrefs, toISODate(new Date())).map((d) => ({ id: d.id, date: d.date, title: ukDateText(d.id).title })),
    });
    const key = JSON.stringify(reminders.map((r) => r.tag + r.send_at + r.body));
    if (key === last.current) return;
    last.current = key;
    const timer = setTimeout(async () => {
      // Replace everything not yet sent; reminders already sent keep their tag, so they're never repeated.
      const del = await supabase.from('scheduled_notifications').delete().is('sent_at', null);
      if (del.error) return;
      if (reminders.length) await supabase.from('scheduled_notifications').upsert(reminders, { onConflict: 'user_id,tag', ignoreDuplicates: true });
    }, 1500);
    return () => clearTimeout(timer);
  }, [prefs, paydays, ukPrefs, bills, sourceById, invoices, loading, invLoading, ready, locked]);
}
