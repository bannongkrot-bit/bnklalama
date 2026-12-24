import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CornerUpLeft,
  Eraser,
  FileText,
  History,
  Printer,
  RotateCcw,
  Search,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  LeaveRecord,
  LeaveType,
  LEAVE_TYPES,
  StaffUser,
} from '../types';
import {
  countWorkingDaysBetween,
  findPreviousLeaveForUser,
  formatCountAndDays,
  formatFiscalYearRangeThai,
  formatNumberClean,
  formatShortThaiDate,
  getFiscalYearBE,
  getTodayIsoDate,
  isActiveLeaveStatus,
  isLeaveInFiscalYear,
  isSameLeaveType,
  isSameUserLeave,
  toSafeNumber,
} from '../utils/dateAndStats';
import { SignaturePad } from './SignaturePad';

interface LeaveFormViewProps {
  currentUser: StaffUser;
  leaves: LeaveRecord[];
  prefillDate: string | null;
  onClearPrefillDate: () => void;
  savedRequesterSig: string;
  onSaveRequesterSig: (dataUrl: string) => void;
  onSubmitLeave: (payload: Omit<LeaveRecord, 'id' | 'status' | 'submittedDate'>) => void;
  onDeletePendingLeave: (leaveId: string) => void;
  onPreviewDraftPdf: (draft: LeaveRecord) => void;
  onOpenLeavePdf: (leave: LeaveRecord) => void;
}

export const LeaveFormView: React.FC<LeaveFormViewProps> = ({
  currentUser,
  leaves,
  prefillDate,
  onClearPrefillDate,
  savedRequesterSig,
  onSaveRequesterSig,
  onSubmitLeave,
  onDeletePendingLeave,
  onPreviewDraftPdf,
  onOpenLeavePdf,
}) => {
  const today = getTodayIsoDate();
  const [leaveType, setLeaveType] = useState<LeaveType>('ลาป่วย');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [days, setDays] = useState('1');
  const [contact, setContact] = useState('');
  const [reason, setReason] = useState('');

  const [lastLeaveType, setLastLeaveType] = useState('');
  const [lastLeaveStartDate, setLastLeaveStartDate] = useState('');
  const [lastLeaveEndDate, setLastLeaveEndDate] = useState('');
  const [lastLeaveDays, setLastLeaveDays] = useState('');

  const [requesterSignature, setRequesterSignature] = useState(savedRequesterSig || '');

  const [historySearch, setHistorySearch] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | LeaveType>('all');
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');

  // Handle date prefill coming from calendar view
  useEffect(() => {
    if (prefillDate) {
      const fyChanged = getFiscalYearBE(prefillDate) !== getFiscalYearBE(startDate || today);
      setStartDate(prefillDate);
      setEndDate(prefillDate);
      const working = countWorkingDaysBetween(prefillDate, prefillDate);
      setDays(String(working > 0 ? working : 1));
      if (fyChanged) {
        const nextFy = getFiscalYearBE(prefillDate);
        const prev = findPreviousLeaveForUser(leaves, currentUser, undefined, leaveType, nextFy);
        if (prev) {
          setLastLeaveType(prev.leaveType);
          setLastLeaveStartDate(prev.startDate);
          setLastLeaveEndDate(prev.endDate);
          setLastLeaveDays(String(prev.days));
        } else {
          setLastLeaveType('');
          setLastLeaveStartDate('');
          setLastLeaveEndDate('');
          setLastLeaveDays('');
        }
      }
      onClearPrefillDate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillDate, onClearPrefillDate]);

  const activeFiscalYear = getFiscalYearBE(startDate || today);

  // Autofill previous leave within the same Thai fiscal year (resets Oct 1)
  const applyAutofillFromHistory = (targetType?: string, refDate?: string) => {
    const fy = getFiscalYearBE(refDate || startDate || today);
    const prev = findPreviousLeaveForUser(leaves, currentUser, undefined, targetType, fy);
    if (prev) {
      setLastLeaveType(prev.leaveType);
      setLastLeaveStartDate(prev.startDate);
      setLastLeaveEndDate(prev.endDate);
      setLastLeaveDays(String(prev.days));
    } else {
      setLastLeaveType('');
      setLastLeaveStartDate('');
      setLastLeaveEndDate('');
      setLastLeaveDays('');
    }
  };

  useEffect(() => {
    applyAutofillFromHistory(leaveType, startDate);
    setRequesterSignature('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  const myLeaves = useMemo(
    () =>
      leaves
        .filter((l) => isSameUserLeave(l, currentUser))
        .sort((a, b) => (b.id > a.id ? 1 : -1)),
    [leaves, currentUser]
  );

  const myActiveLeaves = useMemo(
    () =>
      myLeaves.filter(
        (l) => isActiveLeaveStatus(l.status) && isLeaveInFiscalYear(l, activeFiscalYear)
      ),
    [myLeaves, activeFiscalYear]
  );

  const filteredMyLeaves = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return myLeaves.filter((l) => {
      if (historyTypeFilter !== 'all' && !isSameLeaveType(l.leaveType, historyTypeFilter)) {
        return false;
      }
      if (historyStartDate && l.endDate < historyStartDate) return false;
      if (historyEndDate && l.startDate > historyEndDate) return false;
      if (q) {
        const hay = `${l.id} ${l.userName} ${l.leaveType} ${l.reason} ${l.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myLeaves, historySearch, historyTypeFilter, historyStartDate, historyEndDate]);

  const hasHistoryFilter = Boolean(
    historySearch.trim() || historyTypeFilter !== 'all' || historyStartDate || historyEndDate
  );

  const clearHistoryFilters = () => {
    setHistorySearch('');
    setHistoryTypeFilter('all');
    setHistoryStartDate('');
    setHistoryEndDate('');
  };

  const handleDateChange = (nextStart: string, nextEnd: string) => {
    const prevFy = getFiscalYearBE(startDate || today);
    const s = nextStart;
    const e = nextEnd < nextStart ? nextStart : nextEnd;
    setStartDate(s);
    setEndDate(e);
    const working = countWorkingDaysBetween(s, e);
    setDays(String(working > 0 ? working : 1));
    if (s && getFiscalYearBE(s) !== prevFy) {
      applyAutofillFromHistory(leaveType, s);
    }
  };

  const handleLastDateChange = (nextStart: string, nextEnd: string) => {
    const s = nextStart;
    const e = nextEnd && nextEnd < nextStart ? nextStart : nextEnd;
    setLastLeaveStartDate(s);
    setLastLeaveEndDate(e);
    if (s && e) {
      const working = countWorkingDaysBetween(s, e);
      if (working > 0) setLastLeaveDays(String(working));
    }
  };

  const handleClearLastLeave = () => {
    setLastLeaveType('');
    setLastLeaveStartDate('');
    setLastLeaveEndDate('');
    setLastLeaveDays('');
  };

  const handleClearForm = () => {
    setLeaveType('ลาป่วย');
    setStartDate(today);
    setEndDate(today);
    setDays('1');
    setContact('');
    setReason('');
    handleClearLastLeave();
    setRequesterSignature('');
  };

  const buildDraftRecord = (): LeaveRecord => ({
    id: '',
    userId: currentUser.id,
    userName: currentUser.name,
    position: currentUser.position,
    leaveType,
    startDate,
    endDate,
    days: toSafeNumber(days) || 1,
    contact: contact.trim(),
    reason: reason.trim(),
    lastLeaveType,
    lastLeaveStartDate,
    lastLeaveEndDate,
    lastLeaveDays: lastLeaveDays !== '' ? toSafeNumber(lastLeaveDays) : '',
    requesterSignature,
    submittedDate: today,
    status: 'รอตรวจสอบ',
    includeCurrentInStats: Boolean(reason.trim()) || leaveType !== 'ลาป่วย' || toSafeNumber(days) !== 1,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim() || !contact.trim()) return;
    onSubmitLeave({
      userId: currentUser.id,
      userName: currentUser.name,
      position: currentUser.position,
      leaveType,
      startDate,
      endDate,
      days: Math.max(0.5, toSafeNumber(days) || 1),
      contact: contact.trim(),
      reason: reason.trim(),
      lastLeaveType,
      lastLeaveStartDate,
      lastLeaveEndDate,
      lastLeaveDays: lastLeaveDays !== '' ? toSafeNumber(lastLeaveDays) : '',
      requesterSignature,
    });
    handleClearForm();
  };

  const renderStatusText = (status: LeaveRecord['status']) => {
    if (status === 'อนุมัติแล้ว') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1d8f6e]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          อนุมัติแล้ว
        </span>
      );
    }
    if (status === 'ไม่อนุมัติ') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
          <XCircle className="w-3.5 h-3.5" />
          ไม่อนุมัติ
        </span>
      );
    }
    if (status === 'ส่งกลับแก้ไข') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
          <CornerUpLeft className="w-3.5 h-3.5" />
          ส่งกลับแก้ไข
        </span>
      );
    }
    if (status === 'รอตรวจสอบ') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
          <Clock className="w-3.5 h-3.5" />
          รอตรวจสอบ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6b5ec2]">
        <ClipboardCheck className="w-3.5 h-3.5" />
        รออนุมัติ (ตรวจแล้ว)
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Personal Quota Strip (Resets 1 Oct every Thai fiscal year) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div className="text-sm font-semibold text-[#3b2847]">
            สิทธิ์และวันลาคงเหลือ · ปีงบประมาณ พ.ศ. {activeFiscalYear}
          </div>
          <div className="text-xs text-[#766181]">
            รอบนับ {formatFiscalYearRangeThai(activeFiscalYear)} (สิ้นสุด 30 ก.ย. และเริ่มนับ 1 ใหม่ 1 ต.ค.)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {LEAVE_TYPES.map((type) => {
            const matched = myActiveLeaves.filter((l) => isSameLeaveType(l.leaveType, type));
            const count = matched.length;
            const used = matched.reduce((acc, x) => acc + toSafeNumber(x.days), 0);
            const quota = currentUser.quotas?.[type] ?? 45;
            const remain = Math.max(0, quota - used);
            const pct = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0;

            return (
              <div
                key={type}
                className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-5 flex flex-col justify-between"
              >
                <div className="text-sm font-semibold text-[#3b2847]">{type}</div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-[#c73e73] tabular-nums">
                    {formatNumberClean(remain)}
                  </span>
                  <span className="text-xs text-[#766181]">วันคงเหลือ</span>
                </div>
                <div className="mt-3">
                  <div className="h-1.5 w-full rounded-full bg-[#fdebf3] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#c73e73] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-xs text-[#766181] tabular-nums">
                    ใช้แล้ว {formatCountAndDays(count, used)} / {formatNumberClean(quota)} วัน
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Leave Form Card */}
      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              แบบฟอร์มบันทึกการลาราชการ
            </h2>
            <p className="text-sm text-[#766181] mt-0.5">
              ระบบคำนวณวันทำการอัตโนมัติ (ไม่นับเสาร์–อาทิตย์และวันหยุดนักขัตฤกษ์)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            ล้างข้อมูลหน้ากรอก
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                ประเภทการลา
              </label>
              <select
                value={leaveType}
                onChange={(e) => {
                  const next = e.target.value as LeaveType;
                  setLeaveType(next);
                  applyAutofillFromHistory(next);
                }}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                ตั้งแต่วันที่
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleDateChange(e.target.value, endDate)}
                required
                className="w-full px-3.5 py-2.5 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                ถึงวันที่
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => handleDateChange(startDate, e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                จำนวนวันที่ลา (วันทำการ)
              </label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                เบอร์โทรศัพท์ที่ติดต่อได้ระหว่างลา
              </label>
              <input
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="เช่น 08x-xxx-xxxx"
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                เหตุผลการลา
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="ระบุเหตุผลประกอบการลา..."
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>
          </div>

          {/* Last Leave History Sub-section */}
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-semibold text-[#3b2847]">
                ข้อมูลการลาครั้งสุดท้าย (ดึงจากประวัติอัตโนมัติหรือกรอกเองได้)
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyAutofillFromHistory(leaveType)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  ดึงประวัติล่าสุด
                </button>
                <button
                  type="button"
                  onClick={handleClearLastLeave}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  ล้างข้อมูลครั้งสุดท้าย
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#766181] mb-1">
                  ประเภทการลาครั้งสุดท้าย
                </label>
                <select
                  value={lastLeaveType}
                  onChange={(e) => setLastLeaveType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                >
                  <option value="">-- ไม่ระบุ / ยังไม่เคยลา --</option>
                  <option value="ลาป่วย">ป่วย</option>
                  <option value="ลากิจส่วนตัว">กิจส่วนตัว</option>
                  <option value="ลาคลอดบุตร">คลอดบุตร</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#766181] mb-1">
                  ลาครั้งสุดท้ายตั้งแต่วันที่
                </label>
                <input
                  type="date"
                  value={lastLeaveStartDate}
                  onChange={(e) => handleLastDateChange(e.target.value, lastLeaveEndDate)}
                  className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#766181] mb-1">ถึงวันที่</label>
                <input
                  type="date"
                  value={lastLeaveEndDate}
                  min={lastLeaveStartDate || undefined}
                  onChange={(e) => handleLastDateChange(lastLeaveStartDate, e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#766181] mb-1">มีกำหนด (วัน)</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={lastLeaveDays}
                  onChange={(e) => setLastLeaveDays(e.target.value)}
                  placeholder="ระบุจำนวนวัน..."
                  className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                />
              </div>
            </div>
          </div>

          {/* Signature Pad */}
          <SignaturePad
            title="ลงนามออนไลน์ (ผู้ขอลา)"
            helperText="วาดลายเซ็นด้วยเมาส์หรือใช้นิ้วสัมผัส ลายเซ็นจะแสดงบนแบบฟอร์มใบลาราชการและไฟล์ PDF"
            value={requesterSignature}
            onChange={setRequesterSignature}
            hasSavedSignature={Boolean(savedRequesterSig)}
            onLoadSaved={() => setRequesterSignature(savedRequesterSig)}
            onSaveSignature={() => onSaveRequesterSig(requesterSignature)}
            loadLabel="ดึงลายเซ็นที่บันทึกไว้"
            saveLabel="บันทึกลายเซ็นประจำตัว"
          />

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              ส่งใบลา & แจ้งเตือน LINE
            </button>
            <button
              type="button"
              onClick={() => onPreviewDraftPdf(buildDraftRecord())}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              พรีวิวใบลาตามแบบฟอร์ม (PDF)
            </button>
          </div>
        </form>
      </section>

      {/* Personal Leave History Table */}
      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#3b2847]">
            ประวัติการลาของฉัน ({myLeaves.length} รายการ)
          </h2>
          {hasHistoryFilter && (
            <button
              type="button"
              onClick={clearHistoryFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#c73e73] hover:bg-[#fff0f6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ล้างตัวกรอง
            </button>
          )}
        </div>

        {/* History Filter Toolbar */}
        {myLeaves.length > 0 && (
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-[#766181] mb-1">ค้นหา</label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#8a7c9c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="เลขที่, ประเภท, เหตุผล..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#766181] mb-1">ประเภทการลา</label>
              <select
                value={historyTypeFilter}
                onChange={(e) => setHistoryTypeFilter(e.target.value as 'all' | LeaveType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              >
                <option value="all">ทุกประเภท</option>
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#766181] mb-1">ตั้งแต่วันที่</label>
              <input
                type="date"
                value={historyStartDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setHistoryStartDate(next);
                  if (historyEndDate && next && historyEndDate < next) {
                    setHistoryEndDate(next);
                  }
                }}
                className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#766181] mb-1">ถึงวันที่</label>
              <input
                type="date"
                value={historyEndDate}
                min={historyStartDate || undefined}
                onChange={(e) => {
                  const next = e.target.value;
                  setHistoryEndDate(
                    historyStartDate && next && next < historyStartDate ? historyStartDate : next
                  );
                }}
                className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>
          </div>
        )}

        {myLeaves.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#edd5e0] bg-[#fff9fb] py-10 px-6 text-center">
            <FileText className="w-9 h-9 text-[#b5a6c7] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#3b2847]">ยังไม่มีประวัติการลาของคุณ</p>
            <p className="text-xs text-[#766181] mt-1">
              กรอกแบบฟอร์มด้านบนเพื่อบันทึกรายการใบลาแรกของคุณ
            </p>
          </div>
        ) : filteredMyLeaves.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#edd5e0] bg-[#fff9fb] py-10 px-6 text-center text-sm text-[#766181]">
            ไม่พบรายการใบลาที่ตรงกับเงื่อนไขการค้นหา
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
                  <th className="py-3 pr-4 font-medium whitespace-nowrap">เลขที่</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">ประเภทการลา</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">ช่วงวันที่</th>
                  <th className="py-3 px-3 font-medium text-right whitespace-nowrap">จำนวนวัน</th>
                  <th className="py-3 px-3 font-medium">เหตุผล</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">สถานะ</th>
                  <th className="py-3 pl-3 font-medium text-right whitespace-nowrap">เอกสาร</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#fdebf3]">
                {filteredMyLeaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-[#fff9fb] transition-colors">
                    <td className="py-3.5 pr-4 font-medium text-[#3b2847] tabular-nums whitespace-nowrap">
                      {leave.id}
                    </td>
                    <td className="py-3.5 px-3 text-[#3b2847] whitespace-nowrap">
                      {leave.leaveType}
                    </td>
                    <td className="py-3.5 px-3 text-[#766181] tabular-nums whitespace-nowrap">
                      {formatShortThaiDate(leave.startDate)}
                      {leave.endDate !== leave.startDate
                        ? ` – ${formatShortThaiDate(leave.endDate)}`
                        : ''}
                    </td>
                    <td className="py-3.5 px-3 text-right font-medium text-[#3b2847] tabular-nums whitespace-nowrap">
                      {formatNumberClean(leave.days)} วัน
                    </td>
                    <td className="py-3.5 px-3 text-[#766181] max-w-[240px]">
                      <div className="truncate">{leave.reason}</div>
                      {leave.hrReviewerComment && (
                        <div
                          className={`text-[11px] mt-0.5 truncate ${
                            leave.status === 'ส่งกลับแก้ไข' ? 'text-rose-700 font-medium' : 'text-[#6b5ec2]'
                          }`}
                        >
                          ผู้ตรวจสอบ: {leave.hrReviewerComment}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {renderStatusText(leave.status)}
                    </td>
                    <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenLeavePdf(leave)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          ใบลา PDF
                        </button>
                        {(leave.status === 'รอตรวจสอบ' ||
                          leave.status === 'รออนุมัติ' ||
                          leave.status === 'ส่งกลับแก้ไข') && (
                          <button
                            type="button"
                            onClick={() => onDeletePendingLeave(leave.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="ยกเลิกรายการใบลานี้"
                            aria-label={`ยกเลิกใบลา ${leave.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
