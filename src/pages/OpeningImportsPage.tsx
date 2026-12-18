import React, { useState } from 'react';
import { CheckCircle2, Play, RefreshCw, UploadCloud } from 'lucide-react';
import { accountingApi } from '../api/endpoints';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { generateId } from '../utils/format';

const SAMPLE_ENTRIES = JSON.stringify(
  [
    {
      kind: 'STOCK',
      data: {
        business_date: '2026-01-01',
        warehouse_id: 'REPLACE_WITH_WAREHOUSE_UUID',
        reason: 'Approved cutover stock',
        lines: [
          {
            product_id: 'REPLACE_WITH_PRODUCT_UUID',
            quantity: '20',
            unit_price: '1000',
          },
        ],
      },
    },
  ],
  null,
  2
);

export const OpeningImportsPage: React.FC = () => {
  const { activeOrg } = useApp();
  const { pushToast, pushError } = useToast();

  const [batchId, setBatchId] = useState(() => generateId());
  const [entriesJson, setEntriesJson] = useState(SAMPLE_ENTRIES);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  if (!activeOrg) return null;

  const runImport = async (dryRun: boolean) => {
    setBusy(true);
    try {
      const parsed = JSON.parse(entriesJson);
      if (!Array.isArray(parsed)) {
        throw new Error('Entries JSON must be an array of { kind, data } objects.');
      }
      const res = await accountingApi.importOpeningBalances(activeOrg.id, {
        batch_id: batchId.trim(),
        dry_run: dryRun,
        entries: parsed,
      });
      setResult(res);
      pushToast({
        level: dryRun ? 'info' : 'success',
        title: dryRun
          ? 'Dry-run validation completed (rolled back)'
          : 'Opening balance drafts committed for review',
      });
    } catch (err) {
      pushError(err, dryRun ? 'Dry-run failed' : 'Import commit failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Controlled Opening Balance Imports"
        subtitle="Validate up to 100 entries / 1,000 lines with dry-run first, then commit reviewable drafts using the same Batch ID."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="form-control flex-1 w-full">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold">Stable Batch UUID *</span>
                </label>
                <input
                  type="text"
                  className="input input-bordered input-sm font-mono"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline gap-1.5"
                onClick={() => setBatchId(generateId())}
              >
                <RefreshCw className="w-3.5 h-3.5" /> New Batch ID
              </button>
            </div>

            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  Manifest Entries JSON (STOCK, AR, AP, JOURNAL)
                </span>
              </label>
              <textarea
                rows={16}
                className="textarea textarea-bordered font-mono text-xs leading-relaxed"
                value={entriesJson}
                onChange={(e) => setEntriesJson(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm gap-1.5"
                disabled={busy}
                onClick={() => runImport(true)}
              >
                <Play className="w-3.5 h-3.5" /> Dry Run Validate
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm gap-1.5"
                disabled={busy}
                onClick={() => runImport(false)}
              >
                <UploadCloud className="w-4 h-4" /> Commit Drafts
              </button>
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 card bg-base-100 border border-base-content/10 shadow-sm">
          <div className="card-body p-5 space-y-3">
            <h2 className="font-bold text-base font-display flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" /> Validation &amp; Commit Response
            </h2>
            <p className="text-xs text-base-content/65">
              Dry runs execute full schema/business validation and roll back created drafts. Commits create drafts in DRAFT status for independent approval.
            </p>
            {result ? (
              <pre className="p-4 rounded-xl bg-base-200 font-mono text-xs overflow-x-auto max-h-[420px]">
                {JSON.stringify(result, null, 2)}
              </pre>
            ) : (
              <div className="p-8 rounded-xl bg-base-200/50 text-center text-xs text-base-content/55">
                Run Dry Run Validate to inspect row checks here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
