import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Boxes, Clock, Lock, RefreshCw, Unlock } from 'lucide-react';
import { documentsApi, inventoryApi, reportsApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { DocumentRecord, StockBalanceRow } from '../types/api';
import { todayISO } from '../utils/format';

export const StockBalancesPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [view, setView] = useState<'all' | 'low-stock' | 'expiry'>('all');
  const [rows, setRows] = useState<StockBalanceRow[]>([]);
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [loading, setLoading] = useState(false);

  const [reserveRow, setReserveRow] = useState<StockBalanceRow | null>(null);
  const [salesOrders, setSalesOrders] = useState<DocumentRecord[]>([]);
  const [orderLineId, setOrderLineId] = useState('');
  const [reserveQty, setReserveQty] = useState('1');
  const [reserveExpiry, setReserveExpiry] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });

  const [releaseId, setReleaseId] = useState('');
  const [releaseModal, setReleaseModal] = useState(false);

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const res =
        view === 'all'
          ? await inventoryApi.balances(activeOrg.id)
          : await reportsApi.get(activeOrg.id, view, todayISO());
      setRows((res.rows || []) as unknown as StockBalanceRow[]);
    } catch (err) {
      pushError(err, 'Failed to load stock balances');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, view, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  const openReserve = async (row: StockBalanceRow) => {
    if (!activeOrg) return;
    setReserveRow(row);
    try {
      const res = await documentsApi.list(activeOrg.id, {
        kind: 'SALES_ORDER',
        status: 'POSTED',
        limit: 50,
      });
      setSalesOrders(res.items);
    } catch {
      setSalesOrders([]);
    }
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !reserveRow) return;
    try {
      const isoWithTz = new Date(reserveExpiry).toISOString();
      const created = await inventoryApi.reserve(activeOrg.id, {
        order_line_id: orderLineId.trim(),
        bucket_id: reserveRow.bucket_id,
        quantity: reserveQty,
        expires_at: isoWithTz,
      });
      pushToast({
        level: 'success',
        title: `Reserved ${created.quantity} units`,
        detail: `Reservation ID: ${created.id}`,
      });
      setReserveRow(null);
      load();
    } catch (err) {
      pushError(err, 'Failed to create reservation');
    }
  };

  const handleRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    try {
      await inventoryApi.releaseReservation(activeOrg.id, releaseId.trim());
      pushToast({ level: 'success', title: 'Reservation released' });
      setReleaseModal(false);
      setReleaseId('');
      load();
    } catch (err) {
      pushError(err, 'Failed to release reservation');
    }
  };

  if (!activeOrg) return null;

  const warehouses = Array.from(new Set(rows.map((r) => r.warehouse))).sort();
  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || r.sku.toLowerCase().includes(q) || r.lot.toLowerCase().includes(q);
    const matchWh = !warehouseFilter || r.warehouse === warehouseFilter;
    return matchSearch && matchWh;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Balances & Lots"
        subtitle="Current live stock buckets across warehouses, FEFO lots, expiry dates, and reservations."
        badge={<span className="badge badge-info badge-sm font-mono">Current Projection (historical: false)</span>}
        actions={
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setReleaseModal(true)}>
              <Unlock className="w-4 h-4" /> Release Reservation
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={load}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="tabs tabs-boxed bg-base-100 border border-base-content/10 p-1">
          <button
            type="button"
            className={`tab gap-1.5 ${view === 'all' ? 'tab-active font-semibold' : ''}`}
            onClick={() => setView('all')}
          >
            <Boxes className="w-3.5 h-3.5" /> All Stock
          </button>
          <button
            type="button"
            className={`tab gap-1.5 ${view === 'low-stock' ? 'tab-active font-semibold' : ''}`}
            onClick={() => setView('low-stock')}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-warning" /> Low Stock
          </button>
          <button
            type="button"
            className={`tab gap-1.5 ${view === 'expiry' ? 'tab-active font-semibold' : ''}`}
            onClick={() => setView('expiry')}
          >
            <Clock className="w-3.5 h-3.5 text-error" /> Expiring Lots
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            className="input input-bordered input-sm w-56"
            placeholder="Filter SKU or Lot..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select select-bordered select-sm"
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Boxes className="w-6 h-6" />}
              title="No stock buckets match"
              description="Post a Goods Receipt or Stock Opening to populate warehouse stock buckets."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>SKU</th>
                    <th>Warehouse</th>
                    <th>Lot</th>
                    <th>Expiry</th>
                    <th>Bucket Status</th>
                    <th className="text-right">On Hand</th>
                    <th className="text-right">Reserved</th>
                    <th className="text-right">Available</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.bucket_id} className="hover">
                      <td className="font-mono font-bold text-xs">{r.sku}</td>
                      <td className="font-mono text-xs">{r.warehouse}</td>
                      <td className="font-mono text-xs">{r.lot}</td>
                      <td className="font-mono text-xs">{r.expires_on || '—'}</td>
                      <td>
                        <span
                          className={`badge badge-xs font-semibold ${
                            r.status === 'SELLABLE'
                              ? 'badge-success'
                              : r.status === 'TRANSIT'
                                ? 'badge-info'
                                : 'badge-warning'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="text-right font-mono text-xs">{r.quantity}</td>
                      <td className="text-right font-mono text-xs">{r.reserved}</td>
                      <td className="text-right font-mono text-xs font-bold text-primary">
                        {r.available}
                      </td>
                      <td className="text-right">
                        {r.status === 'SELLABLE' && Number(r.available) > 0 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs gap-1"
                            onClick={() => openReserve(r)}
                          >
                            <Lock className="w-3 h-3" /> Reserve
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

      {/* Reserve Modal */}
      <Modal
        open={Boolean(reserveRow)}
        onClose={() => setReserveRow(null)}
        title={reserveRow ? `Reserve Stock · ${reserveRow.sku}` : 'Reserve Stock'}
        subtitle={
          reserveRow
            ? `Warehouse ${reserveRow.warehouse} · Lot ${reserveRow.lot} · Available: ${reserveRow.available}`
            : ''
        }
      >
        <form onSubmit={handleReserve} className="space-y-4">
          {salesOrders.length > 0 && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Pick Posted Sales Order Line</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={orderLineId}
                onChange={(e) => setOrderLineId(e.target.value)}
              >
                <option value="">Or paste Order Line UUID below...</option>
                {salesOrders.flatMap((so) =>
                  so.lines.map((line) => (
                    <option key={line.id} value={line.id}>
                      {so.number || so.id.slice(0, 8)} · {line.description} (Qty {line.quantity})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Sales Order Line UUID *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm font-mono"
              value={orderLineId}
              onChange={(e) => setOrderLineId(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Quantity *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={reserveQty}
                onChange={(e) => setReserveQty(e.target.value)}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Expires At *</span>
              </label>
              <input
                type="datetime-local"
                required
                className="input input-bordered input-sm"
                value={reserveExpiry}
                onChange={(e) => setReserveExpiry(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReserveRow(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Reservation
            </button>
          </div>
        </form>
      </Modal>

      {/* Release Modal */}
      <Modal
        open={releaseModal}
        onClose={() => setReleaseModal(false)}
        title="Release Stock Reservation"
      >
        <form onSubmit={handleRelease} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reservation UUID *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm font-mono"
              placeholder="Paste reservation ID"
              value={releaseId}
              onChange={(e) => setReleaseId(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReleaseModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Release Stock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
