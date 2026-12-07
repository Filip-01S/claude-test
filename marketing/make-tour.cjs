const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const R = require('./render.cjs');

const DIR = __dirname;
const BUILD = path.join(DIR, '.build-tour');
const OUT = path.join(DIR, 'kit', 'video');
const TL = JSON.parse(fs.readFileSync(path.join(DIR, 'audio', 'tour-timeline.json'), 'utf8'));

const C = {
  en: {
    intro: ['Your money, sorted. In pounds and złoty.', 'A quick tour of Kasa Finance'],
    home: ['Know what’s left.', 'Open it and see what’s left until payday – and what’s safe to spend today.'],
    add: ['Logged in seconds.', 'Type the amount, tap a category, done. Works offline too.'],
    pln: R.COPY.en.pln,
    import: ['From PKO to Monzo.', 'Import statements from PKO, mBank, Monzo, Lloyds and more – read on your phone, never uploaded.'],
    bills: R.COPY.en.bills,
    ukdates: R.COPY.en.ukdates,
    months: R.COPY.en.months,
    goals: R.COPY.en.goals,
    more: ['And plenty more.', ['Cash-flow forecast', 'Debt planner', 'Invoices', 'Shared household', 'Receipt photos', 'Monthly PDF report', 'Face ID lock', 'CSV export']],
    privacy: R.COPY.en.privacy,
    end: ['Free to start. In English or Polish.', R.COPY.en.cta],
    chapters: { home: 'Overview', add: 'Logging', pln: 'Złoty', import: 'Bank import', bills: 'Bills', ukdates: 'UK dates', months: 'Months', goals: 'Goals', more: 'More', privacy: 'Privacy' },
  },
  pl: {
    intro: ['Twoje pieniądze pod kontrolą. W funtach i złotówkach.', 'Krótki przewodnik po Kasie Finance'],
    home: ['Wiesz, ile zostało.', 'Od razu widzisz, ile zostało do wypłaty – i ile możesz dziś bezpiecznie wydać.'],
    add: ['Wydatek w kilka sekund.', 'Wpisz kwotę, stuknij kategorię i gotowe. Działa też offline.'],
    pln: R.COPY.pl.pln,
    import: ['Od PKO po Monzo.', 'Wczytaj wyciąg z PKO, mBanku, Monzo, Lloyds i innych – odczytywany na telefonie, nigdzie niewysyłany.'],
    bills: R.COPY.pl.bills,
    ukdates: R.COPY.pl.ukdates,
    months: R.COPY.pl.months,
    goals: R.COPY.pl.goals,
    more: ['I wiele więcej.', ['Prognoza przepływów', 'Plan spłaty długów', 'Faktury', 'Wspólny budżet domowy', 'Zdjęcia paragonów', 'Miesięczny raport PDF', 'Blokada Face ID', 'Eksport CSV']],
    privacy: R.COPY.pl.privacy,
    end: ['Za darmo na start. Po polsku i po angielsku.', R.COPY.pl.cta],
    chapters: { home: 'Przegląd', add: 'Wydatki', pln: 'Złotówki', import: 'Import z banku', bills: 'Rachunki', ukdates: 'Terminy w UK', months: 'Miesiące', goals: 'Cele', more: 'Więcej', privacy: 'Prywatność' },
  },
};

const SCHEME = { home: 'light', add: 'light', pln: 'dark', import: 'light', bills: 'dark', ukdates: 'dark', months: 'light', goals: 'dark' };
const SHOT = { import: 'spending' };

function tourPage(lang, w, h) {
  const c = JSON.parse(JSON.stringify(C[lang]), (k, v) => (typeof v === 'string' ? v.replace(/(^|\s)([AaIiOoUuWwZz])\s/g, '$1$2\u00a0') : v));
  const land = w > h;
  const scenes = TL.scenes;
  const total = TL.total;
  const pad = land ? 130 : 90;
  const pw = land ? 440 : 620;
  const featureKeys = Object.keys(SCHEME);
  const blocks = scenes.map((s, i) => {
    const k = s.key;
    if (k === 'intro') return `<div class="sc s${i} full">
      <div class="mark im" style="width:${land ? 170 : 200}px;height:${land ? 170 : 200}px">${R.MARK}</div>
      <h1 class="it" style="font-size:${land ? 96 : 104}px;max-width:${land ? 1400 : 900}px;margin-top:60px">${c.intro[0].replace(/\.$/, '<span class="dot">.</span>')}</h1>
      <p class="sub it2" style="font-size:${land ? 38 : 42}px;margin-top:36px">${c.intro[1]}</p></div>`;
    if (k === 'more') return `<div class="sc s${i}" style="left:${pad}px;right:${pad}px;top:${land ? 230 : 560}px">
      <p class="kick" style="font-size:${land ? 30 : 34}px">${String(featureKeys.length + 1).padStart(2, '0')} · ${c.chapters.more}</p>
      ${R.head(c.more[0], '', { size: land ? 110 : 120, width: land ? 1500 : 900 })}
      <div class="grid" style="grid-template-columns:repeat(${land ? 4 : 2},1fr);font-size:${land ? 34 : 38}px">${c.more[1].map((x) => `<span class="tile">${x}</span>`).join('')}</div></div>`;
    if (k === 'privacy') return `<div class="sc s${i}" style="left:${pad}px;right:${pad}px;top:${land ? 260 : 620}px">
      <div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="#32d583" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg></div>
      <p class="kick" style="font-size:${land ? 30 : 34}px">${String(featureKeys.length + 2).padStart(2, '0')} · ${c.chapters.privacy}</p>
      ${R.head(c.privacy[0], '', { size: land ? 104 : 112, width: land ? 1500 : 900 })}
      <div class="chips" style="font-size:${land ? 34 : 38}px">${c.privacy[1].split('. ').map((x) => `<span class="pill"><i></i>${x.replace(/\.$/, '')}</span>`).join('')}</div></div>`;
    if (k === 'end') return `<div class="sc s${i} full">
      <div class="logo" style="height:${land ? 120 : 130}px">${R.WORD_WHITE}</div>
      <p class="sub" style="font-size:${land ? 42 : 46}px;margin-top:44px;opacity:0.85;max-width:${land ? 1300 : 900}px">${c.end[0]}</p>
      <div style="margin-top:64px;font-size:${land ? 34 : 32}px;white-space:nowrap"><span class="pill"><i></i>${c.end[1]}</span></div>
      <p class="sub" style="font-size:${land ? 30 : 32}px;margin-top:34px">${R.SITE}</p></div>`;
    const n = featureKeys.indexOf(k) + 1;
    return `<div class="sc s${i} txt" style="left:${pad}px;top:${land ? 300 : 210}px;width:${land ? 980 : 900}px">
        <p class="kick" style="font-size:${land ? 30 : 34}px">${String(n).padStart(2, '0')} · ${c.chapters[k]}</p>
        ${R.head(c[k][0], c[k][1], { size: land ? 100 : 108, subSize: land ? 38 : 42, width: land ? 960 : 900 })}</div>
      ${R.phone({ src: R.screen(lang, SCHEME[k], SHOT[k] ?? k), w: pw, x: land ? 1300 : (w - pw) / 2, y: land ? 110 : 740, cls: `sc ph p${i}` })}`;
  }).join('\n');
  const ticks = scenes.slice(1, -1).map((s) => `<i style="left:${(100 * s.start) / total}%"></i>`).join('');
  return {
    total,
    html: R.page(w, h, 'dark', `
<style>
  .sc { position: absolute; opacity: 0; will-change: transform, opacity; }
  .full { inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 ${pad}px; }
  .kick { font-weight: 700; color: var(--green-2); letter-spacing: 0.02em; margin-bottom: 30px; text-transform: uppercase; }
  .grid { display: grid; gap: 18px; margin-top: 56px; }
  .tile { background: rgba(255,255,255,0.07); border-radius: 22px; padding: 0.8em 0.9em; font-weight: 700; opacity: 0; }
  .lock { width: ${land ? 130 : 170}px; height: ${land ? 130 : 170}px; border-radius: 28%; background: rgba(50,213,131,0.12); display: grid; place-items: center; margin-bottom: 44px; }
  .lock svg { width: 52%; height: 52%; }
  .chips { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 50px; }
  .chips .pill { opacity: 0; }
  .track { position: absolute; left: 0; right: 0; bottom: 0; height: 8px; background: rgba(255,255,255,0.08); }
  .track b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--green); }
  .track i { position: absolute; top: 0; bottom: 0; width: 4px; background: var(--ink); }
</style>
${blocks}
<div class="track"><b></b>${ticks}</div>
<script>
  const S = ${JSON.stringify(scenes)}, TOTAL = ${total};
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const cl = (v) => Math.max(0, Math.min(1, v));
  const e = (v) => 1 - Math.pow(1 - cl(v), 3);
  const vis = (t, a, d, last) => Math.min(e((t - a) / 0.5), last ? 1 : 1 - cl((t - (a + d - 0.4)) / 0.4));
  const TOP0 = {};
  window.render = (t) => {
    if (${!land}) S.forEach((s, i) => {
      const tx = document.querySelector('.s' + i + '.txt'), ph = $('.p' + i);
      if (!tx || !ph) return;
      TOP0[i] ??= parseFloat(ph.style.top);
      ph.style.top = Math.max(TOP0[i], tx.offsetTop + tx.offsetHeight + 60) + 'px';
    });
    S.forEach((s, i) => {
      const a = s.start, d = s.dur, last = i === S.length - 1, v = vis(t, a, d, last);
      const el = $('.s' + i);
      if (!el) return;
      el.style.opacity = v;
      if (s.key === 'intro' || s.key === 'end') el.style.transform = 'scale(' + (0.95 + 0.05 * e((t - a) / 0.8)) + ')';
      else el.style.transform = 'translateY(' + (40 * (1 - e((t - a) / 0.6)) - (t - a) * 4) + 'px)';
      const ph = $('.p' + i);
      if (ph) {
        ph.style.opacity = v;
        const rise = 1 - e((t - a - 0.15) / 0.8);
        ph.style.transform = 'translateY(' + (280 * rise - (t - a) * 8) + 'px) rotate(' + ((i % 2 ? 3 : -3) * (1 - e((t - a) / d))) + 'deg) scale(' + (1 + 0.015 * (t - a) / d) + ')';
      }
      if (s.key === 'intro') {
        $('.im').style.transform = 'scale(' + (0.6 + 0.4 * e(t / 0.8)) + ') rotate(' + (-12 * (1 - e(t / 0.9))) + 'deg)';
        $('.it').style.opacity = e((t - 0.6) / 0.6);
        $('.it2').style.opacity = 0.72 * e((t - 1.3) / 0.6);
      }
      el.querySelectorAll('.tile, .chips .pill').forEach((x, k) => { x.style.opacity = e((t - a - 0.6 - k * 0.18) / 0.4); });
    });
    $('.track b').style.width = (100 * cl(t / TOTAL)) + '%';
  };
  window.render(0);
</script>`),
  };
}

async function main() {
  const [lang, fmt] = process.argv.slice(2);
  const [w, h] = fmt === 'vertical' ? [1080, 1920] : [1920, 1080];
  const name = fmt === 'vertical' ? 'tour-tiktok-9x16' : 'tour-youtube-16x9';
  fs.mkdirSync(BUILD, { recursive: true });
  const browser = await chromium.launch();
  await R.probeScreens(browser);
  const { html, total } = tourPage(lang, w, h);
  const file = path.join(BUILD, `${lang}-${name}.html`);
  fs.writeFileSync(file, html);
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pg.goto(R.url(file));
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  const only = process.env.STILLS;
  if (only) {
    for (const t of only.split(',').map(Number)) {
      await pg.evaluate((x) => window.render(x), t);
      await pg.screenshot({ path: path.join(BUILD, `${lang}-${name}-${t}.png`) });
    }
    await browser.close();
    return;
  }
  const fps = 30, frames = Math.round(total * fps);
  const dir = file + '-frames';
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let f = 0; f < frames; f++) {
    await pg.evaluate((t) => window.render(t), f / fps);
    await pg.screenshot({ path: path.join(dir, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
  }
  await browser.close();
  const target = path.join(OUT, lang, `${name}.mp4`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%05d.jpg'), '-i', path.join(DIR, 'audio', 'tour.wav'),
    '-t', String(total), '-c:a', 'aac', '-b:a', '192k', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  video/${lang}/${name}.mp4 (${total.toFixed(1)}s)`);
}

module.exports = { C, TL };
if (require.main === module) main();
