# Kasa brand guide

## The idea

**Know what's left.** Kasa answers one question better than anything else: how much is left until payday, after the bills. Everything else (bills, months, savings) supports that answer.

The promise behind it is trust: **Budgeting that never sees your bank login.** There are no ads, no tracking and no bank connections. Statements are read on your phone, and end-to-end encryption is available if you want it.

*Kasa* is Polish for cash, or the till. Kasa is made for life in the UK, in English and Polish.

## Lines

| Use | English | Polski |
|---|---|---|
| Headline | Know what's left. | Wiesz, ile zostało. |
| Promise | Budgeting that never sees your bank login. | Budżet, który nigdy nie widzi Twojego logowania do banku. |
| Logging | Type it. Tap it. Done. | Wpisz. Stuknij. Gotowe. |
| Bills | Bills, before they bite. | Rachunki bez niespodzianek. |
| Months | Months that follow your payday. | Miesiąc od wypłaty do wypłaty. |
| Saving | Saving you can see. | Oszczędności, które widać. |
| Privacy | Never sees your bank login. | Nigdy nie widzi Twojego logowania do banku. |
| Call to action | Add Kasa to your home screen | Dodaj Kasę do ekranu głównego |

Headlines are short and end with a **green full stop**, which echoes the wordmark.

## Voice

- Plain, calm and friendly. Talk like a sensible friend, not a bank.
- Use short sentences and UK spelling (organise, colour). Write money as £1,234.56, and dates as 4 Dec or 04/12/2026.
- Be specific rather than hype-y: "a heads-up before it's due" beats "never worry about money again".
- Don't promise financial outcomes or give advice. Kasa shows your numbers; it isn't a financial adviser.
- Polish copy is written natively, not translated word for word. Address the reader as *Ty* and capitalise *Twój*.

## Logo

Files are in [`brand/`](brand/). The wordmark is outlined, so it needs no font.

- `kasa-mark.svg` is the app icon: a white K whose leg is Kasa green, on ink.
- `kasa-wordmark-ink.svg` / `-white.svg` is the lowercase **kasa** followed by a green dot.
- `kasa-lockup-ink.svg` / `-white.svg` is the mark plus the wordmark.

Rules:

- Keep clear space around the logo equal to the height of the "k".
- Don't recolour the dot; it's always green.
- Don't stretch, outline, add shadows or put the logo on busy photos.
- In running text, write **Kasa** with a capital K. The lowercase form is only for the logo.

## Colour

| Name | Hex | Use |
|---|---|---|
| Ink | `#0B0B0C` | Backgrounds, text, the mark |
| Paper | `#F6F6F7` | Light backgrounds |
| Kasa green | `#12B76A` | The dot, progress and money-in; use sparingly |
| Bright green | `#32D583` | Green on dark backgrounds |
| Spend red | `#CD2B31` | Only for money out and overspending in the app |

Most of the design is ink and paper. Green is the accent, not the background.

## Type

**Manrope**, from the open-source SIL Open Font License, already bundled with the app:

- Headlines: ExtraBold (800), tight letter-spacing (−4 to −5%) and tight line-height.
- Body: Medium (500) at 70–85% opacity on dark backgrounds.
- Figures: tabular numbers, so amounts line up.

## Imagery

- Show the real app with believable demo data (made up, never a real account). The screenshots come from `capture-screens.cjs`.
- Use phone frames on ink or paper, with a soft green glow. No stock photos of people holding cash.

## Files and how to rebuild them

Everything in [`out/`](out/) is generated from the live app UI:

```bash
npm run marketing              # screenshots, images and videos (a few minutes)
npm run marketing -- --no-video
```

- `out/<lang>/og-image.png` (1200×630) is the link preview. The English one is also `public/og-image.png`.
- `square-*.png` (1080×1080) are Instagram and Facebook posts, one per feature, plus privacy.
- `story.png` (1080×1920) is for Instagram and TikTok stories.
- `banner-x.png` (1500×500) and `banner-linkedin.png` (1584×396) are profile headers.
- `appstore-*.png` (1290×2796) are App Store–style screenshots for the iPhone 6.9″ size.
- `promo-vertical.mp4` (1080×1920, 23s, with sound) is for Reels, TikTok and Shorts.
- `promo-landscape.mp4` (1920×1080, English) is for YouTube and the web.

## Sound

The videos have a voiceover, music and sound effects, built by `make-audio.py` into `audio/soundtrack-<lang>.wav` and added by `render.cjs`.

- **Voiceover:** `audio/vo-en.mp3` and `audio/vo-pl.mp3`, made with ElevenLabs text-to-speech. `audio/vo-lines.json` says where each line starts and ends, so each one lands on its scene. If you re-record, update those timings. Check that your ElevenLabs plan allows commercial use before posting.
- **Music:** an original track in F major (about 141 BPM, so each scene is two bars), synthesised from scratch in `make-audio.py`. It uses no samples, so there's nothing to license. It ducks under the voice.
- **Sound effects** are also synthesised: a pop and sparkle for the logo, whooshes between scenes, taps and a soft till "ka-ching" on *Type it. Tap it. Done.*, a reminder ding on bills, a lock click on privacy, and a three-note sound logo on the end card.

Turn the sound off by deleting the soundtrack WAVs before running `render.cjs`, or mute it where you post. Change the web address shown on the end card in `render.cjs` (`SITE`) once Kasa has its own domain.
