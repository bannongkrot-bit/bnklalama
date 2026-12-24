import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CornerUpLeft,
  FileSignature,
  Phone,
  Printer,
  RotateCcw,
  Search,
  Send,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { LeaveRecord, LeaveStatus, SCHOOL_INFO, SignatureStore, StaffUser } from '../types';
import {
  countWorkingDaysBetween,
  findPreviousLeaveForUser,
  formatCountAndDays,
  formatFiscalYearRangeThai,
  formatNumberClean,
  formatShortThaiDate,
  getFiscalYearBE,
  getLeaveCategoryColors,
  isActiveLeaveStatus,
  isLeaveInFiscalYear,
  isSameLeaveType,
  isSameUserLeave,
  needsHrVerification,
  toSafeNumber,
} from '../utils/dateAndStats';
import { SignaturePad } from './SignaturePad';
import { UserAvatar } from './UserAvatar';

type HrFilterKey = 'needsReview' | 'verified' | 'returned' | 'approved' | 'rejected' | 'all';

interface HrReviewViewProps {
  users: StaffUser[];
  leaves: LeaveRecord[];
  signatures: SignatureStore;
  savedHrSig: string;
  onSaveHrSig: (dataUrl: string) => void;
  onVerifyLeave: (
    leaveId: string,
    outcome: 'verified' | 'returned',
    hrSig: string,
    comment?: string,
    saveAsDefault?: boolean
  ) => void;
  onOpenLeavePdf: (leave: LeaveRecord) => void;
  onGoToApproval?: () => void;
}

export const HrReviewView: React.FC<HrReviewViewProps> = ({
  users,
  leaves,
  signatures,
  savedHrSig,
  onSaveHrSig,
  onVerifyLeave,
  onOpenLeavePdf,
  onGoToApproval,
}) => {
  const [hrSig, setHrSig] = useState('');
  const [filterMode, setFilterMode] = useState<HrFilterKey>('needsReview');
  const [searchQuery, setSearchQuery] = useState('');
  const [staffFilter, setStaffFilter] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [signingLeave, setSigningLeave] = useState<LeaveRecord | null>(null);
  const [modalSig, setModalSig] = useState('');
  const [modalComment, setModalComment] = useState('');
  const [saveModalSigAsDefault, setSaveModalSigAsDefault] = useState(true);
  const [modalSigError, setModalSigError] = useState('');
  const [lastForwardedInfo, setLastForwardedInfo] = useState<{
    id: string;
    userName: string;
  } | null>(null);

  const counts = useMemo(() => {
    return {
      needsReview: leaves.filter((l) => needsHrVerification(l)).length,
      verified: leaves.filter((l) => l.status === 'รออนุมัติ' && Boolean(l.hrReviewedAt)).length,
      returned: leaves.filter((l) => l.status === 'ส่งกลับแก้ไข').length,
      approved: leaves.filter((l) => l.status === 'อนุมัติแล้ว').length,
      rejected: leaves.filter((l) => l.status === 'ไม่อนุมัติ').length,
      all: leaves.length,
    };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaves
      .filter((l) => {
        if (filterMode === 'needsReview') return needsHrVerification(l);
        if (filterMode === 'verified') return l.status === 'รออนุมัติ' && Boolean(l.hrReviewedAt);
        if (filterMode === 'returned') return l.status === 'ส่งกลับแก้ไข';
        if (filterMode === 'approved') return l.status === 'อนุมัติแล้ว';
        if (filterMode === 'rejected') return l.status === 'ไม่อนุมัติ';
        return true;
      })
      .filter((l) => (staffFilter === 'all' ? true : String(l.userId) === String(staffFilter)))
      .filter((l) => (!filterStartDate ? true : l.endDate >= filterStartDate))
      .filter((l) => (!filterEndDate ? true : l.startDate <= filterEndDate))
      .filter(
        (l) =>
          !q ||
          l.id.toLowerCase().includes(q) ||
          l.userName.toLowerCase().includes(q) ||
          l.position.toLowerCase().includes(q) ||
          l.leaveType.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q)
      )
      .sort((a, b) => (b.id > a.id ? 1 : -1));
  }, [leaves, filterMode, staffFilter, filterStartDate, filterEndDate, searchQuery]);

  const hasActiveFilter = Boolean(
    filterMode !== 'all' ||
      searchQuery.trim() ||
      staffFilter !== 'all' ||
      filterStartDate ||
      filterEndDate
  );

  const clearFilters = () => {
    setFilterMode('all');
    setSearchQuery('');
    setStaffFilter('all');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  const filterTabs: { key: HrFilterKey; label: string }[] = [
    { key: 'needsReview', label: `รอตรวจสอบ (${counts.needsReview})` },
    { key: 'verified', label: `ส่งต่อ ผอ. แล้ว (${counts.verified})` },
    { key: 'returned', label: `ส่งกลับแก้ไข (${counts.returned})` },
    { key: 'approved', label: `อนุมัติแล้ว (${counts.approved})` },
    { key: 'rejected', label: `ไม่อนุมัติ (${counts.rejected})` },
    { key: 'all', label: `ทั้งหมด (${counts.all})` },
  ];

  const openSignModal = (leave: LeaveRecord) => {
    const draftNote = (comments[leave.id] ?? '').trim();
    setSigningLeave(leave);
    setModalSig(hrSig || '');
    setModalComment(draftNote);
    setSaveModalSigAsDefault(true);
    setModalSigError('');
  };

  const handleConfirmForward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signingLeave) return;
    if (!modalSig) {
      setModalSigError('กรุณาวาดลายเซ็นผู้ตรวจสอบ หรือดึงลายเซ็นที่บันทึกไว้ก่อนส่งต่อผู้อำนวยการ');
      return;
    }
    const cleanNote = modalComment.trim() || 'ตรวจสอบสถิติการลาแล้ว ถูกต้อง';
    onVerifyLeave(signingLeave.id, 'verified', modalSig, cleanNote, saveModalSigAsDefault);
    setLastForwardedInfo({ id: signingLeave.id, userName: signingLeave.userName });
    setHrSig('');
    setModalSig('');
    setModalComment('');
    setModalSigError('');
    setComments((prev) => {
      const next = { ...prev };
      delete next[signingLeave.id];
      return next;
    });
    setInlineErrors((prev) => {
      const next = { ...prev };
      delete next[signingLeave.id];
      return next;
    });
    setSigningLeave(null);
  };

  const handleReturnAction = (leave: LeaveRecord) => {
    const rawNote = (comments[leave.id] ?? '').trim();
    if (!rawNote) {
      setInlineErrors((prev) => ({
        ...prev,
        [leave.id]: 'กรุณาระบุเหตุผลหรือสิ่งที่ต้องแก้ไขก่อนส่งกลับ',
      }));
      return;
    }
    onVerifyLeave(leave.id, 'returned', hrSig || savedHrSig, rawNote, false);
    setHrSig('');
    setComments((prev) => {
      const next = { ...prev };
      delete next[leave.id];
      return next;
    });
    setInlineErrors((prev) => {
      const next = { ...prev };
      delete next[leave.id];
      return next;
    });
  };

  const renderStatusBadge = (leave: LeaveRecord) => {
    const st: LeaveStatus = leave.status;
    if (st === 'อนุมัติแล้ว') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1d8f6e]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          อนุมัติแล้ว
        </span>
      );
    }
    if (st === 'ไม่อนุมัติ') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
          <XCircle className="w-3.5 h-3.5" />
          ไม่อนุมัติ
        </span>
      );
    }
    if (st === 'ส่งกลับแก้ไข') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
          <CornerUpLeft className="w-3.5 h-3.5" />
          ส่งกลับแก้ไข
        </span>
      );
    }
    if (st === 'รออนุมัติ' && leave.hrReviewedAt) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6b5ec2]">
          <ClipboardCheck className="w-3.5 h-3.5" />
          ตรวจสอบแล้ว · รอ ผอ. อนุมัติ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
        <Clock className="w-3.5 h-3.5" />
        {st === 'รออนุมัติ' ? 'รอลงนามตรวจสอบ' : 'รอตรวจสอบ'}
      </span>
    );
  };

  return (
    <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-6">
      <div className="space-y-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#3b2847]">
            ตรวจสอบคำขอลา ({SCHOOL_INFO.hrReviewerTitle})
          </h2>
          <p className="text-sm text-[#766181] mt-0.5">
            ตรวจสอบความถูกต้องของข้อมูล วันลาทับซ้อน และสิทธิ์คงเหลือตามปีงบประมาณ ก่อนลงนามผู้ตรวจสอบเพื่อส่งต่อผู้อำนวยการพิจารณาอนุมัติ
          </p>
        </div>

        <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] px-4 py-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-[#766181]">
          <span className="font-medium text-[#3b2847]">1. บุคลากรยื่นใบลา</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c9b9d9]" />
          <span className="font-semibold text-[#c73e73]">2. {SCHOOL_INFO.hrReviewerTitle}ตรวจสอบ &amp; ลงนามออนไลน์</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c9b9d9]" />
          <span className="font-medium text-[#3b2847]">3. ส่งต่อ{SCHOOL_INFO.directorTitle}พิจารณาอนุมัติ</span>
        </div>

        {lastForwardedInfo && (
          <div className="rounded-xl border border-[#bfe8d6] bg-[#f4fbf8] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#1d8f6e]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
              <span>
                ลงนามตรวจสอบใบลา <strong>#{lastForwardedInfo.id}</strong> ({lastForwardedInfo.userName}) และส่งต่อให้{SCHOOL_INFO.directorTitle}พิจารณาอนุมัติเรียบร้อยแล้ว
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onGoToApproval && (
                <button
                  type="button"
                  onClick={onGoToApproval}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1d8f6e] text-white hover:bg-[#15755a] transition-colors cursor-pointer"
                >
                  ติดตามในหน้าพิจารณาอนุมัติ
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setLastForwardedInfo(null)}
                className="p-1 rounded-lg text-[#1d8f6e] hover:bg-[#dff4ea] cursor-pointer"
                aria-label="ปิดข้อความ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setFilterMode('needsReview')}
          className="text-left rounded-xl border border-[#f2dae5] bg-[#fff9fb] hover:border-[#eab8ce] p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#766181]">รอตรวจสอบ</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#b45309] tabular-nums mt-1">
            {counts.needsReview}
          </div>
          <div className="text-xs text-[#8a7c9c] mt-0.5">รายการที่ต้องดำเนินการ</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('verified')}
          className="text-left rounded-xl border border-[#f2dae5] bg-[#fff9fb] hover:border-[#d5cbf5] p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#766181]">ส่งต่อ ผอ. แล้ว</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#6b5ec2] tabular-nums mt-1">
            {counts.verified}
          </div>
          <div className="text-xs text-[#8a7c9c] mt-0.5">รอพิจารณาอนุมัติ</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('returned')}
          className="text-left rounded-xl border border-[#f2dae5] bg-[#fff9fb] hover:border-rose-200 p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#766181]">ส่งกลับแก้ไข</div>
          <div className="text-2xl sm:text-3xl font-bold text-rose-600 tabular-nums mt-1">
            {counts.returned}
          </div>
          <div className="text-xs text-[#8a7c9c] mt-0.5">รอผู้ขอลาแก้ไข/ยื่นใหม่</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('approved')}
          className="text-left rounded-xl border border-[#f2dae5] bg-[#fff9fb] hover:border-[#bfe8d6] p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#766181]">อนุมัติเรียบร้อย</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#1d8f6e] tabular-nums mt-1">
            {counts.approved}
          </div>
          <div className="text-xs text-[#8a7c9c] mt-0.5">รายการ</div>
        </button>
      </div>

      {/* HR Reviewer Signature Pad */}
      <SignaturePad
        title={`ลงนามออนไลน์ผู้ตรวจสอบประจำตัว (${SCHOOL_INFO.hrReviewerTitle})`}
        helperText={`ลายเซ็นนี้จะใช้แนบอัตโนมัติเมื่อกด "ลงนาม & ส่งต่อผู้อำนวยการ" และจะแสดงในช่อง "(ลงชื่อ) ผู้ตรวจสอบ" (${SCHOOL_INFO.hrReviewerName}) บนแบบฟอร์มใบลา PDF`}
        value={hrSig}
        onChange={setHrSig}
        hasSavedSignature={Boolean(savedHrSig)}
        onLoadSaved={() => setHrSig(savedHrSig)}
        onSaveSignature={() => onSaveHrSig(hrSig)}
        loadLabel="ดึงลายเซ็นผู้ตรวจสอบที่บันทึกไว้"
        saveLabel="บันทึกลายเซ็นผู้ตรวจสอบ"
      />

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#efe9f5]">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterMode(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterMode === tab.key
                    ? 'bg-white text-[#3b2847] shadow-sm'
                    : 'text-[#766181] hover:text-[#3b2847]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#766181]">
            <span className="tabular-nums">
              แสดง {filteredLeaves.length} จาก {leaves.length} รายการ
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-[#c73e73] hover:bg-[#fff0f6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-[#766181] mb-1">ค้นหา</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#8a7c9c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ชื่อ, เลขที่, เหตุผล..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#766181] mb-1">บุคลากร</label>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
            >
              <option value="all">บุคลากรทั้งหมด ({users.length})</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#766181] mb-1">ตั้งแต่วันที่</label>
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => {
                const next = e.target.value;
                setFilterStartDate(next);
                if (filterEndDate && next && filterEndDate < next) {
                  setFilterEndDate(next);
                }
              }}
              className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#766181] mb-1">ถึงวันที่</label>
            <input
              type="date"
              value={filterEndDate}
              min={filterStartDate || undefined}
              onChange={(e) => {
                const next = e.target.value;
                setFilterEndDate(
                  filterStartDate && next && next < filterStartDate ? filterStartDate : next
                );
              }}
              className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
            />
          </div>
        </div>
      </div>

      {/* Verification Cards */}
      {filteredLeaves.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#edd5e0] bg-[#fff9fb] py-10 px-6 text-center space-y-1.5">
          <ClipboardCheck className="w-9 h-9 text-[#b5a6c7] mx-auto mb-1" />
          <p className="text-sm font-medium text-[#3b2847]">
            {filterMode === 'needsReview'
              ? 'ไม่มีคำขอลาที่รอตรวจสอบในขณะนี้'
              : 'ไม่พบรายการใบลาที่ตรงกับเงื่อนไข'}
          </p>
          {filterMode !== 'all' && leaves.length > 0 && (
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="text-xs font-medium text-[#c73e73] hover:underline cursor-pointer"
            >
              ดูรายการใบลาทั้งหมด ({leaves.length} รายการ)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredLeaves.map((leave) => {
            const matchedUser = users.find((u) => u.id === leave.userId);
            const catColors = getLeaveCategoryColors(leave.leaveType);
            const docFy = getFiscalYearBE(leave.startDate || leave.submittedDate);
            const targetUser = { id: leave.userId, name: leave.userName };

            // Quota & cumulative stats in the fiscal year (including this request if active)
            const sameTypeActive = leaves.filter(
              (l) =>
                isSameUserLeave(l, targetUser) &&
                isActiveLeaveStatus(l.status) &&
                isLeaveInFiscalYear(l, docFy) &&
                isSameLeaveType(l.leaveType, leave.leaveType)
            );
            const prevSameType = sameTypeActive.filter((l) => l.id !== leave.id);
            const prevCount = prevSameType.length;
            const prevDays = prevSameType.reduce((sum, x) => sum + toSafeNumber(x.days), 0);
            const quota = matchedUser?.quotas?.[leave.leaveType] ?? 45;
            const totalIncludingCurrent =
              prevDays + (isActiveLeaveStatus(leave.status) ? toSafeNumber(leave.days) : 0);
            const remainingDays = quota - totalIncludingCurrent;
            const isOverQuota = remainingDays < 0;

            // Overlapping leaves with other team members
            const overlappingTeam = leaves.filter(
              (l) =>
                l.id !== leave.id &&
                !isSameUserLeave(l, targetUser) &&
                isActiveLeaveStatus(l.status) &&
                l.startDate <= leave.endDate &&
                l.endDate >= leave.startDate
            );

            // Calculated working days check
            const expectedWorkingDays = countWorkingDaysBetween(leave.startDate, leave.endDate);
            const daysDiffers =
              expectedWorkingDays > 0 && Math.abs(toSafeNumber(leave.days) - expectedWorkingDays) > 0.01;

            // Requester signature availability
            const hasRequesterSig = Boolean(
              leave.requesterSignature ||
                signatures.leaves[leave.id]?.requesterSignature ||
                signatures.users[leave.userId]
            );

            // Previous leave info
            const fallbackLast = findPreviousLeaveForUser(
              leaves,
              targetUser,
              leave.id,
              leave.leaveType,
              docFy
            );
            const lastType = leave.lastLeaveType || fallbackLast?.leaveType || '';
            const lastStart = leave.lastLeaveStartDate || fallbackLast?.startDate || '';
            const lastEnd = leave.lastLeaveEndDate || fallbackLast?.endDate || '';
            const lastDays =
              leave.lastLeaveDays !== '' && leave.lastLeaveDays !== undefined
                ? leave.lastLeaveDays
                : fallbackLast?.days ?? '';

            const isPendingReview = needsHrVerification(leave);
            const currentNote = comments[leave.id] ?? '';
            const rowError = inlineErrors[leave.id];

            return (
              <article
                key={leave.id}
                className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                  isPendingReview
                    ? 'border-[#f0c7d8] bg-[#fffafd]'
                    : leave.status === 'ส่งกลับแก้ไข'
                    ? 'border-rose-200 bg-rose-50/30'
                    : 'border-[#f2dae5] bg-white'
                }`}
              >
                {/* Row Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#f7e4ed]">
                  <div className="flex items-start gap-3 min-w-0">
                    <UserAvatar
                      name={leave.userName}
                      avatarUrl={matchedUser?.avatarUrl}
                      role={matchedUser?.role}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-display font-bold text-[#3b2847] text-base">
                          {leave.userName}
                        </span>
                        <span className="text-xs font-mono text-[#766181] tabular-nums">
                          #{leave.id}
                        </span>
                      </div>
                      <div className="text-xs text-[#766181] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{leave.position}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          ยื่นวันที่ {formatShortThaiDate(leave.submittedDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-start sm:items-end gap-1">
                    {renderStatusBadge(leave)}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold ${catColors.text}`}>{leave.leaveType}</span>
                      <span className="text-[#8a7c9c]">·</span>
                      <span className="font-semibold text-[#3b2847] tabular-nums">
                        {formatNumberClean(leave.days)} วัน
                      </span>
                      <span className="text-[#8a7c9c]">·</span>
                      <span className="text-[#766181] tabular-nums">
                        {formatShortThaiDate(leave.startDate)}
                        {leave.endDate !== leave.startDate
                          ? ` – ${formatShortThaiDate(leave.endDate)}`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Details + Auto Verification Facts */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-6 space-y-2 text-sm">
                    <div>
                      <span className="text-xs text-[#766181] block">เหตุผลการลา</span>
                      <span className="text-[#3b2847] font-medium">{leave.reason}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#766181]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#8a7c9c]" />
                        {leave.contact || '-'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          hasRequesterSig ? 'text-[#1d8f6e]' : 'text-[#b45309]'
                        }`}
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        {hasRequesterSig ? 'มีลายเซ็นผู้ขอลาแล้ว' : 'ยังไม่มีลายเซ็นผู้ขอลา'}
                      </span>
                    </div>
                    {lastType && (
                      <div className="text-xs text-[#766181]">
                        <span className="font-medium text-[#3b2847]">ลาครั้งก่อน:</span> {lastType}{' '}
                        {lastStart ? `(${formatShortThaiDate(lastStart)}` : ''}
                        {lastEnd && lastEnd !== lastStart
                          ? ` – ${formatShortThaiDate(lastEnd)}`
                          : ''}
                        {lastStart ? ')' : ''}
                        {lastDays !== '' ? ` · ${formatNumberClean(lastDays)} วัน` : ''}
                      </div>
                    )}
                  </div>

                  {/* Automatic Verification Panel */}
                  <div className="lg:col-span-6 rounded-xl border border-[#f2dae5] bg-white p-3.5 space-y-2 text-xs">
                    <div className="font-semibold text-[#3b2847]">
                      ผลการตรวจสอบเบื้องต้น (ปีงบประมาณ {docFy} · {formatFiscalYearRangeThai(docFy)})
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#766181]">
                        ลามาแล้ว {formatCountAndDays(prevCount, prevDays)} · รวมครั้งนี้{' '}
                        <span className="font-semibold text-[#3b2847] tabular-nums">
                          {formatNumberClean(totalIncludingCurrent)} / {formatNumberClean(quota)} วัน
                        </span>
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          isOverQuota ? 'text-rose-700' : 'text-[#1d8f6e]'
                        }`}
                      >
                        {isOverQuota
                          ? `เกินโควตา ${formatNumberClean(Math.abs(remainingDays))} วัน`
                          : `คงเหลือ ${formatNumberClean(remainingDays)} วัน`}
                      </span>
                    </div>

                    {daysDiffers && (
                      <div className="flex items-start gap-1.5 text-[#a5610a]">
                        <CalendarClock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          วันทำการที่ระบบคำนวณได้คือ {expectedWorkingDays} วัน (ผู้ขอลาระบุ{' '}
                          {formatNumberClean(leave.days)} วัน กรุณาตรวจสอบ เช่น กรณีลาครึ่งวัน)
                        </span>
                      </div>
                    )}

                    {overlappingTeam.length > 0 ? (
                      <div className="flex items-start gap-1.5 text-[#a5610a]">
                        <Users className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          มีบุคลากรลาช่วงเดียวกัน {overlappingTeam.length} คน:{' '}
                          {overlappingTeam.map((o) => o.userName).join(', ')}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[#1d8f6e]">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>ไม่มีบุคลากรอื่นลาซ้ำในช่วงวันที่นี้</span>
                      </div>
                    )}

                    {isOverQuota && (
                      <div className="flex items-center gap-1.5 text-rose-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>ควรตรวจสอบสิทธิ์วันลาคงเหลือก่อนส่งต่อผู้อำนวยการ</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Review Metadata if already reviewed */}
                {leave.hrReviewedAt && (() => {
                  const attachedHrSig =
                    leave.hrReviewerSignature ||
                    signatures.leaves[leave.id]?.hrReviewerSignature ||
                    (leave.status !== 'ส่งกลับแก้ไข' ? signatures.hrReviewer : '');
                  return (
                    <div className="text-xs text-[#6b5ec2] bg-[#f7f5ff] border border-[#e3ddfa] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-medium">
                          {leave.status === 'ส่งกลับแก้ไข' ? 'ส่งกลับแก้ไขโดย' : 'ลงนามตรวจสอบและส่งต่อ ผอ. โดย'}{' '}
                          {leave.hrReviewerName || SCHOOL_INFO.hrReviewerName}
                        </span>
                        <span className="text-[#8a7c9c]">·</span>
                        <span className="tabular-nums">
                          {new Date(leave.hrReviewedAt).toLocaleString('th-TH', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                        {leave.hrReviewerComment && (
                          <>
                            <span className="text-[#8a7c9c]">·</span>
                            <span className="text-[#3b2847]">“{leave.hrReviewerComment}”</span>
                          </>
                        )}
                      </div>
                      {attachedHrSig && leave.status !== 'ส่งกลับแก้ไข' && (
                        <div className="inline-flex items-center gap-2 shrink-0 bg-white border border-[#e3ddfa] rounded-md px-2 py-1">
                          <span className="text-[11px] text-[#766181]">ลายเซ็นผู้ตรวจสอบ:</span>
                          <img
                            src={attachedHrSig}
                            alt="ลายเซ็นผู้ตรวจสอบ"
                            className="h-6 max-w-[90px] object-contain"
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Comment Input + Verification Actions */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#766181]">
                        ความเห็น / หมายเหตุผู้ตรวจสอบ
                      </label>
                      {!currentNote && (
                        <button
                          type="button"
                          onClick={() => {
                            setComments((prev) => ({
                              ...prev,
                              [leave.id]: 'ตรวจสอบสถิติการลาแล้ว ถูกต้อง',
                            }));
                            setInlineErrors((prev) => {
                              const next = { ...prev };
                              delete next[leave.id];
                              return next;
                            });
                          }}
                          className="text-[11px] font-medium text-[#6b5ec2] hover:underline cursor-pointer"
                        >
                          + ใช้ข้อความ “ตรวจสอบสถิติการลาแล้ว ถูกต้อง”
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={currentNote}
                      onChange={(e) => {
                        setComments((prev) => ({ ...prev, [leave.id]: e.target.value }));
                        if (rowError) {
                          setInlineErrors((prev) => {
                            const next = { ...prev };
                            delete next[leave.id];
                            return next;
                          });
                        }
                      }}
                      placeholder="ระบุความเห็นเพิ่มเติม หรือเหตุผลหากส่งกลับแก้ไข..."
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#dfd6e8] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#6b5ec2]"
                    />
                    {rowError && <p className="text-xs text-rose-700 font-medium">{rowError}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(isPendingReview || leave.status === 'ส่งกลับแก้ไข') && (
                      <button
                        type="button"
                        onClick={() => openSignModal(leave)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl bg-[#1d8f6e] text-white hover:bg-[#15755a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        ลงนาม & ส่งต่อผู้อำนวยการ
                      </button>
                    )}

                    {leave.status !== 'อนุมัติแล้ว' && leave.status !== 'ไม่อนุมัติ' && (
                      <button
                        type="button"
                        onClick={() => handleReturnAction(leave)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CornerUpLeft className="w-4 h-4" />
                        ส่งกลับแก้ไข
                      </button>
                    )}

                    {leave.status === 'รออนุมัติ' && leave.hrReviewedAt && (
                      <button
                        type="button"
                        onClick={() => openSignModal(leave)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#d5cbf5] bg-[#f7f5ff] text-[#6b5ec2] hover:bg-[#ede9fe] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        แก้ไขลายเซ็น/ผลตรวจ
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenLeavePdf(leave)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      ตรวจแบบฟอร์ม PDF
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Online Signing & Forward to Director Modal */}
      {signingLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/50 backdrop-blur-[2px] overflow-y-auto"
          onClick={() => setSigningLeave(null)}
        >
          <div
            className="w-full max-w-xl my-6 rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#3b2847]">
                  ลงนามผู้ตรวจสอบและส่งต่อผู้อำนวยการ
                </h3>
                <p className="text-xs text-[#766181] mt-0.5">
                  ใบลา #{signingLeave.id} · ส่งต่อให้ {SCHOOL_INFO.directorName} ({SCHOOL_INFO.directorTitle}) พิจารณาอนุมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSigningLeave(null)}
                className="p-1.5 rounded-lg text-[#766181] hover:bg-[#fdebf3] transition-colors cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-3.5 text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#3b2847]">
                  {signingLeave.userName}{' '}
                  <span className="text-xs font-normal text-[#766181]">
                    ({signingLeave.position})
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#c73e73]">
                  {signingLeave.leaveType} · {formatNumberClean(signingLeave.days)} วัน
                </span>
              </div>
              <div className="text-xs text-[#766181] tabular-nums">
                วันที่ {formatShortThaiDate(signingLeave.startDate)}
                {signingLeave.endDate !== signingLeave.startDate
                  ? ` – ${formatShortThaiDate(signingLeave.endDate)}`
                  : ''}{' '}
                · เหตุผล: {signingLeave.reason}
              </div>
            </div>

            <form onSubmit={handleConfirmForward} className="space-y-4">
              <div>
                <SignaturePad
                  title={`ลายเซ็นออนไลน์ผู้ตรวจสอบ (${SCHOOL_INFO.hrReviewerTitle})`}
                  helperText="วาดลายเซ็นหรือกดดึงลายเซ็นที่บันทึกไว้ ลายเซ็นนี้จะถูกแนบลงใบลาและแสดงต่อผู้อำนวยการทันที"
                  value={modalSig}
                  onChange={(val) => {
                    setModalSig(val);
                    if (val && modalSigError) setModalSigError('');
                  }}
                  hasSavedSignature={Boolean(savedHrSig)}
                  onLoadSaved={() => {
                    setModalSig(savedHrSig);
                    setModalSigError('');
                  }}
                  onSaveSignature={() => {
                    if (modalSig) onSaveHrSig(modalSig);
                    else setModalSigError('กรุณาวาดลายเซ็นก่อนบันทึก');
                  }}
                  loadLabel="ดึงลายเซ็นที่บันทึกไว้"
                  saveLabel="บันทึกลายเซ็นประจำตัว"
                />
                {modalSigError && (
                  <p className="mt-1.5 text-xs text-rose-700 font-medium">{modalSigError}</p>
                )}
                <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-[#3b2847] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveModalSigAsDefault}
                    onChange={(e) => setSaveModalSigAsDefault(e.target.checked)}
                    className="rounded border-[#c9b9d9] text-[#1d8f6e] focus:ring-[#1d8f6e]"
                  />
                  <span>บันทึกลายเซ็นนี้ไว้ใช้เป็นลายเซ็นผู้ตรวจสอบประจำตัวในครั้งต่อไป</span>
                </label>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-[#3b2847]">
                    ความเห็นผู้ตรวจสอบ (แนบส่งผู้อำนวยการ)
                  </label>
                  {!modalComment && (
                    <button
                      type="button"
                      onClick={() => setModalComment('ตรวจสอบสถิติการลาแล้ว ถูกต้อง')}
                      className="text-[11px] font-medium text-[#6b5ec2] hover:underline cursor-pointer"
                    >
                      + ใช้ข้อความ “ตรวจสอบสถิติการลาแล้ว ถูกต้อง”
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={modalComment}
                  onChange={(e) => setModalComment(e.target.value)}
                  placeholder="เว้นว่างได้ (ระบบจะใช้ข้อความ “ตรวจสอบสถิติการลาแล้ว ถูกต้อง”)"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
                />
              </div>

              <div className="pt-2 border-t border-[#f7e4ed] flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSigningLeave(null)}
                  className="px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium rounded-xl bg-[#1d8f6e] text-white hover:bg-[#15755a] transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  ยืนยันลงนามและส่งต่อผู้อำนวยการ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
