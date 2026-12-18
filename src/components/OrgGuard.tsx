import React, { useState } from 'react';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import { orgsApi } from '../api/endpoints';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { Modal } from './Modal';
import { todayISO } from '../utils/format';

export const CreateOrgModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { refreshOrgs, selectOrg } = useApp();
  const { pushToast, pushError } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const yearStart = `${todayISO().slice(0, 4)}-01-01`;
  const [form, setForm] = useState({
    name: '',
    currency: 'NGN',
    currency_places: 2,
    jurisdiction: 'NG',
    timezone: 'Africa/Lagos',
    fiscal_year_start: yearStart,
    tax_registration: '',
    address: '',
    allow_self_approval: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await orgsApi.create(form);
      await refreshOrgs();
      selectOrg(created.id);
      pushToast({
        level: 'success',
        title: `Organization "${created.name}" created`,
        detail: 'Default chart of accounts, roles, policies, and fiscal periods initialized.',
      });
      onClose();
    } catch (err) {
      pushError(err, 'Failed to create organization');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Organization"
      subtitle="Initializes chart of accounts, fiscal periods, approval policies, and default roles."
    >
      <form id="create-org-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="form-control">
          <label className="label">
            <span className="label-text font-medium">Legal Entity Name *</span>
          </label>
          <input
            type="text"
            required
            className="input input-bordered w-full"
            placeholder="e.g. Versity Trading Ltd"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">Jurisdiction</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered w-full"
              value={form.jurisdiction}
              onChange={(e) => setForm({ ...form, jurisdiction: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">Currency (ISO)</span>
            </label>
            <input
              type="text"
              required
              maxLength={3}
              className="input input-bordered w-full font-mono"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">Decimal Places</span>
            </label>
            <input
              type="number"
              min={0}
              max={4}
              required
              className="input input-bordered w-full"
              value={form.currency_places}
              onChange={(e) => setForm({ ...form, currency_places: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">Timezone</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered w-full"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            />
          </div>
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">Fiscal Year Start *</span>
            </label>
            <input
              type="date"
              required
              className="input input-bordered w-full"
              value={form.fiscal_year_start}
              onChange={(e) => setForm({ ...form, fiscal_year_start: e.target.value })}
            />
          </div>
        </div>

        <div className="form-control">
          <label className="label">
            <span className="label-text font-medium">Tax Registration / VAT TIN</span>
          </label>
          <input
            type="text"
            className="input input-bordered w-full font-mono"
            placeholder="Optional until input VAT recovery is enabled"
            value={form.tax_registration}
            onChange={(e) => setForm({ ...form, tax_registration: e.target.value })}
          />
        </div>

        <div className="form-control">
          <label className="label">
            <span className="label-text font-medium">Registered Address</span>
          </label>
          <textarea
            rows={2}
            className="textarea textarea-bordered w-full"
            placeholder="Business street address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-base-200/70 border border-base-content/10 cursor-pointer">
          <input
            type="checkbox"
            className="checkbox checkbox-primary mt-0.5"
            checked={form.allow_self_approval}
            onChange={(e) => setForm({ ...form, allow_self_approval: e.target.checked })}
          />
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-warning" />
              Allow self-approval (Pilot / Demo only)
            </div>
            <div className="text-base-content/65">
              Leave unchecked for strict segregation of duties where another user must approve documents and tax rules.
            </div>
          </div>
        </label>
      </form>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          type="submit"
          form="create-org-form"
          className="btn btn-primary"
          disabled={submitting}
        >
          {submitting && <span className="loading loading-spinner loading-xs" />}
          <Plus className="w-4 h-4" />
          Initialize Organization
        </button>
      </div>
    </Modal>
  );
};

export const NoOrgScreen: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="card bg-base-100 border border-base-content/10 shadow-xl max-w-lg w-full">
        <div className="card-body items-center text-center p-8 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Building2 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold font-display">No Organization Workspace</h2>
          <p className="text-sm text-base-content/65">
            Create your first Nigeria/NGN organization to initialize your double-entry ledger, fiscal calendar, roles, and warehouses.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-2"
            onClick={() => setOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Create Organization
          </button>
        </div>
      </div>
      <CreateOrgModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
};
