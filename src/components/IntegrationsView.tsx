import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { leadsToCsv, parseCsvText, triggerCsvDownload } from '../lib/csv.ts';
import {
  createGoogleSheetWithLeads,
  fetchSpreadsheetMetadata,
  importLeadsFromGoogleSheet,
  overwriteGoogleSheetWithLeads,
  type SpreadsheetMetadata,
} from '../lib/googleSheets.ts';
import { getSheetsAccessToken } from '../lib/firebase.ts';
import type { Lead, UserRole } from '../types/clinic.ts';

interface IntegrationsViewProps {
  leads: Lead[];
  isDemoMode: boolean;
  userRole: UserRole;
  onImportLeads: (rows: Array<Omit<Lead, 'id'>>) => Promise<number>;
  onConnectGoogleSheets: () => Promise<void>;
}

const SAMPLE_CSV = [
  'Name,Phone,Email,Source,Campaign,Treatment,Status,Follow-Up Date,Expected Revenue,Grafts Estimate,Assigned To,Notes',
  'Liam Carter,+1 (415) 301-8892,liam.carter@example.com,Meta Ads - Instagram,DHI Natural Hairline,DHI Implantation,New,2026-12-15,5900,2700,Hannah Brooks,Requested weekend consultation',
  'Vikram Rao,+1 (650) 442-1190,vikram.r@example.com,Google Search Ads,FUE High-Intent Search,FUE Hair Transplant,Consultation Booked,2026-12-16,6800,3400,Dr. Elena Rostova,Norwood 4 hairline + crown',
].join('\r\n');

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  leads,
  isDemoMode,
  userRole,
  onImportLeads,
  onConnectGoogleSheets,
}) => {
  // CSV Import State
  const [csvPreview, setCsvPreview] = useState<Array<Omit<Lead, 'id'>>>([]);
  const [csvFilename, setCsvFilename] = useState<string>('');
  const [csvBusy, setCsvBusy] = useState(false);

  // Google Sheets State
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState(
    `HairGrowth Leads Export (${new Date().toISOString().slice(0, 10)})`,
  );
  const [sheetPreview, setSheetPreview] = useState<Array<Omit<Lead, 'id'>>>([]);
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const [createdSheetUrl, setCreatedSheetUrl] = useState<string | null>(null);

  // Confirmation Dialog for mutating Google Sheets writes
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);

  // Feedback
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const canImport = isDemoMode || ['admin', 'manager', 'coordinator'].includes(userRole);
  const accessToken = getSheetsAccessToken();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFilename(file.name);
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (parsed.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No valid lead rows found in that CSV file. Check the header columns.',
      });
      setCsvPreview([]);
      return;
    }
    setCsvPreview(parsed);
  };

  const handleCommitCsvImport = async () => {
    if (csvPreview.length === 0) return;
    setCsvBusy(true);
    setFeedback(null);
    try {
      const count = await onImportLeads(csvPreview);
      setFeedback({
        type: 'success',
        text: `Imported ${count} patient leads from ${csvFilename || 'CSV'} into your CRM.`,
      });
      setCsvPreview([]);
      setCsvFilename('');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import CSV rows.',
      });
    } finally {
      setCsvBusy(false);
    }
  };

  const handleDownloadCsv = () => {
    triggerCsvDownload(
      `hairgrowth-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      leadsToCsv(leads),
    );
  };

  const handleDownloadTemplate = () => {
    triggerCsvDownload('hairgrowth-leads-template.csv', SAMPLE_CSV);
  };

  const handleDiscoverSheet = async () => {
    if (!accessToken) {
      setFeedback({
        type: 'error',
        text: 'Please sign in with Google first to connect Google Sheets.',
      });
      return;
    }
    setSheetsBusy(true);
    setFeedback(null);
    setSheetPreview([]);
    try {
      const meta = await fetchSpreadsheetMetadata(sheetUrlInput, accessToken);
      setSheetMeta(meta);
      setSelectedTab(meta.sheets[0]?.title || '');
      setFeedback({
        type: 'success',
        text: `Connected to "${meta.title}" (${meta.sheets.length} tab${
          meta.sheets.length === 1 ? '' : 's'
        } found).`,
      });
    } catch (err: unknown) {
      setSheetMeta(null);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to inspect Google Spreadsheet.',
      });
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleReadSheetRows = async () => {
    if (!accessToken || !sheetMeta || !selectedTab) return;
    setSheetsBusy(true);
    setFeedback(null);
    try {
      const parsed = await importLeadsFromGoogleSheet(
        sheetMeta.spreadsheetId,
        selectedTab,
        accessToken,
      );
      if (parsed.length === 0) {
        setFeedback({
          type: 'error',
          text: `Tab "${selectedTab}" did not contain recognizable lead rows with a header.`,
        });
        setSheetPreview([]);
      } else {
        setSheetPreview(parsed);
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to read rows from Google Sheet.',
      });
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleCommitSheetImport = async () => {
    if (sheetPreview.length === 0) return;
    setSheetsBusy(true);
    setFeedback(null);
    try {
      const count = await onImportLeads(sheetPreview);
      setFeedback({
        type: 'success',
        text: `Imported ${count} leads from Google Sheets tab "${selectedTab}".`,
      });
      setSheetPreview([]);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import Google Sheet leads.',
      });
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleConfirmCreateSheet = async () => {
    if (!accessToken) return;
    setSheetsBusy(true);
    setFeedback(null);
    try {
      const result = await createGoogleSheetWithLeads(
        newSheetTitle.trim() || 'HairGrowth Clinic Leads',
        leads,
        accessToken,
      );
      setCreatedSheetUrl(result.spreadsheetUrl);
      setConfirmCreateOpen(false);
      setFeedback({
        type: 'success',
        text: `Created Google Sheet and exported ${result.rowCount} clinic leads.`,
      });
    } catch (err: unknown) {
      setConfirmCreateOpen(false);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create Google Sheet.',
      });
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleConfirmOverwriteSheet = async () => {
    if (!accessToken || !sheetMeta || !selectedTab) return;
    setSheetsBusy(true);
    setFeedback(null);
    try {
      const res = await overwriteGoogleSheetWithLeads(
        sheetMeta.spreadsheetId,
        selectedTab,
        leads,
        accessToken,
      );
      setConfirmOverwriteOpen(false);
      setFeedback({
        type: 'success',
        text: `Synced ${res.rowCount} leads (${res.updatedCells} cells updated) into "${sheetMeta.title}" → "${selectedTab}".`,
      });
    } catch (err: unknown) {
      setConfirmOverwriteOpen(false);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update Google Sheet.',
      });
    } finally {
      setSheetsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          CSV &amp; Google Sheets Integration
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Import new patient leads or export your CRM pipeline via RFC-4180 CSV files and live Google Sheets sync.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* CSV Import / Export Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                CSV Import &amp; Export
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Works offline or with your live PostgreSQL database ({leads.length} leads ready to export)
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Download Sample CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Export {leads.length} Leads to CSV</span>
            </button>

            {canImport && (
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0">
                <Upload className="h-4 w-4" />
                <span>Select CSV File to Import</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {csvPreview.length > 0 && (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800">
                  Preview: {csvPreview.length} leads parsed from {csvFilename}
                </p>
                <button
                  type="button"
                  onClick={handleCommitCsvImport}
                  disabled={csvBusy}
                  className="h-9 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {csvBusy ? 'Importing...' : `Confirm Import (${csvPreview.length})`}
                </button>
              </div>
              <div className="max-h-48 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Phone</th>
                      <th className="px-3 py-2">Treatment</th>
                      <th className="px-3 py-2 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvPreview.slice(0, 8).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{row.phone}</td>
                        <td className="px-3 py-2 text-slate-700">{row.treatment}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-800">
                          ${row.expectedRevenue.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Google Sheets Sync Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Google Sheets Live Sync
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Create new clinic spreadsheets or sync &amp; import rows from existing Google Sheets
              </p>
            </div>
            <FileSpreadsheet className="h-5 w-5 text-emerald-700 shrink-0" />
          </div>

          {!accessToken ? (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Connect your Google account with spreadsheet permissions to create, read, and sync clinic lead spreadsheets directly from HairGrowth Analytics AI.
              </p>
              <button
                type="button"
                onClick={onConnectGoogleSheets}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    Sign in with Google for Sheets
                  </span>
                </div>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Export to New Google Sheet */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Export CRM to a New Google Spreadsheet
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                    placeholder="Spreadsheet title"
                  />
                  <button
                    type="button"
                    onClick={() => setConfirmCreateOpen(true)}
                    disabled={sheetsBusy}
                    className="h-10 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    Create &amp; Export
                  </button>
                </div>
                {createdSheetUrl && (
                  <a
                    href={createdSheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
                  >
                    <span>Open Created Google Sheet</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {/* Connect Existing Spreadsheet for Import or Overwrite Sync */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <label className="block text-xs font-medium text-slate-700">
                  Or Connect Existing Google Sheet (URL or Spreadsheet ID)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={sheetUrlInput}
                    onChange={(e) => setSheetUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleDiscoverSheet}
                    disabled={sheetsBusy || !sheetUrlInput.trim()}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${sheetsBusy ? 'animate-spin' : ''}`} />
                    <span>Load Tabs</span>
                  </button>
                </div>

                {sheetMeta && (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{sheetMeta.title}</p>
                        <p className="text-xs text-slate-500">Select target sheet tab</p>
                      </div>
                      <select
                        value={selectedTab}
                        onChange={(e) => setSelectedTab(e.target.value)}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
                      >
                        {sheetMeta.sheets.map((tab) => (
                          <option key={tab.sheetId} value={tab.title}>
                            {tab.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {canImport && (
                        <button
                          type="button"
                          onClick={handleReadSheetRows}
                          disabled={sheetsBusy || !selectedTab}
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                        >
                          Preview Rows to Import
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmOverwriteOpen(true)}
                        disabled={sheetsBusy || !selectedTab}
                        className="h-9 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        Overwrite Tab with {leads.length} Leads
                      </button>
                    </div>
                  </div>
                )}

                {sheetPreview.length > 0 && (
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-800">
                        Found {sheetPreview.length} rows in &ldquo;{selectedTab}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={handleCommitSheetImport}
                        disabled={sheetsBusy}
                        className="h-9 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        Import into CRM ({sheetPreview.length})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Explicit Confirmations for Google Sheets Mutations */}
      <ConfirmDialog
        open={confirmCreateOpen}
        title="Create new Google Spreadsheet?"
        description="This will create a new spreadsheet in your Google Drive and write your clinic's lead records into it."
        details={[
          `Spreadsheet Title: ${newSheetTitle}`,
          `Tab Name: Clinic Leads`,
          `Rows to Export: ${leads.length} patient leads`,
        ]}
        confirmLabel="Create & Export Sheet"
        busy={sheetsBusy}
        onConfirm={handleConfirmCreateSheet}
        onCancel={() => setConfirmCreateOpen(false)}
      />

      <ConfirmDialog
        open={confirmOverwriteOpen}
        title="Overwrite Google Sheet tab?"
        description="This action clears existing cell contents in the selected Google Sheet tab and writes the current CRM lead table."
        details={[
          `Spreadsheet: ${sheetMeta?.title ?? ''}`,
          `Target Tab: ${selectedTab}`,
          `Rows to Write: ${leads.length} patient leads`,
        ]}
        confirmLabel="Confirm Overwrite"
        tone="danger"
        busy={sheetsBusy}
        onConfirm={handleConfirmOverwriteSheet}
        onCancel={() => setConfirmOverwriteOpen(false)}
      />
    </div>
  );
};
