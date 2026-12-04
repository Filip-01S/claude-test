import { useMeta } from '../lib/meta';
import { t } from '../lib/i18n';
import { plnPref } from './EntrySheet';

/** Settings switch: offer złoty when adding entries. */
export function PlnSetting() {
  const [on, setOn] = useMeta('pln_entries', plnPref);
  return (
    <label className="check-row pln-setting">
      <input type="checkbox" checked={on} onChange={(e) => void setOn(e.target.checked)} />
      <span>
        {t('Let me enter amounts in złoty')}
        <span className="muted small block">{t('Converted to pounds at the NBP rate for the day.')}</span>
      </span>
    </label>
  );
}
