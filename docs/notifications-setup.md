# Setting up push notifications

Kasa Finance can remind people on their phone when a bill is due tomorrow, on payday, and when an invoice goes overdue.

- The app works out the reminders on the person's own device and saves only the short message and when to send it.
- A small server function delivers whatever is due. It never reads anyone's finances.

On iPhone this needs iOS 16.4 or later, and Kasa Finance must be added to the Home Screen. The app explains this to people.

## 1. Run the database update

In the Supabase SQL editor, run `supabase/migrations/007_notifications.sql`.

## 2. Make a key pair (once)

On any computer with Node.js installed, run:

```bash
npx web-push generate-vapid-keys
```

You get a **public key** and a **private key**.

- The public key isn't secret.
- The private key is. Never put it in the app, in GitHub or in a chat.

## 3. Deploy the sender function

1. In Supabase, go to **Edge Functions → Deploy a new function → Via editor**.
2. Name it `push-send` and paste in all of `supabase/functions/push-send/index.ts`.
3. Turn **Verify JWT** off. Calling it is harmless: it only sends reminders that are due, once.
4. Go to **Edge Functions → Secrets** and add:

| Name | Value |
|---|---|
| `VAPID_PUBLIC_KEY` | the public key |
| `VAPID_PRIVATE_KEY` | the private key |
| `VAPID_SUBJECT` | `mailto:` followed by your contact email |

## 4. Run it every 10 minutes

1. In Supabase, go to **Database → Extensions** and turn on **pg_cron** and **pg_net**.
2. In the SQL editor, run this, replacing `YOUR-PROJECT` with your project reference (the part before `.supabase.co`):

```sql
select cron.schedule(
  'kasa-push-send',
  '*/10 * * * *',
  $$ select net.http_post(url := 'https://YOUR-PROJECT.supabase.co/functions/v1/push-send', body := '{}'::jsonb) $$
);
```

**Optional, recommended:** stop anyone else from triggering it. Add a secret `PUSH_SECRET` (any long random text) in Edge Functions → Secrets, then schedule it with that text in a header instead:

```sql
select cron.unschedule('kasa-push-send');
select cron.schedule(
  'kasa-push-send',
  '*/10 * * * *',
  $$ select net.http_post(url := 'https://YOUR-PROJECT.supabase.co/functions/v1/push-send', body := '{}'::jsonb,
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-kasa-secret', 'THE-SAME-TEXT')) $$
);
```

To stop it later, run:

```sql
select cron.unschedule('kasa-push-send');
```

## 5. Give the app the public key

1. In GitHub, go to **Settings → Secrets and variables → Actions → Variables** and add `VITE_VAPID_PUBLIC_KEY` with the **public** key.
2. Re-run the deploy.

## 6. Turn it on

1. On an iPhone, open Kasa Finance from the Home Screen.
2. Go to **Settings → Reminders & Siri → Notifications**, switch it on and allow notifications.
3. To test, add a bill due tomorrow. The reminder is scheduled for the time you chose, the day before.
4. If nothing arrives, check **Supabase → Edge Functions → push-send → Logs** and the `scheduled_notifications` table.

Notifications can be made a Premium feature in **Admin → Premium**. The sender also checks this on the server.
