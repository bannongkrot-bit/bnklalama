import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CornerUpLeft,
  Printer,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { LeaveRecord, LeaveStatus, SCHOOL_INFO, SignatureStore, StaffUser } from '../types';
import { formatNumberClean, formatShortThaiDate, needsHrVerification } from '../utils/dateAndStats';
import { SignaturePad } from './SignaturePad';
import { UserAvatar } from './UserAvatar';

interface ApprovalViewProps {
  users: StaffUser[];
  leaves: LeaveRecord[];
  signatures: SignatureStore;
  canApprove: boolean;
  savedApproverSig: string;
  onSaveApproverSig: (dataUrl: string) => void;
  onChangeStatus: (
    leaveId: string,
    newStatus: LeaveStatus,
    approverSig: string,
    comment?: string
  ) => void;
  onOpenLeavePdf: (leave: LeaveRecord) => void;
}

export const ApprovalView: React.FC<ApprovalViewProps> = ({
  users,
  leaves,
  signatures,
  canApprove,
  savedApproverSig,
  onSaveApproverSig,
  onChangeStatus,
  onOpenLeavePdf,
}) => {
  const [approverSig, setApproverSig] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [staffFilter, setStaffFilter] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [unverifiedConfirm, setUnverifiedConfirm] = useState<{
    leave: LeaveRecord;
    targetStatus: LeaveStatus;
  } | null>(null);

  const commitDecision = (leaveId: string, nextStatus: LeaveStatus) => {
    const draft = (comments[leaveId] ?? '').trim();
    onChangeStatus(
      leaveId,
      nextStatus,
      approverSig || savedApproverSig,
      draft || undefined
    );
    setApproverSig('');
    setComments((prev) => {
      const next = { ...prev };
      delete next[leaveId];
      return next;
    });
  };

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaves
      .filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter))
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
  }, [leaves, statusFilter, staffFilter, filterStartDate, filterEndDate, searchQuery]);

  const hasActiveFilter = Boolean(
    statusFilter !== 'all' ||
      searchQuery.trim() ||
      staffFilter !== 'all' ||
      filterStartDate ||
      filterEndDate
  );

  const clearFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
    setStaffFilter('all');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  const filterTabs: { key: 'all' | LeaveStatus; label: string }[] = [
    { key: 'all', label: `ทั้งหมด (${leaves.length})` },
    {
      key: 'รอตรวจสอบ',
      label: `รอตรวจสอบ (${leaves.filter((l) => l.status === 'รอตรวจสอบ').length})`,
    },
    {
      key: 'รออนุมัติ',
      label: `รออนุมัติ (${leaves.filter((l) => l.status === 'รออนุมัติ').length})`,
    },
    {
      key: 'อนุมัติแล้ว',
      label: `อนุมัติแล้ว (${leaves.filter((l) => l.status === 'อนุมัติแล้ว').length})`,
    },
    {
      key: 'ส่งกลับแก้ไข',
      label: `ส่งกลับแก้ไข (${leaves.filter((l) => l.status === 'ส่งกลับแก้ไข').length})`,
    },
    {
      key: 'ไม่อนุมัติ',
      label: `ไม่อนุมัติ (${leaves.filter((l) => l.status === 'ไม่อนุมัติ').length})`,
    },
  ];

  const renderStatus = (st: LeaveStatus) => {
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
    if (st === 'รอตรวจสอบ') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
          <Clock className="w-3.5 h-3.5" />
          รอ HR ตรวจสอบ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6b5ec2]">
        <ClipboardCheck className="w-3.5 h-3.5" />
        รออนุมัติ
      </span>
    );
  };

  const verifiedReadyCount = useMemo(
    () => leaves.filter((l) => l.status === 'รออนุมัติ' && Boolean(l.hrReviewedAt)).length,
    [leaves]
  );

  return (
    <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#3b2847]">
          รายการใบลาทั้งหมด (พิจารณาอนุมัติและลงนามออนไลน์)
        </h2>
        <p className="text-sm text-[#766181] mt-0.5">
          เฉพาะผู้อำนวยการเท่านั้นที่มีสิทธิ์พิจารณาอนุมัติและลงนามออนไลน์ ลายเซ็นจะถูกแนบลงในเอกสาร PDF อัตโนมัติ
        </p>
      </div>

      {verifiedReadyCount > 0 && (
        <div className="rounded-xl border border-[#d5cbf5] bg-[#f7f5ff] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#3b2847]">
            <ClipboardCheck className="w-4.5 h-4.5 text-[#6b5ec2] shrink-0" />
            <span>
              มี <strong className="font-bold text-[#6b5ec2] tabular-nums">{verifiedReadyCount}</strong>{' '}
              คำขอลาที่{SCHOOL_INFO.hrReviewerTitle}ลงนามตรวจสอบและส่งต่อให้พิจารณาอนุมัติแล้ว
            </span>
          </div>
          {statusFilter !== 'รออนุมัติ' && (
            <button
              type="button"
              onClick={() => setStatusFilter('รออนุมัติ')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6b5ec2] text-white hover:bg-[#584aa8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ดูรายการรออนุมัติ
            </button>
          )}
        </div>
      )}

      {canApprove ? (
        <SignaturePad
          title={`ลงนามออนไลน์ผู้อำนวยการ (${SCHOOL_INFO.directorTitle})`}
          helperText={`ลายเซ็นนี้จะแสดงในช่องคำสั่ง${SCHOOL_INFO.directorTitle}เมื่อกดอนุมัติหรือไม่อนุมัติใบลา`}
          value={approverSig}
          onChange={setApproverSig}
          hasSavedSignature={Boolean(savedApproverSig)}
          onLoadSaved={() => setApproverSig(savedApproverSig)}
          onSaveSignature={() => onSaveApproverSig(approverSig)}
          loadLabel="ดึงลายเซ็นผู้อำนวยการที่บันทึกไว้"
          saveLabel="บันทึกลายเซ็นผู้อำนวยการ"
        />
      ) : (
        <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] px-4 py-3 text-xs sm:text-sm text-[#766181]">
          มุมมองสำหรับติดตามสถานะเท่านั้น · การลงนามออนไลน์และกดอนุมัติ/ไม่อนุมัติสงวนสิทธิ์เฉพาะ <strong className="text-[#3b2847]">ผู้อำนวยการ</strong> เพียงผู้เดียว
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#efe9f5]">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.key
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

      {/* Table */}
      {filteredLeaves.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#edd5e0] bg-[#fff9fb] py-10 px-6 text-center text-sm text-[#766181]">
          ยังไม่มีรายการใบลาที่ตรงกับเงื่อนไข
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
                <th className="py-3 pr-4 font-medium whitespace-nowrap">เลขที่</th>
                <th className="py-3 px-3 font-medium">ผู้ขอลา</th>
                <th className="py-3 px-3 font-medium whitespace-nowrap">ประเภท</th>
                <th className="py-3 px-3 font-medium whitespace-nowrap">ช่วงวันที่</th>
                <th className="py-3 px-3 font-medium text-right whitespace-nowrap">วัน</th>
                <th className="py-3 px-3 font-medium">เหตุผล / ความเห็น</th>
                <th className="py-3 pl-3 font-medium">การดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#fdebf3]">
              {filteredLeaves.map((leave) => (
                <tr key={leave.id} className="hover:bg-[#fff9fb] transition-colors align-top">
                  <td className="py-3.5 pr-4 font-medium text-[#3b2847] tabular-nums whitespace-nowrap">
                    {leave.id}
                  </td>
                  <td className="py-3.5 px-3">
                    {(() => {
                      const matchedUser = users.find((u) => u.id === leave.userId);
                      return (
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={leave.userName}
                            avatarUrl={matchedUser?.avatarUrl}
                            role={matchedUser?.role}
                            size="xs"
                          />
                          <div>
                            <div className="font-medium text-[#3b2847] whitespace-nowrap">
                              {leave.userName}
                            </div>
                            <div className="text-xs text-[#766181]">{leave.position}</div>
                          </div>
                        </div>
                      );
                    })()}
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
                  <td className="py-3.5 px-3 max-w-[270px]">
                    <div className="text-[#3b2847] text-sm">{leave.reason}</div>
                    {leave.hrReviewedAt ? (() => {
                      const hrSigImg =
                        leave.hrReviewerSignature ||
                        signatures.leaves[leave.id]?.hrReviewerSignature ||
                        (leave.status !== 'ส่งกลับแก้ไข' ? signatures.hrReviewer : '');
                      return (
                        <div className="mt-1.5 rounded-lg border border-[#e3ddfa] bg-[#f7f5ff] px-2.5 py-1.5 text-[11px] text-[#6b5ec2] space-y-1">
                          <div className="flex items-start gap-1">
                            <ClipboardCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              {leave.status === 'ส่งกลับแก้ไข' ? 'ส่งกลับโดย' : 'ลงนามตรวจแล้วโดย'}{' '}
                              {leave.hrReviewerName || SCHOOL_INFO.hrReviewerName}
                              {leave.hrReviewerComment ? ` · ${leave.hrReviewerComment}` : ''}
                            </span>
                          </div>
                          {hrSigImg && leave.status !== 'ส่งกลับแก้ไข' && (
                            <div className="flex items-center gap-1.5 bg-white border border-[#e3ddfa] rounded px-1.5 py-0.5 w-fit">
                              <img
                                src={hrSigImg}
                                alt="ลายเซ็นผู้ตรวจสอบ"
                                className="h-5 max-w-[78px] object-contain"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })() : (
                      leave.status === 'รอตรวจสอบ' && (
                        <div className="mt-1 text-[11px] text-[#b45309]">
                          รอ{SCHOOL_INFO.hrReviewerTitle}ตรวจสอบและลงนาม
                        </div>
                      )
                    )}
                    {leave.approverComment && (
                      <div className="mt-1 text-[11px] text-[#3b2847]">
                        <span className="font-medium text-[#766181]">ความเห็นผู้อำนวยการ:</span>{' '}
                        {leave.approverComment}
                      </div>
                    )}
                    {canApprove && (
                      <input
                        type="text"
                        value={comments[leave.id] ?? ''}
                        onChange={(e) =>
                          setComments((prev) => ({ ...prev, [leave.id]: e.target.value }))
                        }
                        placeholder="ความเห็นผู้บังคับบัญชา (ถ้ามี)"
                        className="mt-1.5 w-full px-2.5 py-1 text-xs rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] focus:outline-none focus:ring-1 focus:ring-[#c73e73]"
                      />
                    )}
                  </td>
                  <td className="py-3.5 pl-3 whitespace-nowrap">
                    <div className="mb-2 space-y-1">
                      {renderStatus(leave.status)}
                      {leave.status !== 'ส่งกลับแก้ไข' && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#8a7c9c]">
                          <span
                            className={
                              leave.hrReviewedAt
                                ? 'text-[#1d8f6e] font-medium'
                                : 'text-[#b45309] font-medium'
                            }
                          >
                            1. {leave.hrReviewedAt ? 'บุคคลตรวจแล้ว' : 'รอบุคคลตรวจ'}
                          </span>
                          <span>→</span>
                          <span
                            className={
                              leave.status === 'อนุมัติแล้ว'
                                ? 'text-[#1d8f6e] font-medium'
                                : leave.status === 'ไม่อนุมัติ'
                                ? 'text-rose-700 font-medium'
                                : 'text-[#6b5ec2] font-medium'
                            }
                          >
                            2.{' '}
                            {leave.status === 'อนุมัติแล้ว'
                              ? 'ผอ. อนุมัติ'
                              : leave.status === 'ไม่อนุมัติ'
                              ? 'ผอ. ไม่อนุมัติ'
                              : 'รอ ผอ. อนุมัติ'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canApprove && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (needsHrVerification(leave)) {
                                setUnverifiedConfirm({ leave, targetStatus: 'อนุมัติแล้ว' });
                                return;
                              }
                              commitDecision(leave.id, 'อนุมัติแล้ว');
                            }}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#1d8f6e] text-white hover:bg-[#15755a] transition-colors cursor-pointer"
                          >
                            อนุมัติ
                          </button>
                          <button
                            type="button"
                            onClick={() => commitDecision(leave.id, 'ไม่อนุมัติ')}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                          >
                            ไม่อนุมัติ
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenLeavePdf(leave)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {unverifiedConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/45 backdrop-blur-[2px]"
          onClick={() => setUnverifiedConfirm(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
                <h3 className="font-display text-base font-bold text-[#3b2847]">
                  คำขอนี้ยังไม่ผ่านการตรวจจาก{SCHOOL_INFO.hrReviewerTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUnverifiedConfirm(null)}
                className="p-1 rounded-lg text-[#766181] hover:bg-[#fdebf3] cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <p className="text-sm text-[#766181] leading-relaxed">
              ใบลา <strong className="text-[#3b2847]">#{unverifiedConfirm.leave.id}</strong> ({unverifiedConfirm.leave.userName}) ยังไม่มีลายเซ็นผู้ตรวจสอบจาก{SCHOOL_INFO.hrReviewerTitle} ต้องการดำเนินการอนุมัติข้ามขั้นตอนทันทีหรือไม่?
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUnverifiedConfirm(null)}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] cursor-pointer"
              >
                รอตรวจสอบก่อน
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = unverifiedConfirm;
                  setUnverifiedConfirm(null);
                  commitDecision(target.leave.id, target.targetStatus);
                }}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-[#1d8f6e] text-white hover:bg-[#15755a] cursor-pointer"
              >
                ยืนยันอนุมัติทันที
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
