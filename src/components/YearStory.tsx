import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useData } from '../lib/data';
import { money, monthLabel, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { LockBadge, usePremium } from '../lib/premium';
import { shareLines, storyYear, type ShareFacts } from '../lib/yearStory';
import { useYearStats } from '../pages/YearReview';
import { t, tp } from '../lib/i18n';
import { Icon } from './ui';

const seenKey = (raw: unknown) => (typeof raw === 'string' ? raw : null);
const monthWord = (m: string) => monthLabel(m).split(' ')[0];

/** Home-screen card in December and January that opens the "Your year" story. */
export function YearStoryCard({ onOpenYear }: { onOpenYear?: () => void }) {
  const year = storyYear(today());
  const [seen, setSeen] = useMeta('year_story_seen', seenKey);
  const [open, setOpen] = useState(false);
  const { locked, enabled, openUpgrade } = usePremium();
  const stats = useYearStats(year ?? '0000');
  if (!year || !enabled('year_review') || seen === year || stats.activeMonths < 2) return null;
  const close = () => {
    setOpen(false);
    void setSeen(year).catch(() => {});
  };
  return (
    <>
      <button type="button" className="card save-nudge year-story-card" id="year-story-card" onClick={() => (locked('year_review') ? openUpgrade('year_review') : setOpen(true))}>
        <span className="idea-icon" aria-hidden="true">✨</span>
        <span className="row-main">
          <span className="row-title">{t('Your {0} in Kasa', [year])} <LockBadge feature="year_review" /></span>
          <span className="row-sub">{t('A quick look back at your year – tap to play.')}</span>
        </span>
        <Icon name="right" size={18} />
      </button>
      {open && <YearStory year={year} onClose={close} onSeeAll={onOpenYear} />}
    </>
  );
}

type Slide = { key: string; kicker: string; big: ReactNode; sub?: ReactNode };

export function YearStory({ year, onClose, onSeeAll }: { year: string; onClose: () => void; onSeeAll?: () => void }) {
  const r = useYearStats(year);
  const { categoryById } = useData();
  const [i, setI] = useState(0);
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const topCat = r.cats[0];
  const topCatName = topCat ? (categoryById.get(topCat[0])?.name ?? t('Uncategorised')) : null;
  const topShop = r.topShops[0];

  const slides: Slide[] = [
    { key: 'intro', kicker: t('Your {0}', [year]), big: tp(r.count, '{n} purchase', '{n} purchases'), sub: tp(r.activeMonths, 'tracked across {n} month', 'tracked across {n} months') },
    {
      key: 'kept',
      kicker: r.kept >= 0 ? t('You kept') : t('You spent more than came in'),
      big: money(Math.abs(r.kept)),
      sub: r.keptPct !== null && r.keptPct > 0 ? t('{0}% of everything you earned', [Math.round(r.keptPct)]) : t('{0} in, {1} out', [money(r.totalIn), money(r.totalOut)]),
    },
  ];
  if (topCat && topCatName)
    slides.push({ key: 'cat', kicker: t('Where most of it went'), big: <>{categoryById.get(topCat[0])?.emoji ?? '•'} {topCatName}</>, sub: t('{0} – {1}% of your spending', [money(topCat[1]), r.totalOut ? Math.round((topCat[1] / r.totalOut) * 100) : 0]) });
  if (topShop) slides.push({ key: 'shop', kicker: t('Your most-visited shop'), big: topShop.name, sub: tp(topShop.count, '{n} visit, {total} in all', '{n} visits, {total} in all', { total: money(topShop.total) }) });
  if (r.best) slides.push({ key: 'best', kicker: t('Your best month'), big: monthWord(r.best.m), sub: t('you kept {0}', [money(r.best.net)]) });
  slides.push({ key: 'nospend', kicker: t('No-spend days'), big: String(r.noSpend), sub: t('days you spent nothing at all') });
  slides.push({ key: 'end', kicker: t('That was {0}', [year]), big: t('Well done for keeping track.'), sub: t('Share it without the amounts, or see the full year.') });

  const last = slides.length - 1;
  const go = (d: number) => setI((x) => Math.max(0, Math.min(last, x + d)));

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    document.body.classList.add('no-scroll');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const facts: ShareFacts = { year, keptPct: r.keptPct, noSpend: r.noSpend, count: r.count, activeMonths: r.activeMonths, topCategory: topCatName, bestMonth: r.best ? monthWord(r.best.m) : null };
  const share = async () => {
    setNote('');
    try {
      const blob = await drawShareImage(facts);
      const file = new File([blob], `kasa-${year}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t('My {0} with Kasa Finance', [year]) });
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setNote(t('Image saved.'));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setNote(t("Couldn't make the image."));
    }
  };
  const seeAll = () => {
    onClose();
    onSeeAll?.();
  };

  const s = slides[i];
  return (
    <div className="ystory" role="dialog" aria-modal="true" aria-label={t('Your {0}', [year])} ref={box} tabIndex={-1} id="year-story">
      <div className="ystory-bars" aria-hidden="true">
        {slides.map((x, n) => <span key={x.key} className={n <= i ? 'on' : ''} />)}
      </div>
      <button type="button" className="icon-btn ystory-close" onClick={onClose} aria-label={t('Close')}>
        <Icon name="close" />
      </button>
      <div className="ystory-slide" key={s.key} data-slide={s.key} aria-live="polite">
        <span className="ystory-kicker">{s.kicker}</span>
        <span className="ystory-big">{s.big}</span>
        {s.sub && <span className="ystory-sub">{s.sub}</span>}
        {i === last && (
          <div className="ystory-actions">
            <button type="button" className="btn primary" id="year-story-share" onClick={share}>{t('Share (no amounts)')}</button>
            <button type="button" className="btn soft" onClick={seeAll}>{t('See the full year')}</button>
            {note && <p className="small" role="status">{note}</p>}
          </div>
        )}
      </div>
      {i > 0 && <button type="button" className="ystory-tap prev" onClick={() => go(-1)} aria-label={t('Previous')} />}
      {i < last && <button type="button" className="ystory-tap next" id="year-story-next" onClick={() => go(1)} aria-label={t('Next')} />}
    </div>
  );
}

/** A 1080×1920 story image with no money amounts on it. */
async function drawShareImage(f: ShareFacts): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext('2d');
  if (!g) throw new Error('no canvas');
  const font = (w: number, px: number) => `${w} ${px}px Manrope, system-ui, sans-serif`;
  await document.fonts?.ready;
  g.fillStyle = '#0b0b0c';
  g.fillRect(0, 0, 1080, 1920);
  const glow = g.createRadialGradient(900, 260, 40, 900, 260, 900);
  glow.addColorStop(0, 'rgba(18,183,106,0.45)');
  glow.addColorStop(1, 'rgba(18,183,106,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1080, 1920);

  g.fillStyle = '#ffffff';
  g.font = font(800, 56);
  g.fillText('kasa finance', 96, 170);
  g.fillStyle = '#12b76a';
  g.fillText('.', 96 + g.measureText('kasa finance').width, 170);

  g.fillStyle = '#ffffff';
  g.font = font(800, 150);
  g.fillText(t('My {0}', [f.year]), 96, 420);

  let y = 640;
  for (const line of shareLines(f, t)) {
    g.fillStyle = '#12b76a';
    g.font = font(800, 120);
    let big = line.big;
    while (g.measureText(big).width > 888 && big.length > 4) big = big.slice(0, -2) + '…';
    g.fillText(big, 96, y);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = font(600, 46);
    g.fillText(line.label, 96, y + 70);
    y += 260;
  }

  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.font = font(600, 40);
  g.fillText(t('Budgeting without your bank login'), 96, 1780);
  g.fillText((location.host + location.pathname).replace(/\/$/, ''), 96, 1836);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'));
}
