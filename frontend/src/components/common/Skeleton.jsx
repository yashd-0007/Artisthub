import React from 'react';

export const Skeleton = ({ className = '', rounded = 'rounded-xl' }) => {
  return (
    <div
      className={`animate-pulse bg-line/40 ${rounded} ${className}`}
      aria-hidden="true"
    />
  );
};

export const ArtistCardSkeleton = () => {
  return (
    <div className="bg-surface border border-line rounded-card overflow-hidden p-3 animate-pulse shadow-warm">
      <div className="w-full aspect-[3/4] bg-line/40 rounded-2xl mb-4" />
      <div className="h-5 bg-line/40 rounded-md w-3/4 mb-2" />
      <div className="h-3 bg-line/40 rounded-md w-1/2 mb-4" />
      <div className="flex gap-2 mb-3">
        <div className="h-5 bg-line/40 rounded-full w-14" />
        <div className="h-5 bg-line/40 rounded-full w-16" />
      </div>
      <div className="h-4 bg-line/40 rounded-md w-full" />
    </div>
  );
};
