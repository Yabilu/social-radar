import type { RawContactRow } from '../types';

export const DEFAULT_SPREADSHEET_ID =
  import.meta.env.VITE_SPREADSHEET_ID?.trim() ||
  '1GhCo6gKaTe8-lNZX6vC1qYw_M5DE9K7AyP_0vGoinrc';

export const DEFAULT_SHEET_NAME = 'Tabellenblatt1';
export const DEFAULT_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class AuthExpiredError extends Error {
  constructor(message = 'Deine Google-Sitzung ist abgelaufen. Bitte kurz neu verbinden.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

function escapeSheetTitle(sheetName: string): string {
  const escaped = sheetName.replace(/'/g, "''");
  return `'${escaped}'`;
}

async function sheetsFetch<T>(
  accessToken: string,
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new AuthExpiredError();
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      detail = errBody?.error?.message || '';
    } catch {
      detail = await response.text();
    }
    throw new Error(
      detail
        ? `Google Sheets API Fehler (${response.status}): ${detail}`
        : `Google Sheets API Fehler (${response.status})`
    );
  }

  return (await response.json()) as T;
}

export async function detectFirstSheetTitle(
  accessToken: string,
  spreadsheetId: string
): Promise<string> {
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=sheets.properties.title`;
  const data = await sheetsFetch<{
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(accessToken, url);
  const firstTitle = data.sheets?.[0]?.properties?.title;
  if (!firstTitle) {
    throw new Error('Kein Tabellenblatt in der Google-Sheets-Datei gefunden.');
  }
  return firstTitle;
}

export async function fetchContactRows(
  accessToken: string,
  spreadsheetId: string,
  preferredSheetName: string
): Promise<{ rows: RawContactRow[]; resolvedSheetName: string; maxSheetRow: number }> {
  let sheetName = preferredSheetName.trim() || DEFAULT_SHEET_NAME;

  const loadFromSheet = async (targetSheet: string) => {
    const range = `${escapeSheetTitle(targetSheet)}!A1:F1000`;
    const url = `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_STRING`;
    return sheetsFetch<{ values?: string[][] }>(accessToken, url);
  };

  let data: { values?: string[][] };
  try {
    data = await loadFromSheet(sheetName);
  } catch (err) {
    if (err instanceof AuthExpiredError) throw err;
    sheetName = await detectFirstSheetTitle(accessToken, spreadsheetId);
    data = await loadFromSheet(sheetName);
  }

  const allValues = data.values ?? [];
  const rows: RawContactRow[] = [];
  let maxSheetRow = Math.max(1, allValues.length);

  for (let i = 1; i < allValues.length; i++) {
    const sheetRowNumber = i + 1;
    const cells = allValues[i] ?? [];
    const name = (cells[0] ?? '').trim();
    if (!name) continue;

    maxSheetRow = Math.max(maxSheetRow, sheetRowNumber);
    rows.push({
      sheetRowNumber,
      name,
      lastContactRaw: (cells[1] ?? '').trim(),
      rhythmWeeksRaw: (cells[2] ?? '').trim(),
      birthdayRaw: (cells[3] ?? '').trim(),
      notes: (cells[4] ?? '').trim(),
      category: (cells[5] ?? '').trim(),
    });
  }

  return { rows, resolvedSheetName: sheetName, maxSheetRow };
}

export async function batchUpdateLastContact(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  updates: Array<{ sheetRowNumber: number; dateValue: string }>
): Promise<void> {
  if (updates.length === 0) return;

  const sheetPrefix = escapeSheetTitle(sheetName);

  if (updates.length === 1) {
    const { sheetRowNumber, dateValue } = updates[0];
    const range = `${sheetPrefix}!B${sheetRowNumber}`;
    const url = `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
    await sheetsFetch(accessToken, url, {
      method: 'PUT',
      body: JSON.stringify({ values: [[dateValue]] }),
    });
    return;
  }

  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;
  await sheetsFetch(accessToken, url, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: updates.map((u) => ({
        range: `${sheetPrefix}!B${u.sheetRowNumber}`,
        values: [[u.dateValue]],
      })),
    }),
  });
}

export async function updateContactCells(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  sheetRowNumber: number,
  changes: {
    lastContactRaw?: string;
    rhythmWeeks?: number;
    birthdayRaw?: string;
    notes?: string;
    category?: string;
  }
): Promise<void> {
  const sheetPrefix = escapeSheetTitle(sheetName);
  const data: Array<{ range: string; values: Array<Array<string | number>> }> = [];

  if (changes.lastContactRaw !== undefined) {
    data.push({
      range: `${sheetPrefix}!B${sheetRowNumber}`,
      values: [[changes.lastContactRaw]],
    });
  }
  if (changes.rhythmWeeks !== undefined) {
    data.push({
      range: `${sheetPrefix}!C${sheetRowNumber}`,
      values: [[changes.rhythmWeeks]],
    });
  }
  if (changes.birthdayRaw !== undefined) {
    data.push({
      range: `${sheetPrefix}!D${sheetRowNumber}`,
      values: [[changes.birthdayRaw]],
    });
  }
  if (changes.notes !== undefined) {
    data.push({
      range: `${sheetPrefix}!E${sheetRowNumber}`,
      values: [[changes.notes]],
    });
  }
  if (changes.category !== undefined) {
    data.push({
      range: `${sheetPrefix}!F${sheetRowNumber}`,
      values: [[changes.category]],
    });
  }

  if (data.length === 0) return;

  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;
  await sheetsFetch(accessToken, url, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });
}

export async function addNewContactRow(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  targetRowNumber: number,
  contact: {
    name: string;
    lastContactRaw: string;
    rhythmWeeks: number;
    birthdayRaw: string;
    notes: string;
    category: string;
  }
): Promise<void> {
  const range = `${escapeSheetTitle(sheetName)}!A${targetRowNumber}:F${targetRowNumber}`;
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;

  await sheetsFetch(accessToken, url, {
    method: 'PUT',
    body: JSON.stringify({
      values: [
        [
          contact.name.trim(),
          contact.lastContactRaw.trim(),
          contact.rhythmWeeks,
          contact.birthdayRaw.trim(),
          contact.notes.trim(),
          contact.category.trim(),
        ],
      ],
    }),
  });
}
