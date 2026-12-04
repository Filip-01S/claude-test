/**
 * Złoty → pound conversion using the National Bank of Poland's published mid rates
 * (table A). Only the date is sent to the NBP; rates are cached on this device.
 * The original złoty amount and rate are kept in the entry's note as "[250.00 zł @ 5.3342]".
 */
export interface Rate {
  rate: number; // złoty per £1
  date: string; // the NBP table date used (last business day on or before the entry date)
  source: 'nbp' | 'manual';
}

const CACHE = 'fx-gbp-pln';
const r2 = (n: number) => Math.round(n * 100) / 100;
const readCache = (): Record<string, Rate> => {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || '{}') as Record<string, Rate>;
  } catch {
    return {};
  }
};
const writeCache = (c: Record<string, Rate>) => {
  try {
    const keys = Object.keys(c).sort().slice(-60); // keep the latest 60 days
    localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(keys.map((k) => [k, c[k]]))));
  } catch {
    /* storage unavailable */
  }
};
const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The NBP mid rate for a date (or the last one before it – there are no tables at weekends). */
export async function gbpRate(dateIso: string, todayIso: string): Promise<Rate> {
  const day = dateIso > todayIso ? todayIso : dateIso;
  const cache = readCache();
  if (cache[day]) return cache[day];
  const url = `https://api.nbp.pl/api/exchangerates/rates/a/gbp/${shift(day, -10)}/${day}/?format=json`;
  const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`NBP ${res.status}`);
  const body = (await res.json()) as { rates?: { effectiveDate: string; mid: number }[] };
  const last = (body.rates ?? []).filter((r) => r.effectiveDate <= day && r.mid > 0).sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate)).pop();
  if (!last) throw new Error('No rate');
  const rate: Rate = { rate: last.mid, date: last.effectiveDate, source: 'nbp' };
  // Today's table may not be published yet, so only cache past days for good.
  if (day < todayIso) writeCache({ ...cache, [day]: rate });
  return rate;
}

/**
 * Rates for every day from `fromIso` to `toIso` (for a whole statement). The NBP serves at most
 * 93 days per request, so longer spans are fetched in pieces. Returns a lookup: date → złoty per £1.
 */
export async function gbpRates(fromIso: string, toIso: string, todayIso: string): Promise<(dateIso: string) => number> {
  const end = toIso > todayIso ? todayIso : toIso;
  const rates: { effectiveDate: string; mid: number }[] = [];
  for (let start = shift(fromIso, -10); start <= end; start = shift(start, 90)) {
    const stop = shift(start, 89) < end ? shift(start, 89) : end;
    const res = await fetch(`https://api.nbp.pl/api/exchangerates/rates/a/gbp/${start}/${stop}/?format=json`, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
    // 404 means no tables in that span (e.g. a holiday weekend) – fine as long as another span has some.
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`NBP ${res.status}`);
    const body = (await res.json()) as { rates?: { effectiveDate: string; mid: number }[] };
    rates.push(...(body.rates ?? []).filter((r) => r.mid > 0));
  }
  rates.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  if (!rates.length) throw new Error('No rates');
  return (dateIso: string) => {
    let pick = rates[0].mid;
    for (const r of rates) if (r.effectiveDate <= dateIso) pick = r.mid;
    else break;
    return pick;
  };
}

/** The most recent rate this device has seen (a fallback when offline). */
export function lastKnownRate(): number | null {
  const c = readCache();
  const k = Object.keys(c).sort().pop();
  return k ? c[k].rate : null;
}

export const plnToGbp = (pln: number, rate: number) => (rate > 0 ? r2(pln / rate) : 0);

const MARK_RE = /\s*\[(\d+(?:\.\d{1,2})?) zł @ (\d+(?:\.\d+)?)\]\s*$/;
export const plnMarker = (pln: number, rate: number) => `[${pln.toFixed(2)} zł @ ${rate}]`;
/** The złoty amount and rate saved with an entry, if it was entered in złoty. */
export function plnOf(note: string | null | undefined): { pln: number; rate: number } | null {
  const m = MARK_RE.exec(note ?? '');
  return m ? { pln: Number(m[1]), rate: Number(m[2]) } : null;
}
export const stripPln = (note: string | null | undefined) => (note ?? '').replace(MARK_RE, '').trim();
export const withPln = (note: string, pln: number, rate: number) => `${stripPln(note)} ${plnMarker(pln, rate)}`.trim();
