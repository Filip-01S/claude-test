import { useState } from 'react';
import { Empty, Icon, Sheet, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { addDays, fromISODate, money, parseAmount, toISODate, today, ukDate } from '../lib/format';
import { useMeta } from '../lib/meta';
import { effectiveStatus, nextNumber, normaliseInvoiceProfile, totals, useInvoices, type Invoice, type InvoiceItem, type InvoiceProfile } from '../lib/invoices';
import { saveFile } from '../lib/csv';
import { canonicalName } from '../lib/defaults';
import { t, tp } from '../lib/i18n';
import { PremiumTeaser, usePremium } from '../lib/premium';

const STATUS_LABEL = () => ({ draft: t('Draft'), sent: t('Sent'), paid: t('Paid'), void: t('Cancelled'), overdue: t('Overdue') });
const useProfile = () => useMeta('invoice_profile', normaliseInvoiceProfile);

export function Invoices() {
  const { invoices, available, loading } = useInvoices();
  const { locked } = usePremium();
  const [editing, setEditing] = useState<Invoice | 'new' | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [me] = useProfile();
  if (locked('invoices')) return <PremiumTeaser feature="invoices" />;
  if (!available)
    return (
      <section className="card">
        <Empty>{t('Invoices need a one-off database update (supabase/migrations/006_invoices.sql).')}</Empty>
      </section>
    );
  const tday = today();
  const open = invoices.filter((i) => i.status === 'sent');
  const overdue = open.filter((i) => i.due_date < tday);
  const unpaid = open.reduce((s, i) => s + totals(i).total, 0);
  const st = STATUS_LABEL();

  return (
    <>
      <div className="summary-row">
        <div className="stat">
          <span className="label">{t('Waiting to be paid')}</span>
          <span className="mid">{money(unpaid)}</span>
        </div>
        <div className="stat">
          <span className="label">{t('Overdue')}</span>
          <span className={`mid ${overdue.length ? 'spend-text' : ''}`}>{overdue.length}</span>
        </div>
      </div>
      <div className="row-2">
        <button type="button" className="btn soft" onClick={() => (me.name ? setEditing('new') : setProfileOpen(true))}>
          <Icon name="plus" size={18} /> {t('New invoice')}
        </button>
        <button type="button" className="btn ghost" onClick={() => setProfileOpen(true)}>
          {t('Your details')}
        </button>
      </div>
      <section className="card">
        {loading ? (
          <div className="skeleton short" />
        ) : invoices.length ? (
          <ul className="list">
            {invoices.map((inv) => {
              const s = effectiveStatus(inv, tday);
              return (
                <li key={inv.id}>
                  <button type="button" className="row tappable invoice-row" onClick={() => setEditing(inv)}>
                    <span className="row-main">
                      <span className="row-title">
                        {inv.client_name} <span className="muted">· {inv.number}</span>
                      </span>
                      <span className="row-sub">
                        {s === 'paid' && inv.paid_date ? t('Paid on {0}', [ukDate(inv.paid_date)]) : t('Due {0}', [ukDate(inv.due_date)])}
                      </span>
                    </span>
                    <span className="row-right">
                      <span className="row-amount">{money(totals(inv).total)}</span>
                      <span className={`pill ${s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : s === 'sent' ? 'info' : ''}`}>{st[s]}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon="📄">{t('No invoices yet. Create one, download it as a PDF and send it to your client – mark it paid when the money arrives and it’s logged as income.')}</Empty>
        )}
      </section>
      {editing && <InvoiceSheet inv={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {profileOpen && <ProfileSheet onClose={() => setProfileOpen(false)} />}
    </>
  );
}

/** Dashboard: overdue invoices. */
export function InvoiceAlert({ onOpen }: { onOpen: () => void }) {
  const { invoices } = useInvoices();
  const { locked, enabled } = usePremium();
  const tday = today();
  const overdue = invoices.filter((i) => i.status === 'sent' && i.due_date < tday);
  if (!overdue.length || locked('invoices') || !enabled('invoices')) return null;
  const sum = overdue.reduce((s, i) => s + totals(i).total, 0);
  return (
    <button type="button" className="card slim-row" onClick={onOpen} style={{ textAlign: 'left', width: '100%' }}>
      <span className="slim-icon warn" aria-hidden="true"><Icon name="income" size={17} /></span>
      <span className="row-main">
        <span className="row-title">{tp(overdue.length, '{n} invoice overdue', '{n} invoices overdue')}</span>
        <span className="row-sub">{t('{0} waiting – time for a reminder?', [money(sum)])}</span>
      </span>
      <Icon name="right" size={18} />
    </button>
  );
}

function InvoiceSheet({ inv, onClose }: { inv: Invoice | null; onClose: () => void }) {
  const { invoices, save, remove } = useInvoices();
  const { income_sources, insert } = useData();
  const [me] = useProfile();
  const toast = useToast();
  const tday = today();
  const defaultSource = income_sources.find((s) => canonicalName(s.name) === 'freelance')?.id ?? income_sources[0]?.id ?? null;
  const [d, setD] = useState<Invoice>(
    inv ?? {
      id: '',
      number: nextNumber(invoices.map((i) => i.number), me.prefix),
      client_name: '',
      client_email: '',
      client_address: '',
      issue_date: tday,
      due_date: toISODate(addDays(fromISODate(tday), me.defaultDays)),
      items: [{ description: '', qty: 1, unit: 0 }],
      vat_rate: me.vatNumber ? 20 : 0,
      notes: '',
      status: 'draft',
      paid_date: null,
      income_id: null,
      source_id: defaultSource,
      created_at: '',
    },
  );
  const [busy, setBusy] = useState(false);
  const [unitDraft, setUnitDraft] = useState<Record<number, string>>({});
  const tt = totals(d);
  const locked = d.status === 'paid' || d.status === 'void';
  const set = (p: Partial<Invoice>) => setD((x) => ({ ...x, ...p }));
  const setItem = (i: number, p: Partial<InvoiceItem>) => set({ items: d.items.map((it, j) => (j === i ? { ...it, ...p } : it)) });

  const valid = d.client_name.trim() && d.number.trim() && d.items.some((i) => i.description.trim() && i.qty * i.unit > 0);
  const payload = () => ({
    ...(d.id ? { id: d.id } : {}),
    number: d.number.trim(),
    client_name: d.client_name.trim(),
    client_email: d.client_email?.trim() || null,
    client_address: d.client_address?.trim() || null,
    issue_date: d.issue_date,
    due_date: d.due_date,
    items: d.items.filter((i) => i.description.trim() || i.unit),
    vat_rate: d.vat_rate,
    notes: d.notes?.trim() || null,
    status: d.status,
    paid_date: d.paid_date,
    income_id: d.income_id,
    source_id: d.source_id,
  });

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast({ text: /duplicate|23505|unique/i.test(errorText(e)) ? t('That invoice number is already used.') : errorText(e), error: true });
    }
    setBusy(false);
  }
  const saveAs = (status: Invoice['status'], msg: string) =>
    run(async () => {
      const saved = await save({ ...payload(), status });
      setD(saved);
      toast({ text: msg });
      if (status === 'draft' || status === 'sent') onClose();
    });

  const pdf = () =>
    run(async () => {
      const saved = d.id ? d : await save({ ...payload() });
      setD(saved);
      const { invoicePdf } = await import('../lib/invoicePdf');
      const bytes = await invoicePdf(saved, me);
      await saveFile(`${saved.number} ${saved.client_name}.pdf`.replace(/[\\/:*?"<>|]/g, '-'), bytes, 'application/pdf');
    });

  const markPaid = () =>
    run(async () => {
      const income = await insert('income', { amount: tt.total, date: tday, source_id: d.source_id, note: `${t('Invoice')} ${d.number} · ${d.client_name}` });
      const saved = await save({ ...payload(), status: 'paid', paid_date: tday, income_id: income.id });
      setD(saved);
      toast({ text: t('{0} paid – logged as income', [d.number]) });
      onClose();
    });

  const del = () =>
    run(async () => {
      if (!d.id) return onClose();
      if (!confirm(t('Delete invoice {0}?', [d.number]))) return;
      await remove(d.id);
      onClose();
    });

  return (
    <Sheet title={inv ? t('Invoice {0}', [d.number]) : t('New invoice')} onClose={onClose}>
      <div className="form invoice-form">
        <div className="row-2">
          <label>
            {t('Invoice no.')}
            <input value={d.number} maxLength={40} disabled={locked} onChange={(e) => set({ number: e.target.value })} />
          </label>
          <label>
            {t('Paid into')}
            <select value={d.source_id ?? ''} disabled={locked} onChange={(e) => set({ source_id: e.target.value || null })}>
              <option value="">{t('No source')}</option>
              {income_sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t('Client')}
          <input value={d.client_name} maxLength={120} placeholder={t('Client or company name')} disabled={locked} onChange={(e) => set({ client_name: e.target.value })} />
        </label>
        <div className="row-2">
          <label>
            {t('Client email')}
            <input type="email" value={d.client_email ?? ''} maxLength={200} disabled={locked} onChange={(e) => set({ client_email: e.target.value })} />
          </label>
          <label>
            {t('Client address')}
            <input value={d.client_address ?? ''} maxLength={500} disabled={locked} onChange={(e) => set({ client_address: e.target.value })} />
          </label>
        </div>
        <div className="row-2">
          <label>
            {t('Invoice date')}
            <input type="date" value={d.issue_date} disabled={locked} onChange={(e) => set({ issue_date: e.target.value || tday })} />
          </label>
          <label>
            {t('Due date')}
            <input type="date" value={d.due_date} disabled={locked} onChange={(e) => set({ due_date: e.target.value || tday })} />
          </label>
        </div>

        <div className="invoice-items">
          <span className="label">{t('Items')}</span>
          {d.items.map((it, i) => (
            <div key={i} className="invoice-item">
              <input className="desc" placeholder={t('What you did')} aria-label={t('Item description')} value={it.description} maxLength={200} disabled={locked} onChange={(e) => setItem(i, { description: e.target.value })} />
              <input className="qty" inputMode="decimal" aria-label={t('Quantity')} value={String(it.qty)} disabled={locked} onChange={(e) => setItem(i, { qty: Number(e.target.value.replace(',', '.')) || 0 })} />
              <input
                className="unit"
                inputMode="decimal"
                placeholder="£"
                aria-label={t('Price each')}
                value={unitDraft[i] ?? (it.unit ? String(it.unit) : '')}
                disabled={locked}
                onChange={(e) => setUnitDraft((u) => ({ ...u, [i]: e.target.value }))}
                onBlur={() => {
                  const v = parseAmount(unitDraft[i] ?? String(it.unit));
                  setItem(i, { unit: Number.isFinite(v) ? v : 0 });
                  setUnitDraft((u) => {
                    const n = { ...u };
                    delete n[i];
                    return n;
                  });
                }}
              />
              {!locked && d.items.length > 1 && (
                <button type="button" className="icon-btn danger-text" aria-label={t('Remove item')} onClick={() => set({ items: d.items.filter((_, j) => j !== i) })}>
                  <Icon name="trash" size={16} />
                </button>
              )}
            </div>
          ))}
          {!locked && (
            <button type="button" className="link-btn small" onClick={() => set({ items: [...d.items, { description: '', qty: 1, unit: 0 }] })}>
              + {t('Add item')}
            </button>
          )}
        </div>

        <div className="row-2">
          <label>
            {t('VAT')}
            <select value={String(d.vat_rate)} disabled={locked} onChange={(e) => set({ vat_rate: Number(e.target.value) })}>
              <option value="0">{t('No VAT')}</option>
              <option value="5">5%</option>
              <option value="20">20%</option>
            </select>
          </label>
          <div className="invoice-total">
            {d.vat_rate > 0 && <span className="muted small">{t('{0} + {1} VAT', [money(tt.subtotal), money(tt.vat)])}</span>}
            <strong>{money(tt.total)}</strong>
          </div>
        </div>
        <label>
          {t('Notes (optional)')}
          <input value={d.notes ?? ''} maxLength={1000} placeholder={t('e.g. Thank you for your business')} disabled={locked} onChange={(e) => set({ notes: e.target.value })} />
        </label>

        <div className="stack">
          {d.status !== 'paid' && d.status !== 'void' && (
            <div className="row-2">
              <button type="button" className="btn ghost" disabled={busy || !valid} onClick={() => void saveAs('draft', t('Draft saved'))}>
                {t('Save draft')}
              </button>
              <button type="button" className="btn primary" disabled={busy || !valid} onClick={() => void saveAs('sent', t('Marked as sent'))}>
                {d.status === 'sent' ? t('Save') : t('Mark as sent')}
              </button>
            </div>
          )}
          <button type="button" className="btn soft wide" disabled={busy || !valid} onClick={() => void pdf()}>
            <Icon name="download" size={18} /> {t('Download PDF')}
          </button>
          {d.status === 'sent' && (
            <button type="button" className="btn primary wide" disabled={busy} onClick={() => void markPaid()}>
              {t('Mark paid – log {0} as income', [money(tt.total)])}
            </button>
          )}
          {d.status === 'paid' && <p className="ok-text small" style={{ margin: 0 }}>{t('Paid {0} and logged as income.', [ukDate(d.paid_date ?? tday)])}</p>}
          <div className="row-2">
            {d.id && d.status !== 'paid' && d.status !== 'void' && (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => void saveAs('void', t('Invoice cancelled'))}>
                {t('Cancel invoice')}
              </button>
            )}
            <button type="button" className="btn danger" disabled={busy} onClick={() => void del()}>
              <Icon name="trash" size={18} /> {t('Delete')}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function ProfileSheet({ onClose }: { onClose: () => void }) {
  const [me, setMe] = useProfile();
  const [d, setD] = useState<InvoiceProfile>(me);
  const toast = useToast();
  const set = (p: Partial<InvoiceProfile>) => setD((x) => ({ ...x, ...p }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await setMe(normaliseInvoiceProfile(d));
      toast({ text: t('Saved') });
      onClose();
    } catch (err) {
      toast({ text: errorText(err), error: true });
    }
  }
  return (
    <Sheet title={t('Your invoice details')} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <p className="muted small" style={{ margin: 0 }}>{t('Printed on every invoice. UK invoices need your name (or company name) and address; limited companies also need their company number.')}</p>
        <label>
          {t('Your name or business name')}
          <input required value={d.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label>
          {t('Address')}
          <textarea rows={3} value={d.address} maxLength={400} onChange={(e) => set({ address: e.target.value })} />
        </label>
        <label>
          {t('Email')}
          <input type="email" value={d.email} maxLength={200} onChange={(e) => set({ email: e.target.value })} />
        </label>
        <div className="row-2">
          <label>
            {t('Company number (if a company)')}
            <input value={d.companyNumber} maxLength={20} onChange={(e) => set({ companyNumber: e.target.value })} />
          </label>
          <label>
            {t('VAT number (if registered)')}
            <input value={d.vatNumber} maxLength={20} onChange={(e) => set({ vatNumber: e.target.value })} />
          </label>
        </div>
        <label>
          {t('How to pay you')}
          <textarea rows={3} value={d.bank} maxLength={300} placeholder={t('e.g. Account name, sort code 00-00-00, account 12345678')} onChange={(e) => set({ bank: e.target.value })} />
        </label>
        <div className="row-2">
          <label>
            {t('Number prefix')}
            <input value={d.prefix} maxLength={12} onChange={(e) => set({ prefix: e.target.value })} />
          </label>
          <label>
            {t('Payment terms (days)')}
            <input inputMode="numeric" value={String(d.defaultDays)} onChange={(e) => set({ defaultDays: Math.max(0, Math.min(365, Number(e.target.value) || 0)) })} />
          </label>
        </div>
        <label>
          {t('Footer (optional)')}
          <input value={d.footer} maxLength={300} onChange={(e) => set({ footer: e.target.value })} />
        </label>
        <p className="muted small" style={{ margin: 0 }}>{t('These details stay in your account and are only printed on invoices you download.')}</p>
        <button className="btn primary wide">{t('Save')}</button>
      </form>
    </Sheet>
  );
}
