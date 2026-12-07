# Emails (Resend)

Kasa Finance can email people when an admin:
- **approves their account** ("Your Kasa Finance account is ready"), and
- **replies to their message** in Admin → Messages.

Emails go only to the account's own address and never contain financial data. Until this is set up nothing is sent and the app works as before. Sign-in emails (confirm address, reset password) are separate: Supabase sends those, and you can point them at Resend too (step 5).

## 1. Create a Resend account

Sign up at resend.com (the free plan covers 3,000 emails a month).

## 2. Verify your domain

**Domains → Add domain**, then add the DNS records it shows at your domain provider. Without your own domain, Resend can only send to your own address, which is fine for a test.

## 3. Create an API key

**API Keys → Create API key**, permission **Sending access**. Copy it. Don't paste it anywhere except the next step – never into the app, GitHub or a chat.

## 4. Add the function and its secrets in Supabase

1. **Edge Functions → Secrets**:
   - `RESEND_API_KEY` – the key from step 3
   - `EMAIL_FROM` – e.g. `Kasa Finance <hello@your-domain.co.uk>`, on the domain from step 2
2. **Edge Functions → Deploy a new function** → name `send-email`, paste `supabase/functions/send-email/index.ts`, keep **Verify JWT** on.
3. In GitHub → Settings → Secrets and variables → Actions → **Variables**, add `VITE_EMAILS` = `1`, then re-run the deploy. Admin only calls the function once this is set.

Test it: in Admin, press **Send test email** (in the Emails card). It sends to your own admin address and, if it fails, shows the reason Resend gave.

## If emails aren't arriving

| What Admin shows | Fix |
| --- | --- |
| "Emails are not set up" | `RESEND_API_KEY` is missing from the function's secrets (step 4) |
| "You can only send testing emails to your own email address" | Resend is still in test mode: verify a domain (step 2) and set `EMAIL_FROM` to an address on it |
| "The … domain is not verified" | `EMAIL_FROM` uses a domain that isn't verified in Resend yet; wait for the DNS records to go green |
| "API key is invalid" | Make a new key and replace the secret |
| "Could not reach the send-email function" | Redeploy `send-email` |
| No Emails card in Admin | `VITE_EMAILS` isn't set, or the site wasn't redeployed after setting it |

With **open sign-ups** on, accounts are approved straight away, so no "account ready" email is sent; only replies send email.

**Sign-up confirmation and password reset emails** come from Supabase, not this function. Supabase's built-in sender only delivers to members of your Supabase project's team, a few an hour, so real users won't get them until you do step 5.

## 5. Supabase's sign-in emails through Resend

Needed before launch: Supabase's built-in email sender only delivers to your project's team members, a few emails an hour. In **Authentication → Emails → SMTP Settings**, turn on custom SMTP with:
- host `smtp.resend.com`, port `465`, username `resend`
- password: a Resend API key (you can make a second one just for this)
- sender: the same address as `EMAIL_FROM`

## 6. Branded sign-in emails

To make Supabase's own emails (confirm sign-up, sign-in link, password reset) match the app, in English or Polish, paste the templates from [`supabase/email-templates/`](../supabase/email-templates/README.md).

## Privacy

Resend is a processor that sees the email address and the email's text. Add it to the list of processors in the privacy policy and your records of processing before turning this on.
