export type LeaveType =
  | 'ลาป่วย'
  | 'ลากิจส่วนตัว'
  | 'ลาคลอดบุตร'
  | 'ลาอุปสมบท/ประกอบพิธีฮัจย์';

export type UserRole = 'teacher' | 'staff' | 'director';

export type LeaveStatus =
  | 'รอตรวจสอบ'
  | 'รออนุมัติ'
  | 'อนุมัติแล้ว'
  | 'ไม่อนุมัติ'
  | 'ส่งกลับแก้ไข';

export type AppTab =
  | 'leaveForm'
  | 'calendarTab'
  | 'dashboardTab'
  | 'hrReviewTab'
  | 'approvalTab'
  | 'summaryType'
  | 'summaryPerson'
  | 'lineTab'
  | 'sheetsTab';

export interface StaffUser {
  id: string;
  name: string;
  role: UserRole;
  position: string;
  pin: string;
  avatar?: string;
  avatarUrl?: string;
  quotas: Record<LeaveType, number>;
}

export interface LeaveRecord {
  id: string;
  userId: string;
  userName: string;
  position: string;
  leaveType: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  contact: string;
  reason: string;
  lastLeaveType?: string;
  lastLeaveStartDate?: string;
  lastLeaveEndDate?: string;
  lastLeaveDays?: number | '';
  requesterSignature?: string;
  hrReviewerSignature?: string;
  hrReviewerName?: string;
  hrReviewerComment?: string;
  hrReviewedAt?: string;
  approverSignature?: string;
  approverName?: string;
  approverComment?: string;
  submittedDate: string; // YYYY-MM-DD
  decidedAt?: string;
  status: LeaveStatus;
  includeCurrentInStats?: boolean;
}

export interface LineConfig {
  token: string;
  to: string;
  webhookUrl: string;
}

export interface LineLog {
  id: string;
  timestamp: string;
  event: string;
  message: string;
  status: string;
  ok: boolean;
}

export interface SignatureStore {
  users: Record<string, string>;
  hrReviewer: string;
  approver: string;
  leaves: Record<
    string,
    {
      requesterSignature?: string;
      hrReviewerSignature?: string;
      approverSignature?: string;
    }
  >;
}

export interface AppState {
  users: StaffUser[];
  leaves: LeaveRecord[];
  lineConfig: LineConfig;
  lineLogs: LineLog[];
  schoolBannerUrl?: string;
  schoolLogoUrl?: string;
}

export const SCHOOL_INFO = {
  name: 'โรงเรียนบ้านหนองกรด',
  affiliation: 'โรงเรียนบ้านหนองกรด',
  district: 'สพป.กำแพงเพชร เขต 1',
  directorName: 'ว่าที่ร้อยตรีอายวัฒน์ ทองนวม',
  directorTitle: 'ผู้อำนวยการโรงเรียนบ้านหนองกรด',
  hrReviewerName: 'นางสาวณิชานันท์ ร้อยตรอง',
  hrReviewerTitle: 'หัวหน้าบริหารงานบุคคล',
  developerCredit: 'นางสาวสาวิตรี หวังพึ่งฉาย',
  bannerImage: '/src/assets/images/nongkrot_school_banner_1797919142031.jpg',
  logoImage: '/src/assets/images/nongkrot_school_crest_1797921517496.jpg',
} as const;

export const LEAVE_TYPES: LeaveType[] = [
  'ลาป่วย',
  'ลากิจส่วนตัว',
  'ลาคลอดบุตร',
  'ลาอุปสมบท/ประกอบพิธีฮัจย์',
];

export const DEFAULT_QUOTAS: Record<LeaveType, number> = {
  ลาป่วย: 60,
  ลากิจส่วนตัว: 45,
  ลาคลอดบุตร: 90,
  'ลาอุปสมบท/ประกอบพิธีฮัจย์': 120,
};

export const AVATAR_LIST: string[] = [
  '🐸', '🐱', '🐶', '🐰', '🦊', '🦁', '🐼', '🐨',
  '🐣', '🦄', '🐷', '🐻', '🐯', '🐮', '🐵', '🦉',
  '🐧', '🦋', '🐝', '🐞', '🐢', '🐙', '🐬', '🐳',
  '🌸', '🌷', '🌻', '🌼', '🍓', '🍑', '🍒', '🧁',
  '🍩', '🍡', '🎀', '💖', '✨', '⭐', '🌈', '☀️',
  '👑', '🪄', '🍄', '🥬', '🦩', '🐔', '🥕', '🪼',
  '💐', '🍊', '🍅', '🍉', '🌶️', '🦭', '🍭', '🍵',
  '☕', '🦢', '🪷', '🧸', '🔥', '💎', '💗', '🍀',
];

export const THAI_MONTHS: string[] = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

export const THAI_SHORT_MONTHS: string[] = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

export const THAI_WEEKDAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

export const PUBLIC_HOLIDAYS_BY_DATE: Record<string, string> = {
  // 2026
  '2026-01-01': 'วันขึ้นปีใหม่',
  '2026-01-02': 'วันหยุดชดเชยวันขึ้นปีใหม่',
  '2026-03-03': 'วันมาฆบูชา',
  '2026-04-06': 'วันจักรี',
  '2026-04-13': 'วันสงกรานต์',
  '2026-04-14': 'วันสงกรานต์',
  '2026-04-15': 'วันสงกรานต์',
  '2026-05-04': 'วันฉัตรมงคล',
  '2026-05-31': 'วันวิสาขบูชา',
  '2026-06-01': 'วันชดเชยวันวิสาขบูชา',
  '2026-06-03': 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ พระบรมราชินี',
  '2026-07-28': 'วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว',
  '2026-07-29': 'วันอาสาฬหบูชา',
  '2026-07-30': 'วันเข้าพรรษา',
  '2026-08-12': 'วันแม่แห่งชาติ',
  '2026-10-13': 'วันนวมินทรมหาราช',
  '2026-10-23': 'วันปิยมหาราช',
  '2026-12-05': 'วันพ่อแห่งชาติ / วันชาติ',
  '2026-12-07': 'วันชดเชยวันพ่อแห่งชาติ',
  '2026-12-10': 'วันรัฐธรรมนูญ',
  '2026-12-31': 'วันสิ้นปี',
  // 2027
  '2027-01-01': 'วันขึ้นปีใหม่',
  '2027-02-21': 'วันมาฆบูชา',
  '2027-04-06': 'วันจักรี',
  '2027-04-13': 'วันสงกรานต์',
  '2027-04-14': 'วันสงกรานต์',
  '2027-04-15': 'วันสงกรานต์',
  '2027-05-04': 'วันฉัตรมงคล',
  '2027-06-03': 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ พระบรมราชินี',
  '2027-07-28': 'วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว',
  '2027-08-12': 'วันแม่แห่งชาติ',
  '2027-10-13': 'วันนวมินทรมหาราช',
  '2027-10-23': 'วันปิยมหาราช',
  '2027-12-05': 'วันพ่อแห่งชาติ / วันชาติ',
  '2027-12-10': 'วันรัฐธรรมนูญ',
  '2027-12-31': 'วันสิ้นปี',
};

export const LEAVE_TYPE_COLORS: Record<LeaveType, string> = {
  ลาป่วย: '#c73e73',
  ลากิจส่วนตัว: '#6b5ec2',
  ลาคลอดบุตร: '#1d8f6e',
  'ลาอุปสมบท/ประกอบพิธีฮัจย์': '#c07414',
};
