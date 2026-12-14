import { useState } from 'react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  label?: string;
}

export function ResilientImage({ src, alt, className = '', label }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#101B35] via-[#1B2B4F] to-[#243B63] text-[#FAF8F4] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="48"
          height="64"
          viewBox="0 0 48 64"
          fill="none"
          aria-hidden="true"
          className="mb-3 text-[#B89A62]"
        >
          <rect x="16" y="4" width="16" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="19" y="14" width="10" height="5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="8" y="19" width="32" height="40" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <line x1="14" y1="36" x2="34" y2="36" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
        </svg>
        <span className="font-serif text-base tracking-wide text-[#FAF8F4]/90 line-clamp-2">
          {label || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
