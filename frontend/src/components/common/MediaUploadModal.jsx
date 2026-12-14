import React, { useState, useRef, useEffect } from 'react';
import { Button } from './Button';
import { Badge } from './Badge';
import { 
  X, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Film, 
  Image as ImageIcon,
  Crop,
  ZoomIn,
  RefreshCw,
  Info,
  Check,
  Star
} from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export const MediaUploadModal = ({ isOpen, onClose, onUploaded }) => {
  const { t, formatNumber } = useLanguage();
  const [mediaType, setMediaType] = useState('image'); // 'image' | 'video' | 'resume'
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawImageSrc, setRawImageSrc] = useState(null);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [title, setTitle] = useState('');
  
  // Crop & Adjustment controls
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [showCropView, setShowCropView] = useState(false);

  // Upload status
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setRawImageSrc(null);
      setShowCropView(false);
      setError('');
      setSuccess(false);
      setProgress(0);
      setZoom(1);
      setPanX(0);
      setPanY(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setError('');
    setSuccess(false);

    // 1. Format & Size Validations
    if (mediaType === 'image') {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError(t('modals.uploadInvalidImageType', 'Only JPEG, PNG, or WebP images are allowed.'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(t('modals.uploadImageTooLarge', 'Image file must not exceed 10MB.'));
        return;
      }

      // 2. Client-side Resolution Check (Min 800x1000px)
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const src = loadEvent.target.result;
        const img = new Image();
        img.onload = () => {
          setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
          
          if (img.naturalWidth < 800 || img.naturalHeight < 1000) {
            setError(
              t('modals.uploadResolutionTooLow', 'Image is {{w}}x{{h}}px. Use a clear, well-lit portrait, at least 800x1000px.', {
                w: img.naturalWidth,
                h: img.naturalHeight,
              })
            );
            return;
          }

          setRawImageSrc(src);
          setSelectedFile(file);
          setShowCropView(true);
          if (!title) {
            setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
          }
        };
        img.src = src;
      };
      reader.readAsDataURL(file);

    } else if (mediaType === 'video') {
      if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type)) {
        setError(t('modals.uploadInvalidVideoType', 'Only MP4, MOV, or WEBM video files are allowed.'));
        return;
      }
      if (file.size > 100 * 1024 * 1024) {
        setError(t('modals.uploadVideoTooLarge', 'Video reel must not exceed 100MB.'));
        return;
      }
      setSelectedFile(file);
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''));

    } else if (mediaType === 'resume') {
      if (file.type !== 'application/pdf') {
        setError(t('modals.uploadInvalidResumeType', 'Resume must be in PDF format.'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(t('modals.uploadResumeTooLarge', 'Resume PDF must not exceed 10MB.'));
        return;
      }
      setSelectedFile(file);
      if (!title) setTitle(t('modals.defaultResumeTitle', 'Curriculum Vitae'));
    }
  };

  // Render crop preview onto canvas
  useEffect(() => {
    if (!rawImageSrc || !showCropView) return;

    const img = new Image();
    img.src = rawImageSrc;
    img.onload = () => {
      // Draw to export canvas (1200 x 1500 px = 4:5 portrait ratio)
      const targetWidth = 1200;
      const targetHeight = 1500;

      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx.clearRect(0, 0, targetWidth, targetHeight);

        // Aspect ratio fill math
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const targetRatio = targetWidth / targetHeight; // 0.8

        let renderW, renderH;
        if (imgRatio > targetRatio) {
          renderH = targetHeight * zoom;
          renderW = renderH * imgRatio;
        } else {
          renderW = targetWidth * zoom;
          renderH = renderW / imgRatio;
        }

        const offsetX = (targetWidth - renderW) / 2 + (panX * targetWidth) / 100;
        const offsetY = (targetHeight - renderH) / 2 + (panY * targetHeight) / 100;

        ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
      }
    };
  }, [rawImageSrc, showCropView, zoom, panX, panY]);

  // Strip EXIF and generate export Blob from canvas
  const getProcessedBlob = () => {
    return new Promise((resolve) => {
      if (mediaType === 'image' && canvasRef.current) {
        // Re-exporting via HTML5 canvas strips all EXIF metadata (including GPS/location)
        canvasRef.current.toBlob(
          (blob) => {
            resolve(blob);
          },
          'image/jpeg',
          0.92
        );
      } else {
        resolve(selectedFile);
      }
    });
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError(t('modals.uploadSelectFileError', 'Please select a file to upload.'));
      return;
    }

    setUploading(true);
    setProgress(15);
    setError('');

    try {
      const fileBlob = await getProcessedBlob();
      const uploadFileName = selectedFile.name.replace(/\.[^/.]+$/, '') + '.jpg';
      const processedFile = new File([fileBlob], uploadFileName, { type: fileBlob.type || 'image/jpeg' });

      const formData = new FormData();
      formData.append('file', processedFile);
      formData.append('media_type', mediaType);
      formData.append('title', title || t('modals.defaultAssetTitle', 'Portfolio Asset'));

      // Simulate step progress
      const progressTimer = setInterval(() => {
        setProgress((prev) => (prev < 85 ? prev + 25 : prev));
      }, 250);

      const result = await api.uploadMedia(formData);
      clearInterval(progressTimer);
      setProgress(100);
      setSuccess(true);

      setTimeout(() => {
        if (onUploaded) onUploaded(result);
        onClose();
      }, 800);
    } catch (err) {
      console.error('Upload error:', err);
      setError(err?.response?.data?.detail || t('modals.uploadFailedError', 'Upload failed. Please check network and retry.'));
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-surface border border-line rounded-card shadow-warm-hover overflow-hidden p-6 sm:p-8 space-y-6 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <span className="text-xs uppercase tracking-widest text-accent-text font-semibold block mb-0.5">
              {t('modals.uploadStudioKicker', 'Portfolio Media Studio')}
            </span>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink">
              {t('modals.uploadTitle', 'Upload High-Quality Visuals')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted hover:text-ink hover:bg-surface-2 rounded-xl transition-colors cursor-pointer"
            aria-label={t('modals.closeUploadAria', 'Close upload modal')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media Type Tabs */}
        <div>
          <label className="block text-xs font-medium text-ink mb-2">{t('modals.assetTypeLabel', 'Asset Type')}</label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setMediaType('image');
                setSelectedFile(null);
                setRawImageSrc(null);
                setShowCropView(false);
                setError('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                mediaType === 'image'
                  ? 'bg-accent text-ink border-accent font-bold shadow-sm'
                  : 'bg-surface-2 border-line text-muted hover:border-accent/40'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{t('modals.portraitPhoto', 'Portrait Photo')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('video');
                setSelectedFile(null);
                setRawImageSrc(null);
                setShowCropView(false);
                setError('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                mediaType === 'video'
                  ? 'bg-accent text-ink border-accent font-bold shadow-sm'
                  : 'bg-surface-2 border-line text-muted hover:border-accent/40'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>{t('modals.showreelReel', 'Showreel Reel')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('resume');
                setSelectedFile(null);
                setRawImageSrc(null);
                setShowCropView(false);
                setError('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                mediaType === 'resume'
                  ? 'bg-accent text-ink border-accent font-bold shadow-sm'
                  : 'bg-surface-2 border-line text-muted hover:border-accent/40'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('modals.resumePdf', 'Resume PDF')}</span>
            </button>
          </div>
        </div>

        {/* File Drop & Selection Area */}
        {!showCropView && (
          <div className="border-2 border-dashed border-line rounded-2xl p-6 sm:p-8 text-center bg-surface-2 hover:border-accent transition-colors">
            <input
              type="file"
              id="portfolio-file-upload"
              onChange={handleFileChange}
              accept={
                mediaType === 'image'
                  ? 'image/jpeg,image/png,image/webp'
                  : mediaType === 'video'
                  ? 'video/mp4,video/quicktime,video/webm'
                  : 'application/pdf'
              }
              className="hidden"
            />
            <label htmlFor="portfolio-file-upload" className="cursor-pointer flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center text-accent-text mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <span className="text-sm font-semibold text-ink mb-1">
                {selectedFile ? selectedFile.name : t('modals.chooseOrDrag', 'Choose or drag your {{type}} file here', { type: t(`modals.mediaType_${mediaType}`, mediaType) })}
              </span>
              <span className="text-xs text-muted max-w-sm mb-3">
                {mediaType === 'image' && t('modals.imageHint', 'JPEG, PNG, WebP up to 10MB • Minimum 800x1000px resolution')}
                {mediaType === 'video' && t('modals.videoHint', 'MP4, MOV up to 100MB • Monologue or Scene Showcase')}
                {mediaType === 'resume' && t('modals.resumeHint', 'PDF format up to 10MB • Detailed theatre & screen credits')}
              </span>
              <Button variant="outline" size="sm" type="button" onClick={() => document.getElementById('portfolio-file-upload').click()}>
                {t('modals.selectLocalFile', 'Select Local File')}
              </Button>
            </label>
          </div>
        )}

        {/* 4:5 Built-in Crop Tool & Live Card Preview */}
        {showCropView && mediaType === 'image' && (
          <div className="space-y-4 bg-surface-2 p-4 sm:p-5 rounded-2xl border border-line">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crop className="w-4 h-4 text-accent-text" />
                <span className="text-xs font-bold text-ink uppercase tracking-wider">
                  {t('modals.cropFramingTitle', '4:5 Portrait Card Framing & EXIF Sanitization')}
                </span>
              </div>
              <Badge variant="saffron" size="xs">
                {formatNumber(imageDimensions.width)} × {formatNumber(imageDimensions.height)} px
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Interactive 4:5 Canvas Framing */}
              <div className="flex flex-col items-center">
                <div className="relative aspect-[4/5] w-48 sm:w-56 rounded-xl overflow-hidden border-2 border-accent shadow-warm bg-black">
                  <canvas
                    ref={canvasRef}
                    width={1200}
                    height={1500}
                    className="w-full h-full object-cover"
                  />
                  {/* Rule of Thirds Guide Overlay */}
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-25 border border-white/20">
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div />
                  </div>
                </div>
                <span className="text-[10px] text-muted mt-1.5">{t('modals.adjustFramingHint', 'Adjust framing with controls below')}</span>
              </div>

              {/* Controls & Adjustment */}
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <span className="flex items-center gap-1 font-medium text-ink">
                      <ZoomIn className="w-3.5 h-3.5 text-accent-text" /> {t('modals.zoomLabel', 'Zoom')}
                    </span>
                    <span className="font-serif tabular-nums">{zoom.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="2.5"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="w-full accent-accent cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <span className="font-medium text-ink">{t('modals.verticalShift', 'Vertical Shift')}</span>
                    <span className="font-serif tabular-nums">{panY}%</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    step="1"
                    value={panY}
                    onChange={(e) => setPanY(parseInt(e.target.value))}
                    className="w-full accent-accent cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <span className="font-medium text-ink">{t('modals.horizontalShift', 'Horizontal Shift')}</span>
                    <span className="font-serif tabular-nums">{panX}%</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    step="1"
                    value={panX}
                    onChange={(e) => setPanX(parseInt(e.target.value))}
                    className="w-full accent-accent cursor-pointer"
                  />
                </div>

                <div className="pt-2 flex justify-between items-center border-t border-line">
                  <span className="text-[11px] text-muted font-light">{t('modals.exifStrippedNote', 'EXIF GPS stripped on export.')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanX(0);
                      setPanY(0);
                    }}
                    className="text-[11px] text-accent-text hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> {t('modals.resetCrop', 'Reset')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Title / Caption Field */}
        <div>
          <label className="block text-xs font-medium text-ink mb-1">{t('modals.assetCaptionLabel', 'Asset Label / Caption')}</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              mediaType === 'image'
                ? t('modals.imageCaptionPlaceholder', 'e.g. Studio Dramatic Headshot 2026')
                : mediaType === 'video'
                ? t('modals.videoCaptionPlaceholder', 'e.g. Marathi Monologue Showreel')
                : t('modals.resumeCaptionPlaceholder', 'e.g. Curriculum Vitae')
            }
            className="w-full px-4 py-2 bg-surface-2 border border-line rounded-xl text-xs text-ink focus:outline-none focus:border-accent"
          />
        </div>

        {/* Quality Guidelines / Tips Panel */}
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-ink space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-accent-text">
            <Info className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{t('modals.uploadTipsTitle', 'Regional Casting Quality Standards')}</span>
          </div>
          <ul className="text-[11px] text-muted space-y-1 list-disc pl-4 font-light">
            <li><strong>{t('modals.uploadTipLightingTitle', 'Lighting:')}</strong> {t('modals.uploadTipLightingBody', 'Soft, directional key lighting; avoid harsh camera flash or backlighting.')}</li>
            <li><strong>{t('modals.uploadTipCompositionTitle', 'Composition:')}</strong> {t('modals.uploadTipCompositionBody', 'Eye contact with camera, face unobscured, no sunglasses or digital beauty filters.')}</li>
            <li><strong>{t('modals.uploadTipClarityTitle', 'Clarity:')}</strong> {t('modals.uploadTipClarityBody', 'Minimum 800×1000px portrait resolution guarantees retina sharpness across casting shortlists.')}</li>
          </ul>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
            {uploading && (
              <Button variant="outline" size="xs" onClick={handleUpload}>
                {t('common.retry', 'Retry')}
              </Button>
            )}
          </div>
        )}

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted">
              <span>{t('modals.uploadProgressText', 'Processing crop & uploading to secure storage...')}</span>
              <span className="font-semibold text-accent-text font-serif tabular-nums">{formatNumber(progress)}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-line/40 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-accent to-accent-hover transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 text-xs text-emerald-800 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{t('modals.uploadSuccessText', 'Media successfully formatted, uploaded, and added to your portfolio!')}</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-between items-center pt-3 border-t border-line">
          {showCropView ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowCropView(false);
                setSelectedFile(null);
                setRawImageSrc(null);
              }}
            >
              {t('modals.chooseDifferentImage', 'Choose Different Image')}
            </Button>
          ) : (
            <div />
          )}

          <div className="flex gap-2.5">
            <Button variant="ghost" size="md" onClick={onClose} disabled={uploading}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={!selectedFile || uploading}
              onClick={handleUpload}
            >
              {uploading ? (
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> {t('modals.uploadingBtn', 'Uploading...')}
                </span>
              ) : (
                t('modals.confirmUploadBtn', 'Confirm & Upload')
              )}
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
};
