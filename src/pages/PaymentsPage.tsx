import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, CreditCard, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { accountingApi, documentsApi, orgsApi, reportsApi } from '../api/endpoints';
import { DocumentDetailModal } from '../components/DocumentDetailModal';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Account, DocumentRecord, Party } from '../types/api';
import { formatMoney, parseMajorToMinor, todayISO } from '../utils/format';

interface OpenInvoiceRow {
  document_id: string;
  number: string;
  reference: string;
  party_id: string;
  party: string;
  due_date: string;
  open_minor: number;
  bucket: string;
}

export const PaymentsPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [tab, setTab] = useState<'payments' | 'ar' | 'ap'>('payments');
  const [paymentDocs, setPaymentDocs] = useState<DocumentRecord[]>([]);
  const [arRows, setArRows] = useState<OpenInvoiceRow[]>([]);
  const [apRows, setApRows] = useState<OpenInvoiceRow[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [bankAccounts, setBankAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);

  const [inspectDocId, setInspectDocId] = useState<string | null>(null);
  const [payModal, setPayModal] = useState(false);
  const [reverseDoc, setReverseDoc] = useState<DocumentRecord | null>(null);
  const [allocateDoc, setAllocateDoc] = useState<DocumentRecord | null>(null);

  // Payment form
  const [direction, setDirection] = useState<'RECEIPT' | 'PAYOUT'>('RECEIPT');
  const [purpose, setPurpose] = useState<'SETTLEMENT' | 'REFUND'>('SETTLEMENT');
  const [unappliedClass, setUnappliedClass] = useState<'NONE' | 'REFUNDABLE_SECURITY_DEPOSIT'>('NONE');
  const [partyId, setPartyId] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [businessDate, setBusinessDate] = useState(todayISO());
  const [amountMajor, setAmountMajor] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [allocMap, setAllocMap] = useState<Record<string, string>>({});

  // Reverse / Allocate forms
  const [revDate, setRevDate] = useState(todayISO());
  const [revReason, setRevReason] = useState('');
  const [allocInvoiceId, setAllocInvoiceId] = useState('');
  const [allocMajor, setAllocMajor] = useState('');

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    const asOf = todayISO();
    try {
      const [docsRes, arRes, apRes, partyRes, accRes] = await Promise.allSettled([
        documentsApi.list(activeOrg.id, { limit: 100, offset: 0 }),
        reportsApi.get(activeOrg.id, 'receivables-aging', asOf),
        reportsApi.get(activeOrg.id, 'payables-aging', asOf),
        orgsApi.parties(activeOrg.id, 100, 0),
        accountingApi.accounts(activeOrg.id),
      ]);

      if (docsRes.status === 'fulfilled') {
        setPaymentDocs(
          docsRes.value.items.filter((d) =>
            ['PAYMENT', 'PAYMENT_ALLOCATION', 'PAYMENT_REVERSAL'].includes(d.kind)
          )
        );
      }
      if (arRes.status === 'fulfilled') {
        setArRows((arRes.value.rows || []) as unknown as OpenInvoiceRow[]);
      }
      if (apRes.status === 'fulfilled') {
        setApRows((apRes.value.rows || []) as unknown as OpenInvoiceRow[]);
      }
      if (partyRes.status === 'fulfilled') setParties(partyRes.value.items);
      if (accRes.status === 'fulfilled') {
        const banks = accRes.value.items.filter((a) => a.is_bank && a.active);
        setBankAccounts(banks);
        if (banks[0] && !bankAccountId) setBankAccountId(banks[0].id);
      }
    } catch (err) {
      pushError(err, 'Failed to load payments workspace');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const partyMap = new Map(parties.map((p) => [p.id, p]));
  const openPool = (direction === 'RECEIPT' ? arRows : apRows).filter(
    (r) => (!partyId || r.party_id === partyId) && r.open_minor > 0
  );

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const allocations = Object.entries(allocMap)
      .map(([invoice_id, maj]) => ({
        invoice_id,
        amount_minor: parseMajorToMinor(maj, activeOrg.currency_places),
      }))
      .filter((a) => a.amount_minor > 0);

    const amountMinor = parseMajorToMinor(amountMajor, activeOrg.currency_places);
    try {
      const created = await accountingApi.createPayment(activeOrg.id, {
        party_id: partyId,
        bank_account_id: bankAccountId,
        business_date: businessDate,
        direction,
        purpose,
        unapplied_classification: unappliedClass,
        amount_minor: amountMinor,
        reference,
        reason,
        allocations,
      });
      pushToast({
        level: 'success',
        title: 'Payment draft prepared',
        detail: 'Submit, approve, and post to commit to ledger.',
      });
      setPayModal(false);
      setAllocMap({});
      setAmountMajor('');
      setReason('');
      setInspectDocId(created.id);
      load();
    } catch (err) {
      pushError(err, 'Payment preparation failed');
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseDoc) return;
    try {
      const created = await accountingApi.reversePayment(activeOrg.id, reverseDoc.id, {
        business_date: revDate,
        reason: revReason,
      });
      pushToast({ level: 'success', title: 'Bounced payment reversal draft prepared' });
      setReverseDoc(null);
      setRevReason('');
      setInspectDocId(created.id);
      load();
    } catch (err) {
      pushError(err, 'Reversal failed');
    }
  };

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateDoc) return;
    try {
      const created = await accountingApi.allocatePayment(activeOrg.id, allocateDoc.id, {
        business_date: revDate,
        reason: revReason,
        allocations: [
          {
            invoice_id: allocInvoiceId.trim(),
            amount_minor: parseMajorToMinor(allocMajor, activeOrg.currency_places),
          },
        ],
      });
      pushToast({ level: 'success', title: 'Allocation draft prepared' });
      setAllocateDoc(null);
      setRevReason('');
      setInspectDocId(created.id);
      load();
    } catch (err) {
      pushError(err, 'Allocation failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & AR/AP Settlements"
        subtitle="Prepare customer receipts, supplier payouts, refunds, allocations, and bounced-payment reversals."
        actions={
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={load}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setPayModal(true)}>
              <Plus className="w-4 h-4" /> Prepare Payment
            </button>
          </div>
        }
      />

      <div className="tabs tabs-boxed bg-base-100 border border-base-content/10 p-1 w-fit">
        <button
          type="button"
          className={`tab gap-1.5 ${tab === 'payments' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('payments')}
        >
          <CreditCard className="w-4 h-4" /> Payment Documents ({paymentDocs.length})
        </button>
        <button
          type="button"
          className={`tab gap-1.5 ${tab === 'ar' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('ar')}
        >
          Open Receivables ({arRows.filter((r) => r.open_minor > 0).length})
        </button>
        <button
          type="button"
          className={`tab gap-1.5 ${tab === 'ap' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('ap')}
        >
          Open Payables ({apRows.filter((r) => r.open_minor > 0).length})
        </button>
      </div>

      {tab === 'payments' && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            {paymentDocs.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="w-6 h-6" />}
                title="No payments recorded"
                description="Prepare a customer receipt or supplier payout to settle open invoices."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setPayModal(true)}>
                    Prepare Payment
                  </button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-[11px] uppercase text-base-content/55">
                      <th>Kind / Number</th>
                      <th>Party</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th className="text-right">Amount</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {paymentDocs.map((doc) => (
                      <tr key={doc.id} className="hover">
                        <td>
                          <div className="font-semibold text-xs">{doc.kind}</div>
                          <div className="text-[11px] font-mono text-base-content/60">
                            {doc.number || doc.id.slice(0, 8)} · v{doc.version}
                          </div>
                        </td>
                        <td className="text-xs">
                          {(doc.party_id && partyMap.get(doc.party_id)?.name) || '—'}
                        </td>
                        <td className="font-mono text-xs">{doc.business_date}</td>
                        <td>
                          <StatusBadge status={doc.status} size="xs" />
                        </td>
                        <td className="text-right font-mono text-xs font-bold tabular-nums">
                          {formatMoney(doc.gross_minor, doc.currency, doc.currency_places)}
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => setInspectDocId(doc.id)}
                            >
                              Lifecycle
                            </button>
                            {doc.kind === 'PAYMENT' && doc.status === 'POSTED' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs text-info"
                                  onClick={() => setAllocateDoc(doc)}
                                >
                                  <ArrowRightLeft className="w-3 h-3" /> Allocate
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs text-error"
                                  onClick={() => setReverseDoc(doc)}
                                >
                                  <RotateCcw className="w-3 h-3" /> Reverse
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {(tab === 'ar' || tab === 'ap') && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Invoice #</th>
                    <th>Party</th>
                    <th>Due Date</th>
                    <th>Bucket</th>
                    <th className="text-right">Open Balance</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(tab === 'ar' ? arRows : apRows).map((row) => (
                    <tr key={row.document_id} className="hover">
                      <td className="font-mono text-xs font-bold">
                        {row.number || row.reference || row.document_id.slice(0, 8)}
                      </td>
                      <td className="text-xs font-medium">{row.party}</td>
                      <td className="font-mono text-xs">{row.due_date}</td>
                      <td>
                        <span
                          className={`badge badge-xs ${
                            row.bucket === '90+'
                              ? 'badge-error'
                              : row.bucket === 'CURRENT'
                                ? 'badge-success'
                                : 'badge-warning'
                          }`}
                        >
                          {row.bucket}
                        </span>
                      </td>
                      <td className="text-right font-mono text-xs font-bold tabular-nums">
                        {formatMoney(row.open_minor, activeOrg.currency, activeOrg.currency_places)}
                      </td>
                      <td className="text-right">
                        {row.open_minor > 0 && (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline"
                            onClick={() => {
                              setDirection(tab === 'ar' ? 'RECEIPT' : 'PAYOUT');
                              setPartyId(row.party_id);
                              setAmountMajor(
                                (row.open_minor / Math.pow(10, activeOrg.currency_places)).toFixed(
                                  activeOrg.currency_places
                                )
                              );
                              setAllocMap({
                                [row.document_id]: (
                                  row.open_minor / Math.pow(10, activeOrg.currency_places)
                                ).toFixed(activeOrg.currency_places),
                              });
                              setPayModal(true);
                            }}
                          >
                            Settle
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Prepare Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title="Prepare Payment Document"
        subtitle="Creates a bookkeeping payment draft. Unallocated Nigerian receipts must be marked REFUNDABLE_SECURITY_DEPOSIT."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreatePayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Direction *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'RECEIPT' | 'PAYOUT')}
              >
                <option value="RECEIPT">RECEIPT (Customer)</option>
                <option value="PAYOUT">PAYOUT (Supplier)</option>
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Purpose</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as 'SETTLEMENT' | 'REFUND')}
              >
                <option value="SETTLEMENT">SETTLEMENT</option>
                <option value="REFUND">REFUND</option>
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Unapplied Classification</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={unappliedClass}
                onChange={(e) =>
                  setUnappliedClass(e.target.value as 'NONE' | 'REFUNDABLE_SECURITY_DEPOSIT')
                }
              >
                <option value="NONE">NONE (Allocated)</option>
                <option value="REFUNDABLE_SECURITY_DEPOSIT">REFUNDABLE_SECURITY_DEPOSIT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Party *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">Select party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kind})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Bank / Cash Account *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
              >
                <option value="">Select bank account...</option>
                {bankAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Business Date *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={businessDate}
                onChange={(e) => setBusinessDate(e.target.value)}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  Total Amount ({activeOrg.currency}) *
                </span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                placeholder="1075.00"
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Bank Reference</span>
              </label>
              <input
                type="text"
                className="input input-bordered input-sm font-mono"
                placeholder="TRF-99812"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </div>

          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="e.g. Customer settlement"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {openPool.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-base-content/60">
                Allocate to Open Invoices
              </div>
              <div className="max-h-44 overflow-y-auto rounded-xl border border-base-content/10 divide-y divide-base-content/5">
                {openPool.map((inv) => (
                  <div key={inv.document_id} className="flex items-center justify-between gap-3 p-2.5 text-xs">
                    <div>
                      <div className="font-mono font-bold">{inv.number || inv.reference}</div>
                      <div className="text-[11px] text-base-content/60">
                        {inv.party} · Open{' '}
                        {formatMoney(inv.open_minor, activeOrg.currency, activeOrg.currency_places)}
                      </div>
                    </div>
                    <input
                      type="text"
                      className="input input-bordered input-xs w-32 font-mono text-right"
                      placeholder="0.00"
                      value={allocMap[inv.document_id] || ''}
                      onChange={(e) =>
                        setAllocMap({ ...allocMap, [inv.document_id]: e.target.value })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPayModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Prepare Payment Draft
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Payment Modal */}
      <Modal
        open={Boolean(reverseDoc)}
        onClose={() => setReverseDoc(null)}
        title="Prepare Bounced Payment Reversal"
      >
        <form onSubmit={handleReverse} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reversal Date *</span>
            </label>
            <input
              type="date"
              required
              className="input input-bordered input-sm"
              value={revDate}
              onChange={(e) => setRevDate(e.target.value)}
            />
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Cheque returned unpaid / NSF"
              value={revReason}
              onChange={(e) => setRevReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReverseDoc(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-error btn-sm">
              Prepare Reversal
            </button>
          </div>
        </form>
      </Modal>

      {/* Allocate Existing Payment Modal */}
      <Modal
        open={Boolean(allocateDoc)}
        onClose={() => setAllocateDoc(null)}
        title="Allocate Unapplied Payment"
      >
        <form onSubmit={handleAllocate} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Target Invoice UUID *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm font-mono"
              value={allocInvoiceId}
              onChange={(e) => setAllocInvoiceId(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Allocation Date *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={revDate}
                onChange={(e) => setRevDate(e.target.value)}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  Amount ({activeOrg.currency}) *
                </span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={allocMajor}
                onChange={(e) => setAllocMajor(e.target.value)}
              />
            </div>
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={revReason}
              onChange={(e) => setRevReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAllocateDoc(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Prepare Allocation
            </button>
          </div>
        </form>
      </Modal>

      <DocumentDetailModal
        docId={inspectDocId}
        onClose={() => setInspectDocId(null)}
        onUpdated={load}
      />
    </div>
  );
};
