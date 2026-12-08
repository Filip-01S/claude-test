# Custom domain

The app, website and Polish guides can move from `filip-01s.github.io/claude-test/` to your own domain
(for example `kasafinance.co.uk`). The app then lives at the root of the domain. A custom domain is also
needed for the Google Play app (see [google-play.md](google-play.md)), and lets you put a link in your
TikTok/Instagram bio that looks like yours.

## 1. Buy the domain
Any registrar works (Cloudflare, Namecheap, 123-reg…). A `.co.uk` is usually under £10 a year.

## 2. Point it at GitHub Pages
At the registrar, add DNS records:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `filip-01s.github.io` |

(These are GitHub's documented Pages addresses – check
[GitHub's guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
in case they change.)

## 3. Tell GitHub
1. Repository **Settings → Pages → Custom domain**: enter the domain and save. Wait for the DNS check,
   then tick **Enforce HTTPS** (the certificate can take up to an hour).
2. Repository **Settings → Secrets and variables → Actions → Variables**: add `SITE_DOMAIN` with the bare
   domain, e.g. `kasafinance.co.uk` (no `https://`, no slash).
3. Re-run the **Deploy to GitHub Pages** workflow (or push anything to `main`).

The build then uses `/` as its base and rewrites canonical links, social images, the sitemap and
`robots.txt` to the new domain. Old `github.io/claude-test/` links redirect to the custom domain automatically.

## 4. Update Supabase
- **Authentication → URL Configuration**: set **Site URL** to `https://YOUR-DOMAIN/` and add
  `https://YOUR-DOMAIN/**` to **Redirect URLs** (keep the old address there for a while too).
- **Authentication → Email Templates**: the templates in `supabase/email-templates/` link to the old address;
  replace `https://filip-01s.github.io/claude-test/` with `https://YOUR-DOMAIN/` before pasting them in.
- **Edge Functions → Secrets**: add `APP_URL` = `https://YOUR-DOMAIN/`, then redeploy `send-email`,
  `stripe-billing` and `admin-billing`. (They use it for links in emails, Stripe return pages and the
  allowed origin for browser calls.)

## 5. Update Stripe and Google
- Stripe payment links / customer portal: update any return URLs that point at the old address.
- Google Search Console: add the new domain as a property and submit `https://YOUR-DOMAIN/sitemap.xml`.

## Note for people who already installed the app
An installed home-screen app is tied to the address it was installed from. After the move, the old one
opens the new domain in the browser; people sign in once and can add it to the home screen again.
Their data is safe – it lives in their account, not on the phone.
