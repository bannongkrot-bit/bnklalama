import React, { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw } from 'lucide-react';
import { SCHOOL_INFO } from '../types';
import { compressImageToDataUrl } from '../utils/image';
import { SchoolEmblem } from './SchoolEmblem';

interface SchoolBannerProps {
  bannerUrl?: string;
  logoUrl?: string;
  variant?: 'hero' | 'compact';
  canEdit?: boolean;
  onChangeBanner?: (dataUrl: string) => void;
  onResetBanner?: () => void;
  onNotify?: (msg: string) => void;
}

/**
 * Full-width school banner showcasing the school campus photo, crest, and name.
 * Supports admin upload/reset directly on the banner surface.
 */
export const SchoolBanner: React.FC<SchoolBannerProps> = ({
  bannerUrl,
  logoUrl,
  variant = 'hero',
  canEdit = false,
  onChangeBanner,
  onResetBanner,
  onNotify,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);

  const activeSrc = bannerUrl || SCHOOL_INFO.bannerImage;
  const hasCustom = Boolean(bannerUrl);

  useEffect(() => {
    setImgError(false);
  }, [activeSrc]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onChangeBanner) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxWidth: 1600,
        maxHeight: 900,
        quality: 0.86,
        squareCrop: false,
      });
      onChangeBanner(dataUrl);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'อัปโหลดรูปแบนเนอร์ไม่สำเร็จ');
    } finally {
      setUploading(false);
    }
  };

  const isHero = variant === 'hero';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-[#f2dae5] card-elevated bg-gradient-to-br from-[#f8d8e6] via-[#f2e2f6] to-[#d9f0ea] ${
        isHero ? 'min-h-[250px] sm:min-h-[300px] lg:min-h-[330px]' : 'min-h-[138px] sm:min-h-[164px]'
      }`}
    >
      {!imgError && (
        <img
          src={activeSrc}
          alt={`แบนเนอร์${SCHOOL_INFO.name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      {/* Soft rose-plum gradient scrim for crisp Thai typography contrast */}
      <div
        className={`absolute inset-0 ${
          isHero
            ? 'bg-gradient-to-t from-[#311d38]/88 via-[#311d38]/38 to-[#311d38]/12'
            : 'bg-gradient-to-r from-[#311d38]/85 via-[#311d38]/48 to-[#311d38]/20'
        }`}
      />

      {/* Admin edit controls */}
      {canEdit && onChangeBanner && (
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex items-center gap-1.5">
          {hasCustom && onResetBanner && (
            <button
              type="button"
              onClick={onResetBanner}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="คืนค่าแบนเนอร์โรงเรียนเริ่มต้น"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              คืนค่าเดิม
            </button>
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/94 text-[#3b2847] shadow-sm backdrop-blur-sm hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-[#c73e73]" />
            {uploading ? 'กำลังเปลี่ยน...' : 'เปลี่ยนแบนเนอร์'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      )}

      {/* Subtle pastel ribbon along bottom edge */}
      <div className="absolute bottom-0 inset-x-0 school-ribbon opacity-90" aria-hidden="true" />

      {/* School Crest + Identity Overlay */}
      <div
        className={`relative z-[1] h-full flex ${
          isHero
            ? 'flex-col justify-end p-6 sm:p-9 lg:p-10 min-h-[250px] sm:min-h-[300px] lg:min-h-[330px]'
            : 'items-center p-5 sm:px-7 sm:py-6 min-h-[138px] sm:min-h-[164px]'
        }`}
      >
        <div
          className={`flex ${
            isHero ? 'flex-col sm:flex-row sm:items-end gap-4 sm:gap-5' : 'items-center gap-4'
          }`}
        >
          <SchoolEmblem
            logoUrl={logoUrl}
            className={
              isHero
                ? 'w-16 h-16 sm:w-20 sm:h-20 shadow-md ring-2 ring-white/60'
                : 'w-14 h-14 sm:w-16 sm:h-16 shadow-md ring-2 ring-white/55'
            }
          />
          <div className="text-white max-w-3xl">
            <p className={`${isHero ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'} font-medium text-[#ffd8e7] tracking-wide`}>
              {SCHOOL_INFO.district} · ระบบบริหารงานบุคคล
            </p>
            <h1
              className={`font-display font-bold leading-snug text-white drop-shadow-sm ${
                isHero ? 'text-2xl sm:text-4xl mt-1' : 'text-xl sm:text-2xl mt-0.5'
              }`}
            >
              {SCHOOL_INFO.name}
            </h1>
            <p
              className={`${
                isHero ? 'text-sm sm:text-base mt-1.5 text-white/90' : 'text-xs sm:text-sm mt-0.5 text-white/85'
              } leading-relaxed`}
            >
              ระบบการลางานราชการครูและบุคลากรทางการศึกษา
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
