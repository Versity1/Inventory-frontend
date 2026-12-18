import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Lock, Plus, RotateCcw } from 'lucide-react';
import { accountingApi, taxApi } from '../api/endpoints';
import { DocumentDetailModal } from '../components/DocumentDetailModal';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { AccountingPeriod, FiscalYear, TaxPeriod } from '../types/api';
import { todayISO } from '../utils/format';

export const ClosingPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [years, setYears] = useState<FiscalYear[]>([]);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [taxPeriods, setTaxPeriods] = useState<TaxPeriod[]>([]);
  const [yearModal, setYearModal] = useState(false);
  const [newYearStart, setNewYearStart] = useState(`${todayISO().slice(0, 4)}-01-01`);

  const [closeTarget, setCloseTarget] = useState<{
    type: 'periods' | 'fiscal-years' | 'tax-periods';
    action: 'close' | 'reopen';
    id: string;
    code: string;
  } | null>(null);
  const [reason, setReason] = useState('Period controls verified and ready to close');
  const [inspectDocId, setInspectDocId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeOrg) return;
    const [yRes, pRes, tpRes] = await Promise.allSettled([
      accountingApi.fiscalYears(activeOrg.id),
      accountingApi.periods(activeOrg.id),
      taxApi.periods(activeOrg.id),
    ]);
    if (yRes.status === 'fulfilled') setYears(yRes.value.items);
    if (pRes.status === 'fulfilled') setPeriods(pRes.value.items);
    if (tpRes.status === 'fulfilled') setTaxPeriods(tpRes.value.items);
  }, [activeOrg]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await accountingApi.createFiscalYear(activeOrg.id, newYearStart);
      pushToast({ level: 'success', title: `Fiscal year ${created.code} initialized` });
      setYearModal(false);
      load();
    } catch (err) {
      pushError(err, 'Failed to create fiscal year');
    }
  };

  const handlePrepareClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeTarget) return;
    try {
      const doc = await accountingApi.prepareClose(
        activeOrg.id,
        closeTarget.type,
        closeTarget.action,
        closeTarget.id,
        reason
      );
      pushToast({
        level: 'info',
        title: `Close/Reopen draft created for ${closeTarget.code}`,
        detail: 'Submit, approve, and post the document to execute.',
      });
      setCloseTarget(null);
      setInspectDocId(doc.id);
    } catch (err) {
      pushError(err, 'Failed to prepare close document');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fiscal Years, Periods & Closing"
        subtitle="Manage monthly accounting periods, tax periods, and year-end retained earnings close/reopen workflows."
        actions={
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setYearModal(true)}>
            <Plus className="w-4 h-4" /> New Fiscal Year
          </button>
        }
      />

      {/* Fiscal Years */}
      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-3">
          <h2 className="font-bold text-base font-display flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-primary" /> Fiscal Years
          </h2>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr className="text-[11px] uppercase text-base-content/55">
                  <th>Code</th>
                  <th>Starts On</th>
                  <th>Ends On</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.id} className="hover">
                    <td className="font-mono font-bold text-xs">{y.code}</td>
                    <td className="font-mono text-xs">{y.starts_on}</td>
                    <td className="font-mono text-xs">{y.ends_on}</td>
                    <td>
                      <StatusBadge status={y.status} size="xs" />
                    </td>
                    <td className="text-right">
                      {y.status === 'OPEN' ? (
                        <button
                          type="button"
                          className="btn btn-xs btn-outline gap-1"
                          onClick={() =>
                            setCloseTarget({
                              type: 'fiscal-years',
                              action: 'close',
                              id: y.id,
                              code: y.code,
                            })
                          }
                        >
                          <Lock className="w-3 h-3" /> Prepare Year-End Close
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-xs btn-outline btn-warning gap-1"
                          onClick={() =>
                            setCloseTarget({
                              type: 'fiscal-years',
                              action: 'reopen',
                              id: y.id,
                              code: y.code,
                            })
                          }
                        >
                          <RotateCcw className="w-3 h-3" /> Reopen Year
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

      {/* Accounting Periods & Tax Periods */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display">Accounting Periods</h2>
            <div className="overflow-x-auto max-h-96">
              <table className="table table-xs">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Dates</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.id} className="hover">
                      <td className="font-mono font-bold">
                        {p.code} {p.adjustment && <span className="badge badge-xs">ADJ</span>}
                      </td>
                      <td className="font-mono">
                        {p.starts_on} → {p.ends_on}
                      </td>
                      <td>
                        <StatusBadge status={p.status} size="xs" />
                      </td>
                      <td className="text-right">
                        {p.status === 'OPEN' ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() =>
                              setCloseTarget({
                                type: 'periods',
                                action: 'close',
                                id: p.id,
                                code: p.code,
                              })
                            }
                          >
                            Close
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs text-warning"
                            onClick={() =>
                              setCloseTarget({
                                type: 'periods',
                                action: 'reopen',
                                id: p.id,
                                code: p.code,
                              })
                            }
                          >
                            Reopen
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

        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display">Tax Periods</h2>
            <div className="overflow-x-auto max-h-96">
              <table className="table table-xs">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Dates</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {taxPeriods.map((tp) => (
                    <tr key={tp.id} className="hover">
                      <td className="font-mono font-bold">{tp.code}</td>
                      <td className="font-mono">
                        {tp.starts_on} → {tp.ends_on}
                      </td>
                      <td>
                        <StatusBadge status={tp.status} size="xs" />
                      </td>
                      <td className="text-right">
                        {tp.status === 'OPEN' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() =>
                              setCloseTarget({
                                type: 'tax-periods',
                                action: 'close',
                                id: tp.id,
                                code: tp.code,
                              })
                            }
                          >
                            Close Tax Period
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
      </div>

      {/* New Fiscal Year Modal */}
      <Modal open={yearModal} onClose={() => setYearModal(false)} title="Initialize Fiscal Year">
        <form onSubmit={handleCreateYear} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Start Date *</span>
            </label>
            <input
              type="date"
              required
              className="input input-bordered input-sm"
              value={newYearStart}
              onChange={(e) => setNewYearStart(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setYearModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Fiscal Year
            </button>
          </div>
        </form>
      </Modal>

      {/* Prepare Close/Reopen Modal */}
      <Modal
        open={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        title={
          closeTarget
            ? `Prepare ${closeTarget.action.toUpperCase()} · ${closeTarget.code}`
            : ''
        }
        subtitle="Creates a close/reopen control document requiring approval and posting."
      >
        <form onSubmit={handlePrepareClose} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCloseTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Prepare Control Document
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
