import React, { useEffect, useState } from 'react';
import { SCHOOL_INFO } from '../types';

interface SchoolEmblemProps {
  logoUrl?: string;
  className?: string;
  rounded?: 'full' | '2xl';
}

/**
 * Displays the school crest (uploaded custom logo or default generated emblem)
 * inside a clean framed white badge with graceful vector fallback.
 */
export const SchoolEmblem: React.FC<SchoolEmblemProps> = ({
  logoUrl,
  className = 'w-12 h-12',
  rounded = 'full',
}) => {
  const src = logoUrl || SCHOOL_INFO.logoImage;
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const shapeClass = rounded === 'full' ? 'rounded-full' : 'rounded-2xl';

  if (imgError) {
    return (
      <div
        className={`${className} ${shapeClass} bg-white border border-[#f0d3df] shadow-sm flex items-center justify-center overflow-hidden shrink-0`}
        aria-label={`ตรา${SCHOOL_INFO.name}`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-[82%] h-[82%]" aria-hidden="true">
          <circle cx="32" cy="32" r="24" stroke="#E5B8CB" strokeWidth="1.8" strokeDasharray="3 3" />
          <path
            d="M32 15C34.8 19 35.4 22.8 32 26C28.6 22.8 29.2 19 32 15Z"
            fill="#C73E73"
          />
          <path
            d="M18 32C23 30 28 30.8 32 34C36 30.8 41 30 46 32V43.5C41 41.5 36 42.3 32 45.5C28 42.3 23 41.5 18 43.5V32Z"
            fill="#FFF7FA"
            stroke="#C73E73"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M32 34V45.5" stroke="#C73E73" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${className} ${shapeClass} bg-white border border-[#f0d3df] shadow-sm overflow-hidden shrink-0 p-0.5 flex items-center justify-center`}
    >
      <img
        src={src}
        alt={`ตรา${SCHOOL_INFO.name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-contain ${shapeClass}`}
      />
    </div>
  );
};
