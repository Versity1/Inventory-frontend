import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { orgsApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Party, PartyKind } from '../types/api';
import { formatMoney, parseMajorToMinor } from '../utils/format';

export const PartiesPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [parties, setParties] = useState<Party[]>([]);
  const [total, setTotal] = useState(0);
  const [filterKind, setFilterKind] = useState<'ALL' | PartyKind>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    kind: 'CUSTOMER' as PartyKind,
    email: '',
    address: '',
    tax_registration: '',
    payment_terms_days: 30,
    credit_limit_major: '0',
  });

  const load = useCallback(async () => {
    if (!activeOrg) return;
    try {
      const res = await orgsApi.parties(activeOrg.id, 100, 0);
      setParties(res.items);
      setTotal(res.total);
    } catch (err) {
      pushError(err, 'Failed to load trading parties');
    }
  }, [activeOrg, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const filtered = parties.filter((p) => {
    const matchKind = filterKind === 'ALL' || p.kind === filterKind;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
    return matchKind && matchSearch;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await orgsApi.createParty(activeOrg.id, {
        name: form.name,
        kind: form.kind,
        email: form.email,
        address: form.address,
        tax_registration: form.tax_registration,
        payment_terms_days: Number(form.payment_terms_days),
        credit_limit_minor: parseMajorToMinor(form.credit_limit_major, activeOrg.currency_places),
      });
      pushToast({ level: 'success', title: `Party "${created.name}" created` });
      setModalOpen(false);
      setForm({
        name: '',
        kind: 'CUSTOMER',
        email: '',
        address: '',
        tax_registration: '',
        payment_terms_days: 30,
        credit_limit_major: '0',
      });
      load();
    } catch (err) {
      pushError(err, 'Failed to create trading party');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trading Parties"
        subtitle="Manage customers, suppliers, payment terms, tax registrations, and credit limits."
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> New Party
          </button>
        }
      />

      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
            <div className="flex flex-wrap gap-2 items-center">
              <label className="input input-bordered input-sm flex items-center gap-2 w-64">
                <Search className="w-4 h-4 opacity-50" />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="join">
                {(['ALL', 'CUSTOMER', 'SUPPLIER', 'BOTH'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilterKind(k)}
                    className={`btn btn-sm join-item ${
                      filterKind === k ? 'btn-primary' : 'btn-ghost border border-base-content/10'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <span className="text-xs font-mono text-base-content/60">{total} total</span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="No matching parties"
              description="Add customers and suppliers to issue sales invoices, goods receipts, and payments."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
                  Create Party
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Name</th>
                    <th>Kind</th>
                    <th>Email</th>
                    <th className="text-right">Terms (Days)</th>
                    <th className="text-right">Credit Limit</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover">
                      <td className="font-semibold text-sm">{p.name}</td>
                      <td>
                        <span
                          className={`badge badge-xs font-semibold ${
                            p.kind === 'CUSTOMER'
                              ? 'badge-info'
                              : p.kind === 'SUPPLIER'
                                ? 'badge-secondary'
                                : 'badge-accent'
                          }`}
                        >
                          {p.kind}
                        </span>
                      </td>
                      <td className="text-xs text-base-content/70">{p.email || '—'}</td>
                      <td className="text-right font-mono text-xs">{p.payment_terms_days}d</td>
                      <td className="text-right font-mono text-xs font-semibold tabular-nums">
                        {p.credit_limit_minor
                          ? formatMoney(p.credit_limit_minor, activeOrg.currency, activeOrg.currency_places)
                          : 'Unlimited'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Trading Party">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="form-control sm:col-span-2">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Party Name *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm"
                placeholder="e.g. Lagos Distributors Ltd"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Kind *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as PartyKind })}
              >
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="SUPPLIER">SUPPLIER</option>
                <option value="BOTH">BOTH</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Email</span>
              </label>
              <input
                type="email"
                className="input input-bordered input-sm"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Tax Registration / TIN</span>
              </label>
              <input
                type="text"
                className="input input-bordered input-sm font-mono"
                placeholder="Required for recoverable supplier VAT"
                value={form.tax_registration}
                onChange={(e) => setForm({ ...form, tax_registration: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Payment Terms (Days)</span>
              </label>
              <input
                type="number"
                min={0}
                max={730}
                className="input input-bordered input-sm"
                value={form.payment_terms_days}
                onChange={(e) => setForm({ ...form, payment_terms_days: Number(e.target.value) })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  Credit Limit ({activeOrg.currency}, 0 = Unlimited)
                </span>
              </label>
              <input
                type="text"
                className="input input-bordered input-sm font-mono"
                value={form.credit_limit_major}
                onChange={(e) => setForm({ ...form, credit_limit_major: e.target.value })}
              />
            </div>
          </div>

          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Address</span>
            </label>
            <textarea
              rows={2}
              className="textarea textarea-bordered textarea-sm"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Party
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
