# Record of processing activities

UK GDPR Article 30 record for Kasa Finance. Keep it up to date when anything below changes. Small organisations don't always have to keep this record, but it's cheap and the ICO expects it for anything handling financial data.

**Controller:** _[your name or company name]_, _[contact email]_
**Last reviewed:** 2 December 2026

| # | Activity | Data subjects | Personal data | Purpose | Lawful basis | Recipients / processors | Retention |
|---|---|---|---|---|---|---|---|
| 1 | Accounts and sign-in | Users | Email, name, hashed password, sign-in times, IP addresses (provider logs), two-factor secret | Create and secure accounts | Contract | Supabase (auth) | Until the account is deleted; provider logs per Supabase's policy |
| 2 | Approval of new accounts | People requesting access | Email, name, approval status, admin note | Decide who can use the service during the beta | Legitimate interests (controlling access, preventing abuse) | Supabase | Declined, unused accounts deleted within 6 months |
| 3 | The finance records users enter | Users | Income, spending, bills, goals, categories, notes, settings (payday, targets, balances, tax pot) | Provide the service the user signed up for | Contract | Supabase (database) | Until the user deletes them or the account |
| 4 | Statement import | Users | Transactions the user chooses to import (the file itself is processed on the device only and never uploaded) | Save the user typing entries | Contract | Supabase (only the imported rows) | As #3 |
| 5 | Messages and complaints | Users | Message text, type, dates, replies | Answer questions, handle data-protection complaints (DUAA 2025 duty) | Legitimate interests; legal obligation | Supabase | Until the account is deleted |
| 6 | Admin activity log | Admins and affected users | Actor email, action, target email, time | Show the service is run properly and investigate problems | Legitimate interests | Supabase | Up to 2 years |
| 7 | Hosting of the app's files | Visitors | IP address, user agent (host logs) | Serve the app, security | Legitimate interests | GitHub Pages | Per GitHub's policy |
| 9 | Premium payments | Subscribers | Stripe customer and subscription ids, subscription status and renewal date (card details stay with Stripe) | Take payment, keep access in step | Contract; legal obligation (sales records) | Stripe (independent controller for payment data) | While subscribed, then 6 years for tax records |
| 8 | Optional CAPTCHA (if turned on) | Visitors to sign-in forms | Browser and device signals processed by Cloudflare Turnstile | Keep bots out | Legitimate interests | Cloudflare | Per Cloudflare's policy |

**Special category data:** none collected on purpose. Free-text notes could contain anything a user types; the privacy notice tells users what the notes are for.

**International transfers:** Supabase, GitHub and Cloudflare are US companies. Rely on the UK–US data bridge where the provider is certified, or otherwise on the UK Addendum to their standard contractual clauses. Check each provider's data processing agreement (see the launch checklist).

**Security measures:**
- HTTPS everywhere.
- Row-level security on every table, tested automatically (`scripts/test-sql.sh`).
- Admin actions need two-factor sign-in.
- Optional two-factor and Face ID lock for users.
- Content Security Policy.
- No third-party scripts, except Cloudflare Turnstile when you turn it on.
- Publishable key only in the app.
