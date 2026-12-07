const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { ICONS, sprite, standalone } = require('./icons.cjs');

const KIT = path.join(__dirname, 'kit', 'icons');
const SITE = path.join(__dirname, '..', 'welcome', 'index.html');
const VARIANTS = { ink: ['#0b0b0c', '#12b76a'], white: ['#ffffff', '#32d583'], mono: ['#0b0b0c', '#0b0b0c'] };

(async () => {
  fs.rmSync(KIT, { recursive: true, force: true });
  for (const v of Object.keys(VARIANTS)) fs.mkdirSync(path.join(KIT, 'svg', v), { recursive: true });
  fs.mkdirSync(path.join(KIT, 'png'), { recursive: true });
  for (const [name, ic] of Object.entries(ICONS))
    for (const [v, [ink, acc]] of Object.entries(VARIANTS)) fs.writeFileSync(path.join(KIT, 'svg', v, `${name}.svg`), standalone(ic, ink, acc));
  fs.writeFileSync(path.join(KIT, 'sprite.svg'), sprite().replace('style="display:none"', '') + '\n');

  const browser = await chromium.launch();
  const pg = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, ic] of Object.entries(ICONS))
    for (const [v, size] of [['ink', 512], ['white', 512]]) {
      const [ink, acc] = VARIANTS[v];
      await pg.setViewportSize({ width: size, height: size });
      await pg.setContent(`<body style="margin:0;background:transparent">${standalone(ic, ink, acc, size)}</body>`);
      await pg.locator('svg').screenshot({ path: path.join(KIT, 'png', `${name}-${v}-${size}.png`), omitBackground: true });
    }

  const cell = (k, ic, ink, acc, bg, fg) => `<div class="c" style="background:${bg};color:${fg}">${standalone(ic, ink, acc, 64)}<b>${k}</b><span>${ic.en}</span></div>`;
  const grid = (ink, acc, bg, fg) => `<div class="g">${Object.entries(ICONS).map(([k, ic]) => cell(k, ic, ink, acc, bg, fg)).join('')}</div>`;
  await pg.setViewportSize({ width: 1600, height: 1000 });
  await pg.setContent(`<style>body{margin:0;padding:48px;background:#f4f4f6;font-family:sans-serif}
    h1{font:800 40px sans-serif;margin:0 0 28px;letter-spacing:-0.03em}h1 i{color:#12b76a;font-style:normal}
    .g{display:grid;grid-template-columns:repeat(9,1fr);gap:12px;margin-bottom:24px}
    .c{border-radius:18px;padding:20px 10px 14px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
    .c b{font-size:13px;margin-top:6px}.c span{font-size:11px;opacity:.6}</style>
    <h1>kasa finance icons<i>.</i></h1>${grid('#0b0b0c', '#12b76a', '#fff', '#0b0b0c')}${grid('#fff', '#32d583', '#0b0b0c', '#fff')}`);
  await pg.screenshot({ path: path.join(KIT, 'preview.png'), fullPage: true });
  await browser.close();

  const html = fs.readFileSync(SITE, 'utf8');
  const block = `<!--icons-->${sprite()}<!--/icons-->`;
  const next = /<!--icons-->[\s\S]*?<!--\/icons-->/.test(html)
    ? html.replace(/<!--icons-->[\s\S]*?<!--\/icons-->/, block)
    : html.replace('<body>\n', `<body>\n    ${block}\n`);
  fs.writeFileSync(SITE, next);
  console.log(`kit/icons: ${Object.keys(ICONS).length} icons; sprite written into welcome/index.html`);
})();
