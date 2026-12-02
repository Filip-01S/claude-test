// Renders public/favicon.svg into the PNG icons and iPhone launch screens the PWA needs.
// Uses the pre-installed Playwright Chromium: `npm run icons`.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const pub = (p) => fileURLToPath(new URL(`../public/${p}`, import.meta.url));
const svg = readFileSync(pub('favicon.svg'), 'utf8');
const INK = '#0b0b0c';

const icons = [
  { file: 'pwa-192.png', size: 192, pad: 0, rounded: true },
  { file: 'pwa-512.png', size: 512, pad: 0, rounded: true },
  // iOS applies its own rounded mask, so give it a full-bleed square.
  { file: 'apple-touch-icon.png', size: 180, pad: 0, rounded: false },
  // Maskable: keep artwork inside the 80% safe zone.
  { file: 'pwa-maskable-512.png', size: 512, pad: 0.1, rounded: false },
];

// iPhone launch screens (portrait): CSS width x height @ pixel ratio.
export const SPLASH = [
  [440, 956, 3], [430, 932, 3], [402, 874, 3], [393, 852, 3], [428, 926, 3],
  [390, 844, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of icons) {
  const inner = t.rounded ? svg : svg.replace('rx="112"', 'rx="0"');
  const scale = 1 - t.pad * 2;
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;background:${t.rounded ? 'transparent' : INK};display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
      <div style="width:${t.size * scale}px;height:${t.size * scale}px">${inner.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </body></html>`,
  );
  await page.screenshot({ path: pub(t.file), omitBackground: t.rounded });
  console.log('wrote', t.file);
}

mkdirSync(pub('splash'), { recursive: true });
const mark = svg.replace('<rect width="512" height="512" rx="112" fill="#0b0b0c"/>', '');
for (const [w, h, r] of SPLASH) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  const sp = await ctx.newPage();
  await sp.setContent(
    `<html><body style="margin:0;background:${INK};width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:-apple-system,Helvetica,Arial,sans-serif">
      <div style="width:96px;height:96px">${mark.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
      <div style="color:#fff;font-size:30px;font-weight:700;letter-spacing:-0.03em">Quid</div>
    </body></html>`,
  );
  const file = `splash/splash-${w * r}x${h * r}.png`;
  await sp.screenshot({ path: pub(file) });
  await ctx.close();
  console.log('wrote', file);
}
await browser.close();
