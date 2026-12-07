# Kasa Finance brand guide

## The idea

**Know what's left.** Kasa Finance answers one question better than anything else: how much is left until payday, after the bills. Everything else (bills, months, savings) supports that answer.

The promise behind it is trust: **Budgeting that never sees your bank login.** There are no ads, no tracking and no bank connections. Statements are read on your phone, and end-to-end encryption is available if you want it.

*Kasa Finance* is Polish for cash, or the till. Kasa Finance is made for life in the UK, in English and Polish.

## Audience

The marketing speaks to **Poles living in the UK**: people paid in pounds who still send money home, fly back for Christmas and bank with both PKO and Monzo. They often deal with UK paperwork (council tax, Self Assessment, TV licence, MOT) in a second language. Lead with what no UK budgeting app offers them:

1. **Pounds and złoty.** Enter amounts in zł, converted at that day's NBP rate.
2. **UK paperwork, on time.** A reminder before each deadline, explained in Polish.
3. **Polish and UK banks.** Statements from PKO BP, mBank, ING, Santander, Pekao and Millennium as well as Monzo, Revolut, Starling and the high-street banks.
4. **In Polish.** The whole app, not just the adverts.

Polish is the main language for this campaign, with English versions for bilingual and second-generation audiences. Keep UK terms such as *council tax* and *Self Assessment* in English inside Polish copy: that's what people see on their letters. Don't lean on stereotypes or flag-waving. The tone is a friend who has lived here a while.

## Lines

| Use | English | Polski |
|---|---|---|
| Campaign | Made for Poles in the UK. | Stworzona z myślą o Polakach w UK. |
| Tagline | Budgeting for Poles in the UK. | Twój budżet w UK – po polsku. |
| Złoty | Pounds and złoty. One app. | Funty i złotówki. W jednej aplikacji. |
| UK paperwork | UK paperwork, on time. | Brytyjskie terminy pod kontrolą. |
| Banks | From PKO to Monzo. | Od PKO po Monzo. |
| Headline | Know what's left. | Wiesz, ile zostało. |
| Promise | Budgeting that never sees your bank login. | Budżet domowy, który nigdy nie zna Twojego loginu do banku. |
| Logging | Type it. Tap it. Done. | Wpisz. Stuknij. Gotowe. |
| Bills | Bills, before they bite. | Rachunki bez niespodzianek. |
| Months | Months that follow your payday. | Miesiąc od wypłaty do wypłaty. |
| Saving | Saving for the trip home. | Odkładaj na bilety do domu. |
| Privacy | Never sees your bank login. | Nigdy nie zna Twojego loginu do banku. |
| Call to action | Add Kasa Finance to your home screen | Dodaj Kasę Finance do ekranu początkowego |

Headlines are short and end with a **green full stop**, which echoes the wordmark.

## Voice

- Plain, calm and friendly. Talk like a sensible friend, not a bank.
- Use short sentences and UK spelling (organise, colour). Write money as £1,234.56, and dates as 4 Dec or 04/12/2026.
- Be specific rather than hype-y: "a heads-up before it's due" beats "never worry about money again".
- Don't promise financial outcomes or give advice. Kasa Finance shows your numbers; it isn't a financial adviser.
- Polish copy is written natively, not translated word for word. Address the reader as *Ty* and capitalise *Twój*.

## Logo

Files are in [`brand/`](brand/). The wordmark is outlined, so it needs no font.

- `kasa-mark.svg` is the app icon: a white K whose leg is Kasa Finance green, on ink.
- `kasa-wordmark-ink.svg` / `-white.svg` is the lowercase **kasa** followed by a green dot.
- `kasa-lockup-ink.svg` / `-white.svg` is the mark plus the wordmark.

Rules:

- Keep clear space around the logo equal to the height of the "k".
- Don't recolour the dot; it's always green.
- Don't stretch, outline, add shadows or put the logo on busy photos.
- In running text, write **Kasa Finance** with a capital K. The lowercase form is only for the logo.

## Colour

| Name | Hex | Use |
|---|---|---|
| Ink | `#0B0B0C` | Backgrounds, text, the mark |
| Paper | `#F6F6F7` | Light backgrounds |
| Kasa Finance green | `#12B76A` | The dot, progress and money-in; use sparingly |
| Bright green | `#32D583` | Green on dark backgrounds |
| Spend red | `#CD2B31` | Only for money out and overspending in the app |

Most of the design is ink and paper. Green is the accent, not the background.

## Type

**Manrope**, from the open-source SIL Open Font License, already bundled with the app:

- Headlines: ExtraBold (800), tight letter-spacing (−4 to −5%) and tight line-height.
- Body: Medium (500) at 70–85% opacity on dark backgrounds.
- Figures: tabular numbers, so amounts line up.

## Imagery

- Show the real app with believable demo data (made up, never a real account). The screenshots come from `capture-screens.cjs`. The demo person is Kasia: she rents in the UK, sends money to her mum in złoty and is saving for Christmas in Poland.
- Use phone frames on ink or paper, with a soft green glow. No stock photos of people holding cash.

## Files and how to rebuild them

Everything in [`out/`](out/) is generated from the live app UI:

```bash
npm run marketing              # screenshots, images and videos (a few minutes)
npm run marketing -- --no-video
```

- `out/<lang>/og-image.png` (1200×630) is the link preview. The English one is also `public/og-image.png`.
- `square-*.png` (1080×1080) are Instagram and Facebook posts: home, złoty (`pln`), UK dates, bank import, saving and privacy. Polish Facebook groups in the UK are a good place for them.
- `story.png` (1080×1920) is for Instagram and TikTok stories.
- `banner-x.png` (1500×500) and `banner-linkedin.png` (1584×396) are profile headers.
- `appstore-*.png` (1290×2796) are App Store–style screenshots for the iPhone 6.9″ size.
- `promo-vertical.mp4` (1080×1920, about 23s, with sound) is for Reels, TikTok and Shorts, in both languages.
- `promo-landscape.mp4` (1920×1080) is for YouTube and the web, in both languages.

## Sound

The videos have a voiceover, music and sound effects, built by `make-audio.py` into `audio/soundtrack-<lang>.wav` and added by `render.cjs`.

- **Voiceover:** `audio/vo-en.mp3` and `audio/vo-pl.mp3`, made with ElevenLabs text-to-speech. `audio/vo-lines.json` says where each line starts and ends, so each one lands on its scene. If you re-record, update those timings. In the Polish script, English terms are spelt the way a Pole says them (*kałnsil taks*, *self asesment*), so the Polish voice reads them with a natural Polish accent instead of switching to an English one; "UK" is said as *na Wyspach*. Check that your ElevenLabs plan allows commercial use before posting.
- **Music:** an original track in F major (about 141 BPM, so each scene is two bars), synthesised from scratch in `make-audio.py`. It uses no samples, so there's nothing to license. It ducks under the voice.
- **Sound effects** are also synthesised: a pop and sparkle for the logo, whooshes between scenes, two taps and a soft till "ka-ching" as złoty turn into pounds, a reminder ding on UK dates, a pop as a statement imports, a lock click on privacy, and a three-note sound logo on the end card.

Turn the sound off by deleting the soundtrack WAVs before running `render.cjs`, or mute it where you post. Change the web address shown on the end card in `render.cjs` (`SITE`) once Kasa Finance has its own domain.

## Website

The website at `/claude-test/welcome/` (source in `welcome/`) is what new visitors see first; the app sits behind its "Open the app" button. It uses the phone mockups in `out/<lang>/web/` and the vertical promo video, so run `npm run marketing` before deploying if the app's screens change. Its prices and Premium feature list are written in `welcome/index.html`: keep them in step with what is set in the app (Admin → Premium).
