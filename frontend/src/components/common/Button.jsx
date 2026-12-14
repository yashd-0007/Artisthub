import React from 'react';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) => {
  const baseStyles = "inline-flex items-center justify-center font-medium transition-all duration-200 ease-rich focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none";
  
  const sizeStyles = {
    sm: "px-3.5 py-1.5 min-h-[36px] text-xs rounded-xl gap-1.5",
    md: "px-5 py-2.5 min-h-[44px] text-sm rounded-xl gap-2",
    lg: "px-7 py-3.5 min-h-[48px] text-base rounded-2xl gap-2.5",
  };

  const variantStyles = {
    // Primary: solid --accent with --ink text, subtle gradient and inner highlight
    primary: "bg-gradient-to-b from-accent to-[#D4902A] text-ink font-semibold shadow-sm hover:from-[#EAA847] hover:to-accent border border-[#D4902A] hover:shadow-md active:translate-y-px",
    secondary: "bg-surface text-ink hover:bg-surface-2 border border-line hover:border-accent/60 shadow-sm",
    outline: "border border-accent-text text-accent-text hover:bg-accent/10 hover:border-accent font-semibold",
    ghost: "text-muted hover:text-ink hover:bg-surface-2",
    maroon: "bg-maroon text-maroon-ink hover:bg-[#6D202C] shadow-sm font-semibold",
    danger: "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100",
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseStyles} ${sizeStyles[size] || sizeStyles.md} ${variantStyles[variant] || variantStyles.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
