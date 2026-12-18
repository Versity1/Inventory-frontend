import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Landmark, Link2, Plus, RefreshCw, Upload } from 'lucide-react';
import { accountingApi, documentsApi, reportsApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Account, DocumentRecord } from '../types/api';
import { formatMoney, generateId, parseMajorToMinor, todayISO } from '../utils/format';

interface BankStatementRow {
  id: string;
  date: string;
  amount_minor: number;
  reference: string;
  matched: boolean;
}

export const BankReconciliationPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [asOf, setAsOf] = useState(todayISO());
  const [rows, setRows] = useState<BankStatementRow[]>([]);
  const [bankAccounts, setBankAccounts] = useState<Account[]>([]);
  const [postedPayments, setPostedPayments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [importModal, setImportModal] = useState(false);
  const [importKey, setImportKey] = useState(() => `STMT-${generateId().slice(0, 8)}`);
  const [bankAccountId, setBankAccountId] = useState('');
  const [lines, setLines] = useState([
    { line_key: 'L1', business_date: todayISO(), amount_major: '', reference: '' },
  ]);

  const [matchRow, setMatchRow] = useState<BankStatementRow | null>(null);
  const [paymentDocId, setPaymentDocId] = useState('');
  const [matchReason, setMatchReason] = useState('Exact bank statement match');

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const [recRes, accRes, docRes] = await Promise.all([
        reportsApi.get(activeOrg.id, 'bank-reconciliation', asOf),
        accountingApi.accounts(activeOrg.id),
        documentsApi.list(activeOrg.id, { status: 'POSTED', limit: 100 }),
      ]);
      setRows((recRes.rows || []) as unknown as BankStatementRow[]);
      const banks = accRes.items.filter((a) => a.is_bank && a.active);
      setBankAccounts(banks);
      if (banks[0] && !bankAccountId) setBankAccountId(banks[0].id);
      setPostedPayments(
        docRes.items.filter((d) => ['PAYMENT', 'PAYMENT_REVERSAL'].includes(d.kind))
      );
    } catch (err) {
      pushError(err, 'Failed to load bank reconciliation');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, asOf, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await accountingApi.importBankStatement(activeOrg.id, {
        bank_account_id: bankAccountId,
        import_key: importKey.trim(),
        lines: lines.map((l) => ({
          line_key: l.line_key.trim(),
          business_date: l.business_date,
          amount_minor: parseMajorToMinor(l.amount_major, activeOrg.currency_places),
          reference: l.reference,
        })),
      });
      pushToast({ level: 'success', title: `Imported ${res.count} statement lines` });
      setImportModal(false);
      setImportKey(`STMT-${generateId().slice(0, 8)}`);
      load();
    } catch (err) {
      pushError(err, 'Statement import failed');
    }
  };

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchRow) return;
    try {
      await accountingApi.matchBankStatement(activeOrg.id, matchRow.id, {
        payment_document_id: paymentDocId.trim(),
        reason: matchReason,
      });
      pushToast({ level: 'success', title: 'Bank statement line reconciled' });
      setMatchRow(null);
      load();
    } catch (err) {
      pushError(err, 'Match failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank Reconciliation"
        subtitle="Import bank statement lines and explicitly match them to posted payments or payment reversals."
        actions={
          <div className="flex gap-2">
            <input
              type="date"
              className="input input-bordered input-sm"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
            <button type="button" className="btn btn-sm btn-outline" onClick={load}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setImportModal(true)}>
              <Upload className="w-4 h-4" /> Import Statement
            </button>
          </div>
        }
      />

      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5">
          {rows.length === 0 ? (
            <EmptyState
              icon={<Landmark className="w-6 h-6" />}
              title="No bank statement lines imported"
              description="Import statement lines for any bank/cash account to reconcile against posted payments."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setImportModal(true)}>
                  Import Lines
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Date</th>
                    <th>Reference</th>
                    <th className="text-right">Signed Amount</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="hover">
                      <td className="font-mono text-xs">{r.date}</td>
                      <td className="font-mono text-xs">{r.reference || '—'}</td>
                      <td
                        className={`text-right font-mono text-xs font-bold tabular-nums ${
                          r.amount_minor >= 0 ? 'text-success' : 'text-error'
                        }`}
                      >
                        {formatMoney(r.amount_minor, activeOrg.currency, activeOrg.currency_places)}
                      </td>
                      <td>
                        {r.matched ? (
                          <span className="badge badge-success badge-xs gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Matched
                          </span>
                        ) : (
                          <span className="badge badge-warning badge-xs">Unmatched</span>
                        )}
                      </td>
                      <td className="text-right">
                        {!r.matched && (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline gap-1"
                            onClick={() => {
                              setMatchRow(r);
                              setPaymentDocId('');
                            }}
                          >
                            <Link2 className="w-3 h-3" /> Match
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Import Modal */}
      <Modal
        open={importModal}
        onClose={() => setImportModal(false)}
        title="Import Bank Statement Lines"
        subtitle="Positive amounts = deposits/receipts; negative amounts = withdrawals/payouts."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleImport} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Bank Account *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
              >
                <option value="">Select bank...</option>
                {bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Import Key *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={importKey}
                onChange={(e) => setImportKey(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-base-content/65">Lines</span>
              <button
                type="button"
                className="btn btn-xs btn-outline"
                onClick={() =>
                  setLines([
                    ...lines,
                    {
                      line_key: `L${lines.length + 1}`,
                      business_date: todayISO(),
                      amount_major: '',
                      reference: '',
                    },
                  ])
                }
              >
                <Plus className="w-3 h-3" /> Add Row
              </button>
            </div>
            {lines.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  required
                  className="input input-bordered input-xs col-span-2 font-mono"
                  placeholder="Key"
                  value={row.line_key}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].line_key = e.target.value;
                    setLines(next);
                  }}
                />
                <input
                  type="date"
                  required
                  className="input input-bordered input-xs col-span-3"
                  value={row.business_date}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].business_date = e.target.value;
                    setLines(next);
                  }}
                />
                <input
                  type="text"
                  required
                  className="input input-bordered input-xs col-span-3 font-mono text-right"
                  placeholder="Signed amt"
                  value={row.amount_major}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].amount_major = e.target.value;
                    setLines(next);
                  }}
                />
                <input
                  type="text"
                  className="input input-bordered input-xs col-span-3 font-mono"
                  placeholder="Narration/Ref"
                  value={row.reference}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].reference = e.target.value;
                    setLines(next);
                  }}
                />
                <button
                  type="button"
                  disabled={lines.length === 1}
                  className="btn btn-ghost btn-xs col-span-1 text-error"
                  onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setImportModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Import Statement
            </button>
          </div>
        </form>
      </Modal>

      {/* Match Modal */}
      <Modal
        open={Boolean(matchRow)}
        onClose={() => setMatchRow(null)}
        title="Match Statement Line to Payment"
        subtitle={
          matchRow
            ? `${matchRow.date} · ${formatMoney(matchRow.amount_minor, activeOrg.currency, activeOrg.currency_places)}`
            : ''
        }
      >
        <form onSubmit={handleMatch} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Select Posted Payment / Reversal *</span>
            </label>
            <select
              required
              className="select select-bordered select-sm"
              value={paymentDocId}
              onChange={(e) => setPaymentDocId(e.target.value)}
            >
              <option value="">Choose payment document...</option>
              {postedPayments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.kind} · {d.number || d.id.slice(0, 8)} ·{' '}
                  {formatMoney(d.gross_minor, d.currency, d.currency_places)} ({d.business_date})
                </option>
              ))}
            </select>
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reconciliation Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={matchReason}
              onChange={(e) => setMatchReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMatchRow(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Confirm Match
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
