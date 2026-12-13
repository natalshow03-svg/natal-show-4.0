import React, { useEffect, useState } from 'react';

interface AvatarProps {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textSizeClass?: string;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  photoUrl,
  sizeClass = 'w-10 h-10',
  textSizeClass = 'text-sm',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const trimmed = (name || '?').trim();
  const initials = trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

  const hasValidSrc = Boolean(photoUrl && photoUrl.trim().length > 0 && !failed);

  return (
    <div
      className={`relative shrink-0 rounded-full overflow-hidden border border-[#d8b45a]/50 bg-[#0d2b23] flex items-center justify-center text-[#f0d58b] font-display font-bold select-none ${sizeClass} ${textSizeClass} ${className}`}
    >
      {hasValidSrc ? (
        <img
          src={photoUrl}
          alt={trimmed}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};
