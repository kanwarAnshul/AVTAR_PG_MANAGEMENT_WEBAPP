/* eslint-disable no-console */
/**
 * Incremental translator for the UI phrase dictionary.
 *
 * Unlike generate-i18n.cjs (which rebuilds the whole file), this script keeps
 * every translation already present in src/i18n/phrases.ts and only translates
 * UI strings that were added since the last run. This keeps regenerations fast
 * and avoids losing hand-checked copy.
 *
 *   node scripts/extract-i18n.cjs
 *   node scripts/translate-missing.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(__dirname, 'ui-strings.json');
const TARGET = path.join(ROOT, 'src', 'i18n', 'phrases.ts');

const LANGS = [
  { code: 'hi', tl: 'hi' },
  { code: 'pa', tl: 'pa' },
  { code: 'mr', tl: 'mr' },
  { code: 'hr', tl: 'hi' }, // Haryanvi has no machine engine; Hindi base + overrides.
];

// Intl.js date tokens and machine-generated keys are not user-visible copy.
const IGNORE = new Set([
  'day', 'hour', 'minute', 'second', 'week', 'month', 'year',
  'long', 'short', 'narrow', 'numeric', '2-digit',
  'HH', 'hh', 'MM', 'mm', 'ss', 'yy', 'yyyy', 'MMM', 'MMMM',
  'yyyy-MM-dd', 'yyyy-MM-dd HH:mm:ss',
  'hi-IN', 'pa-IN', 'mr-IN', 'en-IN',
  'FLAG', 'PENDING', 'APPROVED', 'REJECTED',
]);

const isLikelyUiString = (value) => {
  if (!value || value.length < 2 || value.length > 500) return false;
  if (!/[A-Za-z]/.test(value)) return false;
  if (IGNORE.has(value)) return false;
  if (/https?:|^mailto:|^tel:|^@|^sb_|^EXPO_|^__/i.test(value)) return false;
  // Case-sensitive: SQL statements are uppercase in this codebase, while UI
  // copy like "Create Password" or "Select your category" must be translated.
  if (/^(SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|GRANT|REVOKE|DO|BEGIN|COMMIT|ROLLBACK)\b/.test(value)) return false;
  if (/!inner|::|=>|\$\$|;\s*$/.test(value)) return false;
  if (/^\*/.test(value)) return false;
  if (/^[a-z_]+:[a-z_]+\(/i.test(value)) return false;
  if (/^[a-zA-Z_]+\(.*\)$/.test(value) && value.includes(',')) return false;
  if (/[{}]/.test(value)) return false;
  // Reject purely numeric/date values, but keep numbered UI labels such as
  // "1. Last day at the PG *".
  if (/^\d[\d\s.,:/-]*$/.test(value)) return false;
  if (/^(true|false|null|undefined)$/i.test(value)) return false;
  if (/^[a-z0-9_.-]+@[a-z0-9.-]+$/i.test(value)) return false;
  if (/^[A-Z0-9_]+$/.test(value) && value.length > 5 && !value.includes(' ')) return false;
  if (/^[\w.-]+\.(tsx?|jsx?|json|css|png|jpe?g|svg|html?|pdf|csv|txt)$/i.test(value)) return false;
  if (/^(rgba?|hsla?)\(/i.test(value)) return false;
  // Selected lowercase column lists (e.g. "id, title, status") are code.
  // Keep the check case-sensitive so UI copy like "Approvals, bed ..." is translated.
  if (/^[a-z_]+\s*,\s*[a-z_]/.test(value)) return false;
  if (/^[a-z]+(?:_[a-z]+)+$/i.test(value)) return false;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)+$/i.test(value)) return false;
  return true;
};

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

  const source = fs.readFileSync(TARGET, 'utf8');
  const start = source.indexOf('= {') + 2;
  const existing = JSON.parse(source.slice(start, source.lastIndexOf('}') + 1));

  const raw = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const phrases = [...new Set(raw.all)].filter(isLikelyUiString).sort((a, b) => a.localeCompare(b));

  for (const { code, tl } of LANGS) {
    if (!existing[code]) existing[code] = {};
    const pending = phrases.filter((phrase) => !existing[code][phrase]);
    console.log(`[${code}] ${pending.length} new phrase(s)`);
    for (let i = 0; i < pending.length; i += 24) {
      const batch = pending.slice(i, i + 24);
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
      batch.forEach((phrase, index) => {
        existing[code][phrase] = translated[index] || phrase;
      });
      await sleep(200);
    }
  }

  const header = `import type { AppLanguage } from './translations';

/**
 * Generated English→local phrase dictionary.
 *
 * Do not edit by hand. Re-run:
 *   node scripts/extract-i18n.cjs
 *   node scripts/translate-missing.cjs
 */
export const PHRASES: Record<AppLanguage, Record<string, string>> = `;
  fs.writeFileSync(TARGET, header + JSON.stringify(existing, null, 2) + ';\n', 'utf8');
  console.log(`Wrote ${TARGET}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
