import React, { useState, useEffect } from 'react';
import { Languages, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';

const memoryCache = new Map();

/**
 * Renders user-written content (bios, casting descriptions, venue descriptions, reviews)
 * in its original language, with an on-demand AI Translate toggle into the active UI language.
 */
export const TranslatableText = ({ text, className = '', minLength = 25 }) => {
  const { lang, t } = useLanguage();
  const [translated, setTranslated] = useState(null);
  const [showTranslated, setShowTranslated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Reset toggle if user switches active language
    setTranslated(null);
    setShowTranslated(false);
    setErrorMsg('');
  }, [lang, text]);

  if (!text) return null;
  const shouldOfferTranslate = lang !== 'en' ? String(text).trim().length >= minLength : false;
  // Also allow translating non-Latin text when UI language is 'en'
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const showButton = shouldOfferTranslate || (lang === 'en' && hasDevanagari && String(text).trim().length >= minLength);

  const handleTranslate = async (e) => {
    e && e.preventDefault();
    e && e.stopPropagation();
    if (showTranslated) {
      setShowTranslated(false);
      return;
    }

    const cacheKey = `${lang}::${text}`;
    if (memoryCache.has(cacheKey)) {
      setTranslated(memoryCache.get(cacheKey));
      setShowTranslated(true);
      return;
    }
    try {
      const stored = sessionStorage.getItem(`ah_tr_${btoa(unescape(encodeURIComponent(cacheKey))).slice(0, 40)}`);
      if (stored) {
        memoryCache.set(cacheKey, stored);
        setTranslated(stored);
        setShowTranslated(true);
        return;
      }
    } catch {
      // ignore sessionStorage key encoding edge cases
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.translateText(text, lang);
      const out = res?.translated_text;
      if (out) {
        memoryCache.set(cacheKey, out);
        try {
          sessionStorage.setItem(`ah_tr_${btoa(unescape(encodeURIComponent(cacheKey))).slice(0, 40)}`, out);
        } catch {
          // ignore storage quota
        }
        setTranslated(out);
        setShowTranslated(true);
      } else {
        setErrorMsg(t('common.translateFailed'));
      }
    } catch {
      setErrorMsg(t('common.translateFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <p className={className}>{showTranslated && translated ? translated : text}</p>

      {showButton && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleTranslate}
            disabled={loading}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline cursor-pointer disabled:opacity-60"
          >
            {showTranslated ? (
              <>
                <RotateCcw className="w-3 h-3" />
                <span>{t('common.showOriginal')}</span>
              </>
            ) : (
              <>
                <Languages className="w-3 h-3" />
                <span>{loading ? t('common.translating') : t('common.translate')}</span>
              </>
            )}
          </button>

          {showTranslated && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 border border-line text-muted">
              {t('common.translatedByAi')}
            </span>
          )}
          {errorMsg && <span className="text-[10px] text-red-700">{errorMsg}</span>}
        </div>
      )}
    </div>
  );
};

export default TranslatableText;
