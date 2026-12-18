import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, FileText, Plus, RefreshCw } from 'lucide-react';
import { documentsApi } from '../api/endpoints';
import { DocumentDetailModal } from '../components/DocumentDetailModal';
import { DocumentFormModal, RESOURCE_CONFIGS } from '../components/DocumentFormModal';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { DocumentRecord } from '../types/api';
import { formatMoney, humanizeKind } from '../utils/format';

interface DocumentsPageProps {
  title?: string;
  subtitle?: string;
  allowedResources?: string[];
  defaultResource?: string;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({
  title = 'Document Workbench',
  subtitle = 'Filter, inspect, edit, submit, approve, post, and download PDFs across all operational documents.',
  allowedResources,
  defaultResource = 'sales-invoices',
}) => {
  const { activeOrg } = useApp();
  const { pushError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const allowedConfigs = allowedResources
    ? RESOURCE_CONFIGS.filter((c) => allowedResources.includes(c.resource))
    : RESOURCE_CONFIGS;

  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const [inspectDocId, setInspectDocId] = useState<string | null>(() => searchParams.get('doc'));
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerResource, setComposerResource] = useState(defaultResource);
  const [editingDoc, setEditingDoc] = useState<DocumentRecord | null>(null);

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const res = await documentsApi.list(activeOrg.id, {
        kind: kindFilter || undefined,
        status: statusFilter || undefined,
        limit,
        offset,
      });
      const allowedKinds = allowedResources
        ? new Set(allowedConfigs.map((c) => c.kind))
        : null;
      const items = allowedKinds
        ? res.items.filter((d) => allowedKinds.has(d.kind))
        : res.items;
      setDocs(items);
      setTotal(allowedKinds ? items.length : res.total);
    } catch (err) {
      pushError(err, 'Failed to fetch documents');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, kindFilter, statusFilter, offset, allowedResources, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  const closeDetail = () => {
    setInspectDocId(null);
    if (searchParams.has('doc')) {
      searchParams.delete('doc');
      setSearchParams(searchParams, { replace: true });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={load}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setEditingDoc(null);
                setComposerResource(defaultResource);
                setComposerOpen(true);
              }}
            >
              <Plus className="w-4 h-4" /> Prepare Document
            </button>
          </div>
        }
      />

      {/* Quick Create Chips for Focused Workspaces */}
      {allowedConfigs.length > 1 && allowedConfigs.length <= 7 && (
        <div className="flex flex-wrap gap-2">
          {allowedConfigs.map((cfg) => (
            <button
              key={cfg.resource}
              type="button"
              className="btn btn-xs btn-outline bg-base-100 gap-1.5"
              onClick={() => {
                setEditingDoc(null);
                setComposerResource(cfg.resource);
                setComposerOpen(true);
              }}
            >
              <Plus className="w-3 h-3 text-primary" /> {cfg.label}
            </button>
          ))}
        </div>
      )}

      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="select select-bordered select-sm"
                value={kindFilter}
                onChange={(e) => {
                  setOffset(0);
                  setKindFilter(e.target.value);
                }}
              >
                <option value="">All Kinds</option>
                {allowedConfigs.map((c) => (
                  <option key={c.kind} value={c.kind}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                className="select select-bordered select-sm"
                value={statusFilter}
                onChange={(e) => {
                  setOffset(0);
                  setStatusFilter(e.target.value);
                }}
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">DRAFT</option>
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="POSTED">POSTED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
            <span className="text-xs font-mono text-base-content/60">{total} documents</span>
          </div>

          {docs.length === 0 && !loading ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" />}
              title="No documents match your filter"
              description="Prepare a new draft document to begin the maker-checker approval and posting cycle."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setEditingDoc(null);
                    setComposerOpen(true);
                  }}
                >
                  Create Draft
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-base-content/55">
                    <th>Kind &amp; Number</th>
                    <th>Business Date</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th>Ver</th>
                    <th className="text-right">Net</th>
                    <th className="text-right">Tax</th>
                    <th className="text-right">Gross</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover cursor-pointer"
                      onClick={() => setInspectDocId(doc.id)}
                    >
                      <td>
                        <div className="font-semibold text-xs">{humanizeKind(doc.kind)}</div>
                        <div className="text-[11px] font-mono text-base-content/60">
                          {doc.number || doc.id.slice(0, 8)}
                        </div>
                      </td>
                      <td className="font-mono text-xs">{doc.business_date}</td>
                      <td className="text-xs font-mono text-base-content/70 max-w-[160px] truncate">
                        {doc.reference || '—'}
                      </td>
                      <td>
                        <StatusBadge status={doc.status} size="xs" />
                      </td>
                      <td className="font-mono text-xs">v{doc.version}</td>
                      <td className="text-right font-mono text-xs tabular-nums">
                        {formatMoney(doc.net_minor, doc.currency, doc.currency_places)}
                      </td>
                      <td className="text-right font-mono text-xs tabular-nums">
                        {formatMoney(doc.tax_minor, doc.currency, doc.currency_places)}
                      </td>
                      <td className="text-right font-mono text-xs font-bold tabular-nums">
                        {formatMoney(doc.gross_minor, doc.currency, doc.currency_places)}
                      </td>
                      <td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs gap-1"
                          onClick={() => setInspectDocId(doc.id)}
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {total > limit && !allowedResources && (
            <div className="flex justify-end gap-2">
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
                disabled={offset + limit >= total}
                onClick={() => setOffset(offset + limit)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      <DocumentDetailModal
        docId={inspectDocId}
        onClose={closeDetail}
        onUpdated={load}
        onEditDraft={(doc) => {
          setInspectDocId(null);
          setEditingDoc(doc);
          setComposerOpen(true);
        }}
      />

      <DocumentFormModal
        open={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setEditingDoc(null);
        }}
        defaultResource={composerResource}
        allowedResources={allowedResources}
        editingDoc={editingDoc}
        onSaved={(saved) => {
          load();
          setInspectDocId(saved.id);
        }}
      />
    </div>
  );
};
