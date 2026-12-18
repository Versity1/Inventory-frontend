import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Barcode,
  Boxes,
  Layers,
  Plus,
  Ruler,
  Search,
  Tag,
} from 'lucide-react';
import { catalogApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { ItemType, PriceList, Product, Unit } from '../types/api';

export const CatalogPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [tab, setTab] = useState<'products' | 'units' | 'pricelists'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const [units, setUnits] = useState<Unit[]>([]);
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [loading, setLoading] = useState(false);

  // Modals
  const [productModal, setProductModal] = useState(false);
  const [unitModal, setUnitModal] = useState(false);
  const [categoryModal, setCategoryModal] = useState(false);
  const [priceListModal, setPriceListModal] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  // Forms
  const [pForm, setPForm] = useState({
    sku: '',
    name: '',
    item_type: 'STOCKED' as ItemType,
    base_unit_id: '',
    requires_lot: false,
    requires_expiry: false,
    reorder_level: '0',
  });

  const [uForm, setUForm] = useState({
    code: '',
    name: '',
    dimension: 'COUNT',
    precision: 0,
  });

  const [catName, setCatName] = useState('');
  const [convForm, setConvForm] = useState({ unit_id: '', factor: '12' });
  const [barcodeVal, setBarcodeVal] = useState('');

  const [plName, setPlName] = useState('');
  const [plItems, setPlItems] = useState<{ product_id: string; unit_price: string }[]>([
    { product_id: '', unit_price: '0' },
  ]);

  const loadAll = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const [uRes, pRes, plRes] = await Promise.all([
        catalogApi.units(activeOrg.id),
        catalogApi.products(activeOrg.id, { search, limit, offset }),
        catalogApi.priceLists(activeOrg.id),
      ]);
      setUnits(uRes.items);
      setProducts(pRes.items);
      setTotalProducts(pRes.total);
      setPriceLists(plRes.items);
      if (uRes.items.length > 0 && !pForm.base_unit_id) {
        setPForm((f) => ({ ...f, base_unit_id: uRes.items[0].id }));
      }
    } catch (err) {
      pushError(err, 'Failed to load catalog');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, search, offset, pushError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!activeOrg) return null;

  const unitMap = new Map(units.map((u) => [u.id, u]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await catalogApi.createProduct(activeOrg.id, pForm);
      pushToast({ level: 'success', title: `Product ${created.sku} created` });
      setProductModal(false);
      setPForm({
        sku: '',
        name: '',
        item_type: 'STOCKED',
        base_unit_id: units[0]?.id || '',
        requires_lot: false,
        requires_expiry: false,
        reorder_level: '0',
      });
      loadAll();
    } catch (err) {
      pushError(err, 'Failed to create product');
    }
  };

  const handleArchiveProduct = async (product: Product) => {
    try {
      await catalogApi.archiveProduct(activeOrg.id, product.id);
      pushToast({ level: 'info', title: `Archived ${product.sku}` });
      setDetailProduct(null);
      loadAll();
    } catch (err) {
      pushError(err, 'Failed to archive product');
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await catalogApi.createUnit(activeOrg.id, uForm);
      pushToast({ level: 'success', title: `Unit ${created.code} created` });
      setUnitModal(false);
      setUForm({ code: '', name: '', dimension: 'COUNT', precision: 0 });
      loadAll();
    } catch (err) {
      pushError(err, 'Failed to create unit');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await catalogApi.createCategory(activeOrg.id, { name: catName });
      pushToast({
        level: 'success',
        title: `Category "${created.name}" created`,
        detail: `ID: ${created.id}`,
      });
      setCategoryModal(false);
      setCatName('');
    } catch (err) {
      pushError(err, 'Failed to create category');
    }
  };

  const handleAddConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProduct) return;
    try {
      await catalogApi.addConversion(activeOrg.id, detailProduct.id, convForm);
      pushToast({ level: 'success', title: 'Unit conversion saved' });
      setConvForm({ unit_id: '', factor: '12' });
    } catch (err) {
      pushError(err, 'Failed to add conversion');
    }
  };

  const handleAddBarcode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProduct) return;
    try {
      const res = await catalogApi.addBarcode(activeOrg.id, detailProduct.id, { code: barcodeVal });
      pushToast({ level: 'success', title: `Barcode ${res.code} linked` });
      setBarcodeVal('');
    } catch (err) {
      pushError(err, 'Failed to add barcode');
    }
  };

  const handleCreatePriceList = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const validItems = plItems.filter((i) => i.product_id);
      const res = await catalogApi.createPriceList(activeOrg.id, {
        name: plName,
        items: validItems,
      });
      pushToast({ level: 'success', title: `Price list "${res.name}" created` });
      setPriceListModal(false);
      setPlName('');
      setPlItems([{ product_id: '', unit_price: '0' }]);
      loadAll();
    } catch (err) {
      pushError(err, 'Failed to create price list');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalog & Pricing"
        subtitle="Manage stocked, non-stock, and service items, units of measure, conversions, barcodes, and price lists."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setCategoryModal(true)}>
              <Layers className="w-4 h-4" /> New Category
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setUnitModal(true)}>
              <Ruler className="w-4 h-4" /> New Unit
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setPriceListModal(true)}>
              <Tag className="w-4 h-4" /> New Price List
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setProductModal(true)}>
              <Plus className="w-4 h-4" /> New Product
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="tabs tabs-boxed bg-base-100 border border-base-content/10 p-1 w-fit">
        <button
          type="button"
          className={`tab gap-2 ${tab === 'products' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('products')}
        >
          <Boxes className="w-4 h-4" /> Products ({totalProducts})
        </button>
        <button
          type="button"
          className={`tab gap-2 ${tab === 'units' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('units')}
        >
          <Ruler className="w-4 h-4" /> Units ({units.length})
        </button>
        <button
          type="button"
          className={`tab gap-2 ${tab === 'pricelists' ? 'tab-active font-semibold' : ''}`}
          onClick={() => setTab('pricelists')}
        >
          <Tag className="w-4 h-4" /> Price Lists ({priceLists.length})
        </button>
      </div>

      {/* Products Tab */}
      {tab === 'products' && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="input input-bordered input-sm flex items-center gap-2 max-w-sm w-full">
                <Search className="w-4 h-4 opacity-50" />
                <input
                  type="text"
                  className="grow"
                  placeholder="Search SKU or name..."
                  value={search}
                  onChange={(e) => {
                    setOffset(0);
                    setSearch(e.target.value);
                  }}
                />
              </label>
              <div className="text-xs text-base-content/60 font-mono">
                Showing {products.length} of {totalProducts}
              </div>
            </div>

            {products.length === 0 && !loading ? (
              <EmptyState
                icon={<Boxes className="w-6 h-6" />}
                title="No products found"
                description="Create a unit of measure first (e.g. EA), then register stocked or service products."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setProductModal(true)}
                  >
                    Add First Product
                  </button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-[11px] uppercase text-base-content/55">
                      <th>SKU</th>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Base Unit</th>
                      <th>Tracking</th>
                      <th className="text-right">Reorder Lvl</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="hover">
                        <td className="font-mono font-bold text-xs">{p.sku}</td>
                        <td className="font-medium text-sm">{p.name}</td>
                        <td>
                          <span
                            className={`badge badge-xs font-semibold ${
                              p.item_type === 'STOCKED'
                                ? 'badge-primary'
                                : p.item_type === 'SERVICE'
                                  ? 'badge-secondary'
                                  : 'badge-ghost'
                            }`}
                          >
                            {p.item_type}
                          </span>
                        </td>
                        <td className="font-mono text-xs">{unitMap.get(p.base_unit_id)?.code || '—'}</td>
                        <td>
                          <div className="flex gap-1">
                            {p.requires_lot && <span className="badge badge-outline badge-xs">LOT</span>}
                            {p.requires_expiry && <span className="badge badge-outline badge-xs">EXP</span>}
                            {!p.requires_lot && !p.requires_expiry && (
                              <span className="text-xs text-base-content/45">Standard</span>
                            )}
                          </div>
                        </td>
                        <td className="text-right font-mono text-xs">{p.reorder_level}</td>
                        <td>
                          <span className={`badge badge-xs ${p.active ? 'badge-success' : 'badge-error'}`}>
                            {p.active ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => setDetailProduct(p)}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalProducts > limit && (
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn btn-xs btn-outline"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-outline"
                  disabled={offset + limit >= totalProducts}
                  onClick={() => setOffset(offset + limit)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Units Tab */}
      {tab === 'units' && (
        <div className="card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5">
            {units.length === 0 ? (
              <EmptyState
                icon={<Ruler className="w-6 h-6" />}
                title="No units configured"
                description="Add units such as EA (Each), BOX, KG, or LTR before creating products."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setUnitModal(true)}>
                    Create Unit
                  </button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-[11px] uppercase text-base-content/55">
                      <th>Code</th>
                      <th>Name</th>
                      <th>Dimension</th>
                      <th className="text-right">Precision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.id} className="hover">
                        <td className="font-mono font-bold text-xs">{u.code}</td>
                        <td className="text-sm font-medium">{u.name}</td>
                        <td>
                          <span className="badge badge-ghost badge-xs font-mono">{u.dimension}</span>
                        </td>
                        <td className="text-right font-mono text-xs">{u.precision}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Price Lists Tab */}
      {tab === 'pricelists' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {priceLists.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState
                icon={<Tag className="w-6 h-6" />}
                title="No price lists yet"
                description="Define standard selling price lists to pre-populate invoice unit prices."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setPriceListModal(true)}
                  >
                    Create Price List
                  </button>
                }
              />
            </div>
          ) : (
            priceLists.map((pl) => (
              <div key={pl.id} className="card bg-base-100 border border-base-content/10 shadow-sm">
                <div className="card-body p-5">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold font-display text-base">{pl.name}</h3>
                    <span className="badge badge-sm badge-primary">{pl.items.length} items</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="table table-xs">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th className="text-right">Unit Price ({activeOrg.currency})</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pl.items.map((item, idx) => {
                          const prod = productMap.get(item.product_id);
                          return (
                            <tr key={idx}>
                              <td className="font-mono text-xs">
                                {prod ? `${prod.sku} — ${prod.name}` : item.product_id.slice(0, 8)}
                              </td>
                              <td className="text-right font-mono font-semibold">{item.unit_price}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* New Product Modal */}
      <Modal
        open={productModal}
        onClose={() => setProductModal(false)}
        title="Register Product / Service"
        subtitle="Non-stock and service items do not create physical stock buckets."
      >
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">SKU *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono uppercase"
                placeholder="ITEM-001"
                value={pForm.sku}
                onChange={(e) => setPForm({ ...pForm, sku: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Item Type *</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={pForm.item_type}
                onChange={(e) =>
                  setPForm({
                    ...pForm,
                    item_type: e.target.value as ItemType,
                    requires_lot: e.target.value === 'STOCKED' ? pForm.requires_lot : false,
                    requires_expiry: e.target.value === 'STOCKED' ? pForm.requires_expiry : false,
                  })
                }
              >
                <option value="STOCKED">STOCKED (Tracked Inventory)</option>
                <option value="NON_STOCK">NON_STOCK (Consumable)</option>
                <option value="SERVICE">SERVICE (Intangible)</option>
              </select>
            </div>
          </div>

          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Product Name *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="e.g. Premium Arabica Coffee Beans (1kg)"
              value={pForm.name}
              onChange={(e) => setPForm({ ...pForm, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Base Unit *</span>
              </label>
              <select
                required
                className="select select-bordered select-sm"
                value={pForm.base_unit_id}
                onChange={(e) => setPForm({ ...pForm, base_unit_id: e.target.value })}
              >
                <option value="" disabled>
                  Select unit...
                </option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {u.name} (prec {u.precision})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Reorder Level</span>
              </label>
              <input
                type="text"
                className="input input-bordered input-sm font-mono"
                value={pForm.reorder_level}
                onChange={(e) => setPForm({ ...pForm, reorder_level: e.target.value })}
              />
            </div>
          </div>

          {pForm.item_type === 'STOCKED' && (
            <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-base-200/70">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={pForm.requires_lot}
                  onChange={(e) => setPForm({ ...pForm, requires_lot: e.target.checked })}
                />
                Require Lot Code
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-primary"
                  checked={pForm.requires_expiry}
                  onChange={(e) =>
                    setPForm({
                      ...pForm,
                      requires_expiry: e.target.checked,
                      requires_lot: e.target.checked ? true : pForm.requires_lot,
                    })
                  }
                />
                Require Expiry Date (FEFO)
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProductModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Product
            </button>
          </div>
        </form>
      </Modal>

      {/* New Unit Modal */}
      <Modal open={unitModal} onClose={() => setUnitModal(false)} title="Create Unit of Measure">
        <form onSubmit={handleCreateUnit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Unit Code *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono uppercase"
                placeholder="EA / BOX / KG"
                value={uForm.code}
                onChange={(e) => setUForm({ ...uForm, code: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Dimension</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono uppercase"
                placeholder="COUNT / MASS / VOLUME"
                value={uForm.dimension}
                onChange={(e) => setUForm({ ...uForm, dimension: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Display Name *</span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm"
                placeholder="Each"
                value={uForm.name}
                onChange={(e) => setUForm({ ...uForm, name: e.target.value })}
              />
            </div>
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">Decimal Precision (0-6)</span>
              </label>
              <input
                type="number"
                min={0}
                max={6}
                className="input input-bordered input-sm"
                value={uForm.precision}
                onChange={(e) => setUForm({ ...uForm, precision: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUnitModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Unit
            </button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={categoryModal} onClose={() => setCategoryModal(false)} title="Create Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Category Name *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="e.g. Beverages"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCategoryModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Category
            </button>
          </div>
        </form>
      </Modal>

      {/* New Price List Modal */}
      <Modal
        open={priceListModal}
        onClose={() => setPriceListModal(false)}
        title="Create Price List"
        subtitle="Set unit prices in major currency units (e.g. NGN per unit)."
      >
        <form onSubmit={handleCreatePriceList} className="space-y-4">
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text text-xs font-semibold">Price List Name *</span>
            </label>
            <input
              type="text"
              required
              className="input input-bordered input-sm"
              placeholder="Wholesale 2026"
              value={plName}
              onChange={(e) => setPlName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold">Items</span>
              <button
                type="button"
                className="btn btn-xs btn-outline"
                onClick={() => setPlItems([...plItems, { product_id: '', unit_price: '0' }])}
              >
                + Add Line
              </button>
            </div>
            {plItems.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  className="select select-bordered select-xs col-span-7"
                  value={row.product_id}
                  onChange={(e) => {
                    const next = [...plItems];
                    next[idx].product_id = e.target.value;
                    setPlItems(next);
                  }}
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  className="input input-bordered input-xs col-span-4 font-mono"
                  placeholder="Unit price"
                  value={row.unit_price}
                  onChange={(e) => {
                    const next = [...plItems];
                    next[idx].unit_price = e.target.value;
                    setPlItems(next);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-xs col-span-1 text-error"
                  onClick={() => setPlItems(plItems.filter((_, i) => i !== idx))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPriceListModal(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Price List
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Detail / Conversions / Barcodes Modal */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct ? `${detailProduct.sku} — ${detailProduct.name}` : ''}
        subtitle="Configure unit conversions, scan barcodes, or archive item."
      >
        {detailProduct && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-base-200/60 text-xs">
              <div>
                <div className="text-base-content/55">Type</div>
                <div className="font-semibold">{detailProduct.item_type}</div>
              </div>
              <div>
                <div className="text-base-content/55">Base Unit</div>
                <div className="font-mono font-semibold">
                  {unitMap.get(detailProduct.base_unit_id)?.code || detailProduct.base_unit_id.slice(0, 8)}
                </div>
              </div>
              <div>
                <div className="text-base-content/55">Reorder Level</div>
                <div className="font-mono font-semibold">{detailProduct.reorder_level}</div>
              </div>
              <div>
                <div className="text-base-content/55">Status</div>
                <div className="font-semibold">{detailProduct.active ? 'Active' : 'Archived'}</div>
              </div>
            </div>

            <form onSubmit={handleAddConversion} className="p-4 rounded-xl border border-base-content/10 space-y-3">
              <div className="font-semibold text-sm">Add Unit Conversion</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  required
                  className="select select-bordered select-sm"
                  value={convForm.unit_id}
                  onChange={(e) => setConvForm({ ...convForm, unit_id: e.target.value })}
                >
                  <option value="">Select target unit...</option>
                  {units
                    .filter((u) => u.id !== detailProduct.base_unit_id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code} ({u.dimension})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  required
                  className="input input-bordered input-sm font-mono"
                  placeholder="Factor (e.g. 12)"
                  value={convForm.factor}
                  onChange={(e) => setConvForm({ ...convForm, factor: e.target.value })}
                />
                <button type="submit" className="btn btn-outline btn-sm">
                  Add Conversion
                </button>
              </div>
            </form>

            <form onSubmit={handleAddBarcode} className="p-4 rounded-xl border border-base-content/10 space-y-3">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Barcode className="w-4 h-4" /> Register Barcode
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  className="input input-bordered input-sm font-mono flex-1"
                  placeholder="EAN-13 / UPC / Internal code"
                  value={barcodeVal}
                  onChange={(e) => setBarcodeVal(e.target.value)}
                />
                <button type="submit" className="btn btn-outline btn-sm">
                  Link Barcode
                </button>
              </div>
            </form>

            {detailProduct.active && (
              <div className="flex justify-between items-center pt-2 border-t border-base-content/10">
                <span className="text-xs text-base-content/60">
                  Archiving prevents selecting this product in new draft documents.
                </span>
                <button
                  type="button"
                  className="btn btn-error btn-outline btn-sm gap-1.5"
                  onClick={() => handleArchiveProduct(detailProduct)}
                >
                  <Archive className="w-4 h-4" /> Archive Product
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
