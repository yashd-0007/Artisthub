import React from 'react';

export const Card = ({
  children,
  className = '',
  hoverEffect = false,
  onClick,
  ...props
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-surface border border-line rounded-card shadow-warm transition-all duration-300 ease-rich ${
        hoverEffect ? 'hover:border-accent hover:-translate-y-1 hover:shadow-warm-hover' : ''
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
