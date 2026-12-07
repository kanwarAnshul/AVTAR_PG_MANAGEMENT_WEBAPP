import { useLanguageStore } from '../stores/languageStore';
import { LANGUAGE_OPTIONS, AppLanguage, TranslationKey } from '../i18n/translations';

export function useI18n() {
  const { language, setLanguage, t } = useLanguageStore();
  return {
    language,
    setLanguage,
    t: (key: TranslationKey, fallback?: string) => t(key, fallback),
    options: LANGUAGE_OPTIONS,
  };
}

export type { AppLanguage, TranslationKey };
