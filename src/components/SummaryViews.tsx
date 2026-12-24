import React, { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { LEAVE_TYPES, LeaveRecord, SCHOOL_INFO, StaffUser } from '../types';
import {
  buildPersonSummaryRows,
  exportSummaryToCsv,
  formatCountAndDays,
  formatFiscalYearRangeThai,
  getAvailableFiscalYears,
  getCurrentFiscalYearBE,
  isActiveLeaveStatus,
  isLeaveInFiscalYear,
  isPendingLeaveStatus,
  isSameLeaveType,
  toSafeNumber,
} from '../utils/dateAndStats';
import { UserAvatar } from './UserAvatar';

interface SummaryByTypeProps {
  leaves: LeaveRecord[];
  fiscalYearBE: number;
  onChangeFiscalYear: (fy: number) => void;
  onExportSummaryPdf?: () => void;
}

export const SummaryByTypeView: React.FC<SummaryByTypeProps> = ({
  leaves,
  fiscalYearBE,
  onChangeFiscalYear,
  onExportSummaryPdf,
}) => {
  const currentFy = getCurrentFiscalYearBE();
  const fiscalYears = useMemo(() => getAvailableFiscalYears(leaves), [leaves]);
  const fyLeaves = useMemo(
    () => leaves.filter((l) => isLeaveInFiscalYear(l, fiscalYearBE)),
    [leaves, fiscalYearBE]
  );

  const rows = useMemo(
    () =>
      LEAVE_TYPES.map((type) => {
        const matched = fyLeaves.filter(
          (l) => isSameLeaveType(l.leaveType, type) && isActiveLeaveStatus(l.status)
        );
        const approved = matched.filter((l) => l.status === 'อนุมัติแล้ว');
        const pending = matched.filter((l) => isPendingLeaveStatus(l.status));
        return {
          type,
          allCount: matched.length,
          allDays: matched.reduce((s, x) => s + toSafeNumber(x.days), 0),
          appCount: approved.length,
          appDays: approved.reduce((s, x) => s + toSafeNumber(x.days), 0),
          pendCount: pending.length,
          pendDays: pending.reduce((s, x) => s + toSafeNumber(x.days), 0),
        };
      }),
    [fyLeaves]
  );

  return (
    <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#3b2847]">
            สรุปการลาแยกตามแต่ละประเภท
          </h2>
          <p className="text-sm text-[#766181] mt-0.5">
            ปีงบประมาณ พ.ศ. {fiscalYearBE} ({formatFiscalYearRangeThai(fiscalYearBE)}) · เริ่มนับ 1 ใหม่ทุกวันที่ 1 ต.ค.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={fiscalYearBE}
            onChange={(e) => onChangeFiscalYear(Number(e.target.value))}
            aria-label="เลือกปีงบประมาณ"
            className="px-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
          >
            {fiscalYears.map((fy) => (
              <option key={fy} value={fy}>
                ปีงบประมาณ {fy} {fy === currentFy ? '(ปัจจุบัน)' : ''}
              </option>
            ))}
          </select>
          {onExportSummaryPdf && (
            <button
              type="button"
              onClick={onExportSummaryPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-[#6b5ec2] text-white hover:bg-[#584aa8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              ส่งออกรายงาน PDF
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {rows.map((r) => (
          <div key={r.type} className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="text-sm font-semibold text-[#3b2847]">{r.type}</div>
            <div className="text-2xl font-bold text-[#c73e73] tabular-nums mt-2">
              {r.allDays} <span className="text-xs font-normal text-[#766181]">วัน</span>
            </div>
            <div className="text-xs text-[#766181] tabular-nums mt-1">
              รวม {r.allCount} ครั้ง · อนุมัติ {r.appCount} · รอ {r.pendCount}
            </div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
              <th className="py-3 pr-4 font-medium">ประเภทการลา</th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                ครั้งที่ / วันลา (ทั้งหมด)
              </th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                ครั้งที่ / วันลา (อนุมัติแล้ว)
              </th>
              <th className="py-3 pl-3 font-medium text-right whitespace-nowrap">
                ครั้งที่ / วันลา (รอตรวจสอบ/อนุมัติ)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#fdebf3]">
            {rows.map((r) => (
              <tr key={r.type} className="hover:bg-[#fff9fb] transition-colors">
                <td className="py-3.5 pr-4 font-medium text-[#3b2847]">{r.type}</td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847]">
                  {formatCountAndDays(r.allCount, r.allDays)}
                </td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#1d8f6e]">
                  {formatCountAndDays(r.appCount, r.appDays)}
                </td>
                <td className="py-3.5 pl-3 text-right tabular-nums text-[#b45309]">
                  {formatCountAndDays(r.pendCount, r.pendDays)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

interface SummaryByPersonProps {
  users: StaffUser[];
  leaves: LeaveRecord[];
  fiscalYearBE: number;
  onChangeFiscalYear: (fy: number) => void;
  onExportSummaryPdf: () => void;
}

export const SummaryByPersonView: React.FC<SummaryByPersonProps> = ({
  users,
  leaves,
  fiscalYearBE,
  onChangeFiscalYear,
  onExportSummaryPdf,
}) => {
  const currentFy = getCurrentFiscalYearBE();
  const fiscalYears = useMemo(() => getAvailableFiscalYears(leaves), [leaves]);
  const fyLeaves = useMemo(
    () => leaves.filter((l) => isLeaveInFiscalYear(l, fiscalYearBE)),
    [leaves, fiscalYearBE]
  );
  const rows = useMemo(() => buildPersonSummaryRows(users, fyLeaves), [users, fyLeaves]);

  return (
    <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#3b2847]">
            สรุปการลาของบุคลากรแต่ละคน
          </h2>
          <p className="text-sm text-[#766181] mt-0.5">
            ปีงบประมาณ พ.ศ. {fiscalYearBE} ({formatFiscalYearRangeThai(fiscalYearBE)}) · เริ่มนับ 1 ใหม่ทุกวันที่ 1 ต.ค.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={fiscalYearBE}
            onChange={(e) => onChangeFiscalYear(Number(e.target.value))}
            aria-label="เลือกปีงบประมาณ"
            className="px-3 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
          >
            {fiscalYears.map((fy) => (
              <option key={fy} value={fy}>
                ปีงบประมาณ {fy} {fy === currentFy ? '(ปัจจุบัน)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => exportSummaryToCsv(rows, SCHOOL_INFO.name, fiscalYearBE)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            ดาวน์โหลด CSV
          </button>
          <button
            type="button"
            onClick={onExportSummaryPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl bg-[#6b5ec2] text-white hover:bg-[#584aa8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            ส่งออกรายงาน PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
              <th className="py-3 pr-4 font-medium">บุคลากร</th>
              <th className="py-3 px-3 font-medium">ตำแหน่ง</th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">ลาป่วย</th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">ลากิจ</th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">ลาคลอด</th>
              <th className="py-3 px-3 font-medium text-right whitespace-nowrap">ลาอุปสมบทฯ</th>
              <th className="py-3 pl-3 font-medium text-right whitespace-nowrap">รวมทั้งหมด</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#fdebf3]">
            {rows.map((r) => (
              <tr key={r.user.id} className="hover:bg-[#fff9fb] transition-colors">
                <td className="py-3.5 pr-4 font-medium text-[#3b2847] whitespace-nowrap">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      name={r.user.name}
                      avatarUrl={r.user.avatarUrl}
                      role={r.user.role}
                      size="xs"
                    />
                    <span>{r.user.name}</span>
                  </div>
                </td>
                <td className="py-3.5 px-3 text-[#766181]">{r.user.position}</td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847] whitespace-nowrap">
                  {formatCountAndDays(r.stats['ลาป่วย'].count, r.stats['ลาป่วย'].days)}
                </td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847] whitespace-nowrap">
                  {formatCountAndDays(r.stats['ลากิจส่วนตัว'].count, r.stats['ลากิจส่วนตัว'].days)}
                </td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847] whitespace-nowrap">
                  {formatCountAndDays(r.stats['ลาคลอดบุตร'].count, r.stats['ลาคลอดบุตร'].days)}
                </td>
                <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847] whitespace-nowrap">
                  {formatCountAndDays(
                    r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].count,
                    r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].days
                  )}
                </td>
                <td className="py-3.5 pl-3 text-right tabular-nums font-semibold text-[#c73e73] whitespace-nowrap">
                  {formatCountAndDays(r.totalCount, r.totalDays)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
