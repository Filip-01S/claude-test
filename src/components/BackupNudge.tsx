import { useState } from 'react';
import { exportAllCSV, saveFile } from '../lib/csv';
import { useData } from '../lib/data';
import { currentMonth, monthLabel, shiftMonth, today } from '../lib/format';
import { useMonths } from '../lib/months';
import { Icon, errorText, useToast } from './ui';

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
      toast({ text: 'Backup saved' });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }
  return (
    <section className="card backup">
      <span className="payday-icon" aria-hidden="true"><Icon name="box" size={19} /></span>
      <span className="row-main">
        <span className="row-title">Back up {monthLabel(prev).split(' ')[0]}?</span>
        <span className="row-sub">Everything as a CSV, for safe keeping</span>
      </span>
      <div className="backup-actions">
        <button type="button" className="btn primary small" onClick={() => void backup()}>
          Download
        </button>
        <button type="button" className="link-btn small" onClick={() => (write(prev), setDone(prev))}>
          Not now
        </button>
      </div>
    </section>
  );
}
