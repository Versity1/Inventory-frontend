import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileArchive, FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { reportsApi } from '../api/endpoints';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { ReportEnvelope, ReportRun } from '../types/api';
import { formatMoney, todayISO } from '../utils/format';

const REPORT_CATALOG = [
  { kind: 'trial-balance', label: 'Trial Balance', needsStart: false },
  { kind: 'balance-sheet', label: 'Balance Sheet', needsStart: false },
  { kind: 'profit-and-loss', label: 'Profit & Loss', needsStart: true },
  { kind: 'inventory-valuation', label: 'Inventory Valuation', needsStart: false },
  { kind: 'receivables-aging', label: 'Receivables Aging (AR)', needsStart: false },
  { kind: 'payables-aging', label: 'Payables Aging (AP)', needsStart: false },
  { kind: 'tax-register', label: 'VAT / Tax Register', needsStart: true },
  { kind: 'reconciliation', label: 'Control Reconciliation', needsStart: false },
  { kind: 'general-ledger', label: 'General Ledger', needsStart: true },
  { kind: 'bank-reconciliation', label: 'Bank Reconciliation', needsStart: false },
  { kind: 'stock', label: 'Current Stock Projection', needsStart: false },
  { kind: 'low-stock', label: 'Low Stock Alert', needsStart: false },
  { kind: 'expiry', label: 'Lot Expiry Schedule', needsStart: false },
  { kind: 'sales', label: 'Posted Sales Register', needsStart: true },
  { kind: 'purchases', label: 'Posted Purchases Register', needsStart: true },
  { kind: 'returns', label: 'Returns Register', needsStart: true },
  { kind: 'grni', label: 'Goods Receipts (GRNI)', needsStart: true },
  { kind: 'adjustments', label: 'Stock Adjustments & Impairments', needsStart: true },
  { kind: 'transfers', label: 'Stock Transfers', needsStart: true },
  { kind: 'self-approvals', label: 'Self-Approvals Audit', needsStart: false },
  { kind: 'audit', label: 'Full Audit Report', needsStart: false },
];

export const ReportsPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [kind, setKind] = useState('trial-balance');
  const [asOf, setAsOf] = useState(todayISO());
  const [startsOn, setStartsOn] = useState(() => `${todayISO().slice(0, 4)}-01-01`);
  const [report, setReport] = useState<ReportEnvelope | null>(null);
  const [loading, setLoading] = useState(false);

  const [runs, setRuns] = useState<ReportRun[]>([]);
  const [exportBusy, setExportBusy] = useState(false);

  const meta = REPORT_CATALOG.find((r) => r.kind === kind) || REPORT_CATALOG[0];

  const loadReport = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const data = await reportsApi.get(
        activeOrg.id,
        kind,
        asOf,
        meta.needsStart ? startsOn : undefined
      );
      setReport(data);
    } catch (err) {
      setReport(null);
      pushError(err, 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, kind, asOf, startsOn, meta.needsStart, pushError]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (!activeOrg) return null;

  const requestExport = async (format: 'csv' | 'pdf' | 'evidence') => {
    setExportBusy(true);
    try {
      const created = await reportsApi.requestExport(activeOrg.id, {
        kind,
        as_of: asOf,
        starts_on: meta.needsStart ? startsOn : null,
        format,
      });
      const st = await reportsApi.exportStatus(activeOrg.id, created.id);
      setRuns((prev) => [st, ...prev]);
      pushToast({
        level: 'info',
        title: `Queued ${format.toUpperCase()} export`,
        detail: `Run ID: ${created.id.slice(0, 8)} · Status: ${st.status}`,
      });
    } catch (err) {
      pushError(err, 'Export request failed');
    } finally {
      setExportBusy(false);
    }
  };

  const pollRun = async (runId: string) => {
    try {
      const st = await reportsApi.exportStatus(activeOrg.id, runId);
      setRuns((prev) => prev.map((r) => (r.id === runId ? st : r)));
    } catch (err) {
      pushError(err, 'Failed to refresh export run');
    }
  };

  const rows = report?.rows || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  const summaryEntries = report
    ? Object.entries(report).filter(
        ([k]) =>
          ![
            'organization_id',
            'currency',
            'currency_places',
            'timezone',
            'as_of',
            'starts_on',
            'date_basis',
            'posted_only',
            'generated_at',
            'calculation_version',
            'rows',
          ].includes(k)
      )
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial, Stock & Audit Reports"
        subtitle="Reproducible posted-only reports, asynchronous CSV/PDF exports, and RSA-signed evidence packs."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline gap-1.5"
              disabled={exportBusy}
              onClick={() => requestExport('csv')}
            >
              <FileSpreadsheet className="w-4 h-4" /> Export CSV
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline gap-1.5"
              disabled={exportBusy}
              onClick={() => requestExport('pdf')}
            >
              <FileText className="w-4 h-4" /> Export PDF
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary gap-1.5"
              disabled={exportBusy}
              onClick={() => requestExport('evidence')}
            >
              <FileArchive className="w-4 h-4" /> Signed Evidence Pack
            </button>
          </div>
        }
      />

      {/* Parameters Bar */}
      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-4 flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="form-control flex-1">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Report Kind</span>
            </label>
            <select
              className="select select-bordered select-sm"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {REPORT_CATALOG.map((r) => (
                <option key={r.kind} value={r.kind}>
                  {r.label} ({r.kind})
                </option>
              ))}
            </select>
          </div>

          {meta.needsStart && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Starts On</span>
              </label>
              <input
                type="date"
                className="input input-bordered input-sm"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
              />
            </div>
          )}

          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">As Of Date</span>
            </label>
            <input
              type="date"
              className="input input-bordered input-sm"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
          </div>

          <button type="button" className="btn btn-sm btn-primary gap-1.5" onClick={loadReport}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Run Report
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      {summaryEntries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {summaryEntries.map(([k, v]) => {
            const isMinor = k.endsWith('_minor') && typeof v === 'number';
            const display = isMinor
              ? formatMoney(v, activeOrg.currency, activeOrg.currency_places)
              : typeof v === 'boolean'
                ? v
                  ? 'YES'
                  : 'NO'
                : String(v);
            return (
              <div key={k} className="p-3.5 rounded-xl bg-base-100 border border-base-content/10 shadow-xs">
                <div className="text-[10px] uppercase tracking-wider text-base-content/55 font-semibold truncate">
                  {k.replace(/_minor$/, '').replace(/_/g, ' ')}
                </div>
                <div className="text-sm font-bold font-mono mt-1 truncate">{display}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report Data Table */}
      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/60">
            <span className="flex items-center gap-1.5 font-semibold text-base-content">
              <BarChart3 className="w-4 h-4 text-primary" /> {meta.label} ({rows.length} rows)
            </span>
            {report && (
              <span className="font-mono">
                basis: {report.date_basis} · calc: {report.calculation_version}
              </span>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-base-content/55">
              No rows returned for this report and date range.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="table table-xs table-pin-rows">
                <thead>
                  <tr className="bg-base-200">
                    {columns.map((col) => (
                      <th key={col} className={col.endsWith('_minor') ? 'text-right' : ''}>
                        {col.replace(/_minor$/, '').replace(/_/g, ' ').toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={idx} className="hover">
                      {columns.map((col) => {
                        const val = row[col];
                        const isMinor = col.endsWith('_minor') && typeof val === 'number';
                        return (
                          <td
                            key={col}
                            className={`font-mono text-xs ${
                              isMinor ? 'text-right tabular-nums font-semibold' : ''
                            }`}
                          >
                            {isMinor
                              ? formatMoney(val, activeOrg.currency, activeOrg.currency_places)
                              : typeof val === 'object' && val !== null
                                ? JSON.stringify(val)
                                : String(val ?? '—')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Queued Exports */}
      {runs.length > 0 && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display">Queued Export Runs (7-day retention)</h2>
            <div className="space-y-2">
              {runs.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-base-200/60 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold">
                      {r.kind} · {r.id.slice(0, 8)}
                    </div>
                    {r.checksum && (
                      <div className="text-[11px] font-mono text-base-content/60">
                        sha256:{r.checksum.slice(0, 16)}…
                      </div>
                    )}
                    {r.error && <div className="text-error">{r.error}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} size="xs" />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => pollRun(r.id)}
                    >
                      <RefreshCw className="w-3 h-3" /> Poll
                    </button>
                    {r.status === 'COMPLETE' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs gap-1"
                        onClick={() => reportsApi.downloadExport(activeOrg.id, r.id, r.kind, 'export')}
                      >
                        <Download className="w-3 h-3" /> Download
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
