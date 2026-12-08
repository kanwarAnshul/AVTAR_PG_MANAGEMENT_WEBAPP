/* eslint-disable no-console */
/**
 * Build-time translator for dynamic UI templates.
 *
 * Reads the `templates` array produced by scripts/extract-i18n.cjs and writes
 * src/i18n/templates.ts. Each English template keeps its dynamic slots as
 * {0}, {1}, … so the runtime can match the rendered string and put the live
 * values back in the right place.
 *
 *   node scripts/extract-i18n.cjs
 *   node scripts/generate-templates.cjs
 */
const fs = require('fs');
const path = require('path');

const SOURCE = path.join(__dirname, 'ui-strings.json');
const TARGET = path.join(__dirname, '..', 'src', 'i18n', 'templates.ts');

const LANGS = [
  { code: 'hi', tl: 'hi' },
  { code: 'pa', tl: 'pa' },
  { code: 'mr', tl: 'mr' },
  { code: 'hr', tl: 'hi' }, // Haryanvi base = Hindi, refined by the phrase dictionary.
];

/** Hand-written translations for templates where machine output reads poorly. */
const OVERRIDES = {};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const translateBatch = async (lines, tl) => {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
    encodeURIComponent(tl) +
    '&dt=t&q=' +
    encodeURIComponent(lines.join('\n'));
  const response = await fetch(url, { headers: { 'User-Agent': 'avtar-pg-i18n/1.0' } });
  if (!response.ok) throw new Error(`translate HTTP ${response.status}`);
  const payload = await response.json();
  const translated = (payload?.[0] || []).map((segment) => segment?.[0] || '').join('');
  const parts = translated.split('\n');
  if (parts.length !== lines.length) return null;
  return parts;
};

const main = async () => {
  if (!fs.existsSync(SOURCE)) {
    throw new Error(`Missing ${SOURCE}. Run node scripts/extract-i18n.cjs first.`);
  }
  const raw = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const templates = [...new Set(raw.templates || [])].sort((a, b) => a.localeCompare(b));
  console.log(`Translating ${templates.length} templates into ${LANGS.length} languages…`);

  const result = { en: [], hi: [], pa: [], mr: [], hr: [] };
  for (const pattern of templates) {
    result.en.push({ pattern, localized: pattern });
  }

  for (const { code, tl } of LANGS) {
    const pending = templates.filter((pattern) => OVERRIDES[pattern]?.[code] === undefined);
    const translatedBySource = new Map();
    for (let i = 0; i < pending.length; i += 20) {
      const batch = pending.slice(i, i + 20);
      let translated = null;
      for (let attempt = 0; attempt < 4 && !translated; attempt += 1) {
        try {
          translated = await translateBatch(batch, tl);
        } catch (error) {
          console.warn(`[${code}] retry ${attempt + 1}: ${error.message}`);
          await sleep(700 * (attempt + 1));
        }
      }
      if (!translated) translated = batch;
      batch.forEach((pattern, index) => {
        translatedBySource.set(pattern, translated[index] || pattern);
      });
      await sleep(200);
    }

    for (const pattern of templates) {
      const override = OVERRIDES[pattern]?.[code];
      const localized = override || translatedBySource.get(pattern) || pattern;
      result[code].push({ pattern, localized });
    }
    console.log(`[${code}] done`);
  }

  const header = `import type { AppLanguage } from './translations';

/**
 * Generated English→local template dictionary.
 *
 * Each entry keeps {0}, {1}, … slots so live values are re-inserted in the
 * right place after translation. Do not edit by hand. Re-run:
 *   node scripts/extract-i18n.cjs
 *   node scripts/generate-templates.cjs
 */
export interface TemplateTranslation {
  /** English source with {0}, {1}, … placeholders. */
  pattern: string;
  /** Localized template with the same placeholders. */
  localized: string;
}

export const TEMPLATES: Record<AppLanguage, TemplateTranslation[]> = `;
  fs.writeFileSync(TARGET, header + JSON.stringify(result, null, 2) + ';\n', 'utf8');
  console.log(`Wrote ${TARGET}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
