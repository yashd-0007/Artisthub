import React, { useState, useEffect } from 'react';
import { getOptimizedImageUrl, getImageSrcSet, getLQIPUrl } from '../../utils/imageUrl';
import { AvatarFallback } from './AvatarFallback';

/**
 * High-performance image component with:
 * - Face-aware Cloudinary / Unsplash optimizations
 * - Blur-up progressive LQIP placeholder
 * - Fixed aspect-ratio preservation to prevent CLS layout shift
 * - Eager/lazy loading based on viewport priority
 * - Graceful fallback to editorial initials avatar on error or missing source
 */
export const ImageWithFallback = ({
  src,
  alt = 'Artist image',
  name = '',
  aspect = '4:5',
  aspectClass = 'aspect-[4/5]',
  priority = false,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw',
  className = '',
  wrapperClassName = '',
  objectPosition = 'object-top',
  zoomOnHover = false,
  onImageClick = null
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Reset state if src changes
  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  // If no source or failed to load, display graceful avatar fallback
  if (!src || hasError) {
    return (
      <div className={`relative w-full overflow-hidden ${aspectClass} ${wrapperClassName}`}>
        <AvatarFallback name={name || alt} size="full" />
      </div>
    );
  }

  const optimizedSrc = getOptimizedImageUrl(src, {
    width: priority ? 800 : 600,
    aspect,
    quality: 'auto',
    crop: 'fill',
    gravity: 'face'
  });

  const srcSet = getImageSrcSet(src, [400, 600, 800, 1200], aspect);
  const lqipUrl = getLQIPUrl(src, aspect);

  return (
    <div
      onClick={onImageClick}
      className={`relative w-full overflow-hidden bg-surface-2 ${aspectClass} ${wrapperClassName} ${
        onImageClick ? 'cursor-pointer' : ''
      }`}
    >
      {/* Blurred Low-Resolution Image Placeholder (LQIP) */}
      {!isLoaded && lqipUrl && (
        <img
          src={lqipUrl}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover ${objectPosition} filter blur-md scale-105 pointer-events-none transition-opacity duration-500`}
        />
      )}

      {/* High-Resolution Loaded Image */}
      <img
        src={optimizedSrc}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchpriority={priority ? 'high' : undefined}
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${objectPosition} transition-all duration-500 ease-rich ${
          zoomOnHover ? 'group-hover:scale-[1.04]' : ''
        } ${isLoaded ? 'opacity-100' : 'opacity-0'} ${className}`}
      />
    </div>
  );
};
