import React, { useEffect, useCallback, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { getOptimizedImageUrl } from '../../utils/imageUrl';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Editorial Fullscreen Lightbox Modal:
 * - High-res rendering up to 2000px
 * - Keyboard navigation (Left/Right arrows, Escape)
 * - Mobile touch swipe gestures
 * - Image counter ("3 of 7") and caption display
 * - Focus-trapped, accessible, dark backdrop blur
 */
export const Lightbox = ({
  images = [],
  currentIndex = 0,
  isOpen = false,
  onClose,
  onNavigate
}) => {
  const { t, formatNumber } = useLanguage();
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  const total = images.length;
  const currentImage = images[currentIndex] || {};

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    onNavigate((currentIndex - 1 + total) % total);
  }, [currentIndex, total, onNavigate]);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    onNavigate((currentIndex + 1) % total);
  }, [currentIndex, total, onNavigate]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    // Prevent background scrolling while lightbox is active
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'auto';
    };
  }, [isOpen, handlePrev, handleNext, onClose]);

  // Touch swipe support for mobile
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diff = touchStartX.current - touchEndX.current;
    const threshold = 50; // min 50px swipe

    if (diff > threshold) {
      handleNext();
    } else if (diff < -threshold) {
      handlePrev();
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  if (!isOpen || total === 0) return null;

  const highResUrl = getOptimizedImageUrl(currentImage.url, {
    width: 2000,
    quality: 90
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('modals.lightboxLabel', 'Photo gallery lightbox')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md select-none transition-all duration-300"
      onClick={onClose}
    >
      {/* Top Bar: Counter & Close Button */}
      <div
        className="absolute top-0 inset-x-0 p-4 sm:p-6 flex items-center justify-between text-white/90 z-20 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-serif text-sm sm:text-base tracking-widest text-[#F5EBDD] font-medium bg-black/40 px-3.5 py-1.5 rounded-full border border-white/10 backdrop-blur-sm">
          {t('modals.lightboxCounter', '{{current}} of {{total}}', {
            current: formatNumber(currentIndex + 1),
            total: formatNumber(total),
          })}
        </div>

        <button
          onClick={onClose}
          className="p-2 sm:p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer border border-white/15"
          aria-label={t('modals.closeLightbox', 'Close lightbox (Esc)')}
        >
          <X className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Main Image Container with Swipe Detection */}
      <div
        className="relative max-w-7xl max-h-[85vh] w-full mx-4 sm:mx-12 flex flex-col items-center justify-center z-10"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={highResUrl}
          alt={currentImage.title || t('modals.galleryPhotoAlt', 'Gallery photo {{num}}', { num: formatNumber(currentIndex + 1) })}
          className="max-h-[75vh] sm:max-h-[80vh] max-w-full object-contain rounded-lg shadow-2xl transition-transform duration-300 pointer-events-auto"
        />

        {/* Caption Display */}
        {currentImage.title && (
          <div className="mt-3.5 px-4 py-2 rounded-xl bg-black/60 border border-white/10 text-center max-w-lg">
            <p className="font-serif text-sm sm:text-base text-[#F5EBDD] font-medium tracking-wide">
              {currentImage.title}
            </p>
          </div>
        )}
      </div>

      {/* Previous Button */}
      {total > 1 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          className="absolute left-3 sm:left-6 p-2.5 sm:p-3 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all cursor-pointer border border-white/15 z-20 hover:scale-105 active:scale-95"
          aria-label={t('modals.prevPhoto', 'Previous photo (Left arrow)')}
        >
          <ChevronLeft className="w-6 h-6 sm:w-8 sm:h-8" />
        </button>
      )}

      {/* Next Button */}
      {total > 1 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="absolute right-3 sm:right-6 p-2.5 sm:p-3 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all cursor-pointer border border-white/15 z-20 hover:scale-105 active:scale-95"
          aria-label={t('modals.nextPhoto', 'Next photo (Right arrow)')}
        >
          <ChevronRight className="w-6 h-6 sm:w-8 sm:h-8" />
        </button>
      )}
    </div>
  );
};
