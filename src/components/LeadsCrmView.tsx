import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { leadsToCsv, triggerCsvDownload } from '../lib/csv.ts';
import type { Lead, LeadStatus, UserRole } from '../types/clinic.ts';

interface LeadsCrmViewProps {
  leads: Lead[];
  loading: boolean;
  userRole: UserRole;
  isDemoMode: boolean;
  onAddLead: (payload: Omit<Lead, 'id'>) => Promise<void>;
  onUpdateLead: (id: number, patch: Partial<Lead>) => Promise<void>;
  onDeleteLead: (id: number) => Promise<void>;
}

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Consultation Booked',
  'Converted',
  'Lost',
];

const TREATMENTS = [
  'FUE Hair Transplant',
  'DHI Implantation',
  'FUT Strip Surgery',
  'PRP Hair Restoration',
  'Beard & Eyebrow Transplant',
  'Scalp Micropigmentation',
];

const LEAD_SOURCES = [
  'Meta Ads - Instagram',
  'Meta Ads - Facebook',
  'Google Search Ads',
  'Google Display',
  'YouTube Ads',
  'Organic / Referral',
  'Google Sheets Import',
];

const STATUS_STYLE: Record<LeadStatus, string> = {
  New: 'border-slate-200 bg-slate-100 text-slate-800',
  Contacted: 'border-sky-200 bg-sky-50 text-sky-800',
  'Consultation Booked': 'border-amber-200 bg-amber-50 text-amber-800',
  Converted: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Lost: 'border-rose-200 bg-rose-50 text-rose-800',
};

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

const EMPTY_FORM: Omit<Lead, 'id'> = {
  name: '',
  phone: '',
  email: '',
  source: 'Meta Ads - Instagram',
  campaignName: '',
  treatment: 'FUE Hair Transplant',
  status: 'New',
  followUpDate: new Date().toISOString().slice(0, 10),
  expectedRevenue: 5800,
  graftsEstimate: 2800,
  notes: '',
  assignedTo: 'Hannah Brooks',
};

export const LeadsCrmView: React.FC<LeadsCrmViewProps> = ({
  leads,
  loading,
  userRole,
  isDemoMode,
  onAddLead,
  onUpdateLead,
  onDeleteLead,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | LeadStatus>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [formState, setFormState] = useState<Omit<Lead, 'id'>>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canEdit = isDemoMode || ['admin', 'manager', 'coordinator'].includes(userRole);
  const canDelete = isDemoMode || ['admin', 'manager'].includes(userRole);

  const uniqueSources = useMemo(() => {
    const set = new Set(leads.map((l) => l.source));
    return ['All', ...Array.from(set).sort()];
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter !== 'All' && lead.status !== statusFilter) return false;
      if (sourceFilter !== 'All' && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.email ?? '').toLowerCase().includes(q) ||
        lead.treatment.toLowerCase().includes(q) ||
        lead.source.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, statusFilter, sourceFilter]);

  const openCreateModal = () => {
    setEditingLead(null);
    setFormState({ ...EMPTY_FORM, followUpDate: new Date().toISOString().slice(0, 10) });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setFormState({
      name: lead.name,
      phone: lead.phone,
      email: lead.email ?? '',
      source: lead.source,
      campaignName: lead.campaignName ?? '',
      treatment: lead.treatment,
      status: lead.status,
      followUpDate: lead.followUpDate,
      expectedRevenue: lead.expectedRevenue,
      graftsEstimate: lead.graftsEstimate ?? 2500,
      notes: lead.notes ?? '',
      assignedTo: lead.assignedTo ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formState.name.trim() || !formState.phone.trim()) {
      setFormError('Patient name and contact number are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingLead) {
        await onUpdateLead(editingLead.id, formState);
      } else {
        await onAddLead(formState);
      }
      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteLead(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = leadsToCsv(filteredLeads);
    triggerCsvDownload(`hairgrowth-leads-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Lead Management CRM
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track patient inquiries from initial ad click through surgical consultation and conversion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Patient Lead</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name, phone, treatment, or source..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="source-filter" className="text-xs font-medium text-slate-500">
              Source
            </label>
            <select
              id="source-filter"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              {uniqueSources.map((src) => (
                <option key={src} value={src}>
                  {src === 'All' ? 'All Lead Sources' : src}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          {(['All', ...LEAD_STATUSES] as const).map((status) => {
            const count =
              status === 'All'
                ? leads.length
                : leads.filter((l) => l.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {status} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* CRM Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Lead Name</th>
                <th className="px-3 py-3">Contact Number</th>
                <th className="px-3 py-3">Lead Source</th>
                <th className="px-3 py-3">Interested Treatment</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Follow-Up</th>
                <th className="px-3 py-3 text-right">Expected Revenue</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center">
                    <p className="font-display text-sm font-semibold text-slate-900">
                      No matching patient leads found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your search filters or add a new patient inquiry.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('All');
                          setSourceFilter('All');
                        }}
                        className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Reset Filters
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="h-9 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Add Patient Lead
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{lead.name}</p>
                      <p className="text-xs text-slate-500">
                        {lead.assignedTo ? `Coordinator: ${lead.assignedTo}` : lead.email || 'No email'}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {lead.phone}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-700">
                      <p className="font-medium text-slate-800">{lead.source}</p>
                      {lead.campaignName && (
                        <p className="text-slate-500 line-clamp-1 max-w-[180px]">
                          {lead.campaignName}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-700">
                      <p className="font-medium text-slate-800">{lead.treatment}</p>
                      {lead.graftsEstimate ? (
                        <p className="font-mono text-slate-500 tabular-nums">
                          ~{lead.graftsEstimate.toLocaleString()} grafts
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3.5">
                      {canEdit ? (
                        <select
                          aria-label={`Status for ${lead.name}`}
                          value={lead.status}
                          onChange={(e) =>
                            onUpdateLead(lead.id, { status: e.target.value as LeadStatus })
                          }
                          className={`h-8 rounded-md border px-2 text-xs font-medium focus:outline-2 focus:outline-teal-700 ${STATUS_STYLE[lead.status]}`}
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700">{lead.status}</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {lead.followUpDate}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(lead.expectedRevenue)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(lead)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${lead.name}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(lead)}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            aria-label={`Delete ${lead.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Lead Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {editingLead ? `Edit Lead · ${editingLead.name}` : 'Add New Patient Lead'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Lead Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="e.g. Jordan Patel"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    placeholder="+1 (415) 555-0192"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    value={formState.email ?? ''}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="patient@example.com"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Lead Source *
                  </label>
                  <select
                    value={formState.source}
                    onChange={(e) => setFormState({ ...formState, source: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {LEAD_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Interested Treatment *
                  </label>
                  <select
                    value={formState.treatment}
                    onChange={(e) => setFormState({ ...formState, treatment: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {TREATMENTS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Lead Status *
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value as LeadStatus })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Follow-Up Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.followUpDate}
                    onChange={(e) => setFormState({ ...formState, followUpDate: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Expected Revenue ($) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    required
                    value={formState.expectedRevenue}
                    onChange={(e) =>
                      setFormState({ ...formState, expectedRevenue: Number(e.target.value) })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Est. Grafts
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={formState.graftsEstimate ?? 0}
                    onChange={(e) =>
                      setFormState({ ...formState, graftsEstimate: Number(e.target.value) })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Coordinator / Notes
                </label>
                <textarea
                  rows={2}
                  value={formState.notes ?? ''}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  placeholder="Norwood stage, graft quote, financing notes..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingLead ? 'Save Changes' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete patient lead?"
        description={
          deleteTarget
            ? `Permanently remove ${deleteTarget.name} (${deleteTarget.treatment}) from the clinic CRM?`
            : ''
        }
        confirmLabel="Delete Lead"
        tone="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
