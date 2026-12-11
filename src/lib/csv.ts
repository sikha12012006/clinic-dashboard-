import type { Lead, LeadStatus } from '../types/clinic.ts';

const CSV_HEADERS = [
  'Name',
  'Phone',
  'Email',
  'Source',
  'Campaign',
  'Treatment',
  'Status',
  'Follow-Up Date',
  'Expected Revenue',
  'Grafts Estimate',
  'Assigned To',
  'Notes',
] as const;

const VALID_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Consultation Booked',
  'Converted',
  'Lost',
];

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function leadsToCsv(leads: Lead[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const rows = leads.map((lead) =>
    [
      escapeCsvCell(lead.name),
      escapeCsvCell(lead.phone),
      escapeCsvCell(lead.email),
      escapeCsvCell(lead.source),
      escapeCsvCell(lead.campaignName),
      escapeCsvCell(lead.treatment),
      escapeCsvCell(lead.status),
      escapeCsvCell(lead.followUpDate),
      escapeCsvCell(lead.expectedRevenue),
      escapeCsvCell(lead.graftsEstimate),
      escapeCsvCell(lead.assignedTo),
      escapeCsvCell(lead.notes),
    ].join(','),
  );
  return [headerLine, ...rows].join('\r\n');
}

export function leadsToSheetRows(leads: Lead[]): string[][] {
  return [
    [...CSV_HEADERS],
    ...leads.map((lead) => [
      lead.name,
      lead.phone,
      lead.email ?? '',
      lead.source,
      lead.campaignName ?? '',
      lead.treatment,
      lead.status,
      lead.followUpDate,
      String(lead.expectedRevenue),
      String(lead.graftsEstimate ?? 0),
      lead.assignedTo ?? '',
      lead.notes ?? '',
    ]),
  ];
}

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvText(csvText: string): Array<Omit<Lead, 'id'>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];
  const rows = lines.map(parseCsvLine);
  return mapRowsToLeads(rows, 'CSV Import');
}

export function mapRowsToLeads(
  rows: string[][],
  defaultSource = 'Google Sheets Import',
): Array<Omit<Lead, 'id'>> {
  if (rows.length < 2) return [];
  const headerRow = rows[0].map((h) => h.toLowerCase().trim());

  const findCol = (aliases: string[]) =>
    headerRow.findIndex((h) => aliases.some((a) => h.includes(a)));

  const idxName = findCol(['name', 'patient', 'lead']);
  const idxPhone = findCol(['phone', 'mobile', 'contact', 'tel']);
  const idxEmail = findCol(['email', 'mail']);
  const idxSource = findCol(['source', 'channel', 'platform']);
  const idxCampaign = findCol(['campaign']);
  const idxTreatment = findCol(['treatment', 'procedure', 'service']);
  const idxStatus = findCol(['status', 'stage']);
  const idxFollowUp = findCol(['follow', 'date']);
  const idxRevenue = findCol(['revenue', 'value', 'amount', 'price']);
  const idxGrafts = findCol(['graft']);
  const idxAssigned = findCol(['assign', 'owner', 'coordinator']);
  const idxNotes = findCol(['note', 'comment']);

  const today = new Date().toISOString().slice(0, 10);

  return rows
    .slice(1)
    .map((cells): Omit<Lead, 'id'> | null => {
      const name = (idxName >= 0 ? cells[idxName] : cells[0])?.trim() || '';
      if (!name) return null;

      const rawStatus = (idxStatus >= 0 ? cells[idxStatus] : 'New')?.trim() || 'New';
      const matchedStatus =
        VALID_STATUSES.find((s) => s.toLowerCase() === rawStatus.toLowerCase()) ?? 'New';

      const rawRevenue = (idxRevenue >= 0 ? cells[idxRevenue] : '5000') ?? '5000';
      const parsedRevenue = Number(rawRevenue.replace(/[^0-9.]/g, ''));

      const rawGrafts = (idxGrafts >= 0 ? cells[idxGrafts] : '2500') ?? '2500';
      const parsedGrafts = Number(rawGrafts.replace(/[^0-9]/g, ''));

      return {
        name,
        phone: (idxPhone >= 0 ? cells[idxPhone] : cells[1])?.trim() || 'Not provided',
        email: (idxEmail >= 0 ? cells[idxEmail] : '')?.trim() || null,
        source: (idxSource >= 0 ? cells[idxSource] : '')?.trim() || defaultSource,
        campaignName: (idxCampaign >= 0 ? cells[idxCampaign] : '')?.trim() || null,
        treatment:
          (idxTreatment >= 0 ? cells[idxTreatment] : '')?.trim() || 'FUE Hair Transplant',
        status: matchedStatus,
        followUpDate: (idxFollowUp >= 0 ? cells[idxFollowUp] : '')?.trim() || today,
        expectedRevenue: Number.isFinite(parsedRevenue) && parsedRevenue > 0 ? parsedRevenue : 5000,
        graftsEstimate: Number.isFinite(parsedGrafts) ? parsedGrafts : 2500,
        assignedTo: (idxAssigned >= 0 ? cells[idxAssigned] : '')?.trim() || null,
        notes: (idxNotes >= 0 ? cells[idxNotes] : '')?.trim() || null,
      };
    })
    .filter((item): item is Omit<Lead, 'id'> => item !== null);
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
