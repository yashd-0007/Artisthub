import React from 'react';

export const Badge = ({
  children,
  variant = 'neutral',
  className = '',
  size = 'sm'
}) => {
  const baseStyles = "inline-flex items-center font-medium rounded-full tracking-wide";
  
  const sizeStyles = {
    xs: "px-2 py-0.5 text-[10px]",
    sm: "px-2.5 py-1 text-xs",
    md: "px-3 py-1.5 text-xs",
  };

  const variantStyles = {
    // Accessible contrast: use accent-text (#B45F0A) on light backgrounds
    saffron: "bg-accent/15 text-accent-text border border-accent/40 font-semibold",
    neutral: "bg-surface-2 text-muted border border-line",
    success: "bg-emerald-50 text-emerald-800 border border-emerald-300 font-semibold",
    muted: "bg-surface text-muted border border-line/80",
    maroon: "bg-maroon text-maroon-ink border border-maroon/60 font-medium",
    pill: "bg-surface/90 text-muted border border-line backdrop-blur-sm",
  };

  return (
    <span className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}>
      {children}
    </span>
  );
};
