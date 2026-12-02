// Renders public/favicon.svg into the PNG icons the PWA / iOS need.
// Uses the pre-installed Playwright Chromium: `npm run icons`.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pub = (p) => fileURLToPath(new URL(`../public/${p}`, import.meta.url));
const svg = readFileSync(pub('favicon.svg'), 'utf8');

const targets = [
  { file: 'pwa-192.png', size: 192, pad: 0, rounded: true },
  { file: 'pwa-512.png', size: 512, pad: 0, rounded: true },
  // iOS applies its own rounded mask, so give it a full-bleed square.
  { file: 'apple-touch-icon.png', size: 180, pad: 0, rounded: false },
  // Maskable: keep artwork inside the 80% safe zone.
  { file: 'pwa-maskable-512.png', size: 512, pad: 0.1, rounded: false },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  const inner = t.rounded ? svg : svg.replace('rx="112"', 'rx="0"');
  const scale = 1 - t.pad * 2;
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;background:${t.rounded ? 'transparent' : '#4f46e5'};display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
      <div style="width:${t.size * scale}px;height:${t.size * scale}px">${inner.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </body></html>`,
  );
  await page.screenshot({ path: pub(t.file), omitBackground: t.rounded });
  console.log('wrote', t.file);
}
await browser.close();
