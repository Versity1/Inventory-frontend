import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Package,
  RefreshCw,
  Scale,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { documentsApi, inventoryApi, reportsApi } from '../api/endpoints';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { DocumentRecord, ReportEnvelope, StockBalanceRow } from '../types/api';
import { formatMoney, humanizeKind, todayISO } from '../utils/format';

export const DashboardPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushError } = useToast();
  const navigate = useNavigate();

  const [asOf, setAsOf] = useState(todayISO());
  const [loading, setLoading] = useState(true);

  const [valuation, setValuation] = useState<ReportEnvelope | null>(null);
  const [pnl, setPnl] = useState<ReportEnvelope | null>(null);
  const [arAging, setArAging] = useState<ReportEnvelope | null>(null);
  const [apAging, setApAging] = useState<ReportEnvelope | null>(null);
  const [reconciliation, setReconciliation] = useState<ReportEnvelope | null>(null);
  const [lowStock, setLowStock] = useState<StockBalanceRow[]>([]);
  const [recentDocs, setRecentDocs] = useState<DocumentRecord[]>([]);

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    const startsOn = `${asOf.slice(0, 4)}-01-01`;
    try {
      const [valRes, pnlRes, arRes, apRes, recRes, lowRes, docsRes] = await Promise.allSettled([
        reportsApi.get(activeOrg.id, 'inventory-valuation', asOf),
        reportsApi.get(activeOrg.id, 'profit-and-loss', asOf, startsOn),
        reportsApi.get(activeOrg.id, 'receivables-aging', asOf),
        reportsApi.get(activeOrg.id, 'payables-aging', asOf),
        reportsApi.get(activeOrg.id, 'reconciliation', asOf),
        reportsApi.get(activeOrg.id, 'low-stock', asOf),
        documentsApi.list(activeOrg.id, { limit: 8, offset: 0 }),
      ]);

      if (valRes.status === 'fulfilled') setValuation(valRes.value);
      if (pnlRes.status === 'fulfilled') setPnl(pnlRes.value);
      if (arRes.status === 'fulfilled') setArAging(arRes.value);
      if (apRes.status === 'fulfilled') setApAging(apRes.value);
      if (recRes.status === 'fulfilled') setReconciliation(recRes.value);
      if (lowRes.status === 'fulfilled') {
        setLowStock((lowRes.value.rows || []) as unknown as StockBalanceRow[]);
      } else {
        // Fallback to stock balances if needed
        const bal = await inventoryApi.balances(activeOrg.id).catch(() => null);
        if (bal) setLowStock((bal.rows || []).slice(0, 5) as unknown as StockBalanceRow[]);
      }
      if (docsRes.status === 'fulfilled') setRecentDocs(docsRes.value.items);
    } catch (err) {
      pushError(err, 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, asOf, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const currency = activeOrg.currency;
  const places = activeOrg.currency_places;

  const revenueMinor = Number(pnl?.revenue_minor ?? 0);
  const expensesMinor = Number(pnl?.expenses_minor ?? 0);
  const profitMinor = Number(pnl?.profit_minor ?? 0);
  const invNetMinor = Number(valuation?.net_minor ?? 0);
  const invGrossMinor = Number(valuation?.gross_minor ?? 0);
  const arOpenMinor = Number(arAging?.total_open_minor ?? 0);
  const apOpenMinor = Number(apAging?.total_open_minor ?? 0);
  const isBalanced = reconciliation ? Boolean(reconciliation.balanced) : null;

  const pendingDocs = recentDocs.filter((d) => ['DRAFT', 'SUBMITTED', 'APPROVED'].includes(d.status));

  // Aging bucket distribution for AR
  const arBuckets = ['CURRENT', '1-30', '31-60', '61-90', '90+'].map((bucket) => {
    const rows = (arAging?.rows || []) as { bucket?: string; open_minor?: number }[];
    const total = rows
      .filter((r) => r.bucket === bucket)
      .reduce((acc, r) => acc + (r.open_minor || 0), 0);
    return { bucket, total };
  });
  const maxArBucket = Math.max(...arBuckets.map((b) => b.total), 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Command Center"
        subtitle={`Real-time financial, inventory, and control posture for ${activeOrg.name} as of ${asOf}.`}
        badge={
          isBalanced !== null && (
            <span
              className={`badge gap-1.5 font-semibold ${
                isBalanced ? 'badge-success' : 'badge-error'
              }`}
            >
              {isBalanced ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {isBalanced ? 'Controls Reconciled' : 'Control Variance Detected'}
            </span>
          )
        }
        actions={
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="input input-bordered input-sm"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
            <button type="button" onClick={load} className="btn btn-sm btn-outline gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {/* Quick Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          to="/sales"
          className="btn btn-primary btn-sm h-11 justify-between px-4 shadow-sm"
        >
          <span className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" /> New Sales Invoice
          </span>
          <ArrowUpRight className="w-4 h-4 opacity-75" />
        </Link>
        <Link
          to="/purchasing"
          className="btn btn-outline btn-sm h-11 justify-between px-4 bg-base-100"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-primary" /> Receive Stock
          </span>
          <ArrowUpRight className="w-4 h-4 opacity-50" />
        </Link>
        <Link
          to="/payments"
          className="btn btn-outline btn-sm h-11 justify-between px-4 bg-base-100"
        >
          <span className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-secondary" /> Record Payment
          </span>
          <ArrowUpRight className="w-4 h-4 opacity-50" />
        </Link>
        <Link
          to="/reports"
          className="btn btn-outline btn-sm h-11 justify-between px-4 bg-base-100"
        >
          <span className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-accent" /> Financial Reports
          </span>
          <ArrowUpRight className="w-4 h-4 opacity-50" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Inventory Net Value"
          value={formatMoney(invNetMinor, currency, places)}
          subtitle={`Gross valuation: ${formatMoney(invGrossMinor, currency, places)}`}
          icon={<Boxes className="w-5 h-5" />}
          tone="primary"
          onClick={() => navigate('/inventory/balances')}
        />
        <StatCard
          title="YTD Net Profit"
          value={formatMoney(profitMinor, currency, places)}
          subtitle={`Rev ${formatMoney(revenueMinor, currency, places)} · Exp ${formatMoney(expensesMinor, currency, places)}`}
          icon={<TrendingUp className="w-5 h-5" />}
          tone={profitMinor >= 0 ? 'success' : 'error'}
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Open Receivables (AR)"
          value={formatMoney(arOpenMinor, currency, places)}
          subtitle={`${(arAging?.rows || []).length} open customer invoices`}
          icon={<Wallet className="w-5 h-5" />}
          tone="info"
          onClick={() => navigate('/payments')}
        />
        <StatCard
          title="Open Payables (AP)"
          value={formatMoney(apOpenMinor, currency, places)}
          subtitle={`${(apAging?.rows || []).length} open supplier bills`}
          icon={<CreditCard className="w-5 h-5" />}
          tone="warning"
          onClick={() => navigate('/payments')}
        />
      </div>

      {/* Interactive Analytics + Queues */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Pending Workflow Queue */}
        <div className="xl:col-span-7 card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-bold text-base font-display flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-primary" />
                  Recent &amp; Pending Documents
                </h2>
                <p className="text-xs text-base-content/60">
                  {pendingDocs.length} awaiting workflow action (Submit / Approve / Post)
                </p>
              </div>
              <Link to="/documents" className="btn btn-ghost btn-xs text-primary">
                View all
              </Link>
            </div>

            {recentDocs.length === 0 ? (
              <div className="py-10 text-center text-sm text-base-content/60">
                No documents recorded yet. Create a goods receipt or sales invoice to start.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-[11px] uppercase text-base-content/55">
                      <th>Document</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th className="text-right">Gross Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {recentDocs.map((doc) => (
                      <tr key={doc.id} className="hover">
                        <td>
                          <div className="font-semibold text-xs">{humanizeKind(doc.kind)}</div>
                          <div className="text-[11px] font-mono text-base-content/60">
                            {doc.number || doc.reference || doc.id.slice(0, 8)} · v{doc.version}
                          </div>
                        </td>
                        <td className="font-mono text-xs">{doc.business_date}</td>
                        <td>
                          <StatusBadge status={doc.status} size="xs" />
                        </td>
                        <td className="text-right font-mono text-xs font-semibold tabular-nums">
                          {formatMoney(doc.gross_minor, doc.currency, doc.currency_places)}
                        </td>
                        <td className="text-right">
                          <Link
                            to={`/documents?doc=${doc.id}`}
                            className="btn btn-ghost btn-xs"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: AR Aging & Control Reconciliation */}
        <div className="xl:col-span-5 space-y-6">
          {/* AR Aging Breakdown */}
          <div className="card bg-base-100 border border-base-content/10 shadow-sm">
            <div className="card-body p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base font-display">Receivables Aging Mix</h2>
                <span className="text-xs font-mono text-base-content/60">
                  {formatMoney(arOpenMinor, currency, places)}
                </span>
              </div>
              <div className="space-y-2.5">
                {arBuckets.map((b) => {
                  const pct = Math.round((b.total / maxArBucket) * 100);
                  return (
                    <div key={b.bucket} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-base-content/75">{b.bucket} days</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(b.total, currency, places)}
                        </span>
                      </div>
                      <progress
                        className={`progress w-full h-2 ${
                          b.bucket === '90+'
                            ? 'progress-error'
                            : b.bucket === '61-90'
                              ? 'progress-warning'
                              : 'progress-primary'
                        }`}
                        value={pct}
                        max={100}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Low Stock & Control Checks */}
          <div className="card bg-base-100 border border-base-content/10 shadow-sm">
            <div className="card-body p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base font-display flex items-center gap-2">
                  <Package className="w-4 h-4 text-warning" />
                  Low Stock Watchlist
                </h2>
                <Link to="/inventory/balances" className="btn btn-ghost btn-xs text-primary">
                  Stock Grid
                </Link>
              </div>
              {lowStock.length === 0 ? (
                <div className="text-xs text-base-content/60 py-3">
                  All stocked items are above their configured reorder thresholds.
                </div>
              ) : (
                <div className="space-y-2">
                  {lowStock.slice(0, 5).map((item) => (
                    <div
                      key={item.bucket_id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-base-200/60 text-xs"
                    >
                      <div>
                        <div className="font-mono font-bold">{item.sku}</div>
                        <div className="text-[11px] text-base-content/60">
                          {item.warehouse} · Lot {item.lot}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-warning">{item.available} avail</div>
                        <div className="text-[11px] text-base-content/60">{item.reserved} reserved</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
