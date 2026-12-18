import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Plus, Receipt, ShieldCheck, Sparkles } from 'lucide-react';
import { reportsApi, taxApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { ReportEnvelope, TaxCode, TaxPeriod } from '../types/api';
import { formatMoney, todayISO } from '../utils/format';

export const TaxationPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [tab, setTab] = useState<'codes' | 'periods' | 'workpaper'>('codes');
  const [codes, setCodes] = useState<TaxCode[]>([]);
  const [periods, setPeriods] = useState<TaxPeriod[]>([]);
  const [register, setRegister] = useState<ReportEnvelope | null>(null);

  const [nigeriaModal, setNigeriaModal] = useState(false);
  const [nigeriaReason, setNigeriaReason] = useState('Review and prepare 2026 Nigeria VAT configuration');

  const [codeModal, setCodeModal] = useState(false);
  const [codeForm, setCodeForm] = useState({
    code: '',
    name: '',
    treatment: 'TAXABLE' as TaxCode['treatment'],
  });

  const [ruleCode, setRuleCode] = useState<TaxCode | null>(null);
  const [ruleForm, setRuleForm] = useState({
    effective_from: '2026-01-01',
    effective_to: '2026-12-31',
    authority_source: 'https://nass.gov.ng/documents/download/11249',
    recoverable_fraction: '0',
    component_name: 'VAT',
    rate: '0.075',
    compound: false,
  });

  const [approveRuleId, setApproveRuleId] = useState<string | null>(null);
  const [approveReason, setApproveReason] = useState('Reviewed statutory authority source and eligibility');

  const load = useCallback(async () => {
    if (!activeOrg) return;
    const asOf = todayISO();
    const startsOn = `${asOf.slice(0, 4)}-01-01`;
    const [cRes, pRes, rRes] = await Promise.allSettled([
      taxApi.codes(activeOrg.id),
      taxApi.periods(activeOrg.id),
      reportsApi.get(activeOrg.id, 'tax-register', asOf, startsOn),
    ]);
    if (cRes.status === 'fulfilled') setCodes(cRes.value.items);
    if (pRes.status === 'fulfilled') setPeriods(pRes.value.items);
    if (rRes.status === 'fulfilled') setRegister(rRes.value);
  }, [activeOrg]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const handlePrepareNigeria = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await taxApi.prepareNigeriaDefaults(activeOrg.id, nigeriaReason);
      pushToast({
        level: 'success',
        title: `Prepared ${res.rules.length} Nigeria 2026 draft tax rules`,
        detail: 'An authorized accountant must explicitly approve each rule.',
      });
      setNigeriaModal(false);
      load();
    } catch (err) {
      pushError(err, 'Failed to prepare Nigeria defaults');
    }
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await taxApi.createCode(activeOrg.id, codeForm);
      pushToast({ level: 'success', title: `Tax code ${created.code} created` });
      setCodeModal(false);
      setCodeForm({ code: '', name: '', treatment: 'TAXABLE' });
      load();
    } catch (err) {
      pushError(err, 'Failed to create tax code');
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleCode) return;
    try {
      await taxApi.createRule(activeOrg.id, ruleCode.id, {
        effective_from: ruleForm.effective_from,
        effective_to: ruleForm.effective_to || null,
        jurisdiction: activeOrg.jurisdiction,
        authority_source: ruleForm.authority_source,
        recoverable_fraction: ruleForm.recoverable_fraction,
        components: [
          {
            name: ruleForm.component_name,
            rate: ruleForm.rate,
            compound: ruleForm.compound,
          },
        ],
      });
      pushToast({ level: 'success', title: 'Draft tax rule version created' });
      setRuleCode(null);
      load();
    } catch (err) {
      pushError(err, 'Failed to create rule version');
    }
  };

  const handleApproveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveRuleId) return;
    try {
      await taxApi.approveRule(activeOrg.id, approveRuleId, approveReason);
      pushToast({ level: 'success', title: 'Tax rule approved and active' });
      setApproveRuleId(null);
      load();
    } catch (err) {
      pushError(err, 'Tax rule approval failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Taxation & Nigerian VAT"
        subtitle="Versioned effective-date tax rules, HTTPS statutory citations, explicit accountant approval, and VAT workpapers."
        actions={
          <div className="flex flex-wrap gap-2">
            {activeOrg.jurisdiction === 'NG' && (
              <button
                type="button"
                className="btn btn-sm btn-secondary gap-1.5"
                onClick={() => setNigeriaModal(true)}
              >
                <Sparkles className="w-4 h-4" /> Prepare 2026 NG Defaults
              </button>
            )}
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setCodeModal(true)}>
              <Plus className="w-4 h-4" /> New Tax Code
            </button>
          </div>
        }
      />

      <div className="tabs tabs-boxed bg-base-100 border border-base-content/10 p-1 w-fit">
        <button
          type="button"
          className={`tab ${tab === 'codes' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('codes')}
        >
          Tax Codes &amp; Rules ({codes.length})
        </button>
        <button
          type="button"
          className={`tab ${tab === 'periods' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('periods')}
        >
          Tax Periods ({periods.length})
        </button>
        <button
          type="button"
          className={`tab ${tab === 'workpaper' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('workpaper')}
        >
          VAT Return Workpaper
        </button>
      </div>

      {tab === 'codes' && (
        <div className="space-y-4">
          {codes.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6" />}
              title="No tax codes configured"
              description="Prepare the Nigeria 2026 VAT defaults or create custom tax codes with effective-date rules."
              action={
                activeOrg.jurisdiction === 'NG' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setNigeriaModal(true)}
                  >
                    Prepare 2026 Nigeria Defaults
                  </button>
                )
              }
            />
          ) : (
            codes.map((tc) => (
              <div key={tc.id} className="card bg-base-100 border border-base-content/10 shadow-sm">
                <div className="card-body p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm">{tc.code}</span>
                        <span className="badge badge-outline badge-xs font-mono">{tc.treatment}</span>
                      </div>
                      <div className="text-xs text-base-content/70 mt-0.5">{tc.name}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline"
                      onClick={() => {
                        setRuleCode(tc);
                        setRuleForm({
                          effective_from: '2026-01-01',
                          effective_to: '2026-12-31',
                          authority_source: 'https://nass.gov.ng/documents/download/11249',
                          recoverable_fraction: '0',
                          component_name: 'VAT',
                          rate: tc.treatment === 'TAXABLE' ? '0.075' : '0',
                          compound: false,
                        });
                      }}
                    >
                      + Add Rule Version
                    </button>
                  </div>

                  {tc.versions.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-base-content/10">
                      <table className="table table-xs">
                        <thead className="bg-base-200/60">
                          <tr>
                            <th>Effective Window</th>
                            <th>Components</th>
                            <th>Recoverable</th>
                            <th>Authority Source</th>
                            <th>Status</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {tc.versions.map((v) => (
                            <tr key={v.id}>
                              <td className="font-mono">
                                {v.effective_from} → {v.effective_to || 'Open'}
                              </td>
                              <td className="font-mono">
                                {v.components
                                  .map((c) => `${c.name}: ${(Number(c.rate) * 100).toFixed(2)}%`)
                                  .join(', ')}
                              </td>
                              <td className="font-mono">
                                {(Number(v.recoverable_fraction) * 100).toFixed(0)}%
                              </td>
                              <td>
                                <a
                                  href={v.authority_source}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="link link-primary inline-flex items-center gap-1 font-mono text-[11px]"
                                >
                                  Source <ExternalLink className="w-3 h-3" />
                                </a>
                              </td>
                              <td>
                                {v.approved ? (
                                  <span className="badge badge-success badge-xs gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> Approved
                                  </span>
                                ) : (
                                  <span className="badge badge-warning badge-xs">Pending Approval</span>
                                )}
                              </td>
                              <td className="text-right">
                                {!v.approved && (
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-info gap-1"
                                    onClick={() => setApproveRuleId(v.id)}
                                  >
                                    <ShieldCheck className="w-3 h-3" /> Approve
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
            ))
          )}
        </div>
      )}

      {tab === 'periods' && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Period Code</th>
                    <th>Starts On</th>
                    <th>Ends On</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.id}>
                      <td className="font-mono font-bold text-xs">{p.code}</td>
                      <td className="font-mono text-xs">{p.starts_on}</td>
                      <td className="font-mono text-xs">{p.ends_on}</td>
                      <td>
                        <StatusBadge status={p.status} size="xs" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'workpaper' && (
        <div className="space-y-4">
          {register ? (
            <>
              <div className="alert alert-info text-xs">
                <span>
                  Workpaper status: <strong>{String(register.filing_status)}</strong> · Date basis:{' '}
                  <code className="font-mono">{String(register.date_basis)}</code>. Software does not file statutory returns automatically.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="stat bg-base-100 border border-base-content/10 rounded-2xl p-4">
                  <div className="stat-title text-xs">Output VAT</div>
                  <div className="stat-value text-lg font-mono">
                    {formatMoney(Number(register.output_tax_minor || 0), activeOrg.currency, activeOrg.currency_places)}
                  </div>
                </div>
                <div className="stat bg-base-100 border border-base-content/10 rounded-2xl p-4">
                  <div className="stat-title text-xs">Total Input VAT</div>
                  <div className="stat-value text-lg font-mono">
                    {formatMoney(Number(register.input_tax_minor || 0), activeOrg.currency, activeOrg.currency_places)}
                  </div>
                </div>
                <div className="stat bg-base-100 border border-base-content/10 rounded-2xl p-4">
                  <div className="stat-title text-xs">Recoverable Input</div>
                  <div className="stat-value text-lg font-mono text-success">
                    {formatMoney(Number(register.recoverable_input_minor || 0), activeOrg.currency, activeOrg.currency_places)}
                  </div>
                </div>
                <div className="stat bg-base-100 border border-base-content/10 rounded-2xl p-4">
                  <div className="stat-title text-xs">Net VAT Payable</div>
                  <div className="stat-value text-lg font-mono text-primary">
                    {formatMoney(Number(register.net_tax_minor || 0), activeOrg.currency, activeOrg.currency_places)}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-base-content/60">
              VAT workpaper requires accounting and organization-wide warehouse permissions.
            </div>
          )}
        </div>
      )}

      {/* Nigeria Defaults Modal */}
      <Modal
        open={nigeriaModal}
        onClose={() => setNigeriaModal(false)}
        title="Prepare 2026 Nigeria VAT Defaults"
        subtitle="Creates unapproved draft rules bounded to 2026 citing the National Assembly certified Nigeria Tax Act."
      >
        <form onSubmit={handlePrepareNigeria} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Audit Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={nigeriaReason}
              onChange={(e) => setNigeriaReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNigeriaModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-secondary btn-sm">
              Prepare Draft Rules
            </button>
          </div>
        </form>
      </Modal>

      {/* New Tax Code Modal */}
      <Modal open={codeModal} onClose={() => setCodeModal(false)} title="Create Tax Code">
        <form onSubmit={handleCreateCode} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Code *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono uppercase"
                placeholder="NG_VAT_7_5"
                value={codeForm.code}
                onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Treatment *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={codeForm.treatment}
                onChange={(e) =>
                  setCodeForm({ ...codeForm, treatment: e.target.value as TaxCode['treatment'] })
                }
              >
                <option value="TAXABLE">TAXABLE</option>
                <option value="ZERO">ZERO</option>
                <option value="EXEMPT">EXEMPT</option>
                <option value="OUT_OF_SCOPE">OUT_OF_SCOPE</option>
              </select>
            </div>
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Description Name *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={codeForm.name}
              onChange={(e) => setCodeForm({ ...codeForm, name: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCodeModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Tax Code
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Rule Modal */}
      <Modal
        open={Boolean(ruleCode)}
        onClose={() => setRuleCode(null)}
        title={ruleCode ? `Add Rule Version · ${ruleCode.code}` : ''}
      >
        <form onSubmit={handleCreateRule} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Effective From *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={ruleForm.effective_from}
                onChange={(e) => setRuleForm({ ...ruleForm, effective_from: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Effective To</span>
              </label>
              <input
                type="date"
                className="input input-bordered input-sm"
                value={ruleForm.effective_to}
                onChange={(e) => setRuleForm({ ...ruleForm, effective_to: e.target.value })}
              />
            </div>
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">HTTPS Authority Source *</span>
            </label>
            <input
              type="url"
              required
              className="input input-bordered input-sm font-mono"
              value={ruleForm.authority_source}
              onChange={(e) => setRuleForm({ ...ruleForm, authority_source: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Component</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm"
                value={ruleForm.component_name}
                onChange={(e) => setRuleForm({ ...ruleForm, component_name: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Rate (0.075 = 7.5%)</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={ruleForm.rate}
                onChange={(e) => setRuleForm({ ...ruleForm, rate: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Recoverable (0-1)</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={ruleForm.recoverable_fraction}
                onChange={(e) => setRuleForm({ ...ruleForm, recoverable_fraction: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRuleCode(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Draft Rule
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve Rule Modal */}
      <Modal
        open={Boolean(approveRuleId)}
        onClose={() => setApproveRuleId(null)}
        title="Approve Tax Rule Version"
        subtitle="Requires tax.approve permission and organization tax registration if input recovery > 0."
      >
        <form onSubmit={handleApproveRule} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Approval Reason *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              value={approveReason}
              onChange={(e) => setApproveReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setApproveRuleId(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-info btn-sm">
              Approve Rule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
