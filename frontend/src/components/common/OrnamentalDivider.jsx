import React from 'react';

export const OrnamentalDivider = ({ className = '', label = null }) => {
  return (
    <div className={`relative flex items-center justify-center my-12 max-w-5xl mx-auto px-4 ${className}`} aria-hidden="true">
      <div className="w-full border-t border-line/80" />
      <div className="absolute px-4 bg-bg flex items-center gap-2 text-accent-text font-serif">
        <span className="text-[10px] tracking-widest text-muted uppercase font-sans">❖</span>
        {label && <span className="text-xs italic text-muted font-serif">{label}</span>}
        <span className="text-[10px] tracking-widest text-muted uppercase font-sans">❖</span>
      </div>
    </div>
  );
};
