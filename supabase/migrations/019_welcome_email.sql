-- When the one-off welcome email was sent. Only the send-email function (service role) sets it;
-- people can read their own profile but never update it.
alter table public.profiles add column if not exists welcome_sent_at timestamptz;

-- Accounts that already exist don't get a welcome email out of the blue.
update public.profiles set welcome_sent_at = coalesce(approved_at, created_at, now()) where welcome_sent_at is null;
