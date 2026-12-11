import type { Lead } from '../types/clinic.ts';
import { leadsToSheetRows, mapRowsToLeads } from './csv.ts';

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: Array<{ sheetId: number; title: string }>;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  return trimmed;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetIdOrUrl: string,
  accessToken: string,
): Promise<SpreadsheetMetadata> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('Please enter a valid Google Spreadsheet URL or ID.');
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}?fields=spreadsheetId,properties.title,sheets.properties`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || 'Unable to read Google Spreadsheet metadata. Check permissions and ID.',
    );
  }

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    sheets: Array.isArray(data.sheets)
      ? data.sheets.map((s: any) => ({
          sheetId: s.properties?.sheetId ?? 0,
          title: s.properties?.title ?? 'Leads',
        }))
      : [],
  };
}

export async function importLeadsFromGoogleSheet(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string,
): Promise<Array<Omit<Lead, 'id'>>> {
  const range = `${sheetTitle}!A1:L250`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to read rows from Google Sheet.');
  }

  const values = Array.isArray(data.values) ? (data.values as string[][]) : [];
  return mapRowsToLeads(values, 'Google Sheets Import');
}

export async function createGoogleSheetWithLeads(
  title: string,
  leads: Lead[],
  accessToken: string,
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; rowCount: number }> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: 'Clinic Leads' } }],
    }),
  });

  const created = await createRes.json();
  if (!createRes.ok) {
    throw new Error(created?.error?.message || 'Failed to create Google Sheet.');
  }

  const spreadsheetId = created.spreadsheetId as string;
  const rows = leadsToSheetRows(leads);
  const range = `'Clinic Leads'!A1:L${rows.length}`;

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    },
  );

  const updated = await updateRes.json();
  if (!updateRes.ok) {
    throw new Error(updated?.error?.message || 'Created sheet, but failed to write lead rows.');
  }

  return {
    spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl as string,
    rowCount: leads.length,
  };
}

export async function overwriteGoogleSheetWithLeads(
  spreadsheetId: string,
  sheetTitle: string,
  leads: Lead[],
  accessToken: string,
): Promise<{ updatedCells: number; rowCount: number }> {
  const rows = leadsToSheetRows(leads);
  const clearRange = `'${sheetTitle}'!A1:Z500`;

  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(clearRange)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    },
  );

  if (!clearRes.ok) {
    const err = await clearRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to clear target tab before syncing.');
  }

  const writeRange = `'${sheetTitle}'!A1:L${rows.length}`;
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    },
  );

  const data = await writeRes.json();
  if (!writeRes.ok) {
    throw new Error(data?.error?.message || 'Failed to write leads to Google Sheet.');
  }

  return {
    updatedCells: Number(data.updatedCells ?? rows.length * 12),
    rowCount: leads.length,
  };
}
