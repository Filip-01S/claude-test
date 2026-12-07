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

Test it: approve a test account, or reply to one of your own messages.

## 5. (Optional) Supabase's sign-in emails through Resend

Supabase's built-in email sender is limited to a few emails an hour. In **Authentication → Emails → SMTP Settings**, turn on custom SMTP with:
- host `smtp.resend.com`, port `465`, username `resend`
- password: a Resend API key (you can make a second one just for this)
- sender: the same address as `EMAIL_FROM`

## Privacy

Resend is a processor that sees the email address and the email's text. Add it to the list of processors in the privacy policy and your records of processing before turning this on.
