const fs = require('fs');
const path = require('path');

const KIT = path.join(__dirname, 'kit');
const OUT = path.join(__dirname, 'out');

function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p, base) : [path.relative(base, p)];
  }).sort();
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function tile(href) {
  const name = esc(href.replace(/^\.\.\/out\//, 'out/'));
  if (/\.mp4$/.test(href)) return `<figure><video src="${esc(href)}" controls preload="metadata" playsinline></video><figcaption><a href="${esc(href)}" download>${name}</a></figcaption></figure>`;
  return `<figure><a href="${esc(href)}"><img src="${esc(href)}" loading="lazy" alt=""></a><figcaption><a href="${esc(href)}" download>${name}</a></figcaption></figure>`;
}

const kit = walk(KIT).filter((f) => /\.(png|svg|mp4)$/.test(f) && !f.endsWith('cutline.svg') && !f.startsWith('icons/'));
const groups = [
  ['Launch videos', walk(OUT).filter((f) => f.endsWith('.mp4')).map((f) => `../out/${f}`)],
  ['Tour and short videos', kit.filter((f) => f.startsWith('video/'))],
  ['Icons', ['icons/preview.png']],
  ['Carousel', kit.filter((f) => f.includes('carousel-'))],
  ['Logos', kit.filter((f) => f.startsWith('logos/') && !f.startsWith('logos/themed/'))],
  ['Themed logos', kit.filter((f) => f.startsWith('logos/themed/'))],
  ['Social', kit.filter((f) => f.startsWith('social/') && !f.includes('carousel-'))],
  ['Wallpapers', kit.filter((f) => f.startsWith('wallpapers/'))],
  ['Merch', kit.filter((f) => f.startsWith('merch/'))],
  ['Launch images', walk(OUT).filter((f) => f.endsWith('.png') && !f.includes('/web/')).map((f) => `../out/${f}`)],
];

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kasa Finance brand kit</title>
<style>
:root{--bg:#f4f4f6;--card:#fff;--ink:#0b0b0c;--muted:#66666e;--check:#e6e6ea}
@media (prefers-color-scheme:dark){:root{--bg:#0b0b0c;--card:#17171a;--ink:#f4f4f6;--muted:#9a9aa2;--check:#222226}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.4 -apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:1200px;margin:0 auto;padding:32px 16px}
h1{font-size:28px;margin:0 0 4px}h1 span{font-weight:500}h1 i{color:#12b76a;font-style:normal}
p{color:var(--muted);margin:0 0 24px}
h2{font-size:18px;margin:36px 0 12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
figure{margin:0;background:var(--card);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
figure img,figure video{width:100%;height:180px;object-fit:contain;border-radius:8px;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/16px 16px}
figcaption{font-size:12px;word-break:break-all}figcaption a{color:var(--muted)}
</style></head><body><main>
<h1>kasa <span>finance</span><i>.</i> brand kit</h1>
<p>Click a picture to open it full size, or a file name to download it. Sizes and print specs are in README.md. Written copy: <a href="copy/blog-post.md">blog post</a>, <a href="copy/video-descriptions.md">video descriptions</a>, <a href="copy/posting-plan.md">posting plan</a>, <a href="copy/creator-scripts.md">scripts to film</a>, <a href="copy/launch-email.md">launch email</a>.</p>
${groups.filter(([, f]) => f.length).map(([t, f]) => `<h2>${t}</h2><div class="grid">${f.map(tile).join('')}</div>`).join('\n')}
</main></body></html>
`;
fs.writeFileSync(path.join(KIT, 'index.html'), html);
console.log('kit/index.html', groups.map(([t, f]) => `${t}: ${f.length}`).join(', '));
