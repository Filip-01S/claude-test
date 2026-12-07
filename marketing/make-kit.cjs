const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const R = require('./render.cjs');

const DIR = __dirname;
const KIT = path.join(DIR, 'kit');
const BUILD = path.join(DIR, '.kit-build');
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const MARK = read('brand/kasa-mark.svg');
const WORD_INK = read('brand/kasa-wordmark-ink.svg');
const WORD_WHITE = read('brand/kasa-wordmark-white.svg');
const LOCK_INK = read('brand/kasa-lockup-ink.svg');
const LOCK_WHITE = read('brand/kasa-lockup-white.svg');
const INK = '#0b0b0c', GREEN = '#12b76a', GREEN2 = '#32d583';
const MM = 300 / 25.4;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const want = (k) => !only.length || only.includes(k);

const THEMES = {
  christmas: { name: 'Christmas', leg: GREEN, accent: '#d92d20', bg: '#0f2a1d' },
  newyear: { name: 'New Year', leg: '#f5b301', accent: '#f5b301', bg: '#10131f' },
  valentines: { name: 'Valentine’s Day', leg: '#f0447d', accent: '#f0447d', bg: '#2a0d18' },
  easter: { name: 'Easter', leg: '#9b8afb', accent: '#f9b5d0', bg: '#1d1a2e' },
  summer: { name: 'Summer', leg: '#fdb022', accent: '#fdb022', bg: '#0c2430' },
  halloween: { name: 'Halloween', leg: '#f97316', accent: '#f97316', bg: '#1b1024' },
  bonfire: { name: 'Bonfire Night', leg: '#ef6820', accent: '#fec84b', bg: '#120d0b' },
};

function star(cx, cy, ro, ri, n = 8, fill = '#f5b301') {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const a = (Math.PI * k) / n - Math.PI / 2, r = k % 2 ? ri : ro;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}
const heart = (cx, cy, s, fill) =>
  `<path transform="translate(${cx} ${cy}) scale(${s})" fill="${fill}" d="M0 0.9C-1.7-0.2-1-1.5 0-0.65C1-1.5 1.7-0.2 0 0.9Z"/>`;
function burst(cx, cy, r, colors) {
  let s = '';
  for (let k = 0; k < 12; k++) {
    const a = (Math.PI * 2 * k) / 12, c = colors[k % colors.length];
    const x1 = cx + r * 0.35 * Math.cos(a), y1 = cy + r * 0.35 * Math.sin(a);
    const x2 = cx + r * Math.cos(a), y2 = cy + r * Math.sin(a);
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${(r * 0.16).toFixed(1)}" stroke-linecap="round"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.16).toFixed(1)}" fill="${colors[0]}"/>`;
}

function themedDot(theme, cx, cy, r) {
  switch (theme) {
    case 'christmas':
      return `<circle cx="${cx}" cy="${cy}" r="${r * 1.15}" fill="#d92d20"/><rect x="${cx - r * 0.32}" y="${cy - r * 1.5}" width="${r * 0.64}" height="${r * 0.45}" rx="${r * 0.08}" fill="#f5b301"/><circle cx="${cx - r * 0.4}" cy="${cy - r * 0.4}" r="${r * 0.28}" fill="#fff" opacity="0.55"/>`;
    case 'newyear':
      return star(cx, cy, r * 1.6, r * 0.62, 8, '#f5b301');
    case 'valentines':
      return heart(cx, cy - r * 0.1, r * 1.25, '#f0447d');
    case 'easter':
      return `<ellipse cx="${cx}" cy="${cy - r * 0.15}" rx="${r * 0.95}" ry="${r * 1.25}" fill="#f9b5d0"/><path d="M${cx - r * 0.95} ${cy - r * 0.1}l${r * 0.32} ${-r * 0.3}l${r * 0.32} ${r * 0.3}l${r * 0.32} ${-r * 0.3}l${r * 0.32} ${r * 0.3}l${r * 0.32} ${-r * 0.3}" fill="none" stroke="#9b8afb" stroke-width="${r * 0.2}" stroke-linejoin="round"/>`;
    case 'summer': {
      let rays = '';
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * k) / 4;
        rays += `<line x1="${cx + r * 1.25 * Math.cos(a)}" y1="${cy + r * 1.25 * Math.sin(a)}" x2="${cx + r * 1.75 * Math.cos(a)}" y2="${cy + r * 1.75 * Math.sin(a)}" stroke="#fdb022" stroke-width="${r * 0.22}" stroke-linecap="round"/>`;
      }
      return rays + `<circle cx="${cx}" cy="${cy}" r="${r * 0.95}" fill="#fdb022"/>`;
    }
    case 'halloween':
      return `<ellipse cx="${cx - r * 0.45}" cy="${cy}" rx="${r * 0.75}" ry="${r * 1.05}" fill="#ea580c"/><ellipse cx="${cx + r * 0.45}" cy="${cy}" rx="${r * 0.75}" ry="${r * 1.05}" fill="#ea580c"/><ellipse cx="${cx}" cy="${cy}" rx="${r * 0.8}" ry="${r * 1.1}" fill="#f97316"/><rect x="${cx - r * 0.12}" y="${cy - r * 1.55}" width="${r * 0.26}" height="${r * 0.6}" rx="${r * 0.1}" fill="#16a34a"/>`;
    case 'bonfire':
      return burst(cx, cy, r * 1.7, ['#fec84b', '#ef6820', '#f0447d', '#32d583']);
    default:
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${GREEN}"/>`;
  }
}

function themeWordmark(svg, theme) {
  const m = svg.match(/<circle cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)" fill="[^"]+"\/>/);
  const [cx, cy, r] = [m[1], m[2], m[3]].map(Number);
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const grow = r * 1.6;
  return svg
    .replace(m[0], themedDot(theme, cx, cy, r))
    .replace(/viewBox="[^"]+"/, `viewBox="${vb[0]} ${vb[1] - grow} ${vb[2] + grow} ${vb[3] + grow}"`);
}

function markDeco(theme) {
  switch (theme) {
    case 'christmas':
      return {
        front: `<g transform="translate(150 22) rotate(-16)">
          <path d="M-150 0C-120-120 30-175 170-95C120-90 80-60 60 0Z" fill="#d92d20"/>
          <circle cx="172" cy="-96" r="34" fill="#fff"/>
          <rect x="-172" y="-22" width="250" height="58" rx="29" fill="#fff"/></g>
          ${[[440, 90, 10], [470, 150, 6], [410, 40, 7], [460, 420, 8], [70, 470, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.9"/>`).join('')}`,
      };
    case 'newyear':
      return { front: star(440, 70, 46, 16, 4, '#f5b301') + star(500, 150, 22, 8, 4, '#fff') + star(380, 20, 18, 7, 4, '#fff') + star(80, 460, 20, 8, 4, '#f5b301') };
    case 'valentines':
      return { front: heart(450, 80, 46, '#f0447d') + heart(500, 165, 22, '#fff') + heart(395, 20, 18, '#f9b5d0') };
    case 'easter':
      return {
        back: `<g fill="#fff"><ellipse cx="170" cy="-20" rx="44" ry="110" transform="rotate(-14 170 -20)"/><ellipse cx="320" cy="-20" rx="44" ry="110" transform="rotate(14 320 -20)"/></g>
          <g fill="#f9b5d0"><ellipse cx="170" cy="-12" rx="20" ry="72" transform="rotate(-14 170 -12)"/><ellipse cx="320" cy="-12" rx="20" ry="72" transform="rotate(14 320 -12)"/></g>`,
        front: `<ellipse cx="440" cy="440" rx="44" ry="56" fill="#f9b5d0"/><path d="M398 432l14-14 14 14 14-14 14 14 14-14 14 14" fill="none" stroke="#9b8afb" stroke-width="9" stroke-linejoin="round"/>`,
      };
    case 'summer': {
      let rays = '';
      for (let k = 0; k < 12; k++) {
        const a = (Math.PI * k) / 6;
        rays += `<line x1="${470 + 72 * Math.cos(a)}" y1="${40 + 72 * Math.sin(a)}" x2="${470 + 104 * Math.cos(a)}" y2="${40 + 104 * Math.sin(a)}" stroke="#fdb022" stroke-width="16" stroke-linecap="round"/>`;
      }
      return { front: rays + `<circle cx="470" cy="40" r="58" fill="#fdb022"/>` };
    }
    case 'halloween':
      return {
        front: `<path transform="translate(440 70) scale(1.6)" fill="#f97316" d="M0 8C-6-6-18-10-34-4C-26-2-22 4-22 10C-16 4-8 4-4 10C-2 6 2 6 4 10C8 4 16 4 22 10C22 4 26-2 34-4C18-10 6-6 0 8Z"/>
          <path transform="translate(90 455) scale(1)" fill="#f97316" d="M0 8C-6-6-18-10-34-4C-26-2-22 4-22 10C-16 4-8 4-4 10C-2 6 2 6 4 10C8 4 16 4 22 10C22 4 26-2 34-4C18-10 6-6 0 8Z"/>`,
      };
    case 'bonfire':
      return { front: burst(450, 70, 70, ['#fec84b', '#ef6820', '#f0447d']) + burst(520, 175, 34, ['#32d583', '#fff']) };
    default:
      return {};
  }
}

function themeMark(theme) {
  const t = THEMES[theme];
  const inner = MARK.split('>').slice(1).join('>').replace(/<\/svg>\s*$/, '').replaceAll(GREEN, t.leg);
  const d = markDeco(theme);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-64 -100 640 640" role="img" aria-label="Kasa Finance – ${t.name}">${d.back ?? ''}${inner}${d.front ?? ''}</svg>\n`;
}

const rp = (w, h, theme, body) => R.page(w, h, theme, '<style>.abs{position:absolute}.center{display:flex;align-items:center;justify-content:center}</style>' + body);
const svgTag = (svg, style) => svg.replace('<svg ', `<svg style="${style}" `);

function lockupThemed(theme, dark) {
  const m = themeMark(theme);
  const w = themeWordmark(dark ? WORD_WHITE : WORD_INK, theme);
  return `<div style="display:flex;align-items:center;gap:0.32em;height:100%">${svgTag(m, 'height:118%;width:auto;flex:none')}${svgTag(w, 'height:72%;width:auto')}</div>`;
}

const base = (w, h, body, { bg = 'transparent', cls = '' } = {}) => `<!doctype html><html><head><meta charset="utf-8"><style>${R.BASE_CSS}
  body{background:${bg}} .abs{position:absolute} .center{display:flex;align-items:center;justify-content:center} svg{display:block}
  .snow i{position:absolute;border-radius:50%;background:#fff}</style></head>
  <body class="${cls}" style="width:${w}px;height:${h}px"><div class="frame">${body}</div></body></html>`;

function snow(w, h, n, seed = 3, max = 8) {
  let x = seed, s = '';
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < n; k++) {
    const r = 2 + rnd() * max;
    s += `<i style="left:${(rnd() * w).toFixed(0)}px;top:${(rnd() * h).toFixed(0)}px;width:${r.toFixed(1)}px;height:${r.toFixed(1)}px;opacity:${(0.3 + rnd() * 0.6).toFixed(2)}"></i>`;
  }
  return `<div class="snow">${s}</div>`;
}

const COPY = {
  en: {
    know: 'Know what’s left.', knowSub: 'What you can spend until payday – at a glance.',
    xmas1: 'Flights home for Christmas?', xmas1sub: 'Start the pot now. Watch it grow.',
    xmas2: 'Know what’s left after the presents.', xmasEnd: 'Merry Christmas from Kasa Finance.',
    thumb: 'Budgeting for Poles in the UK', free: 'Free to start', cta: 'Add Kasa Finance to your home screen',
  },
  pl: {
    know: 'Wiesz, ile zostało.', knowSub: 'Ile możesz wydać do wypłaty – na pierwszy rzut oka.',
    xmas1: 'Bilety do domu na święta?', xmas1sub: 'Odkładaj już teraz. Zobacz, jak rośnie.',
    xmas2: 'Wiesz, ile zostało po prezentach.', xmasEnd: 'Wesołych Świąt od Kasy Finance.',
    thumb: 'Twój budżet w UK – po polsku', free: 'Za darmo na start', cta: 'Dodaj Kasę Finance do ekranu początkowego',
  },
};

function jobs() {
  const list = [];
  const add = (name, w, h, html, opts = {}) => list.push({ name, w, h, html, ...opts });
  const svgPage = (svg, w, h, bg = 'transparent', pad = 0) =>
    base(w, h, `<div class="center" style="position:absolute;inset:${pad}px">${svgTag(svg, 'max-width:100%;max-height:100%;width:100%;height:100%')}</div>`, { bg });

  if (want('logos')) {
    for (const s of [512, 1024, 2048]) add(`logos/kasa-finance-icon-${s}.png`, s, s, svgPage(MARK, s, s), { transparent: true });
    add('logos/kasa-finance-wordmark-ink.png', 3000, 380, svgPage(WORD_INK, 3000, 380), { transparent: true });
    add('logos/kasa-finance-wordmark-white.png', 3000, 380, svgPage(WORD_WHITE, 3000, 380), { transparent: true });
    add('logos/kasa-finance-lockup-ink.png', 3200, 400, svgPage(LOCK_INK, 3200, 400), { transparent: true });
    add('logos/kasa-finance-lockup-white.png', 3200, 400, svgPage(LOCK_WHITE, 3200, 400), { transparent: true });
    add('logos/kasa-finance-profile-picture.png', 800, 800, base(800, 800, `<div class="center" style="position:absolute;inset:0;background:${INK}">${svgTag(MARK, 'width:62%;height:62%')}</div>`));
    for (const [k, t] of Object.entries(THEMES)) {
      const m = themeMark(k);
      add(`logos/themed/${k}/icon-1024.png`, 1024, 1024, svgPage(m, 1024, 1024), { transparent: true });
      add(`logos/themed/${k}/profile-picture.png`, 800, 800, base(800, 800, `<div class="center" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%, ${t.bg}, ${INK})">${svgTag(m, 'width:74%;height:74%')}</div>`));
      add(`logos/themed/${k}/wordmark-ink.png`, 3000, 520, svgPage(themeWordmark(WORD_INK, k), 3000, 520), { transparent: true });
      add(`logos/themed/${k}/wordmark-white.png`, 3000, 520, svgPage(themeWordmark(WORD_WHITE, k), 3000, 520), { transparent: true });
      add(`logos/themed/${k}/lockup-on-dark.png`, 1500, 460, base(1500, 460, `<div class="abs" style="left:110px;top:120px;height:220px">${lockupThemed(k, true)}</div>`, { bg: t.bg }));
    }
  }

  if (want('social')) {
    for (const lang of ['en', 'pl']) {
      const c = R.COPY[lang], k = COPY[lang];
      const shot = (scheme, key) => R.screen(lang, scheme, key);
      add(`social/${lang}/youtube-channel-banner.png`, 2560, 1440, rp(2560, 1440, 'dark', `
        <div class="abs" style="left:507px;top:508px;width:1546px;height:423px;display:flex;align-items:center;gap:80px">
          <div style="flex:1"><div class="logo" style="height:70px;margin-bottom:40px">${WORD_WHITE}</div>${R.head(c.hero[0], c.tagline, { size: 74, subSize: 32, width: 980 })}</div>
        </div>
        ${R.phone({ src: shot('light', 'home'), w: 330, x: 1720, y: 330, rot: -6, z: 2 })}
        ${R.phone({ src: shot('dark', 'pln'), w: 300, x: 1990, y: 420, rot: 7 })}`));
      add(`social/${lang}/youtube-thumbnail.png`, 1280, 720, rp(1280, 720, 'dark', `
        <div class="abs" style="left:70px;top:70px"><div class="logo" style="height:48px">${WORD_WHITE}</div></div>
        <div class="abs" style="left:70px;top:190px">${R.head(k.know, '', { size: 118, width: 700 })}
          <div style="margin-top:36px;font-size:34px"><span class="pill"><i></i>${k.thumb}</span></div></div>
        ${R.phone({ src: shot('light', 'home'), w: 330, x: 850, y: 70, rot: 5 })}`));
      add(`social/${lang}/facebook-cover.png`, 1640, 624, rp(1640, 624, 'dark', `
        <div class="abs" style="left:110px;top:150px">${R.head(c.hero[0], c.hero[1], { size: 66, subSize: 26, width: 820 })}</div>
        ${R.phone({ src: shot('light', 'home'), w: 250, x: 1080, y: 90, rot: -6, z: 2 })}
        ${R.phone({ src: shot('dark', 'goals'), w: 230, x: 1290, y: 160, rot: 7 })}`));
      add(`social/${lang}/instagram-portrait.png`, 1080, 1350, rp(1080, 1350, 'dark', `
        <div class="abs" style="left:84px;top:84px"><div class="logo" style="height:46px">${WORD_WHITE}</div></div>
        <div class="abs" style="left:84px;top:190px">${R.head(k.know, k.knowSub, { size: 108, subSize: 36, width: 900 })}</div>
        ${R.phone({ src: shot('light', 'home'), w: 470, x: 305, y: 640 })}`));
      add(`social/${lang}/pinterest-pin.png`, 1000, 1500, rp(1000, 1500, 'light', `
        <div class="abs" style="left:80px;top:90px"><div class="logo" style="height:44px">${WORD_INK}</div></div>
        <div class="abs" style="left:80px;top:190px">${R.head(c.pln[0], c.pln[1], { size: 92, subSize: 34, width: 840 })}</div>
        ${R.phone({ src: shot('light', 'pln'), w: 480, x: 260, y: 640 })}`));
      add(`social/${lang}/christmas-square.png`, 1080, 1080, base(1080, 1080, `${snow(1080, 1080, 90)}
        <div class="abs" style="left:84px;top:84px;height:110px">${lockupThemed('christmas', true)}</div>
        <div class="abs" style="left:84px;top:300px">${R.head(k.xmas1, k.xmas1sub, { size: 92, subSize: 36, width: 560 })}</div>
        ${R.phone({ src: shot('dark', 'goals'), w: 340, x: 680, y: 280, rot: 5 })}`, { bg: `radial-gradient(80% 60% at 70% 80%, #1d5b3a, ${THEMES.christmas.bg} 70%)`, cls: 'dark' }));
      add(`social/${lang}/christmas-story.png`, 1080, 1920, base(1080, 1920, `${snow(1080, 1920, 160, 7)}
        <div class="abs" style="left:90px;top:150px;height:120px">${lockupThemed('christmas', true)}</div>
        <div class="abs" style="left:90px;top:380px">${R.head(k.xmas2, '', { size: 110, width: 900 })}</div>
        ${R.phone({ src: shot('dark', 'home'), w: 480, x: 300, y: 740, rot: -3 })}
        <div class="abs" style="left:0;right:0;bottom:90px;text-align:center;font-size:36px"><span class="pill"><i></i>${k.xmasEnd}</span></div>`, { bg: `radial-gradient(80% 50% at 50% 85%, #1d5b3a, ${THEMES.christmas.bg} 70%)`, cls: 'dark' }));
      add(`social/${lang}/christmas-banner-x.png`, 1500, 500, base(1500, 500, `${snow(1500, 500, 70, 11)}
        <div class="abs" style="left:80px;top:110px;height:90px">${lockupThemed('christmas', true)}</div>
        <div class="abs" style="left:80px;top:260px">${R.head(k.xmasEnd, '', { size: 56, width: 900 })}</div>
        ${R.phone({ src: shot('dark', 'goals'), w: 240, x: 1150, y: 80, rot: 6 })}`, { bg: `radial-gradient(60% 80% at 80% 90%, #1d5b3a, ${THEMES.christmas.bg} 70%)`, cls: 'dark' }));
    }
  }

  if (want('wallpapers')) {
    add('wallpapers/phone-dark.png', 1290, 2796, rp(1290, 2796, 'dark', `
      <div class="abs center" style="left:0;right:0;top:1500px;height:420px;opacity:0.9">${svgTag(MARK, 'height:100%;width:auto')}</div>
      <div class="abs" style="left:0;right:0;bottom:260px;text-align:center"><div class="logo" style="height:70px;display:inline-block">${WORD_WHITE}</div></div>`));
    add('wallpapers/phone-christmas.png', 1290, 2796, base(1290, 2796, `${snow(1290, 2796, 260, 5, 12)}
      <div class="abs center" style="left:0;right:0;top:1380px;height:620px">${svgTag(themeMark('christmas'), 'height:100%;width:auto')}</div>`, { bg: `radial-gradient(80% 50% at 50% 70%, #1d5b3a, ${THEMES.christmas.bg} 70%)` }));
    add('wallpapers/desktop-dark.png', 2560, 1440, rp(2560, 1440, 'dark', `
      <div class="abs" style="right:140px;bottom:120px"><div class="logo" style="height:64px">${WORD_WHITE}</div></div>`));
    add('wallpapers/video-call-background.png', 1920, 1080, rp(1920, 1080, 'dark', `
      <div class="abs" style="right:90px;top:80px;height:64px">${svgTag(LOCK_WHITE, 'height:100%;width:auto')}</div>`));
    add('wallpapers/email-signature.png', 1200, 300, base(1200, 300, `
      <div class="abs" style="left:40px;top:70px;height:90px">${svgTag(LOCK_INK, 'height:100%;width:auto')}</div>
      <div class="abs" style="left:40px;top:190px;font-size:36px;font-weight:600;color:#55555c">Know what’s left. · ${R.SITE}</div>`, { bg: '#fff' }));
  }

  if (want('merch')) {
    const px = (mm) => Math.round(mm * MM);
    const kAlone = MARK.replace(/<rect[^>]*\/>/, '');
    const cut = (inner, wmm, hmm) => `<svg xmlns="http://www.w3.org/2000/svg" width="${wmm}mm" height="${hmm}mm" viewBox="0 0 ${wmm} ${hmm}"><g fill="none" stroke="#ff00ff" stroke-width="0.25">${inner}</g></svg>\n`;
    const files = {};

    const kr = 54, kc = kr / 2;
    add('merch/keychain-round-50mm/front.png', px(kr), px(kr), base(px(kr), px(kr), `
      <div class="abs center" style="inset:0;background:${INK}">${svgTag(kAlone, `width:${px(34)}px;height:${px(34)}px`)}</div>
      <div class="abs" style="left:${px(kc - 2)}px;top:${px(5)}px;width:${px(4)}px;height:${px(4)}px;border-radius:50%;background:#fff"></div>`));
    add('merch/keychain-round-50mm/back.png', px(kr), px(kr), base(px(kr), px(kr), `
      <div class="abs center" style="inset:0;background:${INK}"><div style="width:${px(36)}px">${svgTag(WORD_WHITE, 'width:100%;height:auto')}</div></div>
      <div class="abs" style="left:${px(kc - 2)}px;top:${px(5)}px;width:${px(4)}px;height:${px(4)}px;border-radius:50%;background:#fff"></div>`));
    files['merch/keychain-round-50mm/cutline.svg'] = cut(`<circle cx="${kc}" cy="${kc}" r="25"/><circle cx="${kc}" cy="7" r="2"/>`, kr, kr);

    const rw = 64, rh = 34;
    add('merch/keychain-rectangle-60x30mm/front.png', px(rw), px(rh), base(px(rw), px(rh), `
      <div class="abs" style="inset:0;background:${INK}"></div>
      <div class="abs" style="left:${px(14)}px;top:0;bottom:0;width:${px(43)}px;display:flex;align-items:center">${svgTag(WORD_WHITE, 'width:100%;height:auto')}</div>
      <div class="abs" style="left:${px(4.5)}px;top:${px(rh / 2 - 2)}px;width:${px(4)}px;height:${px(4)}px;border-radius:50%;background:#fff"></div>`));
    files['merch/keychain-rectangle-60x30mm/cutline.svg'] = cut(`<rect x="2" y="2" width="60" height="30" rx="5"/><circle cx="6.5" cy="${rh / 2}" r="2"/>`, rw, rh);

    const sw = 105, sh = 148;
    const stickers = [
      { x: 8, y: 8, w: 40, h: 40, r: 9, html: svgTag(MARK, 'width:100%;height:100%') },
      { x: 56, y: 8, w: 40, h: 40, r: 20, html: `<div class="center" style="width:100%;height:100%;border-radius:50%;background:${GREEN};font:800 ${px(13)}px Manrope;color:#fff;letter-spacing:-0.04em">£⇄zł</div>` },
      { x: 8, y: 56, w: 89, h: 22, r: 11, html: `<div class="center" style="width:100%;height:100%;border-radius:${px(11)}px;background:#fff"><div style="width:${px(70)}px">${svgTag(WORD_INK, 'width:100%;height:auto')}</div></div>` },
      { x: 8, y: 86, w: 89, h: 22, r: 11, html: `<div class="center" style="width:100%;height:100%;border-radius:${px(11)}px;background:${INK};color:#fff;font:800 ${px(9)}px Manrope;letter-spacing:-0.03em">Know what’s left<span style="color:${GREEN2}">.</span></div>` },
      { x: 8, y: 116, w: 58, h: 24, r: 12, html: `<div class="center" style="width:100%;height:100%;border-radius:${px(12)}px;background:${INK};color:#fff;font:800 ${px(6)}px Manrope;letter-spacing:-0.03em">Wiesz, ile zostało<span style="color:${GREEN2}">.</span></div>` },
      { x: 70, y: 112, w: 30, h: 30, r: 6, html: svgTag(themeMark('christmas'), 'width:100%;height:100%') },
    ];
    add('merch/sticker-sheet-a6/sheet.png', px(sw), px(sh), base(px(sw), px(sh), stickers.map((s) =>
      `<div class="abs" style="left:${px(s.x)}px;top:${px(s.y)}px;width:${px(s.w)}px;height:${px(s.h)}px">${s.html}</div>`).join(''), { bg: '#fff' }));
    files['merch/sticker-sheet-a6/cutline.svg'] = cut(stickers.map((s) => `<rect x="${s.x - 1.5}" y="${s.y - 1.5}" width="${s.w + 3}" height="${s.h + 3}" rx="${s.r + 1.5}"/>`).join(''), sw, sh);

    add('merch/mug-wrap-11oz.png', 2550, 1050, base(2550, 1050, `
      <div class="abs" style="left:200px;top:390px;height:270px">${svgTag(MARK, 'height:100%;width:auto')}</div>
      <div class="abs" style="left:1350px;top:330px">${R.head('Know what’s left.', '', { size: 150, width: 1100 })}
        <div class="logo" style="height:70px;margin-top:60px">${WORD_INK}</div></div>`, { bg: '#fff', cls: 'light' }));
    add('merch/tshirt-front-dark-shirts.png', 4500, 5400, base(4500, 5400, `
      <div class="abs" style="left:450px;top:1700px;width:3600px">${svgTag(WORD_WHITE, 'width:100%;height:auto')}</div>
      <div class="abs" style="left:450px;top:2500px;width:3600px;text-align:center;color:#fff;font:600 210px Manrope;letter-spacing:-0.02em">Know what’s left<span style="color:${GREEN2}">.</span></div>`), { transparent: true });
    add('merch/tshirt-front-light-shirts.png', 4500, 5400, base(4500, 5400, `
      <div class="abs" style="left:450px;top:1700px;width:3600px">${svgTag(WORD_INK, 'width:100%;height:auto')}</div>
      <div class="abs" style="left:450px;top:2500px;width:3600px;text-align:center;color:${INK};font:600 210px Manrope;letter-spacing:-0.02em">Know what’s left<span style="color:${GREEN}">.</span></div>`), { transparent: true });
    add('merch/tshirt-chest-logo.png', 1200, 1200, svgPage(MARK, 1200, 1200), { transparent: true });
    add('merch/tote-bag.png', 3600, 3600, base(3600, 3600, `
      <div class="abs" style="left:300px;top:900px;color:${INK};font:800 520px/0.95 Manrope;letter-spacing:-0.05em">Know<br>what’s<br>left<span style="color:${GREEN}">.</span></div>
      <div class="abs" style="left:300px;top:2900px;width:1800px">${svgTag(WORD_INK, 'width:100%;height:auto')}</div>`), { transparent: true });
    add('merch/enamel-pin-25mm-preview.png', 1200, 1200, base(1200, 1200, `
      <div class="abs center" style="inset:120px;border-radius:26%;background:#c9a227;padding:22px">${svgTag(MARK, 'width:100%;height:100%')}</div>`), { transparent: true });
    files['merch/enamel-pin-25mm.svg'] = MARK.replace('viewBox="0 0 512 512"', 'width="25mm" height="25mm" viewBox="0 0 512 512"');
    const bw = 91, bh = 61;
    add('merch/business-card/front.png', px(bw), px(bh), base(px(bw), px(bh), `
      <div class="abs center" style="inset:0;background:${INK}"><div style="height:${px(10)}px">${svgTag(LOCK_WHITE, 'height:100%;width:auto')}</div></div>`));
    add('merch/business-card/back.png', px(bw), px(bh), base(px(bw), px(bh), `
      <div class="abs" style="left:${px(10)}px;top:${px(12)}px;font:800 ${px(5)}px Manrope;letter-spacing:-0.02em;color:${INK}">Your Name</div>
      <div class="abs" style="left:${px(10)}px;top:${px(20)}px;font:500 ${px(3)}px Manrope;color:#55555c">Founder</div>
      <div class="abs" style="left:${px(10)}px;bottom:${px(12)}px;font:600 ${px(3)}px Manrope;color:${INK}">${R.SITE}</div>
      <div class="abs" style="right:${px(10)}px;bottom:${px(10)}px;width:${px(12)}px;height:${px(12)}px">${svgTag(MARK, 'width:100%;height:100%')}</div>`, { bg: '#fff' }));
    return { list, files };
  }
  return { list, files: {} };
}

function logoFiles() {
  const f = {
    'logos/kasa-finance-icon.svg': MARK,
    'logos/kasa-finance-wordmark-ink.svg': WORD_INK,
    'logos/kasa-finance-wordmark-white.svg': WORD_WHITE,
    'logos/kasa-finance-lockup-ink.svg': LOCK_INK,
    'logos/kasa-finance-lockup-white.svg': LOCK_WHITE,
    'logos/kasa-finance-icon-one-colour-white.svg': MARK.replaceAll(GREEN, '#ffffff'),
    'logos/kasa-finance-icon-one-colour-black.svg': MARK.replace('fill="#0b0b0c"', 'fill="none"').replaceAll('#ffffff', INK).replaceAll(GREEN, INK),
  };
  for (const k of Object.keys(THEMES)) {
    f[`logos/themed/${k}/icon.svg`] = themeMark(k);
    f[`logos/themed/${k}/wordmark-ink.svg`] = themeWordmark(WORD_INK, k);
    f[`logos/themed/${k}/wordmark-white.svg`] = themeWordmark(WORD_WHITE, k);
  }
  return f;
}

function videoHtml(kind, lang, w, h) {
  const k = COPY[lang], c = R.COPY[lang];
  const land = w > h;
  const shot = (scheme, key) => R.screen(lang, scheme, key);
  if (kind === 'bumper') {
    const total = 6;
    return {
      total, audio: { file: `soundtrack-${lang}.wav`, length: total },
      html: rp(w, h, 'dark', `
<style>.a,.b{position:absolute;opacity:0}.a{inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}</style>
<div class="a"><div class="mark m" style="width:${land ? 200 : 240}px;height:${land ? 200 : 240}px">${MARK}</div>
  <div class="logo wm" style="height:${land ? 100 : 120}px;margin-top:50px">${WORD_WHITE}</div></div>
<div class="b hd" style="left:${land ? 130 : 90}px;top:${land ? 340 : 260}px">${R.head(k.know, k.knowSub, { size: land ? 110 : 118, subSize: land ? 36 : 42, width: land ? 980 : 900 })}
  <div class="logo" style="height:${land ? 56 : 64}px;margin-top:70px">${WORD_WHITE}</div></div>
${R.phone({ src: shot('light', 'home'), w: land ? 430 : 600, x: land ? 1270 : 240, y: land ? 120 : 900, cls: 'b ph' })}
<script>
const $=(s)=>document.querySelector(s), cl=(v)=>Math.max(0,Math.min(1,v)), e=(v)=>1-Math.pow(1-cl(v),3);
window.render=(t)=>{
  $('.a').style.opacity=Math.min(1,1-cl((t-2.1)/0.3));
  $('.m').style.transform='scale('+(0.6+0.4*e(t/0.7))+') rotate('+(-12*(1-e(t/0.8)))+'deg)';
  $('.wm').style.opacity=e((t-0.5)/0.6);
  const v=e((t-2.4)/0.5); $('.hd').style.opacity=v; $('.hd').style.transform='translateX('+(-60*(1-v))+'px)';
  $('.ph').style.opacity=v; $('.ph').style.transform='translateY('+(220*(1-e((t-2.5)/0.8))-(t-2.4)*10)+'px)';
};window.render(0);</script>`),
    };
  }
  const total = 12;
  const bg = `radial-gradient(70% 55% at 65% 85%, #1d5b3a, ${THEMES.christmas.bg} 70%)`;
  const flakes = Array.from({ length: 70 }, (_, i) => i);
  return {
    total, audio: { file: 'xmas.wav', length: total },
    html: `<!doctype html><html><head><meta charset="utf-8"><style>${R.BASE_CSS}
      body{background:${bg};color:#fff} .s{position:absolute;opacity:0} .f{position:absolute;border-radius:50%;background:#fff}
      .full{inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}</style></head>
    <body class="dark" style="width:${w}px;height:${h}px"><div class="frame">
      ${flakes.map((i) => `<i class="f fl${i}"></i>`).join('')}
      <div class="s s0 full"><div style="height:${land ? 200 : 140}px">${lockupThemed('christmas', true)}</div></div>
      <div class="s s1" style="left:${land ? 130 : 90}px;top:${land ? 330 : 250}px">${R.head(k.xmas1, k.xmas1sub, { size: land ? 104 : 112, subSize: land ? 36 : 42, width: land ? 1000 : 900 })}</div>
      ${R.phone({ src: shot('dark', 'goals'), w: land ? 430 : 600, x: land ? 1260 : 240, y: land ? 120 : 860, cls: 's p1' })}
      <div class="s s2" style="left:${land ? 130 : 90}px;top:${land ? 330 : 250}px">${R.head(k.xmas2, c.home[1], { size: land ? 104 : 112, subSize: land ? 36 : 42, width: land ? 1000 : 900 })}</div>
      ${R.phone({ src: shot('dark', 'home'), w: land ? 430 : 600, x: land ? 1260 : 240, y: land ? 120 : 860, cls: 's p2' })}
      <div class="s s3 full"><div style="height:${land ? 150 : 170}px">${lockupThemed('christmas', true)}</div>
        <p class="sub" style="font-size:${land ? 44 : 50}px;margin-top:50px;opacity:0.9;max-width:${land ? 1300 : 900}px">${k.xmasEnd}</p>
        <div style="margin-top:60px;font-size:${land ? 32 : 38}px"><span class="pill"><i></i>${k.cta}</span></div></div>
    </div><script>
const W=${w},H=${h},$=(s)=>document.querySelector(s),cl=(v)=>Math.max(0,Math.min(1,v)),e=(v)=>1-Math.pow(1-cl(v),3);
const vis=(t,a,d)=>Math.min(e((t-a)/0.45),1-cl((t-(a+d-0.35))/0.35));
let x=7;const r=()=>((x=(x*9301+49297)%233280)/233280);
const F=[...Array(70)].map(()=>({x:r()*W,y:r()*H,s:3+r()*9,v:40+r()*90,w:r()*6}));
F.forEach((f,i)=>{const el=$('.fl'+i);el.style.width=el.style.height=f.s+'px';el.style.opacity=0.35+f.s/20;});
window.render=(t)=>{
  F.forEach((f,i)=>{const el=$('.fl'+i);el.style.transform='translate('+(f.x+Math.sin(t*1.3+f.w)*20)+'px,'+(((f.y+t*f.v)%(H+20))-10)+'px)';});
  const sc=[[0,3],[3,3.3],[6.3,3.3],[9.6,2.4]];
  sc.forEach(([a,d],i)=>{const v=i===3?e((t-a)/0.5):vis(t,a,d);const el=$('.s'+i);el.style.opacity=v;
    el.style.transform=i===0||i===3?'scale('+(0.94+0.06*v)+')':'translateX('+(-60*(1-e((t-a)/0.6)))+'px)';});
  [[1,3],[2,6.3]].forEach(([i,a])=>{const el=$('.p'+i);el.style.opacity=vis(t,a,3.3);el.style.transform='translateY('+(240*(1-e((t-a-0.1)/0.75))-(t-a)*10)+'px) rotate('+(i===1?-3:3)+'deg)';});
};window.render(0);</script></body></html>`,
  };
}

async function renderVideo(browser, kind, lang, w, h, out) {
  if (process.env.ONLY && !out.includes(process.env.ONLY)) return;
  const { html, total, audio } = videoHtml(kind, lang, w, h);
  const file = path.join(BUILD, `${kind}-${lang}-${w}x${h}.html`);
  fs.writeFileSync(file, html);
  const pg = await browser.newPage({ viewport: { width: w, height: h } });
  await pg.goto(R.url(file));
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  const fps = 30, frames = Math.round(total * fps);
  const dir = file + '-frames';
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let f = 0; f < frames; f++) {
    await pg.evaluate((t) => window.render(t), f / fps);
    await pg.screenshot({ path: path.join(dir, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  await pg.close();
  const wav = path.join(DIR, 'audio', audio.file);
  const target = path.join(KIT, out);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%05d.jpg'), '-i', wav,
    '-af', `afade=t=out:st=${audio.length - 0.6}:d=0.6`, '-t', String(audio.length), '-c:a', 'aac', '-b:a', '192k',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('  ' + out);
}

(async () => {
  fs.mkdirSync(BUILD, { recursive: true });
  if (want('logos')) for (const [name, svg] of Object.entries(logoFiles())) {
    fs.mkdirSync(path.dirname(path.join(KIT, name)), { recursive: true });
    fs.writeFileSync(path.join(KIT, name), svg);
  }
  const browser = await chromium.launch();
  await R.probeScreens(browser);
  const { list, files } = jobs();
  for (const [name, svg] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(KIT, name)), { recursive: true });
    fs.writeFileSync(path.join(KIT, name), svg);
  }
  for (const j of list) {
    const target = path.join(KIT, j.name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const file = path.join(BUILD, j.name.replaceAll('/', '-') + '.html');
    fs.writeFileSync(file, j.html);
    const pg = await browser.newPage({ viewport: { width: j.w, height: j.h } });
    await pg.goto(R.url(file));
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForLoadState('networkidle');
    await pg.screenshot({ path: target, omitBackground: !!j.transparent });
    await pg.close();
  }
  console.log(`Images: ${list.length}`);
  if (want('video')) {
    for (const lang of ['en', 'pl']) {
      await renderVideo(browser, 'bumper', lang, 1920, 1080, `video/${lang}/bumper-6s-youtube-16x9.mp4`);
      await renderVideo(browser, 'bumper', lang, 1080, 1920, `video/${lang}/bumper-6s-tiktok-9x16.mp4`);
      await renderVideo(browser, 'christmas', lang, 1080, 1920, `video/${lang}/christmas-12s-tiktok-9x16.mp4`);
      await renderVideo(browser, 'christmas', lang, 1920, 1080, `video/${lang}/christmas-12s-youtube-16x9.mp4`);
    }
  }
  await browser.close();
  fs.rmSync(BUILD, { recursive: true, force: true });
})();
