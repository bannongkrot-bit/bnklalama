import { DEFAULT_QUOTAS, LeaveRecord, LeaveStatus, LeaveType, LineLog, SCHOOL_INFO, StaffUser, UserRole } from '../types';

export const SHEET_TABS = {
  users: 'บุคลากร',
  leaves: 'รายการใบลา',
  lineLogs: 'ประวัติ_LINE',
} as const;

const USER_HEADERS = [
  'รหัส',
  'ชื่อ-นามสกุล',
  'บทบาท',
  'ตำแหน่ง',
  'รหัสPIN',
  'โควตา_ลาป่วย',
  'โควตา_ลากิจ',
  'โควตา_ลาคลอด',
  'โควตา_อุปสมบท',
  'ลิงก์รูปประจำตัว',
];

const LEAVE_HEADERS = [
  'เลขที่ใบลา',
  'รหัสผู้ลา',
  'ชื่อผู้ลา',
  'ตำแหน่ง',
  'ประเภทการลา',
  'วันที่เริ่มลา',
  'วันที่สิ้นสุดลา',
  'จำนวนวัน',
  'เบอร์ติดต่อ',
  'เหตุผล',
  'ประเภทลาครั้งก่อน',
  'เริ่มลาครั้งก่อน',
  'สิ้นสุดลาครั้งก่อน',
  'จำนวนวันครั้งก่อน',
  'ผู้อนุมัติ',
  'ความเห็นผู้อนุมัติ',
  'วันที่ยื่น',
  'เวลาพิจารณา',
  'สถานะ',
  'ผู้ตรวจสอบ',
  'ความเห็นผู้ตรวจสอบ',
  'เวลาตรวจสอบ',
];

const LINE_LOG_HEADERS = ['รหัส', 'วันเวลา', 'เหตุการณ์', 'ข้อความ', 'สถานะ', 'สำเร็จ'];

export class SheetsApiError extends Error {
  status: number;
  reason?: string;
  apiStatus?: string;
  constructor(message: string, status: number, reason?: string, apiStatus?: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.reason = reason;
    this.apiStatus = apiStatus;
  }
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
}

export interface SheetSyncResult {
  spreadsheetId: string;
  title: string;
  userCount: number;
  leaveCount: number;
  logCount: number;
  syncedAt: string;
}

export interface SheetLoadResult {
  title: string;
  availableTabs: string[];
  users: StaffUser[];
  leaves: LeaveRecord[];
  lineLogs: LineLog[];
  loadedAt: string;
}

export interface SheetUsersLoadResult {
  title: string;
  matchedTab: string | null;
  availableTabs: string[];
  users: StaffUser[];
  loadedAt: string;
}

export function parseSpreadsheetId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;
  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,120})/.exec(input);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(input)) return input;
  return null;
}

export function buildSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
}

function safeAvatarCell(url?: string): string {
  if (!url) return '';
  // Skip base64 data URLs to stay well inside Google Sheets' 50,000-character cell limit.
  if (url.startsWith('data:')) return '';
  return url;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  if (init?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Google Sheets ตอบกลับข้อผิดพลาด (${res.status})`;
    let reason: string | undefined;
    let apiStatus: string | undefined;
    try {
      const body = (await res.json()) as {
        error?: {
          message?: string;
          status?: string;
          errors?: { reason?: string }[];
          details?: { reason?: string }[];
        };
      };
      if (body?.error?.message) {
        message = body.error.message;
      }
      apiStatus = body?.error?.status;
      reason = body?.error?.errors?.[0]?.reason || body?.error?.details?.[0]?.reason;
    } catch {
      // Keep default status message
    }
    throw new SheetsApiError(message, res.status, reason, apiStatus);
  }

  return (await res.json()) as T;
}

export async function getSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,properties.title,sheets.properties.title`;
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  }>(url, accessToken);

  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || 'สเปรดชีตโรงเรียน',
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title || '')
      .filter(Boolean),
  };
}

export async function createSchoolSpreadsheet(
  accessToken: string,
  title = `ข้อมูลการลางาน_${SCHOOL_INFO.name}`
): Promise<SpreadsheetMeta> {
  const url = 'https://sheets.googleapis.com/v4/spreadsheets';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  }>(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: SHEET_TABS.users, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.leaves, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.lineLogs, gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title || '')
      .filter(Boolean),
  };
}

async function ensureRequiredTabs(
  accessToken: string,
  meta: SpreadsheetMeta
): Promise<SpreadsheetMeta> {
  const existingTrimmed = new Set(meta.sheetTitles.map((t) => t.trim()));
  const missing = Object.values(SHEET_TABS).filter((t) => !existingTrimmed.has(t));
  if (missing.length === 0) return meta;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    meta.spreadsheetId
  )}:batchUpdate`;

  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: missing.map((title) => ({
        addSheet: {
          properties: {
            title,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      })),
    }),
  });

  return {
    ...meta,
    sheetTitles: [...meta.sheetTitles, ...missing],
  };
}

function escapeRangeSheet(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export async function syncAllToSheet(
  accessToken: string,
  spreadsheetId: string,
  payload: {
    users: StaffUser[];
    leaves: LeaveRecord[];
    lineLogs: LineLog[];
  }
): Promise<SheetSyncResult> {
  const rawMeta = await getSpreadsheetMeta(accessToken, spreadsheetId);
  const meta = await ensureRequiredTabs(accessToken, rawMeta);

  // Clear existing data ranges before writing fresh snapshot so deleted rows don't linger.
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchClear`;
  await sheetsFetch(clearUrl, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      ranges: [
        `${escapeRangeSheet(SHEET_TABS.users)}!A:Z`,
        `${escapeRangeSheet(SHEET_TABS.leaves)}!A:Z`,
        `${escapeRangeSheet(SHEET_TABS.lineLogs)}!A:Z`,
      ],
    }),
  });

  const userRows = [
    USER_HEADERS,
    ...payload.users.map((u) => [
      u.id,
      u.name,
      u.role,
      u.position,
      String(u.pin || '1234'),
      u.quotas['ลาป่วย'] ?? DEFAULT_QUOTAS['ลาป่วย'],
      u.quotas['ลากิจส่วนตัว'] ?? DEFAULT_QUOTAS['ลากิจส่วนตัว'],
      u.quotas['ลาคลอดบุตร'] ?? DEFAULT_QUOTAS['ลาคลอดบุตร'],
      u.quotas['ลาอุปสมบท/ประกอบพิธีฮัจย์'] ?? DEFAULT_QUOTAS['ลาอุปสมบท/ประกอบพิธีฮัจย์'],
      safeAvatarCell(u.avatarUrl),
    ]),
  ];

  const leaveRows = [
    LEAVE_HEADERS,
    ...payload.leaves.map((l) => [
      l.id,
      l.userId,
      l.userName,
      l.position,
      l.leaveType,
      l.startDate,
      l.endDate,
      l.days,
      l.contact,
      l.reason,
      l.lastLeaveType || '',
      l.lastLeaveStartDate || '',
      l.lastLeaveEndDate || '',
      l.lastLeaveDays === undefined ? '' : l.lastLeaveDays,
      l.approverName || '',
      l.approverComment || '',
      l.submittedDate,
      l.decidedAt || '',
      l.status,
      l.hrReviewerName || '',
      l.hrReviewerComment || '',
      l.hrReviewedAt || '',
    ]),
  ];

  const logRows = [
    LINE_LOG_HEADERS,
    ...payload.lineLogs.map((log) => [
      log.id,
      log.timestamp,
      log.event,
      log.message,
      log.status,
      log.ok ? 'TRUE' : 'FALSE',
    ]),
  ];

  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;
  await sheetsFetch(updateUrl, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: [
        { range: `${escapeRangeSheet(SHEET_TABS.users)}!A1`, values: userRows },
        { range: `${escapeRangeSheet(SHEET_TABS.leaves)}!A1`, values: leaveRows },
        { range: `${escapeRangeSheet(SHEET_TABS.lineLogs)}!A1`, values: logRows },
      ],
    }),
  });

  return {
    spreadsheetId,
    title: meta.title,
    userCount: payload.users.length,
    leaveCount: payload.leaves.length,
    logCount: payload.lineLogs.length,
    syncedAt: new Date().toISOString(),
  };
}

function normalizeRole(raw: unknown, position?: unknown): UserRole {
  const s = String(raw || '').trim();
  const pos = String(position || '').trim();
  if (s === 'director' || s.includes('ผู้อำนวยการ')) return 'director';
  if (
    s === 'staff' ||
    s.includes('แอดมิน') ||
    s.includes('ธุรการ') ||
    s.includes('บุคคล') ||
    s.includes('หัวหน้าบริหาร') ||
    pos.includes('ธุรการ') ||
    pos.includes('แอดมิน') ||
    pos.includes('หัวหน้าบุคคล') ||
    pos.includes('หัวหน้างานบุคคล') ||
    pos.includes('หัวหน้าบริหารงานบุคคล') ||
    pos.includes('บริหารงานบุคคล')
  ) {
    return 'staff';
  }
  return 'teacher';
}

function normalizePin(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^\d{1,4}$/.test(s)) return s.padStart(4, '0');
  return '1234';
}

function normalizeLeaveStatus(raw: unknown): LeaveStatus {
  const s = String(raw || '').trim();
  if (s === 'อนุมัติแล้ว') return 'อนุมัติแล้ว';
  if (s === 'ไม่อนุมัติ') return 'ไม่อนุมัติ';
  if (s === 'ส่งกลับแก้ไข') return 'ส่งกลับแก้ไข';
  if (s === 'รอตรวจสอบ') return 'รอตรวจสอบ';
  return 'รออนุมัติ';
}

function normalizeLeaveType(raw: unknown): LeaveType {
  const s = String(raw || '').trim();
  if (s.includes('กิจ')) return 'ลากิจส่วนตัว';
  if (s.includes('คลอด')) return 'ลาคลอดบุตร';
  if (s.includes('อุปสมบท') || s.includes('ฮัจย์')) return 'ลาอุปสมบท/ประกอบพิธีฮัจย์';
  return 'ลาป่วย';
}

function normalizeDateCell(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
  if (isoMatch) {
    let year = Number(isoMatch[1]);
    if (year >= 2400) year -= 543;
    return `${year}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  return s;
}

function extractSheetTitleFromRange(range?: string): string {
  if (!range) return '';
  const bangIdx = range.indexOf('!');
  const sheetPart = (bangIdx >= 0 ? range.slice(0, bangIdx) : range).trim();
  if (sheetPart.startsWith("'") && sheetPart.endsWith("'") && sheetPart.length >= 2) {
    return sheetPart.slice(1, -1).replace(/''/g, "'").trim();
  }
  return sheetPart;
}

function toNum(raw: unknown, fallback = 0): number {
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const cleaned = String(raw).replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function findUsersTab(sheetTitles: string[]): string | undefined {
  const exact = sheetTitles.find((t) => t.trim() === SHEET_TABS.users);
  if (exact) return exact;
  const aliases = ['รายชื่อบุคลากร', 'ข้อมูลบุคลากร', 'ผู้ใช้', 'ผู้ใช้งาน', 'รายชื่อ', 'users', 'staff'];
  return sheetTitles.find((t) => {
    const lower = t.trim().toLowerCase();
    return aliases.some((a) => lower === a || lower.includes(a));
  });
}

function parseUserRows(allRows: string[][]): StaffUser[] {
  if (allRows.length <= 1) return [];
  const header = (allRows[0] || []).map((h) => String(h || '').trim().toLowerCase());
  const findCol = (keywords: string[], fallback: number): number => {
    const idx = header.findIndex((h) => keywords.some((k) => h === k || h.includes(k)));
    return idx >= 0 ? idx : fallback;
  };

  const hasKnownHeader = header.some(
    (h) => h.includes('รหัส') || h.includes('ชื่อ') || h.includes('บทบาท') || h === 'id' || h === 'name'
  );

  const idIdx = hasKnownHeader ? findCol(['รหัสผู้ใช้', 'รหัสบุคลากร', 'รหัส', 'id'], 0) : 0;
  const nameIdx = hasKnownHeader ? findCol(['ชื่อ-นามสกุล', 'ชื่อสกุล', 'ชื่อ', 'name'], 1) : 1;
  const roleIdx = hasKnownHeader ? findCol(['บทบาท', 'สิทธิ์', 'role'], 2) : 2;
  const posIdx = hasKnownHeader ? findCol(['ตำแหน่ง', 'position'], 3) : 3;
  const pinIdx = hasKnownHeader ? findCol(['pin', 'รหัสผ่าน'], 4) : 4;
  const sickIdx = hasKnownHeader ? findCol(['ลาป่วย', 'sick'], 5) : 5;
  const personalIdx = hasKnownHeader ? findCol(['ลากิจ', 'personal'], 6) : 6;
  const maternityIdx = hasKnownHeader ? findCol(['ลาคลอด', 'maternity'], 7) : 7;
  const ordinationIdx = hasKnownHeader ? findCol(['อุปสมบท', 'ฮัจย์', 'ordination'], 8) : 8;
  const avatarIdx = hasKnownHeader ? findCol(['รูป', 'avatar', 'ลิงก์รูป'], 9) : 9;

  return allRows
    .slice(1)
    .filter((r) => String(r[idIdx] || '').trim() && String(r[nameIdx] || '').trim())
    .map((r) => {
      const position = String(r[posIdx] || 'ครูผู้สอน').trim();
      return {
        id: String(r[idIdx]).trim(),
        name: String(r[nameIdx]).trim(),
        role: normalizeRole(r[roleIdx], position),
        position,
        pin: normalizePin(r[pinIdx]),
        quotas: {
          ลาป่วย: toNum(r[sickIdx], DEFAULT_QUOTAS['ลาป่วย']),
          ลากิจส่วนตัว: toNum(r[personalIdx], DEFAULT_QUOTAS['ลากิจส่วนตัว']),
          ลาคลอดบุตร: toNum(r[maternityIdx], DEFAULT_QUOTAS['ลาคลอดบุตร']),
          'ลาอุปสมบท/ประกอบพิธีฮัจย์': toNum(
            r[ordinationIdx],
            DEFAULT_QUOTAS['ลาอุปสมบท/ประกอบพิธีฮัจย์']
          ),
        },
        avatarUrl: r[avatarIdx] ? String(r[avatarIdx]).trim() : undefined,
      };
    });
}

export async function loadUsersFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetUsersLoadResult> {
  const meta = await getSpreadsheetMeta(accessToken, spreadsheetId);
  const usersTab = findUsersTab(meta.sheetTitles);

  if (!usersTab) {
    return {
      title: meta.title,
      matchedTab: null,
      availableTabs: meta.sheetTitles,
      users: [],
      loadedAt: new Date().toISOString(),
    };
  }

  const range = `${escapeRangeSheet(usersTab)}!A:Z`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;

  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  const users = parseUserRows(data.values || []);

  return {
    title: meta.title,
    matchedTab: usersTab,
    availableTabs: meta.sheetTitles,
    users,
    loadedAt: new Date().toISOString(),
  };
}

export async function loadAllFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetLoadResult> {
  const meta = await getSpreadsheetMeta(accessToken, spreadsheetId);
  const findActualTab = (target: string) =>
    meta.sheetTitles.find((title) => title.trim() === target);

  const usersTab = findUsersTab(meta.sheetTitles);
  const leavesTab = findActualTab(SHEET_TABS.leaves);
  const logsTab = findActualTab(SHEET_TABS.lineLogs);

  const existingRanges: string[] = [];
  if (usersTab) {
    existingRanges.push(`${escapeRangeSheet(usersTab)}!A:Z`);
  }
  if (leavesTab) {
    existingRanges.push(`${escapeRangeSheet(leavesTab)}!A:Z`);
  }
  if (logsTab) {
    existingRanges.push(`${escapeRangeSheet(logsTab)}!A:Z`);
  }

  if (existingRanges.length === 0) {
    return {
      title: meta.title,
      availableTabs: meta.sheetTitles,
      users: [],
      leaves: [],
      lineLogs: [],
      loadedAt: new Date().toISOString(),
    };
  }

  const query = existingRanges
    .map((r) => `ranges=${encodeURIComponent(r)}`)
    .join('&');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchGet?${query}&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;

  const data = await sheetsFetch<{
    valueRanges?: { range?: string; values?: string[][] }[];
  }>(url, accessToken);

  const findAllRows = (tabName?: string): string[][] => {
    if (!tabName) return [];
    const matched = (data.valueRanges || []).find(
      (vr) => extractSheetTitleFromRange(vr.range) === tabName.trim()
    );
    return matched?.values || [];
  };

  const findRows = (tabName?: string): string[][] => {
    const rows = findAllRows(tabName);
    return rows.length > 1 ? rows.slice(1) : [];
  };

  const users: StaffUser[] = parseUserRows(findAllRows(usersTab));

  const leaves: LeaveRecord[] = findRows(leavesTab)
    .filter((r) => String(r[0] || '').trim() && (String(r[1] || '').trim() || String(r[2] || '').trim()))
    .map((r) => ({
      id: String(r[0]).trim(),
      userId: String(r[1] || '').trim(),
      userName: String(r[2] || '').trim(),
      position: String(r[3] || '').trim(),
      leaveType: normalizeLeaveType(r[4]),
      startDate: normalizeDateCell(r[5]),
      endDate: normalizeDateCell(r[6]),
      days: toNum(r[7], 0),
      contact: String(r[8] || '').trim(),
      reason: String(r[9] || '').trim(),
      lastLeaveType: r[10] ? String(r[10]).trim() : undefined,
      lastLeaveStartDate: r[11] ? normalizeDateCell(r[11]) : undefined,
      lastLeaveEndDate: r[12] ? normalizeDateCell(r[12]) : undefined,
      lastLeaveDays:
        r[13] === undefined || String(r[13]).trim() === '' ? '' : toNum(r[13], 0),
      approverName: r[14] ? String(r[14]).trim() : undefined,
      approverComment: r[15] ? String(r[15]).trim() : undefined,
      submittedDate: normalizeDateCell(r[16]),
      decidedAt: r[17] ? String(r[17]).trim() : undefined,
      status: normalizeLeaveStatus(r[18]),
      hrReviewerName: r[19] ? String(r[19]).trim() : undefined,
      hrReviewerComment: r[20] ? String(r[20]).trim() : undefined,
      hrReviewedAt: r[21] ? String(r[21]).trim() : undefined,
    }));

  const lineLogs: LineLog[] = findRows(logsTab)
    .filter((r) => String(r[0] || '').trim())
    .map((r) => ({
      id: String(r[0]).trim(),
      timestamp: String(r[1] || '').trim(),
      event: String(r[2] || '').trim(),
      message: String(r[3] || '').trim(),
      status: String(r[4] || '').trim(),
      ok: String(r[5] || '').trim().toUpperCase() === 'TRUE',
    }));

  return {
    title: meta.title,
    availableTabs: meta.sheetTitles,
    users,
    leaves,
    lineLogs,
    loadedAt: new Date().toISOString(),
  };
}
