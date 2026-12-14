import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Editorial fallback avatar displaying artist initials over a rich warm-maroon/saffron gradient.
 * Used whenever an image is missing, loading, or fails to load, preventing broken image icons.
 */
export const AvatarFallback = ({ name = 'Artist', className = '', size = 'md' }) => {
  const { t } = useLanguage();
  const getInitials = (str) => {
    if (!str) return 'AH';
    const parts = str.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const initials = getInitials(name);

  // Font size mapping if size is specified
  const sizeClasses = {
    xs: 'text-[10px] w-6 h-6',
    sm: 'text-xs w-8 h-8',
    md: 'text-sm w-10 h-10',
    lg: 'text-base w-14 h-14',
    xl: 'text-xl w-20 h-20',
    full: 'text-3xl w-full h-full'
  };

  const activeSize = sizeClasses[size] || '';

  return (
    <div
      role="img"
      aria-label={t('common.avatarAlt', 'Avatar placeholder for {{name}}', { name })}
      className={`relative flex items-center justify-center select-none overflow-hidden bg-gradient-to-br from-[#5B1A24] via-[#7B2433] to-[#B45F0A] text-[#F5EBDD] font-serif font-bold tracking-wider ${activeSize} ${className}`}
    >
      {/* Subtle ornamental texture */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-400/15 via-transparent to-black/25 pointer-events-none" />
      <span className="relative z-10 drop-shadow-sm">{initials}</span>
    </div>
  );
};
