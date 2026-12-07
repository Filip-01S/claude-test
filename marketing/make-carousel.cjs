const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./render.cjs');
const { ICONS, standalone } = require('./icons.cjs');

const OUT = path.join(__dirname, 'kit', 'social');
const BUILD = path.join(__dirname, '.build-carousel');
const W = 1080, H = 1350;

const SLIDES = {
  en: {
    cover: ['The UK money calendar.', 'The dates worth knowing when you live and work in the UK.', 'Swipe →'],
    items: [
      ['6 April', 'The tax year starts.', 'The UK tax year runs 6 April to 5 April, not January to December. Your tax-free allowances and ISA allowance start again.', 'calendar'],
      ['April', 'Council tax starts again.', 'Usually 10 monthly payments from April. In England and Wales you can ask your council to spread it over 12 instead.', 'receipt'],
      ['31 July', 'Second payment on account.', 'If you’re self-employed and HMRC asked for payments on account, the second one is due today.', 'wallet'],
      ['5 October', 'Register for Self Assessment.', 'Started working for yourself last tax year? Tell HMRC by 5 October so you can file.', 'bell'],
      ['31 January', 'Self Assessment deadline.', 'File your online return and pay what you owe. Missing it means an automatic £100 penalty.', 'alert'],
      ['Every year', 'MOT and TV licence.', 'Your car needs an MOT every year once it’s 3 years old (4 in Northern Ireland). A TV licence covers live TV and BBC iPlayer for a year.', 'plane'],
    ],
    end: ['Never miss one again.', 'Kasa Finance reminds you before each date – in English or Polish.', R.COPY.en.cta],
    note: 'General information, not tax advice. Check gov.uk for your situation.',
  },
  pl: {
    cover: ['Brytyjski kalendarz finansowy.', 'Daty, które warto znać, gdy mieszkasz i pracujesz w UK.', 'Przesuń →'],
    items: [
      ['6 kwietnia', 'Startuje rok podatkowy.', 'W UK rok podatkowy trwa od 6 kwietnia do 5 kwietnia, a nie od stycznia do grudnia. Kwota wolna i limit ISA liczą się od nowa.', 'calendar'],
      ['Kwiecień', 'Wraca council tax.', 'Zwykle 10 rat miesięcznych od kwietnia. W Anglii i Walii możesz poprosić urząd (council) o rozłożenie na 12.', 'receipt'],
      ['31 lipca', 'Druga zaliczka podatkowa.', 'Jeśli pracujesz na swoim, a HMRC wyznaczył zaliczki (payments on account), dziś mija termin drugiej.', 'wallet'],
      ['5 października', 'Rejestracja do Self Assessment.', 'Zacząłeś(-ęłaś) pracę na swoim w zeszłym roku podatkowym? Zgłoś się do HMRC do 5 października.', 'bell'],
      ['31 stycznia', 'Termin Self Assessment.', 'Złóż zeznanie online i zapłać podatek. Spóźnienie to automatyczna kara 100 £.', 'alert'],
      ['Co roku', 'MOT i TV licence.', 'Samochód starszy niż 3 lata (4 w Irlandii Północnej) potrzebuje co roku przeglądu MOT. TV licence obejmuje telewizję na żywo i BBC iPlayer przez rok.', 'plane'],
    ],
    end: ['Nie przegap żadnego terminu.', 'Kasa Finance przypomni Ci przed każdą datą – po polsku lub po angielsku.', R.COPY.pl.cta],
    note: 'Informacje ogólne, nie porada podatkowa. Sprawdź gov.uk.',
  },
};

const ALERT = { ink: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>', acc: '<path d="M12 9v4M12 17h.01"/>' };
const icon = (k, size) => standalone(k === 'alert' ? ALERT : ICONS[k], '#ffffff', '#32d583', size);

function slide(lang, i) {
  const s = SLIDES[lang], n = s.items.length + 2;
  const dots = Array.from({ length: n }, (_, k) => `<i style="background:${k === i ? '#32d583' : 'rgba(255,255,255,0.2)'}"></i>`).join('');
  const foot = `<div class="foot"><div class="logo" style="height:44px">${R.WORD_WHITE}</div><div class="dots">${dots}</div></div>`;
  let body;
  if (i === 0) {
    body = `<div class="big">${s.items.map((it) => `<span>${it[0]}</span>`).join('')}</div>
      <div class="cover first">${R.head(s.cover[0], s.cover[1], { size: 104, subSize: 40, width: 880 })}<p class="swipe">${s.cover[2]}</p></div>`;
  } else if (i === n - 1) {
    body = `<div class="cover end"><div class="mark" style="width:150px;height:150px;margin-bottom:60px">${R.MARK}</div>
      ${R.head(s.end[0], s.end[1], { size: 96, subSize: 40, width: 880 })}
      <div style="margin-top:60px;font-size:34px"><span class="pill"><i></i>${s.end[2]}</span></div>
      <p class="note">${s.note}</p></div>`;
  } else {
    const [date, title, text, ic] = s.items[i - 1];
    body = `<div class="item"><div class="ib">${icon(ic, 72)}</div>
      <p class="date">${date}</p>${R.head(title, text, { size: 88, subSize: 40, width: 900 })}
      <p class="count">${String(i).padStart(2, '0')} / ${String(s.items.length).padStart(2, '0')}</p></div>`;
  }
  return R.page(W, H, 'dark', `<style>
    .cover, .item { position: absolute; left: 90px; right: 90px; top: 0; bottom: 160px; display: flex; flex-direction: column; justify-content: center; }
    .end { align-items: flex-start; }
    .first { justify-content: flex-end; padding-bottom: 90px; }
    .swipe { margin-top: 70px; font-size: 34px; font-weight: 700; color: #32d583; }
    .big { position: absolute; right: -40px; top: 70px; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; opacity: 0.09; font-weight: 800; font-size: 64px; letter-spacing: -0.04em; }
    .ib { width: 130px; height: 130px; border-radius: 36px; background: rgba(50,213,131,0.12); display: grid; place-items: center; margin-bottom: 56px; }
    .date { font-size: 44px; font-weight: 800; color: #32d583; letter-spacing: -0.02em; margin-bottom: 26px; }
    .count { margin-top: 60px; font-size: 28px; font-weight: 700; opacity: 0.4; }
    .note { position: absolute; bottom: 20px; font-size: 24px; opacity: 0.45; }
    .foot { position: absolute; left: 90px; right: 90px; bottom: 80px; display: flex; justify-content: space-between; align-items: center; }
    .dots { display: flex; gap: 10px; } .dots i { width: 12px; height: 12px; border-radius: 50%; display: block; }
  </style>${body}${foot}`);
}

(async () => {
  fs.mkdirSync(BUILD, { recursive: true });
  const browser = await chromium.launch();
  const pg = await browser.newPage({ viewport: { width: W, height: H } });
  for (const lang of ['en', 'pl']) {
    const dir = path.join(OUT, lang, 'carousel-uk-money-calendar');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < SLIDES[lang].items.length + 2; i++) {
      const file = path.join(BUILD, `${lang}-${i}.html`);
      fs.writeFileSync(file, slide(lang, i));
      await pg.goto(R.url(file));
      await pg.evaluate(() => document.fonts.ready);
      await pg.screenshot({ path: path.join(dir, `${String(i + 1).padStart(2, '0')}.png`) });
    }
  }
  await browser.close();
  fs.rmSync(BUILD, { recursive: true, force: true });
  console.log('kit/social/{en,pl}/carousel-uk-money-calendar');
})();
