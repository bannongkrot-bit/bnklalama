import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  LeaveRecord,
  PUBLIC_HOLIDAYS_BY_DATE,
  StaffUser,
  THAI_MONTHS,
  THAI_WEEKDAYS_SHORT,
} from '../types';
import {
  formatLongThaiDate,
  getLeaveCategoryColors,
  getTodayIsoDate,
  isActiveLeaveStatus,
  isSameUserLeave,
  parseDateSafe,
  toIsoDateFromParts,
} from '../utils/dateAndStats';
import { UserAvatar } from './UserAvatar';

interface CalendarViewProps {
  currentUser: StaffUser;
  users: StaffUser[];
  leaves: LeaveRecord[];
  onRequestLeaveFromDate: (isoDate: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  currentUser,
  users,
  leaves,
  onRequestLeaveFromDate,
}) => {
  const today = new Date();
  const todayIso = getTodayIsoDate();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const [searchQuery, setSearchQuery] = useState('');
  const [staffFilter, setStaffFilter] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  const activeLeaves = useMemo(
    () => leaves.filter((l) => isActiveLeaveStatus(l.status)),
    [leaves]
  );

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeLeaves.filter((l) => {
      if (staffFilter !== 'all' && String(l.userId) !== String(staffFilter)) {
        return false;
      }
      if (filterStartDate && l.endDate < filterStartDate) {
        return false;
      }
      if (filterEndDate && l.startDate > filterEndDate) {
        return false;
      }
      if (q) {
        const hay = `${l.id} ${l.userName} ${l.position} ${l.leaveType} ${l.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeLeaves, staffFilter, filterStartDate, filterEndDate, searchQuery]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || staffFilter !== 'all' || filterStartDate || filterEndDate
  );

  const clearFilters = () => {
    setSearchQuery('');
    setStaffFilter('all');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  const handleFilterStartChange = (nextStart: string) => {
    setFilterStartDate(nextStart);
    if (filterEndDate && nextStart && filterEndDate < nextStart) {
      setFilterEndDate(nextStart);
    }
    if (nextStart) {
      const dt = parseDateSafe(nextStart);
      if (dt) {
        setViewYear(dt.getFullYear());
        setViewMonth(dt.getMonth());
        setSelectedIso(nextStart);
      }
    }
  };

  const handleFilterEndChange = (nextEnd: string) => {
    if (filterStartDate && nextEnd && nextEnd < filterStartDate) {
      setFilterEndDate(filterStartDate);
      return;
    }
    setFilterEndDate(nextEnd);
  };

  const getLeavesOnDate = (isoDate: string) =>
    filteredLeaves.filter((l) => isoDate >= l.startDate && isoDate <= l.endDate);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];

    // Leading days from previous month
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: toIsoDateFromParts(dt.getFullYear(), dt.getMonth(), dt.getDate()),
        day: d,
        inCurrentMonth: false,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDateFromParts(viewYear, viewMonth, d),
        day: d,
        inCurrentMonth: true,
      });
    }

    // Trailing days to complete grid rows
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const add = 7 - remainder;
      for (let d = 1; d <= add; d++) {
        const dt = new Date(viewYear, viewMonth + 1, d);
        cells.push({
          iso: toIsoDateFromParts(dt.getFullYear(), dt.getMonth(), dt.getDate()),
          day: d,
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedIso(todayIso);
  };

  const selectedHoliday = PUBLIC_HOLIDAYS_BY_DATE[selectedIso];
  const selectedLeaves = getLeavesOnDate(selectedIso);

  return (
    <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#3b2847]">
            ปฏิทินวันลาและทีม
          </h2>
          <p className="text-sm text-[#766181] mt-0.5">
            แตะที่วันที่เพื่อตรวจสอบวันหยุดนักขัตฤกษ์และเพื่อนร่วมงานที่ลางาน
          </p>
        </div>
        <button
          type="button"
          onClick={jumpToToday}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarIcon className="w-3.5 h-3.5" />
          วันนี้
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <label className="block text-xs text-[#766181] mb-1">ค้นหา</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#8a7c9c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ชื่อ, ประเภท, เหตุผล..."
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
              onChange={(e) => handleFilterStartChange(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#766181] mb-1">ถึงวันที่</label>
            <input
              type="date"
              value={filterEndDate}
              min={filterStartDate || undefined}
              onChange={(e) => handleFilterEndChange(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#766181]">
          <span className="tabular-nums">
            แสดง {filteredLeaves.length} จาก {activeLeaves.length} รายการใบลาที่ใช้งานอยู่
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calendar Board */}
        <div className="lg:col-span-8 rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#f4eef8] transition-colors cursor-pointer"
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="font-display text-lg font-bold text-[#3b2847] tabular-nums">
              {THAI_MONTHS[viewMonth]} {viewYear + 543}
            </h3>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#f4eef8] transition-colors cursor-pointer"
              aria-label="เดือนถัดไป"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {THAI_WEEKDAYS_SHORT.map((wd, idx) => (
              <div
                key={wd}
                className={`text-center text-xs font-semibold py-1.5 ${
                  idx === 0 || idx === 6 ? 'text-[#c73e73]' : 'text-[#766181]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const holiday = PUBLIC_HOLIDAYS_BY_DATE[cell.iso];
              const dayLeaves = getLeavesOnDate(cell.iso);
              const hasMine = dayLeaves.some((l) => isSameUserLeave(l, currentUser));
              const hasTeam = dayLeaves.some((l) => !isSameUserLeave(l, currentUser));
              const isSelected = cell.iso === selectedIso;
              const isToday = cell.iso === todayIso;
              const inFilteredRange = Boolean(
                (filterStartDate || filterEndDate) &&
                  (!filterStartDate || cell.iso >= filterStartDate) &&
                  (!filterEndDate || cell.iso <= filterEndDate)
              );

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedIso(cell.iso)}
                  className={`relative min-h-[58px] sm:min-h-[68px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#c73e73] bg-[#fff0f6] ring-1 ring-[#c73e73]'
                      : inFilteredRange && cell.inCurrentMonth
                      ? 'border-[#c4b5fd] bg-[#f5f3ff] hover:bg-[#ede9fe]'
                      : holiday && cell.inCurrentMonth
                      ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-50'
                      : cell.inCurrentMonth
                      ? 'border-[#ece6f2] bg-white hover:border-[#e6b8cc]'
                      : 'border-transparent bg-transparent opacity-45 hover:opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs sm:text-sm font-semibold tabular-nums leading-none ${
                        isToday
                          ? 'inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#c73e73] text-white'
                          : holiday && cell.inCurrentMonth
                          ? 'text-amber-800'
                          : 'text-[#3b2847]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayLeaves.length > 0 && (
                      <span className="text-[11px] font-medium text-[#766181] tabular-nums">
                        {dayLeaves.length}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    {hasMine && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#c73e73]"
                        title="วันลาของคุณ"
                      />
                    )}
                    {hasTeam && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#6b5ec2]"
                        title="เพื่อนร่วมทีมลา"
                      />
                    )}
                    {holiday && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-500"
                        title={holiday}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[#f2dae5] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#766181]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#c73e73]" />
              วันลาของคุณ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6b5ec2]" />
              เพื่อนร่วมทีมลา
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              วันหยุดนักขัตฤกษ์
            </span>
          </div>
        </div>

        {/* Selected Date Details */}
        <aside className="lg:col-span-4 rounded-xl border border-[#f2dae5] bg-white p-5 space-y-4">
          <div>
            <div className="text-xs text-[#766181]">รายละเอียดวันที่เลือก</div>
            <h3 className="font-display text-base font-bold text-[#3b2847] mt-1">
              {formatLongThaiDate(selectedIso)}
            </h3>
          </div>

          {selectedHoliday && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
              <span className="font-semibold">วันหยุดนักขัตฤกษ์:</span> {selectedHoliday}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#3b2847] mb-2.5">
              <Users className="w-4 h-4 text-[#6b5ec2]" />
              ผู้ที่ลางานในวันนี้ ({selectedLeaves.length})
            </div>

            {selectedLeaves.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#dfd6e8] bg-[#fff9fb] py-6 px-4 text-center text-xs text-[#766181]">
                ไม่มีรายการลางานในวันนี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedLeaves.map((leave) => {
                  const matchedUser = users.find((u) => u.id === leave.userId);
                  const catColors = getLeaveCategoryColors(leave.leaveType);
                  return (
                    <div
                      key={leave.id}
                      className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-3 flex items-start gap-3"
                    >
                      <UserAvatar
                        name={leave.userName}
                        avatarUrl={matchedUser?.avatarUrl}
                        role={matchedUser?.role}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#3b2847] truncate">
                          {leave.userName}
                        </div>
                        <div className="text-xs text-[#766181] mt-0.5">
                          <span className={catColors.text}>{leave.leaveType}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{leave.status}</span>
                        </div>
                        {leave.reason && (
                          <div className="text-xs text-[#8a7c9c] mt-1 line-clamp-1">
                            {leave.reason}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onRequestLeaveFromDate(selectedIso)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ขอลางานเริ่มวันที่เลือก
          </button>
        </aside>
      </div>
    </section>
  );
};
