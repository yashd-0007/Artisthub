import React from 'react';
import { Button } from './Button';

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 md:p-12 border border-dashed border-line rounded-3xl bg-surface-2 ${className}`}>
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-surface border border-line flex items-center justify-center text-accent-text mb-4 shadow-sm">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h3 className="font-serif text-xl md:text-2xl text-ink font-semibold mb-2">
        {title}
      </h3>
      <p className="text-sm text-muted max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
