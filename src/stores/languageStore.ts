import { create } from 'zustand';
import { Platform } from 'react-native';
import { AppLanguage, translations, TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'avtar_pg_language';

const canUseLocalStorage = () => {
  try {
    return typeof globalThis !== 'undefined' && !!(globalThis as any).localStorage;
  } catch {
    return false;
  }
};

const readStoredLanguage = (): AppLanguage => {
  if (Platform.OS === 'web' && canUseLocalStorage()) {
    const v = (globalThis as any).localStorage.getItem(STORAGE_KEY);
    if (v === 'en' || v === 'hi' || v === 'pa' || v === 'hr' || v === 'mr') return v;
  }
  return 'en';
};

const writeStoredLanguage = (lang: AppLanguage) => {
  if (Platform.OS === 'web' && canUseLocalStorage()) {
    try { (globalThis as any).localStorage.setItem(STORAGE_KEY, lang); } catch {}
  }
};

interface LanguageState {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey, fallback?: string) => string;
  hydrate: () => void;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  // Read persisted language synchronously at module load. Expo Router can
  // render a route chunk before the root layout's hydration effect runs, so
  // starting at 'en' would flash/keep English after a reload.
  language: readStoredLanguage(),
  setLanguage: (lang) => {
    writeStoredLanguage(lang);
    set({ language: lang });
  },
  t: (key, fallback) => {
    const lang = get().language;
    return translations[lang]?.[key] ?? translations.en[key] ?? fallback ?? key;
  },
  hydrate: () => {
    const lang = readStoredLanguage();
    set({ language: lang });
  },
}));
