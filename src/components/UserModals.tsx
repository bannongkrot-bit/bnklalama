import React, { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, Upload, X } from 'lucide-react';
import { DEFAULT_QUOTAS, LeaveType, StaffUser, UserRole } from '../types';
import { compressImageToDataUrl } from '../utils/image';
import { UserAvatar } from './UserAvatar';

interface UserModalProps {
  mode: 'add' | 'edit';
  initialUser?: StaffUser | null;
  canDelete?: boolean;
  isAdminEditor?: boolean;
  onClose: () => void;
  onSubmit: (payload: Omit<StaffUser, 'id'> & { id?: string }) => void;
  onDelete?: (userId: string) => void;
}

export const UserFormModal: React.FC<UserModalProps> = ({
  mode,
  initialUser,
  canDelete = false,
  isAdminEditor = true,
  onClose,
  onSubmit,
  onDelete,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(initialUser?.name ?? '');
  const [role, setRole] = useState<UserRole>(initialUser?.role ?? 'teacher');
  const [position, setPosition] = useState(initialUser?.position ?? 'ครูผู้สอน');
  const [pin, setPin] = useState(initialUser?.pin ?? '1234');
  const [avatarUrl, setAvatarUrl] = useState(initialUser?.avatarUrl ?? '');
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [quotas, setQuotas] = useState<Record<LeaveType, number>>(
    initialUser?.quotas ? { ...initialUser.quotas } : { ...DEFAULT_QUOTAS }
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && initialUser) {
      setName(initialUser.name);
      setRole(initialUser.role);
      setPosition(initialUser.position);
      setPin(initialUser.pin);
      setAvatarUrl(initialUser.avatarUrl ?? '');
      setPhotoError('');
      setQuotas({ ...DEFAULT_QUOTAS, ...initialUser.quotas });
    }
  }, [mode, initialUser]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxWidth: 320,
        maxHeight: 320,
        quality: 0.86,
        squareCrop: true,
      });
      setAvatarUrl(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^\d{4}$/.test(pin.trim())) return;
    onSubmit({
      id: initialUser?.id,
      name: name.trim(),
      role,
      position: position.trim() || 'ครูผู้สอน',
      pin: pin.trim(),
      avatarUrl: avatarUrl || undefined,
      quotas,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/45 backdrop-blur-[2px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl my-8 rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-lg font-bold text-[#3b2847]">
            {mode === 'add' ? 'เพิ่มครู / บุคลากรใหม่' : 'แก้ไขข้อมูลบุคลากร'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766181] hover:bg-[#fdebf3] transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Profile Photo Upload */}
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4 flex flex-wrap items-center gap-4">
            <div className="relative">
              <UserAvatar
                name={name || 'บุคลากร'}
                avatarUrl={avatarUrl}
                role={role}
                size="xl"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-[#c73e73] text-white flex items-center justify-center shadow-sm hover:bg-[#a82f5e] transition-colors cursor-pointer"
                title="เปลี่ยนรูปประจำตัว"
                aria-label="เปลี่ยนรูปประจำตัว"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-w-[200px] space-y-2">
              <div className="text-sm font-semibold text-[#3b2847]">รูปประจำตัวบุคลากร</div>
              <p className="text-xs text-[#766181]">
                อัปโหลดภาพถ่ายจากอุปกรณ์ (รองรับ JPG, PNG, WebP ระบบจะครอปและย่อขนาดให้อัตโนมัติ)
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingPhoto ? 'กำลังประมวลผล...' : avatarUrl ? 'เปลี่ยนรูปภาพ' : 'อัปโหลดรูปประจำตัว'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl('');
                      setPhotoError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ลบรูปภาพ
                  </button>
                )}
              </div>
              {photoError && <p className="text-xs text-rose-700 font-medium">{photoError}</p>}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoSelect}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1">
                ชื่อ-นามสกุล
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น ครูพิมพ์ใจ สุขสันต์"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1">
                บทบาทในระบบ
              </label>
              <select
                value={role}
                disabled={!isAdminEditor}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              >
                <option value="teacher">ครูผู้สอน</option>
                <option value="staff">แอดมิน (ธุรการโรงเรียน) / หัวหน้าบุคคล</option>
                <option value="director">ผู้บริหาร / ผู้อำนวยการ</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1">
                ตำแหน่ง
              </label>
              <input
                type="text"
                required
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1">
                รหัส PIN 4 หลัก
              </label>
              <input
                type="text"
                required
                maxLength={4}
                pattern="[0-9]{4}"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
              />
            </div>
          </div>

          <div className="pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <div className="text-sm font-medium text-[#3b2847]">
                โควตาวันลาประจำปี (วัน)
              </div>
              {!isAdminEditor && (
                <span className="text-[11px] text-[#766181]">
                  ปรับแก้ได้โดยแอดมิน (ธุรการโรงเรียน) หรือผู้อำนวยการ
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['ลาป่วย', 'ลาป่วย'],
                  ['ลากิจส่วนตัว', 'ลากิจส่วนตัว'],
                  ['ลาคลอดบุตร', 'ลาคลอดบุตร'],
                  ['ลาอุปสมบท/ประกอบพิธีฮัจย์', 'ลาอุปสมบทฯ'],
                ] as [LeaveType, string][]
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs text-[#766181] mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    required
                    disabled={!isAdminEditor}
                    value={quotas[key]}
                    onChange={(e) =>
                      setQuotas((prev) => ({
                        ...prev,
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-3 py-1.5 text-sm tabular-nums rounded-lg border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#c73e73]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#f7e4ed] flex flex-wrap items-center justify-between gap-3">
            <div>
              {mode === 'edit' && canDelete && initialUser && onDelete && (
                <>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      ลบบัญชีนี้
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-rose-700">ยืนยันการลบ?</span>
                      <button
                        type="button"
                        onClick={() => onDelete(initialUser.id)}
                        className="px-2.5 py-1 text-xs font-medium bg-rose-600 text-white rounded-lg hover:bg-rose-700 cursor-pointer"
                      >
                        ลบเลย
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1 text-xs font-medium text-[#766181] hover:bg-[#fdebf3] rounded-lg cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors cursor-pointer"
              >
                {mode === 'add' ? 'บันทึกบุคลากร' : 'บันทึกการแก้ไข'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
