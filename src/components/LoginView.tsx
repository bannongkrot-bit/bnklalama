import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import { StaffUser } from '../types';
import { getUserRoleLabel, isAdminUser } from '../utils/dateAndStats';
import { SchoolBanner } from './SchoolBanner';
import { UserAvatar } from './UserAvatar';

interface LoginViewProps {
  users: StaffUser[];
  totalLeaves: number;
  pendingLeaves: number;
  schoolBannerUrl?: string;
  schoolLogoUrl?: string;
  onLoginSuccess: (user: StaffUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  totalLeaves,
  pendingLeaves,
  schoolBannerUrl,
  schoolLogoUrl,
  onLoginSuccess,
}) => {
  const [selectedUser, setSelectedUser] = useState<StaffUser | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    setPin('');
    setPinError('');
  }, [selectedUser]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (pin.trim() === String(selectedUser.pin).trim()) {
      const target = selectedUser;
      setSelectedUser(null);
      onLoginSuccess(target);
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง (รหัสเริ่มต้น: 1234)');
    }
  };

  return (
    <div className="space-y-6">
      {/* Full-Width School Banner Hero */}
      <section className="space-y-4">
        <SchoolBanner
          bannerUrl={schoolBannerUrl}
          logoUrl={schoolLogoUrl}
          variant="hero"
        />

        <div className="rounded-3xl border border-[#f2dae5] bg-white card-elevated px-6 py-5 sm:px-8 sm:py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <p className="text-sm sm:text-base text-[#766181] leading-relaxed max-w-2xl">
            ยื่นใบลาออนไลน์พร้อมลายเซ็นอิเล็กทรอนิกส์ ตรวจสอบปฏิทินวันหยุดและเพื่อนร่วมทีม
            พิจารณาอนุมัติ และพิมพ์แบบฟอร์มใบลาทางราชการได้ในที่เดียว
          </p>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 shrink-0 lg:border-l lg:border-[#f7e4ed] lg:pl-8">
            <div>
              <div className="text-xs text-[#766181]">บุคลากรในระบบ</div>
              <div className="text-xl sm:text-2xl font-bold text-[#3b2847] tabular-nums mt-0.5">
                {users.length} <span className="text-xs font-normal text-[#766181]">คน</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#766181]">รายการใบลาทั้งหมด</div>
              <div className="text-xl sm:text-2xl font-bold text-[#3b2847] tabular-nums mt-0.5">
                {totalLeaves} <span className="text-xs font-normal text-[#766181]">รายการ</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#766181]">รอพิจารณาอนุมัติ</div>
              <div className="text-xl sm:text-2xl font-bold text-[#c73e73] tabular-nums mt-0.5">
                {pendingLeaves} <span className="text-xs font-normal text-[#766181]">รายการ</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Staff Account Cards */}
      <section id="login-accounts" className="rounded-3xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-8 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              เลือกบัญชีเพื่อเข้าสู่ระบบ
            </h2>
            <p className="text-sm text-[#766181] mt-1">
              คลิกการ์ดชื่อของคุณแล้วกรอกรหัส PIN 4 หลัก (รหัสเริ่มต้น 1234) · เมนูตรวจสอบคำขอลาแสดงเฉพาะหัวหน้าบริหารงานบุคคล · เมนูพิจารณาอนุมัติ สรุปรายบุคคล แจ้งเตือน LINE Google Sheets สรุป PDF สำรองข้อมูล และนำเข้า แสดงเฉพาะผู้บริหาร แอดมิน (ธุรการโรงเรียน) และหัวหน้าบริหารงานบุคคล (การกดอนุมัติและลงนามผู้อำนวยการสงวนสิทธิ์เฉพาะผู้อำนวยการ)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u) => {
            const isAdmin = isAdminUser(u);
            return (
              <div
                key={u.id}
                className="group relative rounded-2xl border border-[#f2dae5] bg-[#fff9fb] hover:bg-white hover:-translate-y-0.5 hover:border-[#e6b8cc] hover:shadow-[0_12px_28px_-12px_rgba(199,62,115,0.22)] transition-all duration-200 p-5 flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setSelectedUser(u)}
                  className="text-left w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c73e73] rounded-lg cursor-pointer"
                >
                  <div className="flex items-start gap-4">
                    <UserAvatar
                      name={u.name}
                      avatarUrl={u.avatarUrl}
                      role={u.role}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#3b2847] text-base leading-snug truncate">
                        {u.name}
                      </div>
                      <div className="text-sm text-[#766181] mt-0.5 line-clamp-1">
                        {u.position}
                      </div>
                      <div
                        className={`text-xs mt-1.5 inline-flex items-center gap-1 ${
                          isAdmin ? 'text-[#c73e73] font-medium' : 'text-[#8a7c9c]'
                        }`}
                      >
                        {isAdmin && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                        <span>
                          {getUserRoleLabel(u)} · รหัส {u.id}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>

                <div className="mt-4 pt-3 border-t border-[#f7e4ed] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedUser(u)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#c73e73] hover:text-[#a82f5e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    เข้าสู่ระบบ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PIN Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/45 backdrop-blur-[2px]"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <UserAvatar
                name={selectedUser.name}
                avatarUrl={selectedUser.avatarUrl}
                role={selectedUser.role}
                size="lg"
              />
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1.5 rounded-lg text-[#766181] hover:bg-[#fdebf3] transition-colors cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h3 className="font-display text-lg font-bold text-[#3b2847]">
              {selectedUser.name}
            </h3>
            <p className="text-sm text-[#766181] mt-0.5">{selectedUser.position}</p>

            <form onSubmit={handlePinSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="pin-input"
                  className="flex items-center gap-1.5 text-sm font-medium text-[#3b2847] mb-2"
                >
                  <Lock className="w-4 h-4 text-[#c73e73]" />
                  กรอกรหัส PIN 4 หลัก
                </label>
                <input
                  id="pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  autoFocus
                  required
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setPinError('');
                  }}
                  placeholder="••••"
                  className="w-full text-center tracking-[0.65em] text-2xl font-bold tabular-nums px-4 py-3 rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73] focus:border-transparent"
                />
                {pinError && (
                  <p className="mt-2 text-xs text-rose-700 font-medium">{pinError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors cursor-pointer"
                >
                  เข้าสู่ระบบ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
