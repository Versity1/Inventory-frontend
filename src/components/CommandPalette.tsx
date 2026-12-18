import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';

export interface PaletteRoute {
  label: string;
  section: string;
  to: string;
  keywords: string;
}

const ROUTES: PaletteRoute[] = [
  { label: 'Executive Dashboard', section: 'Overview', to: '/', keywords: 'kpi home metrics' },
  { label: 'Sales & Invoices', section: 'Commercial', to: '/sales', keywords: 'sales order invoice credit note' },
  { label: 'Purchasing & Receipts', section: 'Commercial', to: '/purchasing', keywords: 'purchase order grni receipt supplier invoice' },
  { label: 'Returns & Credits', section: 'Commercial', to: '/returns', keywords: 'customer supplier return inspection credit note' },
  { label: 'Document Workbench (All)', section: 'Commercial', to: '/documents', keywords: 'draft submit approve post pdf' },
  { label: 'Stock Balances & Lots', section: 'Inventory', to: '/inventory/balances', keywords: 'fefo lot expiry warehouse quantity reserved' },
  { label: 'Stock Movements & Counts', section: 'Inventory', to: '/inventory/operations', keywords: 'transfer count adjustment impairment variance opening' },
  { label: 'Catalog & Price Lists', section: 'Inventory', to: '/catalog', keywords: 'products sku units conversions barcodes pricing' },
  { label: 'Trading Parties', section: 'Inventory', to: '/parties', keywords: 'customers suppliers credit limit terms' },
  { label: 'Payments & Settlements', section: 'Finance', to: '/payments', keywords: 'receipt payout allocation refund reversal' },
  { label: 'Chart of Accounts & Journals', section: 'Finance', to: '/accounting', keywords: 'gl general ledger manual journal opening' },
  { label: 'Bank Reconciliation', section: 'Finance', to: '/bank-reconciliation', keywords: 'statement import match' },
  { label: 'Taxation & Nigeria VAT', section: 'Finance', to: '/taxation', keywords: 'vat 7.5 nigeria defaults tax codes rules' },
  { label: 'Periods & Closing', section: 'Finance', to: '/closing', keywords: 'fiscal year month close reopen year end' },
  { label: 'Opening Balance Imports', section: 'Finance', to: '/imports', keywords: 'cutover dry run json batch' },
  { label: 'Reports & Evidence Packs', section: 'Governance', to: '/reports', keywords: 'trial balance p&l balance sheet aging csv pdf zip' },
  { label: 'Audit Trail', section: 'Governance', to: '/audit', keywords: 'events logs history diffs' },
  { label: 'Organization & Access', section: 'Governance', to: '/organization', keywords: 'roles users memberships warehouses policies' },
];

export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ROUTES;
    return ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.section.toLowerCase().includes(q) ||
        r.keywords.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  return (
    <div className="modal modal-open z-50" role="dialog" aria-modal="true">
      <div className="modal-box max-w-xl p-0 overflow-hidden shadow-2xl border border-base-content/15">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-base-content/10 bg-base-200/60">
          <Search className="w-4 h-4 text-base-content/50 shrink-0" />
          <input
            autoFocus
            type="text"
            className="w-full bg-transparent outline-none text-sm"
            placeholder="Jump to module, report, workflow..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matches[0]) {
                navigate(matches[0].to);
                onClose();
              }
            }}
          />
          <kbd className="kbd kbd-xs">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-base-content/5">
          {matches.length === 0 ? (
            <div className="p-6 text-center text-sm text-base-content/60">No matching modules.</div>
          ) : (
            matches.map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  navigate(item.to);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-base-200 transition-colors text-left"
              >
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-[11px] text-base-content/55">{item.section}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-base-content/40" />
              </button>
            ))
          )}
        </div>
      </div>
      <div className="modal-backdrop bg-neutral/40 backdrop-blur-xs" onClick={onClose} />
    </div>
  );
};
