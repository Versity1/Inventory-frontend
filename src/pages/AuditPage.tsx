import React, { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { reportsApi } from '../api/endpoints';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { AuditEvent } from '../types/api';
import { formatDateTime } from '../utils/format';

export const AuditPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushError } = useToast();

  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const limit = 30;

  const load = useCallback(async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const res = await reportsApi.auditEvents(activeOrg.id, limit, offset);
      setEvents(res.items);
      setTotal(res.total);
    } catch (err) {
      pushError(err, 'Failed to load audit events');
    } finally {
      setLoading(false);
    }
  }, [activeOrg, offset, pushError]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activeOrg) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Trail"
        subtitle="Chronological ledger of document transitions, policy changes, approvals, and master data events."
        actions={
          <button type="button" className="btn btn-sm btn-outline" onClick={load}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      <div className="card bg-base-100 border border-base-content/10 shadow-sm">
        <div className="card-body p-5 space-y-4">
          <div className="flex justify-between items-center text-xs font-mono text-base-content/60">
            <span className="flex items-center gap-1.5 font-sans font-semibold text-base-content">
              <History className="w-4 h-4 text-primary" /> {total} audit events
            </span>
            <span>
              Page {Math.floor(offset / limit) + 1} of {Math.max(1, Math.ceil(total / limit))}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr className="text-[11px] uppercase text-base-content/55">
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Object ID</th>
                  <th>Reason</th>
                  <th>Request ID</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <React.Fragment key={ev.id}>
                    <tr className="hover">
                      <td className="font-mono text-xs whitespace-nowrap">
                        {formatDateTime(ev.created_at)}
                      </td>
                      <td>
                        <span className="badge badge-outline badge-xs font-mono font-semibold">
                          {ev.action}
                        </span>
                      </td>
                      <td className="font-mono text-xs">{ev.object_id.slice(0, 12)}…</td>
                      <td className="text-xs max-w-xs truncate">{ev.reason || '—'}</td>
                      <td className="font-mono text-[11px] text-base-content/60">
                        {ev.request_id || '—'}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => setExpandedId(expandedId === ev.id ? null : ev.id)}
                        >
                          {expandedId === ev.id ? 'Hide JSON' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === ev.id && (
                      <tr>
                        <td colSpan={6} className="bg-base-200/70">
                          <pre className="p-3 rounded-lg font-mono text-[11px] overflow-x-auto max-h-64">
                            {JSON.stringify(ev.data, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {total > limit && (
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
    </div>
  );
};
