import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Shield, UserPlus, Warehouse as WarehouseIcon } from 'lucide-react';
import { orgsApi } from '../api/endpoints';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Membership, Role, Warehouse } from '../types/api';

const KNOWN_PERMISSIONS = [
  'organization.read',
  'organization.manage',
  'catalog.read',
  'catalog.write',
  'party.read',
  'party.write',
  'documents.read',
  'documents.write',
  'documents.approve',
  'documents.post',
  'accounting.read',
  'accounting.write',
  'accounting.close',
  'tax.read',
  'tax.configure',
  'tax.approve',
  'inventory.read',
  'inventory.write',
  'warehouse.all',
  'sales.write',
  'purchasing.write',
  'payments.write',
  'reports.read',
  'audit.read',
  'attachments.write',
];

export const OrganizationPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [roles, setRoles] = useState<Role[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  const [whModal, setWhModal] = useState(false);
  const [branchModal, setBranchModal] = useState(false);
  const [userModal, setUserModal] = useState(false);
  const [roleModal, setRoleModal] = useState(false);
  const [memberModal, setMemberModal] = useState(false);

  const [whForm, setWhForm] = useState({ code: '', name: '' });
  const [brForm, setBrForm] = useState({ code: '', name: '' });
  const [userForm, setUserForm] = useState({ username: '', password: '', email: '' });
  const [createdUserId, setCreatedUserId] = useState('');

  const [roleName, setRoleName] = useState('');
  const [rolePerms, setRolePerms] = useState<string[]>(['organization.read', 'catalog.read']);

  const [memForm, setMemForm] = useState({
    user_id: '',
    role_id: '',
    warehouse_ids: [] as string[],
    active: true,
  });

  // Policies
  const [policyAction, setPolicyAction] = useState<'document' | 'tax'>('document');
  const [allowSelf, setAllowSelf] = useState(false);
  const [policyReason, setPolicyReason] = useState('Governance policy update');

  const [varianceApproved, setVarianceApproved] = useState(false);
  const [allowImpairmentRev, setAllowImpairmentRev] = useState(false);
  const [costingReason, setCostingReason] = useState('Costing convention approved');

  const load = useCallback(async () => {
    if (!activeOrg) return;
    const [rRes, mRes, wRes] = await Promise.allSettled([
      orgsApi.roles(activeOrg.id),
      orgsApi.memberships(activeOrg.id),
      orgsApi.warehouses(activeOrg.id),
    ]);
    if (rRes.status === 'fulfilled') setRoles(rRes.value.items);
    if (mRes.status === 'fulfilled') setMemberships(mRes.value.items);
    if (wRes.status === 'fulfilled') setWarehouses(wRes.value.items);
  }, [activeOrg]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.createWarehouse(activeOrg.id, whForm);
      pushToast({ level: 'success', title: `Warehouse ${res.code} created` });
      setWhModal(false);
      setWhForm({ code: '', name: '' });
      load();
    } catch (err) {
      pushError(err, 'Failed to create warehouse');
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.createBranch(activeOrg.id, brForm);
      pushToast({ level: 'success', title: `Branch ${res.code} created` });
      setBranchModal(false);
      setBrForm({ code: '', name: '' });
    } catch (err) {
      pushError(err, 'Failed to create branch');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.createUser(activeOrg.id, userForm);
      setCreatedUserId(res.id);
      setMemForm((m) => ({ ...m, user_id: res.id }));
      pushToast({
        level: 'success',
        title: `User "${res.username}" created`,
        detail: `ID: ${res.id}. Assign membership role now.`,
      });
      setUserModal(false);
      setUserForm({ username: '', password: '', email: '' });
      setMemberModal(true);
    } catch (err) {
      pushError(err, 'Failed to create user');
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.createRole(activeOrg.id, {
        name: roleName,
        permissions: rolePerms,
      });
      pushToast({ level: 'success', title: `Role "${res.name}" created` });
      setRoleModal(false);
      setRoleName('');
      load();
    } catch (err) {
      pushError(err, 'Failed to create role');
    }
  };

  const handleSetMembership = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await orgsApi.setMembership(activeOrg.id, memForm);
      pushToast({ level: 'success', title: 'Membership updated' });
      setMemberModal(false);
      load();
    } catch (err) {
      pushError(err, 'Failed to update membership');
    }
  };

  const handleUpdateApprovalPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.updateApprovalPolicy(activeOrg.id, policyAction, {
        allow_self_approval: allowSelf,
        reason: policyReason,
      });
      pushToast({
        level: 'success',
        title: `Approval policy (${policyAction}) updated to v${res.version}`,
      });
    } catch (err) {
      pushError(err, 'Approval policy update failed');
    }
  };

  const handleUpdateCostingPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orgsApi.updateCostingPolicy(activeOrg.id, {
        variance_approved: varianceApproved,
        allow_impairment_reversal: allowImpairmentRev,
        reason: costingReason,
      });
      pushToast({ level: 'success', title: `Costing policy updated to v${res.version}` });
    } catch (err) {
      pushError(err, 'Costing policy update failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization, Warehouses & Access Control"
        subtitle={`${activeOrg.name} · ${activeOrg.jurisdiction} / ${activeOrg.currency} · Tax Reg: ${activeOrg.tax_registration || 'Unset'}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setBranchModal(true)}>
              + Branch
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setWhModal(true)}>
              <WarehouseIcon className="w-4 h-4" /> + Warehouse
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setRoleModal(true)}>
              <Shield className="w-4 h-4" /> + Role
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setMemberModal(true)}>
              Assign Membership
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setUserModal(true)}>
              <UserPlus className="w-4 h-4" /> New User
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Warehouses */}
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display flex items-center gap-2">
              <WarehouseIcon className="w-4 h-4 text-primary" /> Warehouses ({warehouses.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="table table-xs">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map((w) => (
                    <tr key={w.id}>
                      <td className="font-mono font-bold">{w.code}</td>
                      <td>{w.name}</td>
                      <td>
                        <span className={`badge badge-xs ${w.active ? 'badge-success' : 'badge-ghost'}`}>
                          {w.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Memberships */}
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" /> Organization Members ({memberships.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="table table-xs">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {memberships.map((m) => (
                    <tr key={m.id}>
                      <td className="font-mono font-semibold">{m.username}</td>
                      <td>
                        <span className="badge badge-outline badge-xs">{m.role}</span>
                      </td>
                      <td>
                        <span className={`badge badge-xs ${m.active ? 'badge-success' : 'badge-error'}`}>
                          {m.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Roles & Permissions */}
      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-3">
          <h2 className="font-bold text-base font-display">Roles &amp; Permission Scopes</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {roles.map((r) => (
              <div key={r.id} className="p-3.5 rounded-xl bg-base-200/60 border border-base-content/10 space-y-2">
                <div className="font-bold text-sm">{r.name}</div>
                <div className="flex flex-wrap gap-1">
                  {r.permissions.map((p) => (
                    <span key={p} className="badge badge-ghost badge-xs font-mono">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Governance Policies */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <form
          onSubmit={handleUpdateApprovalPolicy}
          className="card bg-base-100 border border-base-content/10 shadow-sm"
        >
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display">Approval Policy</h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="select select-bordered select-sm"
                value={policyAction}
                onChange={(e) => setPolicyAction(e.target.value as 'document' | 'tax')}
              >
                <option value="document">Document Approval Policy</option>
                <option value="tax">Tax Rule Approval Policy</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={allowSelf}
                  onChange={(e) => setAllowSelf(e.target.checked)}
                />
                Allow self-approval
              </label>
            </div>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Policy change reason"
              value={policyReason}
              onChange={(e) => setPolicyReason(e.target.value)}
            />
            <div className="flex justify-end">
              <button type="submit" className="btn btn-outline btn-sm">
                Update Approval Policy
              </button>
            </div>
          </div>
        </form>

        <form
          onSubmit={handleUpdateCostingPolicy}
          className="card bg-base-100 border border-base-content/10 shadow-sm"
        >
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display">Costing &amp; Impairment Policy</h2>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={varianceApproved}
                  onChange={(e) => setVarianceApproved(e.target.checked)}
                />
                Approve acquisition cost variances
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={allowImpairmentRev}
                  onChange={(e) => setAllowImpairmentRev(e.target.checked)}
                />
                Allow impairment reversals
              </label>
            </div>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Costing policy reason"
              value={costingReason}
              onChange={(e) => setCostingReason(e.target.value)}
            />
            <div className="flex justify-end">
              <button type="submit" className="btn btn-outline btn-sm">
                Update Costing Policy
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modals */}
      <Modal open={whModal} onClose={() => setWhModal(false)} title="Create Warehouse">
        <form onSubmit={handleCreateWarehouse} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              className="input input-bordered input-sm font-mono uppercase"
              placeholder="Code (e.g. MAIN)"
              value={whForm.code}
              onChange={(e) => setWhForm({ ...whForm, code: e.target.value })}
            />
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Name (e.g. Lagos Main Depot)"
              value={whForm.name}
              onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWhModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Warehouse
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Create Branch">
        <form onSubmit={handleCreateBranch} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              className="input input-bordered input-sm font-mono uppercase"
              placeholder="Code (e.g. LOS)"
              value={brForm.code}
              onChange={(e) => setBrForm({ ...brForm, code: e.target.value })}
            />
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Branch Name"
              value={brForm.name}
              onChange={(e) => setBrForm({ ...brForm, name: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBranchModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Branch
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title="Create Operator User"
        subtitle="Password must be at least 12 characters."
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <input
            type="text"
            required
            className="input input-bordered input-sm w-full"
            placeholder="Username"
            value={userForm.username}
            onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
          />
          <input
            type="email"
            className="input input-bordered input-sm w-full"
            placeholder="Email (optional)"
            value={userForm.email}
            onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
          />
          <input
            type="password"
            required
            minLength={12}
            className="input input-bordered input-sm w-full"
            placeholder="Password (min 12 chars)"
            value={userForm.password}
            onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUserModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create User
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={roleModal} onClose={() => setRoleModal(false)} title="Create Custom Role">
        <form onSubmit={handleCreateRole} className="space-y-4">
          <input
            type="text"
            required
            className="input input-bordered input-sm w-full"
            placeholder="Role Name"
            value={roleName}
            onChange={(e) => setRoleName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto p-2 rounded-xl bg-base-200/60">
            {KNOWN_PERMISSIONS.map((perm) => (
              <label key={perm} className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={rolePerms.includes(perm)}
                  onChange={(e) =>
                    setRolePerms(
                      e.target.checked
                        ? [...rolePerms, perm]
                        : rolePerms.filter((p) => p !== perm)
                    )
                  }
                />
                {perm}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoleModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Role
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={memberModal} onClose={() => setMemberModal(false)} title="Assign / Update Membership">
        <form onSubmit={handleSetMembership} className="space-y-3">
          {createdUserId && (
            <div className="alert alert-info text-xs">Last created user UUID: {createdUserId}</div>
          )}
          <input
            type="text"
            required
            className="input input-bordered input-sm w-full font-mono"
            placeholder="User UUID"
            value={memForm.user_id}
            onChange={(e) => setMemForm({ ...memForm, user_id: e.target.value })}
          />
          <select
            required
            className="select select-bordered select-sm w-full"
            value={memForm.role_id}
            onChange={(e) => setMemForm({ ...memForm, role_id: e.target.value })}
          >
            <option value="">Select role...</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <div className="space-y-1">
            <span className="text-xs font-semibold">Warehouse Scope (for non-warehouse.all roles)</span>
            <div className="flex flex-wrap gap-2">
              {warehouses.map((w) => (
                <label key={w.id} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-xs"
                    checked={memForm.warehouse_ids.includes(w.id)}
                    onChange={(e) =>
                      setMemForm({
                        ...memForm,
                        warehouse_ids: e.target.checked
                          ? [...memForm.warehouse_ids, w.id]
                          : memForm.warehouse_ids.filter((id) => id !== w.id),
                      })
                    }
                  />
                  {w.code}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-xs checkbox-primary"
              checked={memForm.active}
              onChange={(e) => setMemForm({ ...memForm, active: e.target.checked })}
            />
            Membership active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMemberModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus className="w-4 h-4" /> Save Membership
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
