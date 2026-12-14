import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n, { SUPPORTED_LANGUAGES, detectInitialLanguage } from '../i18n';
import api from '../services/api';
import {
  formatDate,
  formatDateTime,
  formatTime,
  formatNumber,
  formatCurrencyINR,
  translateLabel,
} from '../utils/formatters';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const { t: i18nT } = useTranslation();
  const [lang, setLangState] = useState(() => detectInitialLanguage());

  const applyLang = useCallback((nextLang) => {
    if (!SUPPORTED_LANGUAGES.includes(nextLang)) return;
    setLangState(nextLang);
    localStorage.setItem('artisthub_lang', nextLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLang;
    }
    if (i18n.language !== nextLang) {
      i18n.changeLanguage(nextLang);
    }
  }, []);

  const setLang = useCallback(
    async (nextLang) => {
      if (!SUPPORTED_LANGUAGES.includes(nextLang)) return;
      applyLang(nextLang);
      if (api.getToken()) {
        try {
          await api.updatePreferences({ preferred_language: nextLang });
        } catch {
          // non-blocking preference sync
        }
      }
    },
    [applyLang]
  );

  useEffect(() => {
    const syncFromUser = (e) => {
      const userLang = e?.detail?.preferred_language;
      if (userLang && SUPPORTED_LANGUAGES.includes(userLang)) {
        applyLang(userLang);
      }
    };
    window.addEventListener('artisthub:user-loaded', syncFromUser);
    return () => window.removeEventListener('artisthub:user-loaded', syncFromUser);
  }, [applyLang]);

  const t = useCallback(
    (key, optionsOrFallback, extraOptions) => {
      if (typeof optionsOrFallback === 'string') {
        return i18nT(key, { defaultValue: optionsOrFallback, ...(extraOptions || {}) });
      }
      return i18nT(key, optionsOrFallback);
    },
    [i18nT, lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        i18n,
        formatDate: (v, opts) => formatDate(v, lang, opts),
        formatDateTime: (v) => formatDateTime(v, lang),
        formatTime: (v) => formatTime(v, lang),
        formatNumber: (v, opts) => formatNumber(v, lang, opts),
        formatCurrency: (v, dec) => formatCurrencyINR(v, lang, dec),
        translateLabel: (v) => translateLabel(v, t),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (k, f) => (typeof f === 'string' ? f : k),
      formatDate: (v) => formatDate(v, 'en'),
      formatDateTime: (v) => formatDateTime(v, 'en'),
      formatTime: (v) => formatTime(v, 'en'),
      formatNumber: (v) => formatNumber(v, 'en'),
      formatCurrency: (v) => formatCurrencyINR(v, 'en'),
      translateLabel: (v) => v,
    };
  }
  return ctx;
};
