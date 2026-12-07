import { useEffect, useState } from 'react';
import { ACCENTS, applyAccent, saveAccent, savedAccent, type AccentId } from '../lib/accent';
import { LockBadge, usePremium } from '../lib/premium';
import { t } from '../lib/i18n';

/** Keeps the colour theme in step with the plan: back to Classic while it's locked or switched off. */
export function AccentSync() {
  const { locked, enabled, ready } = usePremium();
  const off = !enabled('themes') || locked('themes');
  useEffect(() => {
    if (ready) applyAccent(off ? 'ink' : savedAccent());
  }, [off, ready]);
  return null;
}

/** Settings → Appearance: choose a colour (Premium). */
export function AccentPicker() {
  const { locked, enabled, openUpgrade } = usePremium();
  const [accent, setAccent] = useState<AccentId>(savedAccent);
  if (!enabled('themes')) return null;
  const isLocked = locked('themes');
  return (
    <div className="accent-row">
      <span className="small muted">
        {t('Colour')} <LockBadge feature="themes" />
      </span>
      <div className="accent-swatches" role="radiogroup" aria-label={t('Colour')}>
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={!isLocked && accent === a.id}
            aria-label={a.label()}
            title={a.label()}
            className={`accent-swatch${!isLocked && accent === a.id ? ' on' : ''}`}
            style={{ background: a.swatch }}
            onClick={() => {
              if (isLocked && a.id !== 'ink') return openUpgrade('themes');
              saveAccent(a.id);
              setAccent(a.id);
            }}
          />
        ))}
      </div>
    </div>
  );
}
