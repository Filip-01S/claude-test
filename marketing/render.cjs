// Renders Kasa's promotional images and video from HTML templates + the app screenshots in
// marketing/screens (made by capture-screens.cjs with demo data). Output: marketing/out/.
// Run everything with `npm run marketing`; pass `--no-video` to skip the videos.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const DIR = __dirname;
const OUT = path.join(DIR, 'out');
const BUILD = path.join(DIR, '.build');
const ROOT = path.join(DIR, '..');
const url = (p) => 'file://' + p;
const SITE = 'filip-01s.github.io/claude-test'; // change once Kasa has its own domain

const FONT = path.join(ROOT, 'node_modules/@fontsource-variable/manrope/files');
const MARK = fs.readFileSync(path.join(DIR, 'brand/kasa-mark.svg'), 'utf8');
const WORD_INK = fs.readFileSync(path.join(DIR, 'brand/kasa-wordmark-ink.svg'), 'utf8');
const WORD_WHITE = fs.readFileSync(path.join(DIR, 'brand/kasa-wordmark-white.svg'), 'utf8');

// ---------------------------------------------------------------- copy
// Aimed at Poles living in the UK: pounds and złoty, UK paperwork, Polish and UK banks, both languages.
const COPY = {
  en: {
    hero: ['Made for Poles in the UK.', 'Pounds and złoty, UK bills and Polish banks – in English or Polish.'],
    home: ['Know what’s left.', 'What you can spend until payday – at a glance.'],
    pln: ['Pounds and złoty. One app.', 'Type an amount in zł – Kasa converts it at that day’s NBP rate.'],
    ukdates: ['UK paperwork, on time.', 'Council tax, Self Assessment, TV licence, MOT – a heads-up before each one.'],
    import: ['From PKO to Monzo.', 'Import statements from Polish and UK banks – read on your phone, never uploaded.'],
    bills: ['Bills, before they bite.', 'Every direct debit and renewal, with a heads-up before it’s due.'],
    months: ['Months that follow your payday.', 'See where it went, and how it compares with last month.'],
    goals: ['Saving for the trip home.', 'Flights to Poland, Christmas, a rainy-day fund – watch it grow.'],
    privacy: ['Never sees your bank login.', 'No ads. No tracking. Optional end‑to‑end encryption.'],
    tagline: 'Budgeting for Poles in the UK.',
    cta: 'Add Kasa to your home screen',
    madeFor: 'For Poles in the UK · Polski & English',
  },
  pl: {
    hero: ['Stworzona z myślą o Polakach w UK.', 'Funty i złotówki, brytyjskie rachunki i polskie banki – po polsku.'],
    home: ['Wiesz, ile zostało.', 'Ile możesz wydać do wypłaty – na pierwszy rzut oka.'],
    pln: ['Funty i złotówki. W jednej aplikacji.', 'Wpisz kwotę w zł – Kasa przeliczy ją po kursie NBP z tego dnia.'],
    ukdates: ['Brytyjskie terminy pod kontrolą.', 'Council tax, Self Assessment, TV licence, MOT – przypomnienie przed każdym terminem.'],
    import: ['Od PKO po Monzo.', 'Wczytaj wyciąg z polskiego lub brytyjskiego banku – odczytywany na telefonie, nigdzie niewysyłany.'],
    bills: ['Rachunki bez niespodzianek.', 'Każde polecenie zapłaty i odnowienie – z przypomnieniem przed terminem.'],
    months: ['Miesiąc od wypłaty do wypłaty.', 'Zobacz, na co poszły pieniądze i jak wypada to na tle zeszłego miesiąca.'],
    goals: ['Odkładaj na bilety do domu.', 'Loty do Polski, święta, poduszka finansowa – zobacz, jak rosną oszczędności.'],
    privacy: ['Nigdy nie zna Twojego loginu do banku.', 'Bez reklam. Bez śledzenia. Opcjonalne szyfrowanie end‑to‑end.'],
    tagline: 'Twój budżet w UK – po polsku.',
    cta: 'Dodaj Kasę do ekranu początkowego',
    madeFor: 'Dla Polaków w UK · po polsku i po angielsku',
  },
};
// Which screenshot illustrates each line.
const SHOT = { home: 'home', pln: 'pln', ukdates: 'ukdates', import: 'spending', bills: 'bills', months: 'months', goals: 'goals' };
const screen = (lang, scheme, name) => url(path.join(DIR, 'screens', `${lang}-${scheme}-${SHOT[name] ?? name}.png`));

// ---------------------------------------------------------------- shared look
const BASE_CSS = `
@font-face { font-family: Manrope; src: url('${url(FONT + '/manrope-latin-ext-wght-normal.woff2')}') format('woff2'); font-weight: 200 800;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: Manrope; src: url('${url(FONT + '/manrope-latin-wght-normal.woff2')}') format('woff2'); font-weight: 200 800;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
:root { --ink: #0b0b0c; --paper: #f6f6f7; --green: #12b76a; --green-2: #32d583; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 100%; height: 100%; }
body { font-family: Manrope, sans-serif; -webkit-font-smoothing: antialiased; overflow: hidden; }
.dark { background: var(--ink); color: #fff; }
.light { background: var(--paper); color: var(--ink); }
.glow::before { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(60% 45% at 70% 75%, rgba(18,183,106,0.28), transparent 70%), radial-gradient(40% 30% at 10% 0%, rgba(50,213,131,0.10), transparent 70%); }
.light.glow::before { background: radial-gradient(60% 45% at 70% 80%, rgba(18,183,106,0.16), transparent 70%); }
.frame { position: relative; width: 100%; height: 100%; overflow: hidden; }
h1 { font-weight: 800; letter-spacing: -0.045em; line-height: 0.98; }
h1 .dot { color: var(--green); }
.sub { font-weight: 500; letter-spacing: -0.01em; line-height: 1.32; opacity: 0.72; }
.logo svg { height: 100%; width: auto; display: block; }
.mark svg { width: 100%; height: 100%; display: block; }
.phone { position: absolute; border-radius: 15.5% / 7.2%; background: #1c1c1f; padding: 2.6%;
  box-shadow: 0 0 0 2px #3a3a40 inset, 0 40px 90px -30px rgba(0,0,0,0.65), 0 20px 40px -20px rgba(0,0,0,0.45); }
.phone .scr { position: relative; width: 100%; height: 100%; border-radius: 13.2% / 6.1%; overflow: hidden; background: #000; }
.phone img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
.phone .island { position: absolute; top: 2.1%; left: 50%; width: 31%; height: 3.6%; transform: translateX(-50%); background: #000; border-radius: 99px; z-index: 2; }
.phone .status { position: absolute; top: 2.2%; left: 0; right: 0; height: 3.6%; display: flex; justify-content: space-between; align-items: center;
  padding: 0 9%; font-weight: 700; font-size: var(--sb, 14px); z-index: 2; }
.pill { display: inline-flex; align-items: center; gap: 0.5em; padding: 0.55em 1em; border-radius: 99px; font-weight: 700; }
.dark .pill { background: rgba(255,255,255,0.08); color: #fff; }
.light .pill { background: rgba(11,11,12,0.06); color: var(--ink); }
.pill i { width: 0.55em; height: 0.55em; border-radius: 50%; background: var(--green); display: inline-block; }
`;

/** A phone showing an app screenshot. The page itself has no status bar, so we draw one. */
// Colour of each screenshot's top edge, so the drawn status bar blends into it (filled in by main()).
const TOP = {};
function phone({ src, w, x, y, rot = 0, z = 1, cls = '' }) {
  const h = w * 2.06;
  // The app screenshots start below where iOS would draw the status bar: push them down a little.
  const bg = TOP[src] ?? '#f6f6f7';
  const [r, g, b] = bg.match(/\w\w/g).map((v) => parseInt(v, 16));
  const fg = r * 0.3 + g * 0.59 + b * 0.11 < 128 ? '#fff' : '#000';
  const pos = x === undefined ? 'position:relative;flex:none;margin:0 auto' : `left:${x}px;top:${y}px`;
  return `<div class="phone ${cls}" style="width:${w}px;height:${h}px;${pos};transform:rotate(${rot}deg);z-index:${z};--sb:${(w * 0.04).toFixed(1)}px">
    <div class="scr" style="background:${bg}">
      <div class="status" style="color:${fg}"><span>9:41</span><span style="letter-spacing:2px">▪▪▪</span></div>
      <div class="island"></div>
      <img src="${src}" style="height:auto;margin-top:${(w * 0.13).toFixed(0)}px">
    </div></div>`;
}
const head = (title, sub, { size, subSize, width, color } = {}) =>
  `<h1 style="font-size:${size}px;max-width:${width}px">${title.replace(/\.$/, '<span class="dot">.</span>')}</h1>` +
  (sub ? `<p class="sub" style="font-size:${subSize}px;max-width:${width}px;margin-top:${size * 0.35}px">${sub}</p>` : '');
const logo = (h, theme) => `<div class="logo" style="height:${h}px">${theme === 'dark' ? WORD_WHITE : WORD_INK}</div>`;
const page = (w, h, theme, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
  <body class="${theme} glow" style="width:${w}px;height:${h}px"><div class="frame">${body}</div></body></html>`;

// ---------------------------------------------------------------- images
function images(lang) {
  const c = COPY[lang];
  const list = [];
  const add = (name, w, h, html) => list.push({ name: `${lang}/${name}`, w, h, html });

  // Link preview / Open Graph (1200×630)
  add('og-image', 1200, 630, page(1200, 630, 'dark', `
    <div style="position:absolute;left:80px;top:80px">${logo(56, 'dark')}</div>
    <div style="position:absolute;left:80px;top:190px">${head(c.hero[0], c.hero[1], { size: 72, subSize: 28, width: 620 })}</div>
    <div style="position:absolute;left:80px;bottom:70px;font-size:22px" class="pill" ><i></i>${c.madeFor}</div>
    ${phone({ src: screen(lang, 'light', 'pln'), w: 300, x: 760, y: 70, rot: -4, z: 2 })}
    ${phone({ src: screen(lang, 'dark', 'home'), w: 260, x: 960, y: 150, rot: 6 })}`));

  // Social squares (1080×1080), alternating dark/light
  const squares = [['home', 'dark', 'light'], ['pln', 'light', 'dark'], ['ukdates', 'dark', 'light'], ['import', 'light', 'dark'], ['goals', 'dark', 'light']];
  for (const [key, theme, shot] of squares) {
    add(`square-${key}`, 1080, 1080, page(1080, 1080, theme, `
      <div style="position:absolute;inset:84px 84px 0;display:flex;flex-direction:column">
        ${logo(46, theme)}
        <div style="margin:46px 0 56px">${head(c[key][0], c[key][1], { size: c[key][0].length > 24 ? 80 : 92, subSize: 32, width: 860 })}</div>
        ${phone({ src: screen(lang, shot, key), w: 540 })}
      </div>`));
  }
  // Privacy square: no phone, a lock card instead
  add('square-privacy', 1080, 1080, page(1080, 1080, 'dark', `
    <div style="position:absolute;left:84px;top:84px">${logo(46, 'dark')}</div>
    <div style="position:absolute;left:84px;top:180px">${head(c.privacy[0], c.privacy[1], { size: 100, subSize: 34, width: 900 })}</div>
    <div style="position:absolute;left:84px;bottom:96px;width:200px;height:200px" class="mark">${MARK}</div>
    <div style="position:absolute;right:84px;bottom:110px;display:flex;flex-direction:column;gap:18px;align-items:flex-end;font-size:30px">
      ${c.privacy[1].split('. ').map((s) => `<span class="pill"><i></i>${s.replace(/\.$/, '')}</span>`).join('')}
    </div>`));

  // Story (1080×1920)
  add('story', 1080, 1920, page(1080, 1920, 'dark', `
    <div style="position:absolute;left:90px;top:150px">${logo(64, 'dark')}</div>
    <div style="position:absolute;left:90px;top:300px">${head(c.hero[0], c.hero[1], { size: 112, subSize: 40, width: 900 })}</div>
    ${phone({ src: screen(lang, 'dark', 'pln'), w: 500, x: 90, y: 860, rot: -5 })}
    ${phone({ src: screen(lang, 'light', 'home'), w: 540, x: 470, y: 800, rot: 4, z: 2 })}
    <div style="position:absolute;left:0;right:0;bottom:90px;text-align:center;font-size:36px"><span class="pill"><i></i>${c.cta}</span></div>`));

  // Headers: X / Twitter (1500×500) and LinkedIn (1584×396)
  add('banner-x', 1500, 500, page(1500, 500, 'dark', `
    <div style="position:absolute;left:80px;top:120px">${head(c.hero[0], c.hero[1], { size: 72, subSize: 26, width: 800 })}</div>
    ${phone({ src: screen(lang, 'light', 'home'), w: 260, x: 960, y: 80, rot: -6, z: 2 })}
    ${phone({ src: screen(lang, 'dark', 'pln'), w: 240, x: 1180, y: 150, rot: 7 })}`));
  add('banner-linkedin', 1584, 396, page(1584, 396, 'dark', `
    <div style="position:absolute;left:520px;top:92px">${head(c.hero[0], c.tagline, { size: 60, subSize: 26, width: 660 })}</div>
    ${phone({ src: screen(lang, 'light', 'home'), w: 220, x: 1200, y: 60, rot: -6, z: 2 })}
    ${phone({ src: screen(lang, 'dark', 'pln'), w: 200, x: 1380, y: 110, rot: 7 })}`));

  // App Store–style screenshots (1290×2796, iPhone 6.9")
  const store = [['home', 'dark', 'light'], ['pln', 'light', 'light'], ['ukdates', 'dark', 'dark'], ['import', 'light', 'dark'], ['goals', 'dark', 'light']];
  store.forEach(([key, theme, shot], i) => {
    add(`appstore-${i + 1}-${key}`, 1290, 2796, page(1290, 2796, theme, `
      <div style="position:absolute;inset:210px 110px 0;display:flex;flex-direction:column">
        <div style="margin-bottom:110px">${head(c[key][0], c[key][1], { size: c[key][0].length > 24 ? 112 : 128, subSize: 46, width: 1070 })}</div>
        ${phone({ src: screen(lang, shot, key), w: 940 })}
      </div>`));
  });
  // Website: phone mockups on a transparent background (used by welcome/index.html).
  for (const key of ['home', 'pln', 'ukdates', 'import', 'bills', 'goals']) {
    list.push({ name: `${lang}/web/phone-${key}`, w: 640, h: 1300, transparent: true, html: `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS} body{background:transparent}</style></head>
      <body style="width:640px;height:1300px"><div class="frame">${phone({ src: screen(lang, 'light', key), w: 560, x: 40, y: 20 })}</div></body></html>` });
  }
  return list;
}

// ---------------------------------------------------------------- video
// One HTML page with a deterministic timeline: render(t) poses everything for time t (seconds).
function videoPage(lang, w, h) {
  const c = COPY[lang];
  const land = w > h;
  const scenes = [
    ['home', 'light'], ['pln', 'light'], ['ukdates', 'dark'], ['import', 'light'],
  ];
  const pw = land ? 430 : 640; // phone width
  const phones = scenes.map(([key, scheme], i) =>
    phone({ src: screen(lang, scheme, key), w: pw, x: land ? 1260 : (w - pw) / 2, y: land ? 120 : 760, cls: `ph ph${i}` })).join('');
  const heads = scenes.map(([key], i) => `<div class="hd hd${i}">${head(c[key][0], c[key][1], { size: land ? 104 : 112, subSize: land ? 34 : 40, width: land ? 1000 : 900 })}</div>`).join('');
  const T = { intro: 2.4, scene: 3.4, privacy: 3.4, end: 4.0 }; // must match make-audio.py
  const total = T.intro + scenes.length * T.scene + T.privacy + T.end;
  return {
    total,
    html: page(w, h, 'dark', `
<style>
  .hd, .ph, .intro, .priv, .end { position: absolute; opacity: 0; will-change: transform, opacity; }
  .hd { left: ${land ? 130 : 90}px; top: ${land ? 330 : 250}px; }
  .intro, .end { inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .priv { left: ${land ? 130 : 90}px; right: ${land ? 130 : 90}px; top: ${land ? 300 : 520}px; }
  .lock { width: ${land ? 150 : 190}px; height: ${land ? 150 : 190}px; border-radius: 28%; background: rgba(50,213,131,0.12); display: grid; place-items: center; margin-bottom: 50px; }
  .lock svg { width: 52%; height: 52%; }
  .chips { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 50px; font-size: ${land ? 32 : 38}px; }
  .bar { position: absolute; left: 0; bottom: 0; height: 8px; background: var(--green); }
</style>
<div class="intro"><div class="mark im" style="width:${land ? 200 : 240}px;height:${land ? 200 : 240}px">${MARK}</div>
  <div class="logo iw" style="height:${land ? 110 : 130}px;margin-top:50px">${WORD_WHITE}</div></div>
${heads}${phones}
<div class="priv">
  <div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="#32d583" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg></div>
  ${head(c.privacy[0], '', { size: land ? 110 : 120, width: land ? 1500 : 900 })}
  <div class="chips">${c.privacy[1].split('. ').map((s) => `<span class="pill"><i></i>${s.replace(/\.$/, '')}</span>`).join('')}</div>
</div>
<div class="end"><div class="logo" style="height:${land ? 120 : 140}px">${WORD_WHITE}</div>
  <p class="sub" style="font-size:${land ? 40 : 46}px;margin-top:40px;max-width:${land ? 1200 : 860}px;opacity:0.85">${c.tagline}</p>
  <div style="margin-top:70px;font-size:${land ? 34 : 40}px"><span class="pill"><i></i>${c.cta}</span></div>
  <p class="sub" style="font-size:${land ? 28 : 32}px;margin-top:34px">${SITE}</p></div>
<div class="bar"></div>
<script>
  const T = ${JSON.stringify(T)}, N = ${scenes.length}, TOTAL = ${total}, LAND = ${land};
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => 1 - Math.pow(1 - clamp(v), 3);           // ease-out cubic
  const inOut = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  // Visibility of a section that starts at a and lasts d: fades in over 0.45s, out over 0.35s.
  const vis = (t, a, d, fin = 0.45, fout = 0.35) => Math.min(ease((t - a) / fin), 1 - clamp((t - (a + d - fout)) / fout));
  window.render = (t) => {
    // Intro: mark pops, wordmark rises.
    const iv = vis(t, 0, T.intro, 0.01, 0.4);
    $('.intro').style.opacity = iv;
    $('.im').style.transform = 'scale(' + (0.6 + 0.4 * ease(t / 0.7)) + ') rotate(' + (-12 * (1 - ease(t / 0.8))) + 'deg)';
    $('.iw').style.opacity = ease((t - 0.5) / 0.6);
    $('.iw').style.transform = 'translateY(' + 40 * (1 - ease((t - 0.5) / 0.7)) + 'px)';
    // Feature scenes: headline slides in, phone rises, gentle drift while on screen.
    for (let i = 0; i < N; i++) {
      const a = T.intro + i * T.scene, v = vis(t, a, T.scene);
      const hd = $('.hd' + i), ph = $('.ph' + i);
      hd.style.opacity = v;
      hd.style.transform = 'translateX(' + (-60 * (1 - ease((t - a) / 0.6))) + 'px)';
      ph.style.opacity = v;
      const rise = 1 - ease((t - a - 0.12) / 0.75), drift = (t - a) * 10;
      ph.style.transform = 'translateY(' + (260 * rise - drift) + 'px) rotate(' + ((i % 2 ? 3 : -3) * (1 - inOut((t - a) / T.scene * 1.2))) + 'deg)';
    }
    // Privacy
    const pa = T.intro + N * T.scene, pv = vis(t, pa, T.privacy);
    $('.priv').style.opacity = pv;
    $('.priv').style.transform = 'translateY(' + 50 * (1 - ease((t - pa) / 0.6)) + 'px)';
    $$('.priv .chips .pill').forEach((el, k) => { el.style.opacity = ease((t - pa - 0.5 - k * 0.25) / 0.4); });
    // End card
    const ea = pa + T.privacy, ev = ease((t - ea) / 0.5);
    $('.end').style.opacity = ev;
    $('.end').style.transform = 'scale(' + (0.96 + 0.04 * ev) + ')';
    $('.bar').style.width = (100 * clamp(t / TOTAL)) + '%';
  };
  window.render(0);
</script>`),
  };
}

async function renderVideo(browser, lang, w, h, name) {
  const { html, total } = videoPage(lang, w, h);
  const file = path.join(BUILD, `${lang}-${name}.html`);
  fs.writeFileSync(file, html);
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pg.goto(url(file));
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  const fps = 30, frames = Math.round(total * fps);
  const dir = path.join(BUILD, `${lang}-${name}-frames`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let f = 0; f < frames; f++) {
    await pg.evaluate((t) => window.render(t), f / fps);
    await pg.screenshot({ path: path.join(dir, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  await pg.close();
  const out = path.join(OUT, lang, `${name}.mp4`);
  // Soundtrack (voiceover + music + effects) from make-audio.py, if it has been built.
  const audio = path.join(__dirname, 'audio', `soundtrack-${lang}.wav`);
  const sound = fs.existsSync(audio) ? ['-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%05d.jpg'), ...sound,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  // The website shows a still from the vertical cut until the video plays.
  if (name === 'promo-vertical') {
    const still = path.join(dir, `${String(Math.round(4 * fps)).padStart(5, '0')}.jpg`);
    fs.mkdirSync(path.join(OUT, lang, 'web'), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', still, '-q:v', '3', path.join(OUT, lang, 'web', 'poster.jpg')]);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  ${lang}/${name}.mp4 (${total.toFixed(1)}s)`);
}

(async () => {
  const noVideo = process.argv.includes('--no-video');
  fs.mkdirSync(BUILD, { recursive: true });
  const browser = await chromium.launch();
  // Sample each screenshot's top-left pixel.
  const probe = await browser.newPage();
  for (const f of fs.readdirSync(path.join(DIR, 'screens'))) {
    const src = url(path.join(DIR, 'screens', f));
    const data = fs.readFileSync(path.join(DIR, 'screens', f)).toString('base64');
    TOP[src] = await probe.evaluate(async (d) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode();
      const c = document.createElement('canvas'); c.width = 4; c.height = 4;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4);
      const [r, g, b] = x.getImageData(1, 1, 1, 1).data;
      return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    }, data);
  }
  await probe.close();
  for (const lang of ['en', 'pl']) {
    fs.mkdirSync(path.join(OUT, lang, 'web'), { recursive: true });
    for (const img of images(lang)) {
      const file = path.join(BUILD, img.name.replaceAll('/', '-') + '.html');
      fs.writeFileSync(file, img.html);
      const pg = await browser.newPage({ viewport: { width: img.w, height: img.h }, deviceScaleFactor: 1 });
      await pg.goto(url(file));
      await pg.evaluate(() => document.fonts.ready);
      await pg.waitForLoadState('networkidle');
      await pg.screenshot({ path: path.join(OUT, img.name + '.png'), omitBackground: !!img.transparent });
      await pg.close();
    }
    console.log(`Images: marketing/out/${lang}/`);
    if (!noVideo) {
      await renderVideo(browser, lang, 1080, 1920, 'promo-vertical');
      await renderVideo(browser, lang, 1920, 1080, 'promo-landscape');
    }
  }
  await browser.close();
  // The English link preview is also served by the app itself.
  fs.copyFileSync(path.join(OUT, 'en', 'og-image.png'), path.join(ROOT, 'public', 'og-image.png'));
  fs.rmSync(BUILD, { recursive: true, force: true });
})();
