import { LANGS, lang, setLang } from '../lib/i18n';

/** English / Polski switch. Choosing one reloads the app in that language. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const cur = lang();
  if (compact)
    return (
      <div className="lang-compact" role="group" aria-label="Language / Język">
        {LANGS.map((l, i) => (
          <span key={l.id}>
            {i > 0 && ' · '}
            <button type="button" className={`link-btn${l.id === cur ? ' on' : ''}`} aria-pressed={l.id === cur} lang={l.id} onClick={() => l.id !== cur && setLang(l.id)}>
              {l.label}
            </button>
          </span>
        ))}
      </div>
    );
  return (
    <div className="segmented small" role="group" aria-label="Language / Język">
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={l.id === cur ? 'on' : ''} aria-pressed={l.id === cur} lang={l.id} onClick={() => l.id !== cur && setLang(l.id)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}
