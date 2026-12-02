# Personal data breach plan

A breach is any security incident that leads to personal data being lost, destroyed, changed, disclosed or accessed without permission. That includes accidents, such as a wrong access rule.

## The first hour

1. **Contain it.**
   - Revoke what's exposed: rotate the Supabase keys (Project Settings → API) and sign everyone out (Authentication → Sessions).
   - Remove a bad deploy: revert the commit and redeploy.
   - Lock down a table if needed: `alter table … disable row level security` is **never** the fix. Revoke the grant instead.
2. **Preserve evidence.** Keep the Supabase logs and the git history. Note the times.
3. **Start a log.** Record what happened, when it was found, what data, how many people, and what you've done. Use the table below.

## Within 72 hours of becoming aware

- **Decide whether to report it to the ICO.** Report unless the breach is *unlikely* to result in a risk to people's rights and freedoms.
- **When it's likely you'll need to report:** with financial data, assume you probably do if entries, emails or sign-in data were exposed to anyone else.
- **How:** report online at ico.org.uk/for-organisations/report-a-breach, or by phone on 0303 123 1113.
- **If you're still investigating:** report what you know and add the rest later.

## Telling users

If there's a **high risk** to them, tell the affected users without undue delay. For example, their financial entries were exposed, or their sign-in was compromised.

Tell them:
- what happened;
- what data was involved;
- what you've done;
- what they should do (change their password, turn on two-factor, watch for phishing);
- how to contact you.

You can email them, or put a banner in the app.

## Afterwards

- Fix the root cause.
- Add a test that would have caught it (`supabase/tests/10_security.sql` or `tests/e2e/`).
- Update the DPIA.

## Breach log

Keep this even for incidents you didn't report: the ICO can ask to see it.

| Date found | What happened | Data / people affected | Reported to ICO? Why or why not | Users told? | Fix |
|---|---|---|---|---|---|
| | | | | | |
