// Builds the Polish help pages from content.cjs: poradniki/index.html, poradniki/<slug>/index.html
// and public/sitemap.xml. Run: node poradniki/make.cjs
const fs = require('fs');
const path = require('path');
const { articles, updated } = require('./content.cjs');

// Built pages are rewritten to the custom domain at build time (see siteUrl() in vite.config.ts).
const SITE = 'https://filip-01s.github.io/claude-test/';
const DIR = __dirname;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const strip = (html) => html.replace(/<[^>]+>/g, '');
const dateText = (iso) => {
  const months = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${months[m - 1]} ${y}`;
};

const CTA = {
  payslip: {
    h: 'Sprawdź swój odcinek wypłaty',
    p: 'Kasa Finance ma darmowy kalkulator wypłaty: wpisz kod podatkowy i pensję, a zobaczysz, ile powinno zostać na rękę – i czy kod nie jest awaryjny.',
    btn: 'Sprawdź wypłatę',
  },
  calendar: {
    h: 'Nie przegap żadnego terminu',
    p: 'Kasa Finance przypomina o council tax, Self Assessment, MOT i TV licence – z wyjaśnieniem po polsku – i pokazuje, ile zostało do wypłaty po rachunkach.',
    btn: 'Wypróbuj za darmo',
  },
  app: {
    h: 'Budżet dla Polaków w UK',
    p: 'Kasa Finance pokazuje, ile zostało do wypłaty po rachunkach – w funtach lub złotówkach. Bez reklam i nigdy nie prosi o login do banku.',
    btn: 'Wypróbuj za darmo',
  },
};

function shell({ title, description, canonical, depth, body, jsonld }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0b0b0c" />
    <meta name="referrer" content="no-referrer" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="article" />
    <meta property="og:locale" content="pl_PL" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <script type="module" src="${up}poradniki/guide.ts"></script>
    <script type="application/ld+json">${JSON.stringify(jsonld)}</script>
  </head>
  <body>
    <header class="g-top">
      <div class="g-wrap g-top-row">
        <a class="g-brand" href="${up}welcome/">kasa <span>finance</span><i>.</i></a>
        <a class="g-btn" href="${up}?app">Otwórz aplikację</a>
      </div>
    </header>
    <main class="g-wrap" id="main">
${body}
    </main>
    <footer class="g-foot">
      <div class="g-wrap">
        <p><a href="${up}poradniki/">Wszystkie poradniki</a> · <a href="${up}welcome/">O Kasa Finance</a> · <a href="${up}#privacy">Prywatność</a></p>
        <p class="g-muted">Poradniki mają charakter ogólny i nie są poradą podatkową ani prawną. Zasady się zmieniają – zawsze sprawdź aktualne informacje na GOV.UK.</p>
      </div>
    </footer>
  </body>
</html>
`;
}

const cta = (kind, up) => {
  const c = CTA[kind];
  const href = kind === 'payslip' ? `${up}?app#income` : `${up}?signup`;
  return `<aside class="g-cta"><h2>${c.h}</h2><p>${c.p}</p><a class="g-btn g-btn-brand" href="${href}">${c.btn}</a></aside>`;
};

for (const a of articles) {
  const canonical = `${SITE}poradniki/${a.slug}/`;
  const up = '../../';
  const others = articles.filter((x) => x.slug !== a.slug);
  const body = `      <nav class="g-crumbs" aria-label="Ścieżka"><a href="../">Poradniki</a> › ${esc(a.short)}</nav>
      <article class="g-article">
        <h1>${esc(a.title)}</h1>
        <p class="g-updated">Aktualizacja: <time datetime="${updated}">${dateText(updated)}</time></p>
        <p class="g-lead">${esc(a.lead)}</p>
${a.sections.map((s) => `        <section>\n          <h2>${esc(s.h)}</h2>\n          ${s.html}\n        </section>`).join('\n')}
        ${cta(a.cta, up)}
        <section class="g-faq">
          <h2>Najczęstsze pytania</h2>
${a.faq.map((f) => `          <details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
        </section>
        <section class="g-sources">
          <h2>Źródła</h2>
          <ul>${a.sources.map((s) => `<li><a href="${s.url}" rel="noopener" target="_blank">${esc(s.label)}</a></li>`).join('')}</ul>
        </section>
      </article>
      <section class="g-more">
        <h2>Inne poradniki</h2>
        <ul class="g-list">${others.map((o) => `<li><a href="../${o.slug}/"><strong>${esc(o.short)}</strong><span>${esc(o.description)}</span></a></li>`).join('')}</ul>
      </section>`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Article', headline: a.title, description: a.description, inLanguage: 'pl', dateModified: updated, mainEntityOfPage: canonical, publisher: { '@type': 'Organization', name: 'Kasa Finance', url: `${SITE}welcome/` } },
      { '@type': 'FAQPage', mainEntity: a.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Poradniki', item: `${SITE}poradniki/` }, { '@type': 'ListItem', position: 2, name: a.short, item: canonical }] },
    ],
  };
  fs.mkdirSync(path.join(DIR, a.slug), { recursive: true });
  fs.writeFileSync(path.join(DIR, a.slug, 'index.html'), shell({ title: `${a.title} | Kasa Finance`, description: a.description, canonical, depth: 2, body, jsonld }));
}

const indexBody = `      <article class="g-article">
        <h1>Poradniki dla Polaków w UK</h1>
        <p class="g-lead">Podatki, rachunki i dokumenty w Wielkiej Brytanii – wyjaśnione po polsku, prosto i z linkami do oficjalnych źródeł.</p>
      </article>
      <ul class="g-list g-list-big">${articles.map((o) => `<li><a href="${o.slug}/"><strong>${esc(o.short)}</strong><span>${esc(o.description)}</span></a></li>`).join('')}</ul>
      ${cta('app', '../')}`;
fs.writeFileSync(
  path.join(DIR, 'index.html'),
  shell({
    title: 'Poradniki dla Polaków w UK – podatki, council tax, dokumenty | Kasa Finance',
    description: 'Emergency tax, kody podatkowe, council tax, Self Assessment, P45 i P60, numer National Insurance – praktyczne poradniki po polsku dla osób mieszkających w UK.',
    canonical: `${SITE}poradniki/`,
    depth: 1,
    body: indexBody,
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Poradniki dla Polaków w UK', inLanguage: 'pl', url: `${SITE}poradniki/` },
  }),
);

const urls = [`${SITE}welcome/`, `${SITE}poradniki/`, ...articles.map((a) => `${SITE}poradniki/${a.slug}/`)];
fs.writeFileSync(
  path.join(DIR, '..', 'public', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${updated}</lastmod></url>`).join('\n')}\n</urlset>\n`,
);
console.log(`Wrote ${articles.length} guides, the index and sitemap.xml`);
