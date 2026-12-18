import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Paperclip,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { documentsApi } from '../api/endpoints';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { AttachmentStatus, DocumentRecord } from '../types/api';
import { formatDateTime, formatMoney, humanizeKind } from '../utils/format';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface DocumentDetailModalProps {
  docId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
  onEditDraft?: (doc: DocumentRecord) => void;
}

const PREPARABLE_KINDS = new Set([
  'PURCHASE_ORDER',
  'RECEIPT',
  'SUPPLIER_INVOICE',
  'SALES_ORDER',
  'SALES_INVOICE',
  'CUSTOMER_RETURN',
  'RETURN_ACCEPTANCE',
  'SUPPLIER_RETURN',
  'CREDIT_NOTE',
  'SUPPLIER_CREDIT',
  'TRANSFER',
  'TRANSFER_RECEIPT',
  'COUNT',
  'ADJUSTMENT',
  'OPENING',
  'VARIANCE',
  'IMPAIRMENT',
]);

export const DocumentDetailModal: React.FC<DocumentDetailModalProps> = ({
  docId,
  onClose,
  onUpdated,
  onEditDraft,
}) => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [pendingAction, setPendingAction] = useState<'submit' | 'approve' | 'cancel' | null>(null);

  const [attachments, setAttachments] = useState<AttachmentStatus[]>([]);
  const [uploading, setUploading] = useState(false);

  const loadDoc = useCallback(async () => {
    if (!activeOrg || !docId) return;
    setLoading(true);
    try {
      const data = await documentsApi.get(activeOrg.id, docId);
      setDoc(data);
    } catch (err) {
      pushError(err, 'Failed to fetch document');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [activeOrg, docId, pushError, onClose]);

  useEffect(() => {
    if (docId) {
      setPendingAction(null);
      setReason('');
      setAttachments([]);
      loadDoc();
    } else {
      setDoc(null);
    }
  }, [docId, loadDoc]);

  if (!docId || !activeOrg) return null;

  const runAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc || !pendingAction) return;
    setBusy(true);
    try {
      const updated = await documentsApi.action(
        activeOrg.id,
        doc.id,
        doc.version,
        pendingAction,
        reason.trim()
      );
      setDoc(updated);
      setPendingAction(null);
      setReason('');
      pushToast({
        level: 'success',
        title: `Document ${pendingAction}ed`,
        detail: `Status is now ${updated.status} (v${updated.version})`,
      });
      onUpdated?.();
    } catch (err) {
      pushError(err, `Could not ${pendingAction} document`);
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async () => {
    if (!doc) return;
    setBusy(true);
    try {
      await documentsApi.post(activeOrg.id, doc.id);
      await loadDoc();
      pushToast({
        level: 'success',
        title: 'Document posted to ledger',
        detail: 'Stock, GL, tax, and audit entries committed atomically.',
      });
      onUpdated?.();
    } catch (err) {
      pushError(err, 'Posting failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePdf = async () => {
    if (!doc) return;
    try {
      await documentsApi.downloadPdf(activeOrg.id, doc.id, doc.number || doc.id);
    } catch (err) {
      pushError(err, 'PDF download failed');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !doc) return;
    setUploading(true);
    try {
      const created = await documentsApi.uploadAttachment(activeOrg.id, doc.id, file);
      const st = await documentsApi.attachmentStatus(activeOrg.id, created.id);
      setAttachments((prev) => [st, ...prev]);
      pushToast({
        level: 'info',
        title: `Uploaded ${file.name}`,
        detail: `Scan status: ${st.status}`,
      });
    } catch (err) {
      pushError(err, 'Attachment upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const refreshAttachment = async (attId: string) => {
    try {
      const st = await documentsApi.attachmentStatus(activeOrg.id, attId);
      setAttachments((prev) => prev.map((a) => (a.id === attId ? st : a)));
    } catch (err) {
      pushError(err, 'Failed to check attachment scan status');
    }
  };

  const stepIndex =
    doc?.status === 'POSTED'
      ? 4
      : doc?.status === 'APPROVED'
        ? 3
        : doc?.status === 'SUBMITTED'
          ? 2
          : doc?.status === 'DRAFT'
            ? 1
            : 0;

  return (
    <Modal
      open={Boolean(docId)}
      onClose={onClose}
      title={doc ? `${humanizeKind(doc.kind)} ${doc.number ? `· ${doc.number}` : ''}` : 'Loading Document...'}
      subtitle={doc ? `ID: ${doc.id} · Version ${doc.version}` : ''}
      maxWidthClass="max-w-4xl"
    >
      {loading && !doc ? (
        <div className="py-12 flex justify-center">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : doc ? (
        <div className="space-y-6">
          {/* Status Stepper */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-base-200/70 border border-base-content/10">
            {doc.status === 'CANCELLED' ? (
              <div className="flex items-center gap-2 text-error font-bold">
                <Ban className="w-5 h-5" /> Document Cancelled (v{doc.version})
              </div>
            ) : (
              <ul className="steps steps-horizontal w-full text-xs">
                <li className={`step ${stepIndex >= 1 ? 'step-primary font-semibold' : ''}`}>Draft</li>
                <li className={`step ${stepIndex >= 2 ? 'step-primary font-semibold' : ''}`}>Submitted</li>
                <li className={`step ${stepIndex >= 3 ? 'step-primary font-semibold' : ''}`}>Approved</li>
                <li className={`step ${stepIndex >= 4 ? 'step-success font-semibold' : ''}`}>Posted</li>
              </ul>
            )}
            <div className="shrink-0">
              <StatusBadge status={doc.status} size="md" />
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-base-200/40 border border-base-content/5">
              <div className="text-base-content/55">Business Date</div>
              <div className="font-mono font-semibold mt-0.5">{doc.business_date}</div>
            </div>
            <div className="p-3 rounded-xl bg-base-200/40 border border-base-content/5">
              <div className="text-base-content/55">Tax Date</div>
              <div className="font-mono font-semibold mt-0.5">{doc.tax_date}</div>
            </div>
            <div className="p-3 rounded-xl bg-base-200/40 border border-base-content/5">
              <div className="text-base-content/55">Due Date</div>
              <div className="font-mono font-semibold mt-0.5">{doc.due_date || '—'}</div>
            </div>
            <div className="p-3 rounded-xl bg-base-200/40 border border-base-content/5">
              <div className="text-base-content/55">Posted At</div>
              <div className="font-mono font-semibold mt-0.5">{formatDateTime(doc.posted_at)}</div>
            </div>
          </div>

          {(doc.reference || doc.reason) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {doc.reference && (
                <div className="p-3 rounded-xl bg-base-200/40">
                  <span className="text-base-content/55 block">External Reference</span>
                  <span className="font-mono font-semibold">{doc.reference}</span>
                </div>
              )}
              {doc.reason && (
                <div className="p-3 rounded-xl bg-base-200/40">
                  <span className="text-base-content/55 block">Business Reason</span>
                  <span className="font-medium">{doc.reason}</span>
                </div>
              )}
            </div>
          )}

          {/* Lines Table */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-base-content/60">
              Document Lines ({doc.lines.length})
            </div>
            <div className="overflow-x-auto rounded-xl border border-base-content/10">
              <table className="table table-xs">
                <thead className="bg-base-200/70">
                  <tr>
                    <th>#</th>
                    <th>Description / SKU</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit Price</th>
                    <th>Lot / Disp.</th>
                    <th className="text-right">Net</th>
                    <th className="text-right">Tax</th>
                    <th className="text-right">Gross</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="font-mono">{line.position}</td>
                      <td>
                        <div className="font-medium">{line.description || '—'}</div>
                        <div className="text-[10px] font-mono text-base-content/55">
                          {(line.snapshot?.sku as string) || ''} · Line {line.id.slice(0, 8)}
                        </div>
                      </td>
                      <td className="text-right font-mono">{line.quantity}</td>
                      <td className="text-right font-mono">{line.unit_price}</td>
                      <td>
                        <div className="text-[11px] font-mono">
                          {line.lot_code} · {line.disposition}
                        </div>
                        {line.expiry_date && (
                          <div className="text-[10px] text-warning font-mono">Exp {line.expiry_date}</div>
                        )}
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {formatMoney(line.net_minor, doc.currency, doc.currency_places)}
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {formatMoney(line.tax_minor, doc.currency, doc.currency_places)}
                      </td>
                      <td className="text-right font-mono font-semibold tabular-nums">
                        {formatMoney(line.gross_minor, doc.currency, doc.currency_places)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="flex flex-wrap justify-end gap-6 pt-2 text-xs">
              <div>
                <span className="text-base-content/60 mr-2">Net:</span>
                <span className="font-mono font-semibold">
                  {formatMoney(doc.net_minor, doc.currency, doc.currency_places)}
                </span>
              </div>
              <div>
                <span className="text-base-content/60 mr-2">Tax:</span>
                <span className="font-mono font-semibold">
                  {formatMoney(doc.tax_minor, doc.currency, doc.currency_places)}
                </span>
              </div>
              <div className="text-sm">
                <span className="text-base-content/70 mr-2 font-semibold">Gross Total:</span>
                <span className="font-mono font-bold text-primary">
                  {formatMoney(doc.gross_minor, doc.currency, doc.currency_places)}
                </span>
              </div>
            </div>
          </div>

          {/* Workflow Action Reason Prompt */}
          {pendingAction && (
            <form
              onSubmit={runAction}
              className="p-4 rounded-xl bg-base-200/80 border border-primary/25 space-y-3"
            >
              <div className="text-xs font-bold uppercase tracking-wider">
                Confirm {pendingAction} (If-Match: &quot;{doc.version}&quot;)
              </div>
              <input
                type="text"
                required
                autoFocus
                className="input input-bordered input-sm w-full"
                placeholder={`Enter audit reason to ${pendingAction} this document...`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setPendingAction(null)}
                >
                  Dismiss
                </button>
                <button type="submit" className="btn btn-primary btn-xs" disabled={busy}>
                  {busy && <span className="loading loading-spinner loading-xs" />}
                  Confirm {pendingAction}
                </button>
              </div>
            </form>
          )}

          {/* Attachments */}
          <div className="p-4 rounded-xl border border-base-content/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" /> Source Evidence Attachments (PDF/JPG/PNG ≤ 10MB)
              </div>
              <label className="btn btn-xs btn-outline gap-1.5 cursor-pointer">
                {uploading ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                Attach File
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleUpload}
                />
              </label>
            </div>
            {attachments.length > 0 && (
              <div className="space-y-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-base-200/50 text-xs"
                  >
                    <div className="font-mono truncate max-w-xs">
                      {att.id.slice(0, 8)} · sha256:{att.checksum.slice(0, 12)}…
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={att.status} size="xs" />
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => refreshAttachment(att.id)}
                        title="Poll scan status"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      {att.status === 'CLEAN' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs text-primary"
                          onClick={() =>
                            documentsApi.downloadAttachment(activeOrg.id, att.id, `attachment-${att.id}`)
                          }
                        >
                          <Download className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-base-content/10">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm btn-outline gap-1.5" onClick={loadDoc}>
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              {doc.status === 'POSTED' && (
                <button type="button" className="btn btn-sm btn-outline gap-1.5" onClick={handlePdf}>
                  <FileText className="w-3.5 h-3.5" /> Download PDF
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {onEditDraft &&
                PREPARABLE_KINDS.has(doc.kind) &&
                ['DRAFT', 'SUBMITTED', 'APPROVED'].includes(doc.status) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline gap-1.5"
                    onClick={() => onEditDraft(doc)}
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                )}

              {['DRAFT', 'SUBMITTED', 'APPROVED'].includes(doc.status) && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost text-error gap-1.5"
                  onClick={() => setPendingAction('cancel')}
                >
                  <Ban className="w-3.5 h-3.5" /> Cancel
                </button>
              )}

              {['DRAFT', 'APPROVED'].includes(doc.status) && (
                <button
                  type="button"
                  className="btn btn-sm btn-warning gap-1.5"
                  onClick={() => setPendingAction('submit')}
                >
                  <Send className="w-3.5 h-3.5" /> Submit
                </button>
              )}

              {doc.status === 'SUBMITTED' && (
                <button
                  type="button"
                  className="btn btn-sm btn-info gap-1.5"
                  onClick={() => setPendingAction('approve')}
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Approve
                </button>
              )}

              {doc.status === 'APPROVED' && (
                <button
                  type="button"
                  className="btn btn-sm btn-success gap-1.5 shadow-sm"
                  onClick={handlePost}
                  disabled={busy}
                >
                  {busy ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <CheckCircle2 className="w-3.5 h-3.5" /> Post to Ledger
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
