import React from 'react';
import { Edit2, Plus, ShieldCheck, X } from 'lucide-react';
import { StaffUser } from '../types';
import { getUserRoleLabel, isAdminUser } from '../utils/dateAndStats';
import { UserAvatar } from './UserAvatar';

interface ManageStaffModalProps {
  users: StaffUser[];
  currentUserId: string;
  onClose: () => void;
  onAddUser: () => void;
  onEditUser: (user: StaffUser) => void;
}

export const ManageStaffModal: React.FC<ManageStaffModalProps> = ({
  users,
  currentUserId,
  onClose,
  onAddUser,
  onEditUser,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/45 backdrop-blur-[2px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl my-8 rounded-3xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#f7e4ed]">
          <div>
            <h3 className="font-display text-lg font-bold text-[#3b2847]">
              จัดการบุคลากรและสิทธิ์ผู้ดูแล
            </h3>
            <p className="text-xs text-[#766181] mt-0.5">
              เพิ่ม แก้ไขรูปประจำตัว โควตาวันลา และกำหนดบทบาทแอดมิน (ธุรการโรงเรียน) / หัวหน้าบุคคล ได้ที่นี่
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddUser}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มบุคลากร
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#766181] hover:bg-[#fdebf3] transition-colors cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="mt-4 divide-y divide-[#f7e4ed] max-h-[60vh] overflow-y-auto pr-1">
          {users.map((u) => {
            const isAdmin = isAdminUser(u);
            const isSelf = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className="py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    name={u.name}
                    avatarUrl={u.avatarUrl}
                    role={u.role}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-sm text-[#3b2847] truncate">
                      <span className="truncate">{u.name}</span>
                      {isSelf && (
                        <span className="text-[11px] font-normal text-[#766181] shrink-0">
                          (บัญชีนี้)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#766181] mt-0.5">
                      <span>{u.position}</span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isAdmin ? 'text-[#c73e73] font-medium' : ''
                        }`}
                      >
                        {isAdmin && <ShieldCheck className="w-3.5 h-3.5" />}
                        {getUserRoleLabel(u)}
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">รหัส {u.id}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onEditUser(u)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] hover:bg-[#fff0f6] hover:border-[#eab8ce] hover:text-[#c73e73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  แก้ไข
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
