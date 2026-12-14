import React from 'react';
import { Button } from './Button';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const ConfirmationModal = ({
  isOpen,
  title,
  message,
  confirmText,
  cancelText,
  isDestructive = false,
  loading = false,
  onConfirm,
  onClose,
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const resolvedTitle = title || t('modals.confirmTitle', 'Confirm Action');
  const resolvedMessage = message || t('modals.confirmDefaultMessage', 'Are you sure you want to proceed? This action cannot be undone.');
  const resolvedConfirm = confirmText || t('common.confirm', 'Confirm');
  const resolvedCancel = cancelText || t('common.cancel', 'Cancel');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm">
      <div 
        className="relative w-full max-w-md bg-surface border border-line rounded-card shadow-warm-hover p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            {isDestructive ? (
              <div className="w-8 h-8 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/30 text-accent-text flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
            <h3 id="confirm-modal-title" className="font-serif text-lg font-bold text-ink">
              {resolvedTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-muted hover:text-ink hover:bg-surface-2 p-1 rounded-lg transition-colors"
            aria-label={t('modals.closeDialog', 'Close dialog')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
          {resolvedMessage}
        </p>

        <div className="flex justify-end gap-3 pt-3 border-t border-line">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            {resolvedCancel}
          </Button>
          <Button
            variant={isDestructive ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? t('modals.processing', 'Processing...') : resolvedConfirm}
          </Button>
        </div>
      </div>
    </div>
  );
};
