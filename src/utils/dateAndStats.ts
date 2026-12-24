import {
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  LEAVE_TYPES,
  PUBLIC_HOLIDAYS_BY_DATE,
  SCHOOL_INFO,
  StaffUser,
  THAI_MONTHS,
  THAI_SHORT_MONTHS,
  UserRole,
} from '../types';

export function toSafeNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

export function formatNumberClean(num: unknown): string {
  const n = toSafeNumber(num);
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)));
}

export function formatCountAndDays(count: number, days: number): string {
  const c = toSafeNumber(count);
  const d = toSafeNumber(days);
  if (c === 0 && d === 0) return '0 ครั้ง (0 วัน)';
  return `${formatNumberClean(c)} ครั้ง (${formatNumberClean(d)} วัน)`;
}

export function formatParenCountDaysOrBlank(count: number, days: number): string {
  const c = toSafeNumber(count);
  const d = toSafeNumber(days);
  if (c <= 0 && d <= 0) return '';
  return `${formatNumberClean(c)} (${formatNumberClean(d)})`;
}

export function roleLabel(role: UserRole): string {
  if (role === 'director') return 'ผู้อำนวยการ';
  if (role === 'staff') return 'แอดมิน (ธุรการโรงเรียน)';
  return 'ครูผู้สอน';
}

function hasExplicitAdminMarker(user?: Pick<StaffUser, 'role' | 'position' | 'name'> | null): boolean {
  if (!user) return false;
  const pos = String(user.position || '').trim();
  return pos.includes('ธุรการ') || pos.includes('แอดมิน');
}

function hasExplicitHrMarker(user?: Pick<StaffUser, 'role' | 'position' | 'name'> | null): boolean {
  if (!user || user.role === 'director') return false;
  const pos = String(user.position || '').trim();
  const name = String(user.name || '').trim();
  return (
    pos.includes('หัวหน้าบุคคล') ||
    pos.includes('หัวหน้างานบุคคล') ||
    pos.includes('หัวหน้าบริหารงานบุคคล') ||
    pos.includes('บริหารงานบุคคล') ||
    pos.includes('งานบุคคล') ||
    pos.includes('บุคคล') ||
    name === SCHOOL_INFO.hrReviewerName
  );
}

export function isAdminRole(role?: UserRole): boolean {
  return role === 'staff' || role === 'director';
}

/**
 * Recognizes Admin accounts: role === 'director' | 'staff', OR anyone whose
 * position marks them as ธุรการโรงเรียน / แอดมิน / หัวหน้าบุคคล.
 */
export function isAdminUser(
  user?: Pick<StaffUser, 'role' | 'position' | 'name'> | null
): boolean {
  if (!user) return false;
  return isAdminRole(user.role) || hasExplicitAdminMarker(user) || hasExplicitHrMarker(user);
}

export function getUserRoleLabel(
  user?: Pick<StaffUser, 'role' | 'position' | 'name'> | null
): string {
  if (!user) return 'ครูผู้สอน';
  if (user.role === 'director') return 'ผู้อำนวยการ';
  if (hasExplicitHrMarker(user)) return 'หัวหน้าบริหารงานบุคคล';
  if (hasExplicitAdminMarker(user) || user.role === 'staff') {
    return 'แอดมิน (ธุรการโรงเรียน)';
  }
  return 'ครูผู้สอน';
}

export function isDirectorRole(role?: UserRole): boolean {
  return role === 'director';
}

export function isHrStaffRole(role?: UserRole): boolean {
  return role === 'staff';
}

/**
 * Identifies the Head of Personnel Administration (หัวหน้าบุคคล / หัวหน้าบริหารงานบุคคล).
 * Strictly excludes directors. When at least one non-director user explicitly matches
 * the HR head position/name, only those matching user(s) receive the HR review tab.
 * Otherwise falls back to role === 'staff' so the review workflow stays accessible.
 */
export function isHrReviewerUser(
  user?: Pick<StaffUser, 'role' | 'position' | 'name'> | null,
  allUsers?: Pick<StaffUser, 'role' | 'position' | 'name'>[]
): boolean {
  if (!user || user.role === 'director') return false;
  if (hasExplicitHrMarker(user)) return true;
  if (Array.isArray(allUsers) && allUsers.some((u) => hasExplicitHrMarker(u))) {
    return false;
  }
  return user.role === 'staff';
}

export function isActiveLeaveStatus(status: LeaveStatus): boolean {
  return status !== 'ไม่อนุมัติ' && status !== 'ส่งกลับแก้ไข';
}

export function isPendingLeaveStatus(status: LeaveStatus): boolean {
  return status === 'รอตรวจสอบ' || status === 'รออนุมัติ';
}

export function needsHrVerification(leave: Pick<LeaveRecord, 'status' | 'hrReviewedAt'>): boolean {
  return leave.status === 'รอตรวจสอบ' || (leave.status === 'รออนุมัติ' && !leave.hrReviewedAt);
}

export function toIsoDateFromParts(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  return toIsoDateFromParts(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseDateSafe(val: string | undefined): Date | null {
  if (!val) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim());
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function formatThaiDateParts(val: string | undefined): {
  day: string;
  month: string;
  year: string;
} {
  const dt = parseDateSafe(val) ?? new Date();
  return {
    day: String(dt.getDate()),
    month: THAI_MONTHS[dt.getMonth()],
    year: String(dt.getFullYear() + 543),
  };
}

export function formatShortThaiDate(val: string | undefined): string {
  if (!val) return '';
  const dt = parseDateSafe(val);
  if (!dt) return val;
  return `${dt.getDate()} ${THAI_SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear() + 543}`;
}

export function formatLongThaiDate(iso: string): string {
  const dt = parseDateSafe(iso);
  if (!dt) return iso;
  const weekdayNames = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
  return `${weekdayNames[dt.getDay()]}ที่ ${dt.getDate()} ${THAI_MONTHS[dt.getMonth()]} พ.ศ. ${dt.getFullYear() + 543}`;
}

/**
 * Thai government fiscal year (ปีงบประมาณ พ.ศ.):
 * Starts 1 October (prev year) and ends 30 September (fiscal year).
 * Example: 2026-09-30 -> 2569, 2026-10-01 -> 2570.
 */
export function getFiscalYearBE(dateStr?: string): number {
  const dt = parseDateSafe(dateStr) ?? new Date();
  const ceYear = dt.getFullYear();
  const monthIndex = dt.getMonth(); // 0=Jan ... 8=Sep, 9=Oct ... 11=Dec
  return (monthIndex >= 9 ? ceYear + 1 : ceYear) + 543;
}

export function getCurrentFiscalYearBE(): number {
  return getFiscalYearBE(getTodayIsoDate());
}

export function getFiscalYearRangeIso(fyBE: number): { startIso: string; endIso: string } {
  const endCe = fyBE - 543;
  return {
    startIso: `${endCe - 1}-10-01`,
    endIso: `${endCe}-09-30`,
  };
}

export function formatFiscalYearRangeThai(fyBE: number): string {
  return `1 ต.ค. ${fyBE - 1} – 30 ก.ย. ${fyBE}`;
}

export function isLeaveInFiscalYear(
  leave: Pick<LeaveRecord, 'startDate' | 'submittedDate'>,
  fyBE: number
): boolean {
  return getFiscalYearBE(leave.startDate || leave.submittedDate) === fyBE;
}

export function getAvailableFiscalYears(
  leaves: Pick<LeaveRecord, 'startDate' | 'submittedDate'>[]
): number[] {
  const current = getCurrentFiscalYearBE();
  const set = new Set<number>([current]);
  for (const l of leaves) {
    set.add(getFiscalYearBE(l.startDate || l.submittedDate));
  }
  return Array.from(set).sort((a, b) => b - a);
}

export function countWorkingDaysBetween(startIso: string, endIso: string): number {
  const s = parseDateSafe(startIso);
  const e = parseDateSafe(endIso);
  if (!s || !e || e < s) return 0;

  let count = 0;
  const cursor = new Date(s.getTime());
  while (cursor <= e) {
    const dow = cursor.getDay();
    const iso = toIsoDateFromParts(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (dow !== 0 && dow !== 6 && !PUBLIC_HOLIDAYS_BY_DATE[iso]) {
      count += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(count, 0);
}

export function isSameUserLeave(leave: LeaveRecord, user: Pick<StaffUser, 'id' | 'name'>): boolean {
  if (leave.userId && user.id && String(leave.userId) === String(user.id)) return true;
  if (leave.userName && user.name && leave.userName.trim() === user.name.trim()) return true;
  return false;
}

export function isSameLeaveType(recordType: string, targetType: string): boolean {
  const r = String(recordType || '').trim();
  const t = String(targetType || '').trim();
  if (r === t) return true;
  if (t.includes('ป่วย') && r.includes('ป่วย')) return true;
  if (t.includes('กิจ') && r.includes('กิจ')) return true;
  if (t.includes('คลอด') && r.includes('คลอด')) return true;
  if ((t.includes('อุปสมบท') || t.includes('ฮัจย์')) && (r.includes('อุปสมบท') || r.includes('ฮัจย์'))) {
    return true;
  }
  return false;
}

export function getLeaveSortTimestamp(leave: LeaveRecord): number {
  const dt = parseDateSafe(leave.endDate || leave.startDate || leave.submittedDate);
  return dt ? dt.getTime() : 0;
}

export function findPreviousLeaveForUser(
  leaves: LeaveRecord[],
  user: Pick<StaffUser, 'id' | 'name'>,
  excludeId?: string,
  preferredType?: string,
  fiscalYearBE?: number
): LeaveRecord | null {
  const userLeaves = leaves
    .filter(
      (l) =>
        isSameUserLeave(l, user) &&
        isActiveLeaveStatus(l.status) &&
        String(l.id) !== String(excludeId || '') &&
        (fiscalYearBE ? isLeaveInFiscalYear(l, fiscalYearBE) : true)
    )
    .sort((a, b) => getLeaveSortTimestamp(b) - getLeaveSortTimestamp(a));

  if (!userLeaves.length) return null;
  if (preferredType) {
    const matched = userLeaves.find((l) => isSameLeaveType(l.leaveType, preferredType));
    if (matched) return matched;
  }
  return userLeaves[0];
}

export interface PersonSummaryRow {
  user: StaffUser;
  stats: Record<LeaveType, { count: number; days: number }>;
  totalCount: number;
  totalDays: number;
}

export function buildPersonSummaryRows(users: StaffUser[], leaves: LeaveRecord[]): PersonSummaryRow[] {
  const activeLeaves = leaves.filter((l) => isActiveLeaveStatus(l.status));
  return users.map((user) => {
    const myLeaves = activeLeaves.filter((l) => isSameUserLeave(l, user));
    const stats = {} as Record<LeaveType, { count: number; days: number }>;
    let totalCount = 0;
    let totalDays = 0;

    for (const type of LEAVE_TYPES) {
      const matched = myLeaves.filter((l) => isSameLeaveType(l.leaveType, type));
      const count = matched.length;
      const days = matched.reduce((sum, x) => sum + toSafeNumber(x.days), 0);
      stats[type] = { count, days };
      totalCount += count;
      totalDays += days;
    }

    return { user, stats, totalCount, totalDays };
  });
}

let audioCtx: AudioContext | null = null;
export function playChime(enabled: boolean, freq = 660): void {
  if (!enabled) return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, audioCtx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.17);
  } catch {
    // Audio playback unavailable
  }
}

export function exportSummaryToCsv(
  rows: PersonSummaryRow[],
  schoolName: string,
  fiscalYearBE?: number
): void {
  const fyLabel = fiscalYearBE
    ? `ปีงบประมาณ พ.ศ. ${fiscalYearBE} (${formatFiscalYearRangeThai(fiscalYearBE)})`
    : 'ทุกปีงบประมาณ';
  const header = [
    'ชื่อ-สกุล',
    'ตำแหน่ง',
    'ลาป่วย (ครั้ง/วัน)',
    'ลากิจส่วนตัว (ครั้ง/วัน)',
    'ลาคลอดบุตร (ครั้ง/วัน)',
    'ลาอุปสมบท/พิธีฮัจย์ (ครั้ง/วัน)',
    'รวมทั้งหมด (ครั้ง/วัน)',
  ];
  const lines = [
    `"${schoolName} - รายงานสรุปการลางานรายบุคคล (${fyLabel})"`,
    header.map((h) => `"${h}"`).join(','),
    ...rows.map((r) =>
      [
        r.user.name,
        r.user.position,
        formatCountAndDays(r.stats['ลาป่วย'].count, r.stats['ลาป่วย'].days),
        formatCountAndDays(r.stats['ลากิจส่วนตัว'].count, r.stats['ลากิจส่วนตัว'].days),
        formatCountAndDays(r.stats['ลาคลอดบุตร'].count, r.stats['ลาคลอดบุตร'].days),
        formatCountAndDays(
          r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].count,
          r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].days
        ),
        formatCountAndDays(r.totalCount, r.totalDays),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fiscalYearBE
    ? `รายงานสรุปการลา_ปีงบประมาณ_${fiscalYearBE}.csv`
    : `รายงานสรุปการลา_${getTodayIsoDate()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function getLeaveCategoryColors(leaveType: string): {
  bg: string;
  text: string;
  dot: string;
} {
  if (leaveType.includes('ป่วย')) {
    return { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' };
  }
  if (leaveType.includes('กิจ')) {
    return { bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500' };
  }
  if (leaveType.includes('คลอด')) {
    return { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' };
  }
  return { bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-500' };
}
