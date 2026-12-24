import React, { useEffect, useState } from 'react';
import { UserRole } from '../types';

export interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  role?: UserRole;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[11px] rounded-lg',
  sm: 'w-9 h-9 text-xs rounded-xl',
  md: 'w-11 h-11 text-sm rounded-xl',
  lg: 'w-14 h-14 text-base rounded-2xl',
  xl: 'w-20 h-20 text-xl rounded-2xl',
};

const ROLE_GRADIENTS: Record<UserRole, string> = {
  director: 'bg-gradient-to-br from-[#4d468c] to-[#7467b8] text-white ring-1 ring-inset ring-white/25',
  staff: 'bg-gradient-to-br from-[#c73e73] to-[#d45d88] text-white ring-1 ring-inset ring-white/25',
  teacher: 'bg-gradient-to-br from-[#197a67] to-[#3c9a92] text-white ring-1 ring-inset ring-white/25',
};

function getThaiInitials(fullName: string): string {
  const cleaned = String(fullName || '')
    .trim()
    .replace(/^(ว่าที่ร้อยตรี|ว่าที่\s*ร\.ต\.|นางสาว|นาย|นาง|ดร\.|ผศ\.|รศ\.|ครู)\s*/g, '')
    .trim();

  if (!cleaned) return 'บ';
  const parts = cleaned.split(/\s+/).filter(Boolean);

  const pickConsonant = (word: string) => {
    // Prefer the first base Thai consonant (skip leading vowels เ แ โ ใ ไ) or first letter
    const match = /[ก-ฮA-Za-z]/.exec(word);
    return match ? match[0].toUpperCase() : word[0];
  };

  if (parts.length >= 2) {
    return `${pickConsonant(parts[0])}${pickConsonant(parts[1])}`;
  }
  return pickConsonant(parts[0]);
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  role = 'teacher',
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const validImg =
    Boolean(avatarUrl) &&
    !imgError &&
    (avatarUrl!.startsWith('data:image/') ||
      avatarUrl!.startsWith('http://') ||
      avatarUrl!.startsWith('https://') ||
      avatarUrl!.startsWith('/'));

  return (
    <div
      className={`overflow-hidden flex items-center justify-center font-display font-bold shrink-0 select-none ${
        SIZE_CLASSES[size]
      } ${validImg ? 'bg-[#f4eff8] border border-[#f2dae5]' : ROLE_GRADIENTS[role]} ${className}`}
      aria-label={name}
    >
      {validImg ? (
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getThaiInitials(name)}</span>
      )}
    </div>
  );
};
