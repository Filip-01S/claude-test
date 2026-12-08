# Google Play app

Kasa Finance goes on Google Play as a **Trusted Web Activity** (TWA): a small Android app that opens
the web app full-screen in Chrome, with no browser bar. There's no second codebase – every update to
the website is in the Play app straight away.

## Before you start
- **A custom domain** ([custom-domain.md](custom-domain.md)). Google checks a file at
  `https://YOUR-DOMAIN/.well-known/assetlinks.json`, and it has to be at the root of the domain,
  which `github.io/claude-test/` can't do.
- **A Google Play developer account** – a one-off US$25 fee at
  [play.google.com/console](https://play.google.com/console). New personal accounts must run a closed
  test with at least 12 testers for 14 days before they can publish to everyone.
- On your own computer: Node.js and Java 17 (Bubblewrap offers to install the Android SDK itself).

## Payments – read this first
Google Play requires apps to use **Google Play Billing** to sell digital subscriptions, and doesn't
allow pointing people to other ways to pay from inside the app. So **in the Play app, Kasa Finance
doesn't sell Premium or gifts**: price tags, "See plans", gift buying and "Manage subscription" are
hidden, and locked features say Premium can't be bought in the Android app. People who already have
Premium on their account keep it when they sign in.

The app knows it's the Play version because the TWA opens `/?source=twa` (set in
`android/twa-manifest.json`). Check Google's current
[Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738) before you
submit – it changes, and some countries allow alternative billing.

## 1. Build the app with Bubblewrap
On your computer:

```bash
npm install -g @bubblewrap/cli
```

```bash
mkdir kasa-android && cd kasa-android
```

```bash
bubblewrap init --manifest https://YOUR-DOMAIN/manifest.webmanifest
```

Answer the questions using `android/twa-manifest.json` in this repo as the guide – most importantly:
- **Start URL:** `/?source=twa`
- **Application ID (package):** e.g. `uk.kasafinance.app` – it can never change after you publish.
- **Signing key:** let Bubblewrap create a new one. **Back up the `.keystore` file and its passwords
  somewhere safe and private** (a password manager). Never commit it or share it.

Then build:

```bash
bubblewrap build
```

This gives `app-release-bundle.aab` (for Play) and `app-release-signed.apk` (to try on your phone).

## 2. Connect the app to the website
1. Get your signing key's fingerprint:

   ```bash
   bubblewrap fingerprint list
   ```

2. In Play Console, after the first upload, go to **Setup → App signing** and also copy the
   **App signing key certificate** SHA-256 fingerprint (Google re-signs the app with its own key).
3. In GitHub, **Settings → Secrets and variables → Actions → Variables**, add:
   - `TWA_PACKAGE` – your package, e.g. `uk.kasafinance.app`
   - `TWA_SHA256` – both fingerprints, separated by a comma

   Fingerprints and the package name are public information, so variables (not secrets) are fine.
4. Re-run the deploy. Check `https://YOUR-DOMAIN/.well-known/assetlinks.json` shows them.

If this step is wrong, the app still works but shows a browser bar at the top.

## 3. Create the Play listing
In Play Console → **Create app**: name **Kasa Finance**, default language **Polish** or **English (UK)**,
App, Free.

### Short description (max 80 characters)
- EN: `Budgeting for Poles in the UK – see what's left until payday, in £ or zł.`
- PL: `Budżet dla Polaków w UK – zobacz, ile zostało do wypłaty, w £ lub zł.`

### Full description
**English**

> Kasa Finance is a simple budgeting app made for Poles living in the UK.
>
> • See what's left until payday – months run from pay to pay, not 1st to 1st
> • Log spending in pounds or złoty, with the NBP exchange rate
> • Bills, direct debits and a safe-to-spend amount for today
> • Savings goals and a cash-flow forecast
> • UK money dates: Self Assessment, MOT, TV licence, ISA allowance and more
> • Tools for life in the UK: tax refund finder, bill check, what sending money home really costs,
>   credit history builder, pensions and ZUS, deposit protection checker
> • In English and Polish
>
> Your bank login is never needed – you add what you spend, or import a statement that's read on
> your phone and never uploaded. Optional end-to-end encryption means only you can read your entries.

**Polski**

> Kasa Finance to prosta aplikacja do budżetu dla Polaków mieszkających w UK.
>
> • Zobacz, ile zostało do wypłaty – miesiące liczą się od wypłaty do wypłaty
> • Wydatki w funtach lub złotówkach, po kursie NBP
> • Rachunki, direct debity i kwota „bezpiecznie do wydania” na dziś
> • Cele oszczędnościowe i prognoza salda
> • Terminy w UK: Self Assessment, MOT, licencja TV, limit ISA i więcej
> • Narzędzia do życia w UK: zwroty podatku, przegląd rachunków, ile naprawdę kosztują przelewy
>   do Polski, budowanie historii kredytowej, emerytury i ZUS, sprawdzanie kaucji
> • Po polsku i po angielsku
>
> Login do banku nie jest potrzebny – wydatki dodaje się ręcznie albo z wyciągu, który jest
> czytany na telefonie i nigdy nie jest wysyłany. Opcjonalne szyfrowanie end-to-end sprawia, że tylko
> Ty widzisz swoje wpisy.

### Graphics
- App icon (512×512): `public/pwa-512.png`
- Feature graphic (1024×500): `marketing/kit/play/feature-graphic-pl.png` or `-en.png`
- Phone screenshots: use the ones in `marketing/kit/social/` or take new ones from the app
  (at least 2, ideally 4–8, portrait).

### Category and contact
- Category: **Finance**
- Contact email: the same address as `VITE_CONTACT_EMAIL`
- Privacy policy URL: `https://YOUR-DOMAIN/#privacy`

## 4. App content forms
Answers that match how Kasa Finance works today – check each against the current app before you
submit, and update them if features change.

- **Ads:** No ads.
- **Target audience:** 18 and over (sign-up asks people to confirm they're 18+).
- **Financial features declaration:** none of the listed regulated features (no loans, no payments
  between people, no trading, no bank account access). It's a personal budgeting tool.
- **Data safety:**
  - *Collected:* email address and name (account management); financial info – the entries people
    type in (app functionality); photos, only if they attach receipt photos (app functionality).
  - *Shared with third parties:* No (hosting and email providers are processors, which Google doesn't
    count as sharing).
  - *Encrypted in transit:* Yes.
  - *People can ask for their data to be deleted:* Yes – in the app, Settings → Account → Delete my
    account.
- **Account deletion URL** (Play asks for one): `https://YOUR-DOMAIN/#privacy` – the privacy notice
  explains deleting the account in the app, or by contacting you.

## 5. Test, then publish
1. **Testing → Closed testing**: upload the `.aab`, add at least 12 testers' Gmail addresses (friends,
   family, your TikTok followers who want to try it) and send them the opt-in link.
2. Keep the test running for 14 days, then **apply for production** in Play Console.
3. After approval, put the Play Store link on the website and in your TikTok bio.

## Updating
Website changes reach the Play app automatically. Only rebuild with Bubblewrap (raising
`appVersionCode`) when Google asks for a newer Android target, or the icon, name or colours change:

```bash
bubblewrap update
```

```bash
bubblewrap build
```
