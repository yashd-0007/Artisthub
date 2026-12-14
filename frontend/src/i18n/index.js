import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@locales/en.json';
import mr from '@locales/mr.json';
import hi from '@locales/hi.json';

export const SUPPORTED_LANGUAGES = ['en', 'mr', 'hi'];

export function detectInitialLanguage() {
  try {
    const saved = localStorage.getItem('artisthub_lang');
    if (saved && SUPPORTED_LANGUAGES.includes(saved)) {
      return saved;
    }
    const navLang = (navigator.language || 'en').toLowerCase();
    if (navLang.startsWith('mr')) return 'mr';
    if (navLang.startsWith('hi')) return 'hi';
  } catch {
    // ignore storage errors
  }
  return 'en';
}

const initialLng = detectInitialLanguage();
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng;
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      mr: { translation: mr },
      hi: { translation: hi },
    },
    lng: initialLng,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
    returnEmptyString: false,
  });

export default i18n;
