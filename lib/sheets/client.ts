import "server-only";

import { google, sheets_v4 } from "googleapis";
import { SHEET_NAMES } from "@/lib/constants";

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive",
];

function getAuth() {
  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    },
    scopes: SCOPES,
  });
}

function getSheetsClient(): sheets_v4.Sheets {
  const auth = getAuth();
  return google.sheets({ version: "v4", auth });
}

// FIX 1: Đọc cả GOOGLE_SHEET_ID lẫn GOOGLE_SPREADSHEET_ID
const SPREADSHEET_ID = (process.env.GOOGLE_SHEET_ID ||
  process.env.GOOGLE_SPREADSHEET_ID)!;

export async function sheetGetAll<T extends Record<string, string>>(
  sheetName: string,
): Promise<T[]> {
  const sheets = getSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
  });

  const rows = response.data.values;
  if (!rows || rows.length < 2) return [];

  const headers = rows[0] as string[];
  return rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] ?? "";
    });
    return obj as T;
  });
}

export async function sheetFindOne<T extends Record<string, string>>(
  sheetName: string,
  predicate: (item: T) => boolean,
): Promise<T | null> {
  const all = await sheetGetAll<T>(sheetName);
  return all.find(predicate) ?? null;
}

export async function sheetAppend(
  sheetName: string,
  data: Record<string, string | number | boolean>,
): Promise<void> {
  const sheets = getSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!1:1`,
  });
  const headers = response.data.values?.[0] as string[] | undefined;
  if (!headers) throw new Error(`Sheet "${sheetName}" chưa có headers`);

  const row = headers.map((h) => String(data[h] ?? ""));

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] },
  });
}

export async function sheetUpdate(
  sheetName: string,
  id: string,
  updates: Record<string, string | number | boolean>,
): Promise<void> {
  const sheets = getSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
  });

  const rows = response.data.values;
  if (!rows || rows.length < 2) return;

  const headers = rows[0] as string[];
  const idIndex = headers.indexOf("id");
  if (idIndex === -1) throw new Error(`Sheet "${sheetName}" không có cột id`);

  const rowIndex = rows.findIndex((row, i) => i > 0 && row[idIndex] === id);
  if (rowIndex === -1)
    throw new Error(`Không tìm thấy id="${id}" trong sheet "${sheetName}"`);

  const updatedRow = [...rows[rowIndex]];
  Object.entries(updates).forEach(([key, value]) => {
    const colIndex = headers.indexOf(key);
    if (colIndex !== -1) updatedRow[colIndex] = String(value);
  });

  const sheetRowNumber = rowIndex + 1;
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${sheetRowNumber}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [updatedRow] },
  });
}

export async function sheetFilter<T extends Record<string, string>>(
  sheetName: string,
  filters: Partial<Record<keyof T, string>>,
): Promise<T[]> {
  const all = await sheetGetAll<T>(sheetName);
  return all.filter((item) =>
    Object.entries(filters).every(
      ([key, value]) => item[key as keyof T] === value,
    ),
  );
}

export const db = {
  users: {
    getAll: () => sheetGetAll(SHEET_NAMES.USERS),
    findById: (id: string) =>
      sheetFindOne(SHEET_NAMES.USERS, (u) => u.id === id),
    findByEmail: (email: string) =>
      sheetFindOne(
        SHEET_NAMES.USERS,
        (u) => u.email?.trim().toLowerCase() === email.trim().toLowerCase(),
      ),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.USERS, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.USERS, id, data),
    // FIX 2: filter is_active không phân biệt hoa/thường
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.USERS, filters).then((users) =>
        filters.system_role
          ? users.filter(
              (u) =>
                u.system_role?.toUpperCase() ===
                filters.system_role?.toUpperCase(),
            )
          : users,
      ),
  },
  topics: {
    getAll: () => sheetGetAll(SHEET_NAMES.TOPICS),
    findById: (id: string) =>
      sheetFindOne(SHEET_NAMES.TOPICS, (t) => t.id === id),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.TOPICS, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.TOPICS, id, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.TOPICS, filters),
  },
  scores: {
    getAll: () => sheetGetAll(SHEET_NAMES.SCORES),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.SCORES, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.SCORES, id, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.SCORES, filters),
  },
  statusHistories: {
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.TOPIC_STATUS_HISTORIES, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.TOPIC_STATUS_HISTORIES, filters),
  },
  files: {
    getAll: () => sheetGetAll(SHEET_NAMES.FILES),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.FILES, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.FILES, filters),
  },
  committees: {
    getAll: () => sheetGetAll(SHEET_NAMES.COMMITTEE_ASSIGNMENTS),
    findByTopic: (topicId: string) =>
      sheetFindOne(
        SHEET_NAMES.COMMITTEE_ASSIGNMENTS,
        (c) => c.topic_id === topicId,
      ),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.COMMITTEE_ASSIGNMENTS, data),
  },
  revisions: {
    getAll: () => sheetGetAll(SHEET_NAMES.REVISIONS),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.REVISIONS, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.REVISIONS, id, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.REVISIONS, filters),
  },
  notifications: {
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.NOTIFICATIONS, data),
    filter: (filters: Record<string, string>) =>
      sheetFilter(SHEET_NAMES.NOTIFICATIONS, filters),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.NOTIFICATIONS, id, data),
  },
  auditLogs: {
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.AUDIT_LOGS, data),
    getAll: () => sheetGetAll(SHEET_NAMES.AUDIT_LOGS),
  },
  quotas: {
    getAll: () => sheetGetAll(SHEET_NAMES.LECTURER_QUOTAS),
    findByLecturer: (
      lecturerId: string,
      academicYear: string,
      semester: string,
    ) =>
      sheetFindOne(
        SHEET_NAMES.LECTURER_QUOTAS,
        (q) =>
          q.lecturer_id === lecturerId &&
          q.academic_year === academicYear &&
          q.semester === semester,
      ),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.LECTURER_QUOTAS, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.LECTURER_QUOTAS, id, data),
  },
  terms: {
    getAll: () => sheetGetAll(SHEET_NAMES.ACADEMIC_TERMS),
    // FIX 3: is_active không phân biệt hoa/thường (TRUE vs true)
    getActive: () =>
      sheetFindOne(
        SHEET_NAMES.ACADEMIC_TERMS,
        (t) => t.is_active?.toString().toUpperCase() === "TRUE",
      ),
    create: (data: Record<string, string | number | boolean>) =>
      sheetAppend(SHEET_NAMES.ACADEMIC_TERMS, data),
    update: (id: string, data: Record<string, string | number | boolean>) =>
      sheetUpdate(SHEET_NAMES.ACADEMIC_TERMS, id, data),
  },
};
