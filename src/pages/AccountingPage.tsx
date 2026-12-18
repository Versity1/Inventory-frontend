import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FilePlus2, Landmark, Plus, Trash2 } from 'lucide-react';
import { accountingApi, orgsApi } from '../api/endpoints';
import { DocumentDetailModal } from '../components/DocumentDetailModal';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Account, AccountKind, JournalEntry, Party } from '../types/api';
import { formatMoney, parseMajorToMinor, todayISO } from '../utils/format';

export const AccountingPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [tab, setTab] = useState<'accounts' | 'journals'>('accounts');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [totalJournals, setTotalJournals] = useState(0);
  const [parties, setParties] = useState<Party[]>([]);

  const [accModal, setAccModal] = useState(false);
  const [journalModal, setJournalModal] = useState<'manual' | 'opening' | null>(null);
  const [openItemModal, setOpenItemModal] = useState(false);
  const [inspectDocId, setInspectDocId] = useState<string | null>(null);

  // Account Form
  const [accForm, setAccForm] = useState({
    code: '',
    name: '',
    kind: 'EXPENSE' as AccountKind,
    is_bank: false,
  });

  // Journal Form
  const [jDate, setJDate] = useState(todayISO());
  const [jReason, setJReason] = useState('');
  const [jLines, setJLines] = useState<{ account_id: string; debit: string; credit: string; party_id: string }[]>([
    { account_id: '', debit: '0', credit: '0', party_id: '' },
    { account_id: '', debit: '0', credit: '0', party_id: '' },
  ]);

  // Opening Item Form
  const [oiForm, setOiForm] = useState({
    kind: 'OPENING_AR' as 'OPENING_AR' | 'OPENING_AP',
    party_id: '',
    business_date: todayISO(),
    due_date: todayISO(),
    amount_major: '',
    reference: '',
    reason: 'Opening cutover balance',
  });

  const load = useCallback(async () => {
    if (!activeOrg) return;
    try {
      const [aRes, jRes, pRes] = await Promise.all([
        accountingApi.accounts(activeOrg.id),
        accountingApi.journals(activeOrg.id, 50, 0),
        orgsApi.parties(activeOrg.id, 100, 0),
      ]);
      setAccounts(aRes.items);
      setJournals(jRes.items);
      setTotalJournals(jRes.total);
      setParties(pRes.items);
    } catch (err) {
      pushError(err, 'Failed to load accounting data');
    }
  }, [activeOrg, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await accountingApi.createAccount(activeOrg.id, {
        ...accForm,
        code: accForm.code.toUpperCase(),
      });
      pushToast({ level: 'success', title: `Account ${created.code} created` });
      setAccModal(false);
      setAccForm({ code: '', name: '', kind: 'EXPENSE', is_bank: false });
      load();
    } catch (err) {
      pushError(err, 'Failed to create account');
    }
  };

  const totalDebit = jLines.reduce(
    (s, l) => s + parseMajorToMinor(l.debit, activeOrg.currency_places),
    0
  );
  const totalCredit = jLines.reduce(
    (s, l) => s + parseMajorToMinor(l.credit, activeOrg.currency_places),
    0
  );

  const handleCreateJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      business_date: jDate,
      reason: jReason,
      lines: jLines.map((l) => ({
        account_id: l.account_id,
        debit_minor: parseMajorToMinor(l.debit, activeOrg.currency_places),
        credit_minor: parseMajorToMinor(l.credit, activeOrg.currency_places),
        party_id: l.party_id || null,
      })),
    };
    try {
      const created =
        journalModal === 'opening'
          ? await accountingApi.createOpeningJournal(activeOrg.id, payload)
          : await accountingApi.createJournalDraft(activeOrg.id, payload);
      pushToast({ level: 'success', title: 'Journal draft prepared' });
      setJournalModal(null);
      setInspectDocId(created.id);
    } catch (err) {
      pushError(err, 'Failed to prepare journal');
    }
  };

  const handleCreateOpeningItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await accountingApi.createOpeningItem(activeOrg.id, {
        kind: oiForm.kind,
        party_id: oiForm.party_id,
        business_date: oiForm.business_date,
        due_date: oiForm.due_date,
        amount_minor: parseMajorToMinor(oiForm.amount_major, activeOrg.currency_places),
        reference: oiForm.reference,
        reason: oiForm.reason,
      });
      pushToast({ level: 'success', title: 'Opening AR/AP item prepared' });
      setOpenItemModal(false);
      setInspectDocId(created.id);
    } catch (err) {
      pushError(err, 'Failed to prepare opening item');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chart of Accounts & Journals"
        subtitle="Manage double-entry accounts, inspect posted journal entries, and prepare manual or opening journals."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpenItemModal(true)}>
              Opening AR/AP
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setJournalModal('opening')}>
              Opening Journal
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setJournalModal('manual')}>
              <FilePlus2 className="w-4 h-4" /> Manual Journal
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setAccModal(true)}>
              <Plus className="w-4 h-4" /> New Account
            </button>
          </div>
        }
      />

      <div className="tabs tabs-boxed bg-base-100 border border-base-content/10 p-1 w-fit">
        <button
          type="button"
          className={`tab gap-1.5 ${tab === 'accounts' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('accounts')}
        >
          <Landmark className="w-4 h-4" /> Chart of Accounts ({accounts.length})
        </button>
        <button
          type="button"
          className={`tab gap-1.5 ${tab === 'journals' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('journals')}
        >
          <BookOpen className="w-4 h-4" /> Posted Journals ({totalJournals})
        </button>
      </div>

      {tab === 'accounts' && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Code</th>
                    <th>Name</th>
                    <th>Kind</th>
                    <th>Attributes</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <tr key={a.id} className="hover">
                      <td className="font-mono font-bold text-xs">{a.code}</td>
                      <td className="text-sm font-medium">{a.name}</td>
                      <td>
                        <span className="badge badge-outline badge-xs font-mono">{a.kind}</span>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          {a.control && <span className="badge badge-warning badge-xs">CONTROL</span>}
                          {a.is_bank && <span className="badge badge-info badge-xs">BANK / CASH</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-xs ${a.active ? 'badge-success' : 'badge-ghost'}`}>
                          {a.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'journals' && (
        <div className="space-y-3">
          {journals.map((j) => (
            <div key={j.id} className="card bg-base-100 border border-base-content/10 shadow-sm">
              <div className="card-body p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs">{j.business_date}</span>
                    <span className="badge badge-ghost badge-xs font-mono">{j.event_key}</span>
                    {j.closing && <span className="badge badge-warning badge-xs">CLOSING</span>}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs font-mono"
                    onClick={() => setInspectDocId(j.source_id)}
                  >
                    Source Doc {j.source_id.slice(0, 8)}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="table table-xs">
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th className="text-right">Debit</th>
                        <th className="text-right">Credit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {j.lines.map((l, idx) => {
                        const acc = accountMap.get(l.account_id);
                        return (
                          <tr key={idx}>
                            <td className="font-mono text-xs">
                              {acc ? `${acc.code} — ${acc.name}` : l.account_id.slice(0, 8)}
                            </td>
                            <td className="text-right font-mono text-xs tabular-nums">
                              {l.debit_minor
                                ? formatMoney(l.debit_minor, activeOrg.currency, activeOrg.currency_places)
                                : '—'}
                            </td>
                            <td className="text-right font-mono text-xs tabular-nums">
                              {l.credit_minor
                                ? formatMoney(l.credit_minor, activeOrg.currency, activeOrg.currency_places)
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Account Modal */}
      <Modal open={accModal} onClose={() => setAccModal(false)} title="Create Ledger Account">
        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Code *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono uppercase"
                placeholder="BANK_GTB"
                value={accForm.code}
                onChange={(e) => setAccForm({ ...accForm, code: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Kind *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={accForm.kind}
                onChange={(e) => setAccForm({ ...accForm, kind: e.target.value as AccountKind })}
              >
                <option value="ASSET">ASSET</option>
                <option value="LIABILITY">LIABILITY</option>
                <option value="EQUITY">EQUITY</option>
                <option value="REVENUE">REVENUE</option>
                <option value="EXPENSE">EXPENSE</option>
              </select>
            </div>
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Account Name *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="GTBank Operating Account"
              value={accForm.name}
              onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
            />
          </div>
          {accForm.kind === 'ASSET' && (
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-xs checkbox-primary"
                checked={accForm.is_bank}
                onChange={(e) => setAccForm({ ...accForm, is_bank: e.target.checked })}
              />
              Mark as Bank / Cash Account (eligible for payments &amp; bank reconciliation)
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAccModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual / Opening Journal Modal */}
      <Modal
        open={Boolean(journalModal)}
        onClose={() => setJournalModal(null)}
        title={journalModal === 'opening' ? 'Prepare Opening Journal' : 'Prepare Manual Journal Draft'}
        subtitle="Debits must equal Credits across non-control GL accounts."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateJournal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Business Date *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={jDate}
                onChange={(e) => setJDate(e.target.value)}
              />
            </div>
            <div className="form-control sm:col-span-2">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Reason *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm"
                placeholder="Accrual / adjustment narrative"
                value={jReason}
                onChange={(e) => setJReason(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-base-content/65">Journal Lines</span>
              <button
                type="button"
                className="btn btn-xs btn-outline"
                onClick={() =>
                  setJLines([...jLines, { account_id: '', debit: '0', credit: '0', party_id: '' }])
                }
              >
                + Add Line
              </button>
            </div>
            {jLines.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  required
                  className="select select-bordered select-xs col-span-5"
                  value={row.account_id}
                  onChange={(e) => {
                    const next = [...jLines];
                    next[idx].account_id = e.target.value;
                    setJLines(next);
                  }}
                >
                  <option value="">Select account...</option>
                  {accounts
                    .filter((a) => a.active && (journalModal === 'opening' || !a.control))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  className="input input-bordered input-xs col-span-3 font-mono text-right"
                  placeholder="Debit"
                  value={row.debit}
                  onChange={(e) => {
                    const next = [...jLines];
                    next[idx].debit = e.target.value;
                    setJLines(next);
                  }}
                />
                <input
                  type="text"
                  className="input input-bordered input-xs col-span-3 font-mono text-right"
                  placeholder="Credit"
                  value={row.credit}
                  onChange={(e) => {
                    const next = [...jLines];
                    next[idx].credit = e.target.value;
                    setJLines(next);
                  }}
                />
                <button
                  type="button"
                  disabled={jLines.length <= 2}
                  className="btn btn-ghost btn-xs col-span-1 text-error"
                  onClick={() => setJLines(jLines.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-base-200/70 text-xs font-mono">
            <span>
              Dr: {formatMoney(totalDebit, activeOrg.currency, activeOrg.currency_places)} · Cr:{' '}
              {formatMoney(totalCredit, activeOrg.currency, activeOrg.currency_places)}
            </span>
            <span
              className={`badge badge-xs font-bold ${
                totalDebit > 0 && totalDebit === totalCredit ? 'badge-success' : 'badge-error'
              }`}
            >
              {totalDebit > 0 && totalDebit === totalCredit ? 'BALANCED' : 'UNBALANCED'}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setJournalModal(null)}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={totalDebit === 0 || totalDebit !== totalCredit}
            >
              Prepare Journal Draft
            </button>
          </div>
        </form>
      </Modal>

      {/* Opening AR/AP Item Modal */}
      <Modal open={openItemModal} onClose={() => setOpenItemModal(false)} title="Prepare Opening AR / AP Item">
        <form onSubmit={handleCreateOpeningItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Kind *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={oiForm.kind}
                onChange={(e) =>
                  setOiForm({ ...oiForm, kind: e.target.value as 'OPENING_AR' | 'OPENING_AP' })
                }
              >
                <option value="OPENING_AR">OPENING_AR</option>
                <option value="OPENING_AP">OPENING_AP</option>
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Party *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={oiForm.party_id}
                onChange={(e) => setOiForm({ ...oiForm, party_id: e.target.value })}
              >
                <option value="">Select party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Cutover Date *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={oiForm.business_date}
                onChange={(e) => setOiForm({ ...oiForm, business_date: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Due Date *</span>
              </label>
              <input
                type="date"
                required
                className="input input-bordered input-sm"
                value={oiForm.due_date}
                onChange={(e) => setOiForm({ ...oiForm, due_date: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                value={oiForm.amount_major}
                onChange={(e) => setOiForm({ ...oiForm, amount_major: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Reference *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                value={oiForm.reference}
                onChange={(e) => setOiForm({ ...oiForm, reference: e.target.value })}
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
              value={oiForm.reason}
              onChange={(e) => setOiForm({ ...oiForm, reason: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenItemModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Prepare Opening Item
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
