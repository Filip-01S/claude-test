import { useState } from 'react';
import { useMeta } from '../../lib/meta';
import { allUkDates, DOCUMENT_IDS, normaliseUkDates } from '../../lib/ukDates';
import { today, ukDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { Empty } from '../ui';
import { UkDatesSheet, ukDateText, whenText } from '../UkDates';

export function Documents() {
  const [prefs, setPrefs] = useMeta('uk_dates', normaliseUkDates);
  const [editing, setEditing] = useState(false);
  const tday = today();
  const docs = allUkDates(prefs, tday).filter((d) => DOCUMENT_IDS.includes(d.id));

  return (
    <div className="stack">
      <section className="card" id="documents">
        <div className="card-head">
          <h3>{t('Your documents')}</h3>
          <button type="button" className="link-btn small" id="edit-documents" onClick={() => setEditing(true)}>
            {docs.length ? t('Edit') : t('Add dates')}
          </button>
        </div>
        {!docs.length ? (
          <Empty icon="🪪">{t('Add expiry and renewal dates – passports, Polish ID card, GHIC, insurance – and you’ll be reminded in good time.')}</Empty>
        ) : (
          <ul className="list">
            {docs.map((d) => {
              const x = ukDateText(d.id);
              const soon = d.days <= d.lead;
              return (
                <li key={d.id} className="refund" data-doc={d.id}>
                  <div className="row">
                    <span className="row-main">
                      <span className="row-title">{x.title}</span>
                      <span className="row-sub">{ukDate(d.date)}</span>
                      {soon && <span className="row-sub">{x.detail}</span>}
                    </span>
                    <span className={`pill${d.days <= 30 ? ' soon' : ''}`}>{whenText(d.days)}</span>
                  </div>
                  {soon && (
                    <a className="small" href={x.link} target="_blank" rel="noopener noreferrer">
                      {t('Official guidance')}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="muted small">
        {t('Dates here also show in UK dates on Home and in your notifications, if they’re on.')}
      </p>
      {editing && <UkDatesSheet prefs={prefs} onSave={setPrefs} onClose={() => setEditing(false)} />}
    </div>
  );
}
