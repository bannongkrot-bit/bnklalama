import React, { useMemo } from 'react';
import { BarChart3, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LEAVE_TYPE_COLORS,
  LEAVE_TYPES,
  LeaveRecord,
  SCHOOL_INFO,
  StaffUser,
} from '../types';
import {
  buildPersonSummaryRows,
  formatFiscalYearRangeThai,
  formatNumberClean,
  getAvailableFiscalYears,
  getCurrentFiscalYearBE,
  isActiveLeaveStatus,
  isLeaveInFiscalYear,
  isPendingLeaveStatus,
  isSameLeaveType,
  toSafeNumber,
} from '../utils/dateAndStats';
import { UserAvatar } from './UserAvatar';

interface DashboardViewProps {
  users: StaffUser[];
  leaves: LeaveRecord[];
  fiscalYearBE: number;
  onChangeFiscalYear: (fy: number) => void;
  onExportSummaryPdf?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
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

  const activeLeaves = useMemo(
    () => fyLeaves.filter((l) => isActiveLeaveStatus(l.status)),
    [fyLeaves]
  );

  const totalRequests = fyLeaves.length;
  const totalDays = useMemo(
    () => activeLeaves.reduce((sum, l) => sum + toSafeNumber(l.days), 0),
    [activeLeaves]
  );
  const approvedCount = useMemo(
    () => fyLeaves.filter((l) => l.status === 'อนุมัติแล้ว').length,
    [fyLeaves]
  );
  const awaitingReviewCount = useMemo(
    () => fyLeaves.filter((l) => l.status === 'รอตรวจสอบ').length,
    [fyLeaves]
  );
  const awaitingApprovalCount = useMemo(
    () => fyLeaves.filter((l) => l.status === 'รออนุมัติ').length,
    [fyLeaves]
  );
  const pendingCount = useMemo(
    () => fyLeaves.filter((l) => isPendingLeaveStatus(l.status)).length,
    [fyLeaves]
  );

  const typeChartData = useMemo(
    () =>
      LEAVE_TYPES.map((type) => {
        const matched = activeLeaves.filter((l) => isSameLeaveType(l.leaveType, type));
        const days = matched.reduce((sum, x) => sum + toSafeNumber(x.days), 0);
        return {
          name: type.replace('/ประกอบพิธีฮัจย์', 'ฯ'),
          fullName: type,
          value: Number(days.toFixed(1)),
          count: matched.length,
          color: LEAVE_TYPE_COLORS[type],
        };
      }).filter((d) => d.value > 0),
    [activeLeaves]
  );

  const personRows = useMemo(
    () => buildPersonSummaryRows(users, fyLeaves).sort((a, b) => b.totalDays - a.totalDays),
    [users, fyLeaves]
  );

  const barChartData = useMemo(
    () =>
      personRows.map((r) => ({
        name: r.user.name.split(' ')[0].replace(/^(นางสาว|นาย|นาง|ว่าที่ร้อยตรี)/, '') || r.user.name,
        fullName: r.user.name,
        days: Number(r.totalDays.toFixed(1)),
      })),
    [personRows]
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              แดชบอร์ดสรุปการลาราชการ {SCHOOL_INFO.name}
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

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="text-xs text-[#766181]">ใบลาทั้งหมด</div>
            <div className="text-3xl font-bold text-[#3b2847] tabular-nums mt-1">
              {totalRequests}
            </div>
            <div className="text-xs text-[#8a7c9c] mt-1">รายการ</div>
          </div>
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="text-xs text-[#766181]">รวมวันลาทั้งหมด</div>
            <div className="text-3xl font-bold text-[#c73e73] tabular-nums mt-1">
              {formatNumberClean(totalDays)}
            </div>
            <div className="text-xs text-[#8a7c9c] mt-1">วันทำการ</div>
          </div>
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="text-xs text-[#766181]">อนุมัติแล้ว</div>
            <div className="text-3xl font-bold text-[#1d8f6e] tabular-nums mt-1">
              {approvedCount}
            </div>
            <div className="text-xs text-[#8a7c9c] mt-1">รายการ</div>
          </div>
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
            <div className="text-xs text-[#766181]">รอดำเนินการ</div>
            <div className="text-3xl font-bold text-[#b45309] tabular-nums mt-1">
              {pendingCount}
            </div>
            <div className="text-xs text-[#8a7c9c] mt-1 tabular-nums">
              รอตรวจสอบ {awaitingReviewCount} · รออนุมัติ {awaitingApprovalCount}
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-5">
            <h3 className="text-sm font-semibold text-[#3b2847] mb-4">
              สัดส่วนวันลาแยกตามประเภท (วัน)
            </h3>
            {typeChartData.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-xs text-[#766181]">
                <BarChart3 className="w-8 h-8 text-[#b5a6c7] mb-2" />
                ยังไม่มีข้อมูลวันลาสำหรับแสดงกราฟ
              </div>
            ) : (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={typeChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius={56}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {typeChartData.map((entry) => (
                        <Cell key={entry.fullName} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => [`${val ?? 0} วัน`, 'จำนวนวันลา']}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #f2dae5',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-5">
            <h3 className="text-sm font-semibold text-[#3b2847] mb-4">
              เปรียบเทียบจำนวนวันลารายบุคคล (วัน)
            </h3>
            {totalDays === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-xs text-[#766181]">
                <BarChart3 className="w-8 h-8 text-[#b5a6c7] mb-2" />
                ยังไม่มีข้อมูลวันลารายบุคคลสำหรับแสดงกราฟ
              </div>
            ) : (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9e1f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#766181' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#766181' }} allowDecimals />
                    <Tooltip
                      formatter={(val) => [`${val ?? 0} วัน`, 'รวมวันลา']}
                      labelFormatter={(_label, payload) =>
                        payload && payload[0] ? String(payload[0].payload.fullName) : ''
                      }
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #f2dae5',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="days" fill="#c73e73" radius={[8, 8, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Ranking Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
                <th className="py-3 pr-4 font-medium w-16">ลำดับ</th>
                <th className="py-3 px-3 font-medium">บุคลากร</th>
                <th className="py-3 px-3 font-medium">ตำแหน่ง</th>
                <th className="py-3 px-3 font-medium text-right whitespace-nowrap">จำนวนครั้งที่ลา</th>
                <th className="py-3 pl-3 font-medium text-right whitespace-nowrap">รวมวันลาทั้งหมด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#fdebf3]">
              {personRows.map((row, idx) => (
                <tr key={row.user.id} className="hover:bg-[#fff9fb] transition-colors">
                  <td className="py-3.5 pr-4 tabular-nums font-medium text-[#766181]">
                    {idx + 1}
                  </td>
                  <td className="py-3.5 px-3 font-medium text-[#3b2847]">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={row.user.name}
                        avatarUrl={row.user.avatarUrl}
                        role={row.user.role}
                        size="xs"
                      />
                      <span>{row.user.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-[#766181]">{row.user.position}</td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-[#3b2847]">
                    {row.totalCount} ครั้ง
                  </td>
                  <td className="py-3.5 pl-3 text-right tabular-nums font-semibold text-[#c73e73]">
                    {formatNumberClean(row.totalDays)} วัน
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
