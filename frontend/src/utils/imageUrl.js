/**
 * Image URL optimization helper for Cloudinary, Unsplash, and local URLs.
 * Ensures responsive srcset, face-aware crop, retina sharpness, and low-res placeholders (LQIP).
 */

export function getOptimizedImageUrl(url, options = {}) {
  if (!url) return '';

  const {
    width,
    height,
    aspect = '4:5',
    crop = 'fill',
    gravity = 'face',
    quality = 'auto',
    format = 'auto',
    blur = 0
  } = options;

  // 1. Cloudinary URL optimization
  if (url.includes('res.cloudinary.com') || url.includes('/upload/')) {
    const parts = url.split('/upload/');
    if (parts.length === 2) {
      const transforms = [];
      if (crop) transforms.push(`c_${crop}`);
      if (gravity) transforms.push(`g_${gravity}`);
      if (aspect) transforms.push(`ar_${aspect.replace(':', ':')}`);
      if (width) transforms.push(`w_${width}`);
      if (height) transforms.push(`h_${height}`);
      if (quality) transforms.push(`q_${quality}`);
      if (format) transforms.push(`f_${format}`);
      if (blur > 0) transforms.push(`e_blur:${blur}`);

      const transformStr = transforms.join(',');
      // Avoid duplicating existing transformation segment if already applied
      return `${parts[0]}/upload/${transformStr}/${parts[1].replace(/^(c_[^/]+\/)+/, '')}`;
    }
    return url;
  }

  // 2. Unsplash URL optimization
  if (url.includes('images.unsplash.com')) {
    try {
      const parsedUrl = new URL(url);
      parsedUrl.searchParams.set('auto', 'format');
      parsedUrl.searchParams.set('fit', 'crop');
      parsedUrl.searchParams.set('crop', gravity === 'face' ? 'faces' : 'entropy');
      
      if (width) {
        parsedUrl.searchParams.set('w', width.toString());
        if (aspect === '4:5') {
          parsedUrl.searchParams.set('h', Math.round(width * 1.25).toString());
        } else if (height) {
          parsedUrl.searchParams.set('h', height.toString());
        }
      }

      parsedUrl.searchParams.set('q', quality === 'auto' ? (blur > 0 ? '30' : '80') : quality.toString());
      if (blur > 0) {
        parsedUrl.searchParams.set('blur', '30');
      }

      return parsedUrl.toString();
    } catch {
      return url;
    }
  }

  // 3. Local or direct URLs
  return url;
}

/**
 * Generates responsive srcset string for retina and multi-device support.
 */
export function getImageSrcSet(url, widths = [400, 600, 800, 1200], aspect = '4:5') {
  if (!url || (!url.includes('res.cloudinary.com') && !url.includes('images.unsplash.com'))) {
    return undefined;
  }

  return widths
    .map((w) => `${getOptimizedImageUrl(url, { width: w, aspect })} ${w}w`)
    .join(', ');
}

/**
 * Returns a tiny blurred low-res placeholder (LQIP) URL for smooth progressive loading.
 */
export function getLQIPUrl(url, aspect = '4:5') {
  if (!url) return '';
  return getOptimizedImageUrl(url, {
    width: 32,
    aspect,
    quality: 30,
    blur: 40
  });
}
