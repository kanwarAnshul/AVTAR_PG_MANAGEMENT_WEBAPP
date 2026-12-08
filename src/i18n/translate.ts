import { AppLanguage, translations, TranslationKey } from './translations';
import { PHRASES } from './phrases';
import { TEMPLATES } from './templates';

/**
 * Runtime auto-translation for UI copy.
 *
 * Screens keep their original English strings; every <Text>/<Button>/<Badge>
 * surface passes those strings through translateText(). Exact phrases are looked
 * up in the generated phrase dictionary, then in the hand-maintained navigation
 * dictionary. Short generated sentences with live values (today's date, counts,
 * names) match the generated template dictionary. Unknown strings (tenant
 * names, room numbers, owner-authored notices, etc.) are returned unchanged so
 * live data is never rewritten.
 */

// Existing hand-written keys (home, tenants, presence, …) also double as a
// phrase dictionary for their English labels.
const EN_KEY_BY_TEXT = new Map<string, TranslationKey>();
for (const key of Object.keys(translations.en) as TranslationKey[]) {
  const value = translations.en[key];
  if (value) EN_KEY_BY_TEXT.set(value, key);
}

const HAS_LETTER = /\p{L}/u;

// Brand and person names stay in Latin script instead of being transliterated.
const PRESERVE_NAMES = new Set([
  'avtar singh pg',
  'avtar pg',
  'avtar singh',
  'avtar singh pg manager',
  'avtar pg manager',
]);

const preserveWhitespace = (original: string, trimmed: string, translated: string): string => {
  const start = original.indexOf(trimmed);
  if (start < 0) return translated;
  return original.slice(0, start) + translated + original.slice(start + trimmed.length);
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface CompiledTemplate {
  regex: RegExp;
  localized: string;
}

const templateCache = new Map<AppLanguage, CompiledTemplate[]>();

const compilePattern = (pattern: string): RegExp => {
  const tokens = pattern.split(/(\{\d+\})/);
  let source = '^';
  for (const token of tokens) {
    source += /^\{\d+\}$/.test(token) ? '([\\s\\S]+?)' : escapeRegExp(token);
  }
  return new RegExp(source + '$');
};

const getTemplates = (language: AppLanguage): CompiledTemplate[] => {
  let compiled = templateCache.get(language);
  if (!compiled) {
    compiled = (TEMPLATES[language] || [])
      .slice()
      .sort((a, b) => b.pattern.length - a.pattern.length)
      .map((entry) => ({ regex: compilePattern(entry.pattern), localized: entry.localized }));
    templateCache.set(language, compiled);
  }
  return compiled;
};

const applyTemplate = (text: string, language: AppLanguage): string | null => {
  for (const entry of getTemplates(language)) {
    const match = entry.regex.exec(text);
    if (!match) continue;
    return entry.localized.replace(/\{(\d+)\}/g, (_, index: string) => match[Number(index) + 1] ?? '');
  }
  return null;
};

const translateCore = (text: string, language: AppLanguage): string | null => {
  const phrase = PHRASES[language]?.[text];
  if (phrase) return phrase;

  const key = EN_KEY_BY_TEXT.get(text);
  if (key) return translations[language]?.[key] ?? translations.en[key] ?? null;

  return applyTemplate(text, language);
};

/** Translate one UI string. Safe to call with live data — unknown text is unchanged. */
export const translateText = (text: string, language: AppLanguage): string => {
  if (language === 'en' || !text) return text;

  const trimmed = text.trim();
  if (!trimmed || !HAS_LETTER.test(trimmed)) return text;
  if (PRESERVE_NAMES.has(trimmed.toLowerCase())) return text;

  const translated = translateCore(trimmed, language);
  if (!translated || translated === trimmed) return text;

  return preserveWhitespace(text, trimmed, translated);
};

/** Translate an arbitrary React child tree, touching only string leaves. */
export const translateChildren = (children: unknown, language: AppLanguage): unknown => {
  if (typeof children === 'string') return translateText(children, language);
  if (Array.isArray(children)) return children.map((child) => translateChildren(child, language));
  return children;
};
