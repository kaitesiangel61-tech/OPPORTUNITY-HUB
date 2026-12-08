import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-16 h-16 text-xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  photoUrl,
  size = 'sm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const trimmedUrl = photoUrl?.trim() ?? '';
  const showImage = Boolean(trimmedUrl && trimmedUrl.startsWith('https://') && !imgFailed);
  const sizeClass = SIZE_CLASSES[size];

  if (showImage) {
    return (
      <img
        src={trimmedUrl}
        alt={`${name} profile picture`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-white/40 shrink-0 bg-[#EFE6D8] ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} rounded-full bg-[#D9C4A8] text-[#3B2818] font-bold inline-flex items-center justify-center shrink-0 border border-[#5C4028]/20 select-none ${className}`}
    >
      {getInitials(name)}
    </span>
  );
};
