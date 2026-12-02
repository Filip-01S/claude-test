import { useState } from 'react';
import { exportAllCSV, saveFile } from '../lib/csv';
import { useData } from '../lib/data';
import { currentMonth, monthLabel, shiftMonth, today } from '../lib/format';
import { useMonths } from '../lib/months';
import { Icon, errorText, useToast } from './ui';
import { t, tx } from '../lib/i18n';

const KEY = 'backup-month';
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};
const write = (v: string) => {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* ignore */
  }
};

/** Early each month, offer a one-tap CSV backup of everything. */
export function BackupNudge() {
  const data = useData();
  const months = useMonths();
  const toast = useToast();
  const prev = shiftMonth(currentMonth(), -1);
  const [done, setDone] = useState(read);
  const hasData = data.expenses.some((e) => e.date.startsWith(prev)) || data.income.some((i) => i.date.startsWith(prev));
  if (!hasData || done >= prev || Number(today().slice(8)) > 14) return null;

  async function backup() {
    try {
      await saveFile(`quid-backup-${prev}.csv`, exportAllCSV({ ...data, incomeMonth: months.incomeMonth, expenseMonth: months.expenseMonth }));
      write(prev);
      setDone(prev);
      toast({ text: t("Backup saved") });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }
  return (
    <section className="card slim-row">
      <span className="slim-icon" aria-hidden="true"><Icon name="box" size={17} /></span>
      <span className="row-main">
        <span className="row-title">{tx("Back up {0}", [monthLabel(prev).split(' ')[0]])}</span>
        <span className="row-sub">{t("Everything as a CSV file")}</span>
      </span>
      <button type="button" className="btn soft small" onClick={() => void backup()}>
        {t("Download")}
      </button>
      <button type="button" className="icon-btn slim-close" aria-label={t("Not now")} onClick={() => (write(prev), setDone(prev))}>
        <Icon name="close" size={16} />
      </button>
    </section>
  );
}
