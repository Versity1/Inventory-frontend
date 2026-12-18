import React, { useEffect, useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import {
  accountingApi,
  catalogApi,
  documentsApi,
  orgsApi,
  taxApi,
} from '../api/endpoints';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type {
  Account,
  Disposition,
  DocumentInput,
  DocumentLineInput,
  DocumentRecord,
  Party,
  PriceList,
  Product,
  TaxCode,
  Unit,
  Warehouse,
} from '../types/api';
import { humanizeKind, todayISO } from '../utils/format';
import { Modal } from './Modal';

export interface ResourceConfig {
  resource: string;
  kind: string;
  label: string;
  needsParty?: 'CUSTOMER' | 'SUPPLIER' | 'ANY';
  needsWarehouse?: boolean;
  needsDestination?: boolean;
  needsTaxCode?: boolean;
  needsOriginLine?: boolean;
  needsRelatedReturn?: boolean;
  allowPriceIncludesTax?: boolean;
  allowAccount?: boolean;
}

export const RESOURCE_CONFIGS: ResourceConfig[] = [
  { resource: 'sales-orders', kind: 'SALES_ORDER', label: 'Sales Order', needsParty: 'CUSTOMER', needsWarehouse: true, needsTaxCode: true },
  { resource: 'sales-invoices', kind: 'SALES_INVOICE', label: 'Sales Invoice', needsParty: 'CUSTOMER', needsWarehouse: true, needsTaxCode: true, allowPriceIncludesTax: true, allowAccount: true },
  { resource: 'customer-returns', kind: 'CUSTOMER_RETURN', label: 'Customer Return', needsParty: 'CUSTOMER', needsWarehouse: true, needsOriginLine: true },
  { resource: 'return-inspections', kind: 'RETURN_ACCEPTANCE', label: 'Return Inspection', needsParty: 'CUSTOMER', needsWarehouse: true, needsOriginLine: true },
  { resource: 'credit-notes', kind: 'CREDIT_NOTE', label: 'Customer Credit Note', needsParty: 'CUSTOMER', needsTaxCode: true, needsOriginLine: true },
  { resource: 'purchase-orders', kind: 'PURCHASE_ORDER', label: 'Purchase Order', needsParty: 'SUPPLIER', needsWarehouse: true, needsTaxCode: true },
  { resource: 'goods-receipts', kind: 'RECEIPT', label: 'Goods Receipt', needsParty: 'SUPPLIER', needsWarehouse: true },
  { resource: 'supplier-invoices', kind: 'SUPPLIER_INVOICE', label: 'Supplier Invoice', needsParty: 'SUPPLIER', needsTaxCode: true, needsOriginLine: true, allowAccount: true },
  { resource: 'supplier-returns', kind: 'SUPPLIER_RETURN', label: 'Supplier Return', needsParty: 'SUPPLIER', needsWarehouse: true, needsOriginLine: true },
  { resource: 'supplier-credits', kind: 'SUPPLIER_CREDIT', label: 'Supplier Credit', needsParty: 'SUPPLIER', needsTaxCode: true, needsOriginLine: true, needsRelatedReturn: true },
  { resource: 'stock/transfers', kind: 'TRANSFER', label: 'Stock Transfer Dispatch', needsWarehouse: true, needsDestination: true },
  { resource: 'stock/transfer-receipts', kind: 'TRANSFER_RECEIPT', label: 'Stock Transfer Receipt', needsWarehouse: true, needsOriginLine: true },
  { resource: 'stock/counts', kind: 'COUNT', label: 'Physical Stock Count', needsWarehouse: true },
  { resource: 'stock/adjustments', kind: 'ADJUSTMENT', label: 'Stock Adjustment', needsWarehouse: true },
  { resource: 'stock/openings', kind: 'OPENING', label: 'Opening Stock', needsWarehouse: true },
  { resource: 'stock/cost-variances', kind: 'VARIANCE', label: 'Cost Variance', needsWarehouse: true },
  { resource: 'stock/impairments', kind: 'IMPAIRMENT', label: 'Stock Impairment', needsWarehouse: true },
];

interface DocumentFormModalProps {
  open: boolean;
  onClose: () => void;
  defaultResource?: string;
  allowedResources?: string[];
  editingDoc?: DocumentRecord | null;
  onSaved: (doc: DocumentRecord) => void;
}

const emptyLine = (): DocumentLineInput => ({
  product_id: null,
  description: '',
  quantity: '1',
  unit_price: '0',
  unit_id: null,
  tax_code_id: null,
  account_id: null,
  origin_line_id: null,
  related_return_id: null,
  lot_code: 'UNTRACKED',
  expiry_date: null,
  disposition: 'SELLABLE',
});

export const DocumentFormModal: React.FC<DocumentFormModalProps> = ({
  open,
  onClose,
  defaultResource = 'sales-invoices',
  allowedResources,
  editingDoc,
  onSaved,
}) => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [resource, setResource] = useState(defaultResource);
  const [parties, setParties] = useState<Party[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [postedSources, setPostedSources] = useState<DocumentRecord[]>([]);

  const [selectedPriceListId, setSelectedPriceListId] = useState('');
  const [selectedSourceDocId, setSelectedSourceDocId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [businessDate, setBusinessDate] = useState(todayISO());
  const [occurredOn, setOccurredOn] = useState('');
  const [taxDate, setTaxDate] = useState('');
  const [partyId, setPartyId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [priceIncludesTax, setPriceIncludesTax] = useState(false);
  const [lines, setLines] = useState<DocumentLineInput[]>([emptyLine()]);

  const configs = allowedResources
    ? RESOURCE_CONFIGS.filter((c) => allowedResources.includes(c.resource))
    : RESOURCE_CONFIGS;

  const activeConfig =
    RESOURCE_CONFIGS.find((c) => c.resource === resource) ||
    RESOURCE_CONFIGS.find((c) => c.kind === editingDoc?.kind) ||
    RESOURCE_CONFIGS[0];

  useEffect(() => {
    if (!open || !activeOrg) return;
    setResource(
      editingDoc
        ? RESOURCE_CONFIGS.find((c) => c.kind === editingDoc.kind)?.resource || defaultResource
        : defaultResource
    );

    Promise.allSettled([
      orgsApi.parties(activeOrg.id, 100, 0),
      orgsApi.warehouses(activeOrg.id),
      catalogApi.products(activeOrg.id, { limit: 100, offset: 0 }),
      catalogApi.units(activeOrg.id),
      taxApi.codes(activeOrg.id),
      accountingApi.accounts(activeOrg.id),
      catalogApi.priceLists(activeOrg.id),
      documentsApi.list(activeOrg.id, { status: 'POSTED', limit: 50, offset: 0 }),
    ]).then(([p, w, pr, u, tc, acc, pl, docs]) => {
      if (p.status === 'fulfilled') setParties(p.value.items);
      if (w.status === 'fulfilled') {
        setWarehouses(w.value.items);
        if (!editingDoc && w.value.items[0] && !warehouseId) {
          setWarehouseId(w.value.items[0].id);
        }
      }
      if (pr.status === 'fulfilled') setProducts(pr.value.items.filter((x) => x.active));
      if (u.status === 'fulfilled') setUnits(u.value.items);
      if (tc.status === 'fulfilled') setTaxCodes(tc.value.items);
      if (acc.status === 'fulfilled') setAccounts(acc.value.items.filter((a) => !a.control && a.active));
      if (pl.status === 'fulfilled') setPriceLists(pl.value.items);
      if (docs.status === 'fulfilled') setPostedSources(docs.value.items);
    });
  }, [open, activeOrg, defaultResource, editingDoc]);

  useEffect(() => {
    if (!open) return;
    if (editingDoc) {
      setBusinessDate(editingDoc.business_date);
      setOccurredOn(editingDoc.occurred_on || '');
      setTaxDate(editingDoc.tax_date || '');
      setPartyId(editingDoc.party_id || '');
      setWarehouseId(editingDoc.warehouse_id || '');
      setDestinationId(editingDoc.destination_id || '');
      setReference(editingDoc.reference || '');
      setReason(editingDoc.reason || '');
      setPriceIncludesTax(editingDoc.price_includes_tax);
      setLines(
        editingDoc.lines.map((l) => ({
          product_id: l.product_id,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          unit_id: l.unit_id,
          tax_code_id: l.tax_code_id,
          account_id: l.account_id,
          origin_line_id: l.origin_line_id,
          related_return_id: l.related_return_id,
          lot_code: l.lot_code || 'UNTRACKED',
          expiry_date: l.expiry_date,
          disposition: l.disposition,
        }))
      );
    } else {
      setBusinessDate(todayISO());
      setOccurredOn('');
      setTaxDate('');
      setPartyId('');
      setDestinationId('');
      setReference('');
      setReason('');
      setPriceIncludesTax(false);
      setSelectedSourceDocId('');
      setLines([emptyLine()]);
    }
  }, [open, editingDoc]);

  if (!activeOrg) return null;

  const filteredParties = parties.filter((p) => {
    if (!activeConfig.needsParty || activeConfig.needsParty === 'ANY') return true;
    return p.kind === activeConfig.needsParty || p.kind === 'BOTH';
  });

  const applyPriceListToProduct = (productId: string): string | undefined => {
    const pl = priceLists.find((x) => x.id === selectedPriceListId);
    return pl?.items.find((i) => i.product_id === productId)?.unit_price;
  };

  const handleProductPick = (idx: number, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    const next = [...lines];
    const plPrice = applyPriceListToProduct(productId);
    next[idx] = {
      ...next[idx],
      product_id: productId || null,
      unit_id: prod?.base_unit_id || null,
      description: prod ? prod.name : next[idx].description,
      unit_price: plPrice ?? next[idx].unit_price ?? '0',
    };
    setLines(next);
  };

  const populateFromSourceDoc = (sourceDocId: string) => {
    setSelectedSourceDocId(sourceDocId);
    const src = postedSources.find((d) => d.id === sourceDocId);
    if (!src) return;
    if (src.party_id) setPartyId(src.party_id);
    if (src.warehouse_id && activeConfig.needsWarehouse) setWarehouseId(src.warehouse_id);
    setLines(
      src.lines.map((l) => ({
        product_id: l.product_id,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unit_price,
        unit_id: l.unit_id,
        tax_code_id: l.tax_code_id,
        account_id: l.account_id,
        origin_line_id: l.id,
        related_return_id: null,
        lot_code: l.lot_code || 'UNTRACKED',
        expiry_date: l.expiry_date,
        disposition: l.disposition || 'SELLABLE',
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: DocumentInput = {
        business_date: businessDate,
        occurred_on: occurredOn || null,
        tax_date: taxDate || null,
        party_id: partyId || null,
        warehouse_id: activeConfig.needsWarehouse ? warehouseId || null : null,
        destination_id: activeConfig.needsDestination ? destinationId || null : null,
        reference,
        reason,
        price_includes_tax: priceIncludesTax,
        lines: lines.map((l) => ({
          product_id: l.product_id || null,
          description: l.description || '',
          quantity: l.quantity || '1',
          unit_price: l.unit_price ?? '0',
          unit_id: l.unit_id || null,
          tax_code_id: l.tax_code_id || null,
          account_id: l.account_id || null,
          origin_line_id: l.origin_line_id || null,
          related_return_id: l.related_return_id || null,
          lot_code: l.lot_code?.trim() || 'UNTRACKED',
          expiry_date: l.expiry_date || null,
          disposition: l.disposition || 'SELLABLE',
        })),
      };

      const saved = editingDoc
        ? await documentsApi.replace(activeOrg.id, editingDoc.id, editingDoc.version, payload)
        : await documentsApi.createResource(activeOrg.id, activeConfig.resource, payload);

      pushToast({
        level: 'success',
        title: `${activeConfig.label} ${editingDoc ? 'updated' : 'draft created'}`,
        detail: `Version ${saved.version} · Status ${saved.status}`,
      });
      onSaved(saved);
      onClose();
    } catch (err) {
      pushError(err, `Failed to save ${activeConfig.label}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingDoc ? `Edit ${humanizeKind(editingDoc.kind)} (v${editingDoc.version})` : `Prepare ${activeConfig.label}`}
      subtitle="Drafts are provisional; submit, approve, and post to commit ledger entries."
      maxWidthClass="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {!editingDoc && configs.length > 1 && (
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Document Type</span>
            </label>
            <select
              className="select select-bordered select-sm"
              value={resource}
              onChange={(e) => setResource(e.target.value)}
            >
              {configs.map((c) => (
                <option key={c.resource} value={c.resource}>
                  {c.label} ({c.kind})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Source Document Helper for Matching / Returns / Credits */}
        {activeConfig.needsOriginLine && postedSources.length > 0 && (
          <div className="p-3 rounded-xl bg-info/10 border border-info/25 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-info shrink-0">
              <Link2 className="w-4 h-4" /> Match Posted Source Document:
            </div>
            <select
              className="select select-bordered select-xs flex-1"
              value={selectedSourceDocId}
              onChange={(e) => populateFromSourceDoc(e.target.value)}
            >
              <option value="">Choose a posted receipt / invoice / transfer to prefill lines...</option>
              {postedSources.map((d) => (
                <option key={d.id} value={d.id}>
                  {humanizeKind(d.kind)} · {d.number || d.reference || d.id.slice(0, 8)} ({d.business_date})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Header Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Business Date *</span>
            </label>
            <input
              type="date"
              required
              className="input input-bordered input-sm"
              value={businessDate}
              onChange={(e) => setBusinessDate(e.target.value)}
            />
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Occurred On (Optional)</span>
            </label>
            <input
              type="date"
              className="input input-bordered input-sm"
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
            />
          </div>
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Tax Date (Optional)</span>
            </label>
            <input
              type="date"
              className="input input-bordered input-sm"
              value={taxDate}
              onChange={(e) => setTaxDate(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {activeConfig.needsParty && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Trading Party *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">Select party...</option>
                {filteredParties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kind})
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeConfig.needsWarehouse && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  {activeConfig.needsDestination ? 'Source Warehouse *' : 'Warehouse *'}
                </span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeConfig.needsDestination && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Destination Warehouse *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
              >
                <option value="">Select destination...</option>
                {warehouses
                  .filter((w) => w.id !== warehouseId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">External Reference</span>
            </label>
            <input
              type="text"
              className="input input-bordered input-sm font-mono"
              placeholder="e.g. SUP-INV-001"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="form-control sm:col-span-2">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Reason / Narrative</span>
            </label>
            <input
              type="text"
              className="input input-bordered input-sm"
              placeholder="Operational or audit narrative"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {priceLists.length > 0 && (
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Price List Helper</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={selectedPriceListId}
                onChange={(e) => setSelectedPriceListId(e.target.value)}
              >
                <option value="">Manual unit prices</option>
                {priceLists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {activeConfig.allowPriceIncludesTax && (
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-xs checkbox-primary"
              checked={priceIncludesTax}
              onChange={(e) => setPriceIncludesTax(e.target.checked)}
            />
            Unit prices are tax-inclusive
          </label>
        )}

        {/* Lines Builder */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-base-content/65">
              Line Items ({lines.length})
            </span>
            <button
              type="button"
              className="btn btn-xs btn-outline gap-1"
              onClick={() => setLines([...lines, emptyLine()])}
            >
              <Plus className="w-3.5 h-3.5" /> Add Line
            </button>
          </div>

          <div className="space-y-3">
            {lines.map((line, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-base-200/60 border border-base-content/10 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <label className="text-[11px] font-semibold block mb-1">Product</label>
                    <select
                      className="select select-bordered select-xs w-full"
                      value={line.product_id || ''}
                      onChange={(e) => handleProductPick(idx, e.target.value)}
                    >
                      <option value="">Non-catalog / Description only</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold block mb-1">Description</label>
                    <input
                      type="text"
                      className="input input-bordered input-xs w-full"
                      placeholder="Line description"
                      value={line.description || ''}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].description = e.target.value;
                        setLines(next);
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold block mb-1">Qty</label>
                    <input
                      type="text"
                      required
                      className="input input-bordered input-xs w-full font-mono"
                      value={line.quantity}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].quantity = e.target.value;
                        setLines(next);
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold block mb-1">
                      Unit Price ({activeOrg.currency})
                    </label>
                    <input
                      type="text"
                      required
                      className="input input-bordered input-xs w-full font-mono"
                      value={line.unit_price ?? '0'}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].unit_price = e.target.value;
                        setLines(next);
                      }}
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={lines.length === 1}
                      className="btn btn-ghost btn-xs text-error"
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  {activeConfig.needsTaxCode && (
                    <div className="sm:col-span-4">
                      <label className="text-[10px] text-base-content/60 block mb-0.5">Tax Code</label>
                      <select
                        className="select select-bordered select-xs w-full"
                        value={line.tax_code_id || ''}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].tax_code_id = e.target.value || null;
                          setLines(next);
                        }}
                      >
                        <option value="">Select tax code...</option>
                        {taxCodes.map((tc) => (
                          <option key={tc.id} value={tc.id}>
                            {tc.code} ({tc.treatment})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-base-content/60 block mb-0.5">Unit</label>
                    <select
                      className="select select-bordered select-xs w-full"
                      value={line.unit_id || ''}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].unit_id = e.target.value || null;
                        setLines(next);
                      }}
                    >
                      <option value="">Base unit</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-base-content/60 block mb-0.5">Lot Code</label>
                    <input
                      type="text"
                      className="input input-bordered input-xs w-full font-mono"
                      value={line.lot_code || 'UNTRACKED'}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].lot_code = e.target.value;
                        setLines(next);
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-base-content/60 block mb-0.5">Expiry Date</label>
                    <input
                      type="date"
                      className="input input-bordered input-xs w-full"
                      value={line.expiry_date || ''}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].expiry_date = e.target.value || null;
                        setLines(next);
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-base-content/60 block mb-0.5">Disposition</label>
                    <select
                      className="select select-bordered select-xs w-full"
                      value={line.disposition || 'SELLABLE'}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx].disposition = e.target.value as Disposition;
                        setLines(next);
                      }}
                    >
                      <option value="SELLABLE">SELLABLE</option>
                      <option value="QUARANTINE">QUARANTINE</option>
                      <option value="DAMAGED">DAMAGED</option>
                    </select>
                  </div>

                  {activeConfig.allowAccount && (
                    <div className="sm:col-span-4">
                      <label className="text-[10px] text-base-content/60 block mb-0.5">
                        GL Account (for non-catalog lines)
                      </label>
                      <select
                        className="select select-bordered select-xs w-full"
                        value={line.account_id || ''}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].account_id = e.target.value || null;
                          setLines(next);
                        }}
                      >
                        <option value="">Default account</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} — {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {activeConfig.needsOriginLine && (
                    <div className="sm:col-span-4">
                      <label className="text-[10px] text-base-content/60 block mb-0.5">
                        Origin Line UUID
                      </label>
                      <input
                        type="text"
                        className="input input-bordered input-xs w-full font-mono"
                        placeholder="Auto-filled from source doc"
                        value={line.origin_line_id || ''}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].origin_line_id = e.target.value || null;
                          setLines(next);
                        }}
                      />
                    </div>
                  )}

                  {activeConfig.needsRelatedReturn && (
                    <div className="sm:col-span-4">
                      <label className="text-[10px] text-base-content/60 block mb-0.5">
                        Related Return Line UUID
                      </label>
                      <input
                        type="text"
                        className="input input-bordered input-xs w-full font-mono"
                        value={line.related_return_id || ''}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].related_return_id = e.target.value || null;
                          setLines(next);
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-base-content/10">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
            {submitting && <span className="loading loading-spinner loading-xs" />}
            {editingDoc ? 'Save Draft Revision' : `Create ${activeConfig.label}`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
