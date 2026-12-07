// Polish help pages ("poradniki") for the website. Edit here, then run: node poradniki/make.cjs
// Keep facts to what gov.uk says, link the source, and update `updated` when you check a page again.

const updated = '2026-12-07';

const GOV = {
  taxCodes: { label: 'GOV.UK: Tax codes', url: 'https://www.gov.uk/tax-codes' },
  emergency: { label: 'GOV.UK: Emergency tax codes', url: 'https://www.gov.uk/tax-codes/emergency-tax-codes' },
  checkTax: { label: 'GOV.UK: Check your Income Tax for the current year', url: 'https://www.gov.uk/check-income-tax-current-year' },
  hmrcApp: { label: 'GOV.UK: Download the HMRC app', url: 'https://www.gov.uk/guidance/download-the-hmrc-app' },
  councilTax: { label: 'GOV.UK: Council Tax', url: 'https://www.gov.uk/council-tax' },
  councilBands: { label: 'GOV.UK: Council Tax bands', url: 'https://www.gov.uk/council-tax-bands' },
  councilDiscounts: { label: 'GOV.UK: Council Tax discounts', url: 'https://www.gov.uk/council-tax/discounts-for-people-living-alone' },
  sa: { label: 'GOV.UK: Self Assessment tax returns', url: 'https://www.gov.uk/self-assessment-tax-returns' },
  saWho: { label: 'GOV.UK: Check if you need to send a tax return', url: 'https://www.gov.uk/check-if-you-need-tax-return' },
  saDeadlines: { label: 'GOV.UK: Deadlines', url: 'https://www.gov.uk/self-assessment-tax-returns/deadlines' },
  saPenalties: { label: 'GOV.UK: Penalties', url: 'https://www.gov.uk/self-assessment-tax-returns/penalties' },
  mtd: { label: 'GOV.UK: Making Tax Digital for Income Tax', url: 'https://www.gov.uk/guidance/check-if-youre-eligible-for-making-tax-digital-for-income-tax' },
  p45: { label: 'GOV.UK: P45, P60 and P11D forms', url: 'https://www.gov.uk/paye-forms-p45-p60-p11d' },
  ni: { label: 'GOV.UK: Apply for a National Insurance number', url: 'https://www.gov.uk/apply-national-insurance-number' },
  niWork: { label: 'GOV.UK: National Insurance', url: 'https://www.gov.uk/national-insurance' },
};

const articles = [
  {
    slug: 'emergency-tax',
    title: 'Emergency tax w UK – co to jest i jak odzyskać nadpłacony podatek',
    short: 'Emergency tax',
    description: 'Kod 1257L W1, M1 albo X na odcinku wypłaty? Wyjaśniamy po polsku, czym jest emergency tax, dlaczego zabiera więcej pieniędzy i jak szybko go naprawić.',
    lead: 'Nowa praca, pierwsza wypłata – i nagle podatek dużo wyższy niż zwykle? Często winny jest awaryjny kod podatkowy (emergency tax code). Zwykle da się go szybko naprawić, a nadpłata wraca.',
    cta: 'payslip',
    sections: [
      {
        h: 'Jak rozpoznać emergency tax',
        html: `<p>Spójrz na kod podatkowy (<i>tax code</i>) na swoim odcinku wypłaty (<i>payslip</i>). Kod awaryjny ma na końcu jedno z tych oznaczeń:</p>
<ul><li><strong>W1</strong> – przy wypłacie tygodniowej (np. 1257L W1),</li><li><strong>M1</strong> – przy wypłacie miesięcznej (np. 1257L M1),</li><li><strong>X</strong> – w niektórych systemach płacowych (np. 1257L X).</li></ul>
<p>Takie kody znaczą, że każda wypłata jest liczona osobno – tak, jakby była pierwszą w tym roku podatkowym. Nie uwzględnia się wcześniejszych zarobków ani zapłaconego już podatku.</p>`,
      },
      {
        h: 'Skąd się bierze kod awaryjny?',
        html: `<p>HMRC (brytyjski urząd skarbowy) nadaje kod awaryjny, gdy nie ma jeszcze pełnych informacji o Twoich dochodach. Najczęstsze sytuacje:</p>
<ul><li>zaczynasz nową pracę, a pracodawca nie dostał formularza <strong>P45</strong> z poprzedniej pracy,</li><li>to Twoja pierwsza praca w UK,</li><li>zaczynasz dostawać świadczenie od firmy (np. samochód służbowy),</li><li>wcześniej była to praca na własny rachunek.</li></ul>`,
      },
      {
        h: 'Jak to naprawić',
        html: `<ol><li><strong>Daj pracodawcy P45</strong> z poprzedniej pracy. Jeśli go nie masz, wypełnij <i>starter checklist</i> (dział kadr zwykle go podaje).</li>
<li><strong>Sprawdź swój kod w aplikacji HMRC</strong> albo na stronie GOV.UK (konto podatkowe). Możesz tam też uzupełnić dane o pracy i dochodach.</li>
<li><strong>Poczekaj na kolejną wypłatę.</strong> Gdy HMRC wyśle pracodawcy poprawny kod, nadpłacony podatek zwykle wraca razem z wypłatą.</li>
<li>Jeśli zwrot nie wróci do końca roku podatkowego (5 kwietnia), HMRC rozlicza nadpłatę po zakończeniu roku i wysyła informację (często formularz P800).</li></ol>`,
      },
      {
        h: 'Kody 0T i BR – też warto sprawdzić',
        html: `<p><strong>0T</strong> oznacza brak kwoty wolnej od podatku na tej pracy, a <strong>BR</strong> – że cała pensja jest opodatkowana stawką 20%. Przy drugiej pracy to normalne. Jeśli to Twoja jedyna praca, najpewniej coś jest nie tak – sprawdź kod w HMRC.</p>`,
      },
    ],
    faq: [
      { q: 'Jak długo trwa emergency tax?', a: 'Zwykle tylko do czasu, aż HMRC dostanie Twoje dane i wyśle pracodawcy właściwy kod – często jedną lub dwie wypłaty. Jeśli kod się nie zmienia, sprawdź go w aplikacji HMRC.' },
      { q: 'Czy odzyskam nadpłacony podatek?', a: 'Tak. Gdy kod zostanie poprawiony, nadpłata zwykle wraca w wypłacie. Jeśli nie wróci przed 5 kwietnia, HMRC rozliczy ją po zakończeniu roku podatkowego.' },
      { q: 'Co oznacza 1257L?', a: '1257L to standardowy kod: masz 12 570 £ kwoty wolnej od podatku w roku. Litera L oznacza zwykłą kwotę wolną.' },
    ],
    sources: [GOV.emergency, GOV.taxCodes, GOV.hmrcApp],
  },
  {
    slug: 'kod-podatkowy',
    title: 'Kod podatkowy 1257L i inne – co oznaczają cyfry i litery',
    short: 'Kod podatkowy (tax code)',
    description: 'Co znaczy kod podatkowy 1257L, K, BR, 0T, M albo N? Prosty przewodnik po polsku po brytyjskich kodach podatkowych na odcinku wypłaty.',
    lead: 'Kod podatkowy mówi pracodawcy, ile podatku pobrać z Twojej wypłaty. Zły kod to za wysoki albo za niski podatek – więc warto wiedzieć, jak go czytać.',
    cta: 'payslip',
    sections: [
      {
        h: 'Cyfry: Twoja kwota wolna od podatku',
        html: `<p>Cyfry w kodzie to kwota wolna od podatku podzielona przez 10. Kod <strong>1257L</strong> oznacza 12 570 £ rocznie bez podatku – to standardowa kwota wolna (<i>Personal Allowance</i>) w roku podatkowym 2026/27.</p>
<p>Jeśli Twój kod ma inną liczbę, HMRC coś doliczył albo odjął – np. świadczenia od pracodawcy, niedopłatę z poprzedniego roku albo ulgę na wydatki służbowe. Powód zobaczysz w aplikacji HMRC.</p>`,
      },
      {
        h: 'Litery na końcu',
        html: `<ul><li><strong>L</strong> – zwykła kwota wolna od podatku.</li>
<li><strong>M</strong> – dostajesz część kwoty wolnej od partnera lub partnerki (<i>Marriage Allowance</i>).</li>
<li><strong>N</strong> – przekazujesz część swojej kwoty wolnej partnerowi lub partnerce.</li>
<li><strong>T</strong> – HMRC musi coś jeszcze sprawdzić w Twoim kodzie.</li>
<li><strong>S</strong> na początku – mieszkasz w Szkocji i płacisz według szkockich stawek.</li>
<li><strong>C</strong> na początku – mieszkasz w Walii.</li></ul>`,
      },
      {
        h: 'Kody specjalne',
        html: `<ul><li><strong>BR</strong> – cała pensja z tej pracy opodatkowana stawką podstawową 20% (typowe przy drugiej pracy).</li>
<li><strong>D0</strong> i <strong>D1</strong> – cała pensja opodatkowana stawką 40% albo 45%.</li>
<li><strong>0T</strong> – brak kwoty wolnej na tej pracy.</li>
<li><strong>NT</strong> – bez podatku od tej pracy.</li>
<li><strong>K</strong> na początku (np. K475) – masz do opodatkowania więcej, niż wynosi kwota wolna, np. przez samochód służbowy albo niedopłatę.</li>
<li><strong>W1, M1, X</strong> na końcu – kod awaryjny (<a href="../emergency-tax/">emergency tax</a>).</li></ul>`,
      },
      {
        h: 'Gdzie sprawdzić swój kod',
        html: `<p>Kod jest na każdym odcinku wypłaty, na formularzu P45 i P60. Najprościej sprawdzić go w aplikacji HMRC – tam zobaczysz też, skąd wzięła się dana liczba.</p>`,
      },
    ],
    faq: [
      { q: 'Dlaczego mam inny kod niż 1257L?', a: 'HMRC mógł doliczyć świadczenia od pracodawcy, dochód bez podatku albo niedopłatę, albo dodać ulgę. W aplikacji HMRC zobaczysz dokładny powód.' },
      { q: 'Czy mogę mieć dwa kody podatkowe?', a: 'Tak, jeśli masz dwie prace albo pracę i emeryturę – każde źródło ma swój kod. Kwota wolna jest zwykle przypisana do głównej pracy, a druga ma np. BR.' },
      { q: 'Co zrobić, gdy kod jest zły?', a: 'Zaktualizuj dane w aplikacji HMRC albo na koncie podatkowym na GOV.UK, albo zadzwoń do HMRC. Pracodawca nie może sam zmienić kodu.' },
    ],
    sources: [GOV.taxCodes, GOV.checkTax, GOV.hmrcApp],
  },
  {
    slug: 'council-tax',
    title: 'Council tax po polsku – ile, kiedy i jak zapłacić mniej',
    short: 'Council tax',
    description: 'Czym jest council tax, od czego zależy jego wysokość, kiedy się go płaci i jakie zniżki przysługują – np. 25% dla osoby mieszkającej samodzielnie.',
    lead: 'Council tax to lokalny podatek od mieszkania, który płacisz swojej radzie (council). Dotyczy prawie każdego, kto wynajmuje albo ma dom w Anglii, Szkocji lub Walii.',
    cta: 'calendar',
    sections: [
      {
        h: 'Kto płaci council tax',
        html: `<p>Zwykle płaci osoba dorosła (18+), która mieszka w danym domu lub mieszkaniu – najemca albo właściciel. Jeśli mieszkasz w pokoju w domu wielu lokatorów (HMO), council tax często płaci właściciel i wlicza go w czynsz. Sprawdź to w umowie najmu.</p>`,
      },
      {
        h: 'Od czego zależy wysokość',
        html: `<p>Każda nieruchomość ma przypisane <strong>pasmo (band)</strong> – od A (najtańsze) wzwyż. Kwotę dla każdego pasma ustala lokalna rada co roku, więc to samo pasmo kosztuje różnie w różnych miastach. Pasmo swojego mieszkania sprawdzisz na GOV.UK.</p>`,
      },
      {
        h: 'Kiedy się płaci',
        html: `<p>Rok council tax trwa od kwietnia do marca. Rachunek przychodzi zwykle w marcu, a płacisz najczęściej w <strong>10 miesięcznych ratach</strong> (kwiecień–styczeń). Możesz poprosić radę o <strong>12 rat</strong> – wtedy każda jest mniejsza, a luty i marzec nie są wolne od płatności.</p>`,
      },
      {
        h: 'Zniżki i zwolnienia',
        html: `<ul><li><strong>25% zniżki</strong>, jeśli jesteś jedyną dorosłą osobą w mieszkaniu (<i>single person discount</i>).</li>
<li>Studenci studiów stacjonarnych są zwykle zwolnieni – a dom zamieszkany tylko przez studentów nie płaci wcale.</li>
<li>Przy niskich dochodach albo świadczeniach możesz dostać <i>Council Tax Reduction</i> – wniosek składasz w swojej radzie.</li></ul>
<p>Zniżki nie przyznają się same – trzeba o nie poprosić w radzie.</p>`,
      },
      {
        h: 'Co jeśli nie zapłacę',
        html: `<p>Rada wyśle przypomnienie. Jeśli raty nie wpłyną, możesz stracić prawo do płatności w ratach i być zobowiązany do zapłaty całej kwoty od razu. Gdy masz problem z płatnościami, skontaktuj się z radą jak najszybciej.</p>`,
      },
    ],
    faq: [
      { q: 'Czy płacę council tax, mieszkając sam?', a: 'Tak, ale przysługuje Ci 25% zniżki jako jedynej dorosłej osobie w mieszkaniu. Trzeba o nią poprosić w swojej radzie.' },
      { q: 'Ile rat council tax jest w roku?', a: 'Standardowo 10 (kwiecień–styczeń). Na prośbę rada zwykle rozłoży płatność na 12 rat.' },
      { q: 'Jak sprawdzić pasmo council tax?', a: 'Na GOV.UK, w wyszukiwarce pasm council tax – wystarczy kod pocztowy.' },
    ],
    sources: [GOV.councilTax, GOV.councilBands, GOV.councilDiscounts],
  },
  {
    slug: 'self-assessment',
    title: 'Self Assessment krok po kroku – kto musi się rozliczyć i do kiedy',
    short: 'Self Assessment',
    description: 'Kto w UK musi złożyć zeznanie podatkowe Self Assessment, najważniejsze terminy (5 października, 31 stycznia, 31 lipca), kary za spóźnienie i Making Tax Digital.',
    lead: 'Jeśli pracujesz tylko na etacie, podatek pobiera pracodawca i zwykle nie musisz nic robić. Ale przy własnej działalności, wynajmie albo dochodach z Polski może Cię obowiązywać Self Assessment.',
    cta: 'calendar',
    sections: [
      {
        h: 'Kto musi złożyć Self Assessment',
        html: `<p>Najczęstsze sytuacje:</p>
<ul><li>pracujesz na własny rachunek (<i>self-employed</i>) i przychód z działalności przekracza 1000 £ w roku podatkowym,</li>
<li>jesteś wspólnikiem w spółce (<i>partnership</i>),</li>
<li>masz dochód z wynajmu,</li>
<li>masz dochody, od których nie pobrano podatku – także dochody z zagranicy, np. z Polski,</li>
<li>Ty lub partner dostajecie Child Benefit, a jedno z Was zarabia ponad próg <i>High Income Child Benefit Charge</i>.</li></ul>
<p>Nie masz pewności? Na GOV.UK jest krótki test, który to sprawdza.</p>`,
      },
      {
        h: 'Najważniejsze terminy',
        html: `<p>Rok podatkowy w UK trwa od <strong>6 kwietnia do 5 kwietnia</strong>. Za rok, który skończył się 5 kwietnia:</p>
<ul><li><strong>5 października</strong> – rejestracja w Self Assessment, jeśli rozliczasz się pierwszy raz,</li>
<li><strong>31 października</strong> – zeznanie papierowe,</li>
<li><strong>31 stycznia</strong> – zeznanie online i zapłata podatku (oraz pierwsza zaliczka na kolejny rok, jeśli Cię dotyczy),</li>
<li><strong>31 lipca</strong> – druga zaliczka (<i>payment on account</i>), jeśli Cię dotyczy.</li></ul>`,
      },
      {
        h: 'Kary za spóźnienie',
        html: `<p>Za złożenie zeznania po terminie jest automatyczna kara <strong>100 £</strong> – nawet jeśli nie masz podatku do zapłaty. Im dłuższe opóźnienie, tym wyższe kary, a od spóźnionej płatności naliczane są odsetki.</p>`,
      },
      {
        h: 'Making Tax Digital',
        html: `<p>Od kwietnia 2026 osoby na własny rachunek i wynajmujący z przychodem powyżej 50 000 £ muszą prowadzić cyfrową ewidencję i wysyłać kwartalne aktualizacje do HMRC (<i>Making Tax Digital for Income Tax</i>). Od kwietnia 2027 próg spada do 30 000 £. Sprawdź na GOV.UK, czy Cię to dotyczy.</p>`,
      },
      {
        h: 'Dochody z Polski',
        html: `<p>Jeśli mieszkasz w UK na stałe, zwykle rozliczasz w UK także dochody zagraniczne, np. z wynajmu mieszkania w Polsce. Umowa o unikaniu podwójnego opodatkowania między Polską a UK pozwala zwykle odliczyć podatek zapłacony w Polsce. Przy takich dochodach warto skorzystać z pomocy księgowego.</p>`,
      },
    ],
    faq: [
      { q: 'Do kiedy złożyć Self Assessment?', a: 'Zeznanie online i zapłata podatku: do 31 stycznia po zakończeniu roku podatkowego. Zeznanie papierowe: do 31 października.' },
      { q: 'Ile wynosi kara za spóźnione zeznanie?', a: 'Na początek 100 £, nawet jeśli nie ma podatku do zapłaty. Potem kary rosną.' },
      { q: 'Czy muszę się rozliczać, jeśli mam tylko etat?', a: 'Zwykle nie – podatek pobiera pracodawca. Wyjątki to np. dochody bez pobranego podatku albo High Income Child Benefit Charge.' },
    ],
    sources: [GOV.saWho, GOV.saDeadlines, GOV.saPenalties, GOV.mtd],
  },
  {
    slug: 'p45-p60',
    title: 'P45, P60 i P11D – co to za dokumenty i do czego Ci się przydadzą',
    short: 'P45, P60, P11D',
    description: 'Wyjaśniamy po polsku brytyjskie dokumenty od pracodawcy: P45 przy zmianie pracy, P60 po końcu roku podatkowego i P11D przy świadczeniach.',
    lead: 'Brytyjscy pracodawcy wydają kilka dokumentów podatkowych. Warto je zachować – przydają się przy nowej pracy, zwrocie podatku, kredycie czy wynajmie mieszkania.',
    cta: 'payslip',
    sections: [
      {
        h: 'P45 – gdy kończysz pracę',
        html: `<p>Dostajesz go, gdy odchodzisz z pracy. Pokazuje zarobki i zapłacony podatek w tym roku podatkowym. Część dokumentu dajesz nowemu pracodawcy – dzięki temu dostaniesz właściwy kod podatkowy, a nie <a href="../emergency-tax/">emergency tax</a>.</p>`,
      },
      {
        h: 'P60 – po końcu roku podatkowego',
        html: `<p>Jeśli pracujesz u pracodawcy 5 kwietnia, musi Ci on dać P60 <strong>do 31 maja</strong>. To podsumowanie całego roku: zarobki, podatek i National Insurance. Przydaje się przy zwrocie podatku, wnioskach o świadczenia, kredyt hipoteczny czy wynajem.</p>`,
      },
      {
        h: 'P11D – świadczenia od pracodawcy',
        html: `<p>Pokazuje świadczenia, od których płacisz podatek, np. samochód służbowy czy prywatne ubezpieczenie zdrowotne. Pracodawca przekazuje go do <strong>6 lipca</strong> po zakończeniu roku podatkowego. Nie każdy go dostaje.</p>`,
      },
      {
        h: 'Zgubiony dokument – co teraz?',
        html: `<p>Pracodawca nie musi wydać kopii, ale te same informacje znajdziesz w aplikacji HMRC albo na koncie podatkowym na GOV.UK. Warto trzymać skany wszystkich P45 i P60 w jednym miejscu.</p>`,
      },
    ],
    faq: [
      { q: 'Do kiedy dostanę P60?', a: 'Do 31 maja, jeśli 5 kwietnia nadal pracujesz u tego pracodawcy.' },
      { q: 'Co zrobić z P45?', a: 'Daj go nowemu pracodawcy (części 2 i 3), a część 1A zachowaj dla siebie.' },
      { q: 'Nie mam P45 – co robić?', a: 'Wypełnij u nowego pracodawcy starter checklist. Możesz też zaktualizować dane w aplikacji HMRC.' },
    ],
    sources: [GOV.p45, GOV.hmrcApp],
  },
  {
    slug: 'national-insurance-number',
    title: 'National Insurance number – jak go dostać i do czego jest potrzebny',
    short: 'National Insurance number',
    description: 'Czym jest numer National Insurance (NIN), jak złożyć wniosek na GOV.UK, czy można pracować przed jego otrzymaniem i jak nie dać się oszukać.',
    lead: 'Numer National Insurance to Twój osobisty numer w brytyjskim systemie podatków i świadczeń. Dzięki niemu Twoje składki i podatek są przypisane do Ciebie.',
    cta: 'app',
    sections: [
      {
        h: 'Do czego służy',
        html: `<p>Pracodawca używa go do zgłaszania Twoich zarobków, podatku i składek National Insurance. Liczą się one m.in. do brytyjskiej emerytury państwowej (<i>State Pension</i>). Numer ma format jak <strong>QQ 12 34 56 C</strong> i zostaje z Tobą na całe życie.</p>`,
      },
      {
        h: 'Jak złożyć wniosek',
        html: `<p>Wniosek składasz <strong>online na GOV.UK</strong>, gdy masz prawo do pracy w UK (np. status osiedleńczy albo wizę). Przygotuj dokument tożsamości. Złożenie wniosku jest <strong>bezpłatne</strong> – nie płać stronom, które pobierają za to opłaty.</p>`,
      },
      {
        h: 'Czy mogę pracować bez numeru?',
        html: `<p>Tak – możesz zacząć pracę, zanim dostaniesz numer, jeśli możesz udowodnić prawo do pracy. Powiedz pracodawcy, że wniosek jest złożony, i podaj numer, gdy go otrzymasz.</p>`,
      },
      {
        h: 'Dbaj o swój numer',
        html: `<p>Nie podawaj go nikomu poza pracodawcą, HMRC, Jobcentre i podobnymi instytucjami. Uważaj na SMS-y i telefony „z HMRC” z prośbą o dane albo płatność – HMRC nie prosi o dane bankowe w ten sposób.</p>`,
      },
    ],
    faq: [
      { q: 'Ile kosztuje numer National Insurance?', a: 'Nic. Wniosek na GOV.UK jest bezpłatny.' },
      { q: 'Czy mogę pracować przed otrzymaniem numeru?', a: 'Tak, jeśli możesz udowodnić prawo do pracy w UK.' },
      { q: 'Gdzie znaleźć swój numer?', a: 'Na odcinku wypłaty, P60, w aplikacji HMRC albo w pismach z HMRC.' },
    ],
    sources: [GOV.ni, GOV.niWork, GOV.hmrcApp],
  },
];

module.exports = { articles, updated };
