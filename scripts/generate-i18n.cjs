/* eslint-disable no-console */
/**
 * Build-time translator for the UI phrase dictionary.
 *
 * Usage:
 *   node scripts/extract-i18n.cjs   # refresh scripts/ui-strings.json from app/ + src/
 *   node scripts/generate-i18n.cjs  # translate missing phrases into src/i18n/phrases.ts
 *
 * Translation is done once at build time through Google's public translate
 * endpoint. The app itself never calls the network for translations.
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
  { code: 'hr', tl: 'hi' }, // Haryanvi has no machine engine; Hindi base + manual overrides.
];

/** Short, high-traffic UI strings where contextless machine translation is poor. */
const OVERRIDES = {
  Active: { hi: 'सक्रिय', pa: 'ਸਰਗਰਮ', hr: 'चालू', mr: 'सक्रिय' },
  Inactive: { hi: 'निष्क्रिय', pa: 'ਨਿਸ਼ਕ੍ਰਿਯ', hr: 'बंद', mr: 'निष्क्रिय' },
  Present: { hi: 'उपस्थित', pa: 'ਹਾਜ਼ਰ', hr: 'हाजिर', mr: 'उपस्थित' },
  Absent: { hi: 'अनुपस्थित', pa: 'ਗੈਰਹਾਜ਼ਰ', hr: 'गैरहाजिर', mr: 'अनुपस्थित' },
  'Not Present': { hi: 'उपस्थित नहीं', pa: 'ਹਾਜ਼ਰ ਨਹੀਂ', hr: 'हाजिर कोनी', mr: 'उपस्थित नाही' },
  'Not Marked': { hi: 'चिह्नित नहीं', pa: 'ਨਿਸ਼ਾਨ ਨਹੀਂ', hr: 'निशान कोनी', mr: 'नोंद नाही' },
  Pending: { hi: 'लंबित', pa: 'ਬਾਕੀ', hr: 'बाकी', mr: 'प्रलंबित' },
  Approved: { hi: 'स्वीकृत', pa: 'ਮਨਜ਼ੂਰ', hr: 'मंजूर', mr: 'मंजूर' },
  Rejected: { hi: 'अस्वीकृत', pa: 'ਰੱਦ', hr: 'नामंजूर', mr: 'नाकारले' },
  Resolved: { hi: 'हल हो गया', pa: 'ਹੱਲ ਹੋ ਗਿਆ', hr: 'हल होग्या', mr: 'निकाली' },
  Open: { hi: 'खुला', pa: 'ਖੁੱਲ੍ਹਾ', hr: 'खुल्ला', mr: 'उघडे' },
  Closed: { hi: 'बंद', pa: 'ਬੰਦ', hr: 'बंद', mr: 'बंद' },
  Paid: { hi: 'भुगतान हुआ', pa: 'ਭੁਗਤਾਨ ਹੋਇਆ', hr: 'भुगतान होग्या', mr: 'भरले' },
  Unpaid: { hi: 'अभुगतान', pa: 'ਅਣਭੁਗਤਾਨ', hr: 'भुगतान कोनी', mr: 'न भरलेले' },
  Overdue: { hi: 'अतिदेय', pa: 'ਬਕਾਇਆ', hr: 'बकाया', mr: 'थकीत' },
  Partial: { hi: 'आंशिक', pa: 'ਅੰਸ਼ਿਕ', hr: 'अधूरा', mr: 'अर्धवट' },
  Available: { hi: 'उपलब्ध', pa: 'ਉਪਲਬਧ', hr: 'उपलब्ध', mr: 'उपलब्ध' },
  Occupied: { hi: 'भरा हुआ', pa: 'ਭਰਿਆ', hr: 'भर्या', mr: 'भरलेले' },
  Maintenance: { hi: 'रखरखाव', pa: 'ਰੱਖ-ਰਖਾਅ', hr: 'रखरखाव', mr: 'देखभाल' },
  Vacant: { hi: 'खाली', pa: 'ਖਾਲੀ', hr: 'खाली', mr: 'रिकामे' },
  Student: { hi: 'छात्र', pa: 'ਵਿਦਿਆਰਥੀ', hr: 'छात्र', mr: 'विद्यार्थी' },
  Employee: { hi: 'कर्मचारी', pa: 'ਕਰਮਚਾਰੀ', hr: 'कर्मचारी', mr: 'कर्मचारी' },
  Owner: { hi: 'मालिक', pa: 'ਮਾਲਕ', hr: 'मालिक', mr: 'मालक' },
  Warden: { hi: 'वार्डन', pa: 'ਵਾਰਡਨ', hr: 'वार्डन', mr: 'वॉर्डन' },
  Tenant: { hi: 'किरायेदार', pa: 'ਕਿਰਾਏਦਾਰ', hr: 'किरायेदार', mr: 'भाडेकरू' },
  Tenants: { hi: 'किरायेदार', pa: 'ਕਿਰਾਏਦਾਰ', hr: 'किरायेदार', mr: 'भाडेकरू' },
  'Room': { hi: 'कमरा', pa: 'ਕਮਰਾ', hr: 'कमरा', mr: 'खोली' },
  'Bed': { hi: 'बेड', pa: 'ਬੈੱਡ', hr: 'बेड', mr: 'बेड' },
  'Rent': { hi: 'किराया', pa: 'ਕਿਰਾਇਆ', hr: 'किराया', mr: 'भाडे' },
  'Dues': { hi: 'बकाया', pa: 'ਬਕਾਇਆ', hr: 'बकाया', mr: 'थकबाकी' },
  'Due': { hi: 'देय', pa: 'ਦੇਣਯੋਗ', hr: 'देय', mr: 'देय' },
  'Fine': { hi: 'जुर्माना', pa: 'ਜੁਰਮਾਨਾ', hr: 'जुर्माना', mr: 'दंड' },
  'Deposit': { hi: 'जमा राशि', pa: 'ਜਮ੍ਹਾਂ ਰਕਮ', hr: 'जमा रकम', mr: 'ठेव' },
  'Save': { hi: 'सेव करें', pa: 'ਸੇਵ ਕਰੋ', hr: 'सेव करो', mr: 'जतन करा' },
  'Cancel': { hi: 'रद्द करें', pa: 'ਰੱਦ ਕਰੋ', hr: 'रद्द करो', mr: 'रद्द करा' },
  'Close': { hi: 'बंद करें', pa: 'ਬੰਦ ਕਰੋ', hr: 'बंद करो', mr: 'बंद करा' },
  'Search': { hi: 'खोजें', pa: 'ਖੋਜੋ', hr: 'खोजो', mr: 'शोधा' },
  'Send': { hi: 'भेजें', pa: 'ਭੇਜੋ', hr: 'भेजो', mr: 'पाठवा' },
  'Approve': { hi: 'स्वीकृत करें', pa: 'ਮਨਜ਼ੂਰ ਕਰੋ', hr: 'मंजूर करो', mr: 'मंजूर करा' },
  'Reject': { hi: 'अस्वीकार करें', pa: 'ਰੱਦ ਕਰੋ', hr: 'ना मानो', mr: 'नाकारा' },
  'Edit': { hi: 'संपादित करें', pa: 'ਸੋਧੋ', hr: 'बदलो', mr: 'संपादित करा' },
  'Delete': { hi: 'हटाएं', pa: 'ਮਿਟਾਓ', hr: 'हटाओ', mr: 'हटवा' },
  'Logout': { hi: 'लॉग आउट', pa: 'ਲੌਗ ਆਉਟ', hr: 'लॉग आउट', mr: 'लॉग आउट' },
  'Home': { hi: 'होम', pa: 'ਹੋਮ', hr: 'होम', mr: 'होम' },
  'Profile': { hi: 'प्रोफ़ाइल', pa: 'ਪ੍ਰੋਫਾਈਲ', hr: 'प्रोफाइल', mr: 'प्रोफाइल' },
  'Settings': { hi: 'सेटिंग्स', pa: 'ਸੈਟਿੰਗਾਂ', hr: 'सेटिंग्स', mr: 'सेटिंग्ज' },
  'Notifications': { hi: 'सूचनाएं', pa: 'ਸੂਚਨਾਵਾਂ', hr: 'सूचना', mr: 'सूचना' },
  'Refresh': { hi: 'रिफ्रेश', pa: 'ਰਿਫ੍ਰੈਸ਼', hr: 'रिफ्रेश', mr: 'रिफ्रेश' },
  'Menu': { hi: 'मेनू', pa: 'ਮੇਨੂ', hr: 'मेन्यू', mr: 'मेनू' },
  'Back': { hi: 'वापस', pa: 'ਵਾਪਸ', hr: 'वापस', mr: 'मागे' },
  'Loading...': { hi: 'लोड हो रहा है...', pa: 'ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ...', hr: 'लोड हो रया सै...', mr: 'लोड होत आहे...' },
  'English': { hi: 'अंग्रेज़ी', pa: 'ਅੰਗਰੇਜ਼ੀ', hr: 'अंग्रेजी', mr: 'इंग्रजी' },
  'Hindi': { hi: 'हिंदी', pa: 'ਹਿੰਦੀ', hr: 'हिंदी', mr: 'हिंदी' },
  'Punjabi': { hi: 'पंजाबी', pa: 'ਪੰਜਾਬੀ', hr: 'पंजाबी', mr: 'पंजाबी' },
  'Haryanvi': { hi: 'हरियाणवी', pa: 'ਹਰਿਆਣਵੀ', hr: 'हरियाणवी', mr: 'हरियाणवी' },
  'Marathi': { hi: 'मराठी', pa: 'ਮਰਾਠੀ', hr: 'मराठी', mr: 'मराठी' },
  'App Language': { hi: 'ऐप भाषा', pa: 'ਐਪ ਭਾਸ਼ਾ', hr: 'ऐप की भाषा', mr: 'अॅप भाषा' },
  'Select language': { hi: 'भाषा चुनें', pa: 'ਭਾਸ਼ਾ ਚੁਣੋ', hr: 'भाषा चुणो', mr: 'भाषा निवडा' },
};

const isLikelyUiString = (value) => {
  if (!value || value.length < 2 || value.length > 500) return false;
  if (!/[A-Za-z]/.test(value)) return false;
  if (/https?:|^mailto:|^tel:|^@|^sb_|^EXPO_|^__/i.test(value)) return false;
  if (/^(select|from|where|insert|update|delete|create|alter|drop|grant|revoke|do|begin|commit|rollback)\b/i.test(value)) return false;
  if (/!inner|::|=>|\$\$|;\s*$/.test(value)) return false;
  if (/^\*/.test(value)) return false;
  if (/^[a-z_]+:[a-z_]+\(/i.test(value)) return false;
  if (/^[a-zA-Z_]+\(.*\)$/.test(value) && value.includes(',')) return false;
  if (/[{}]/.test(value)) return false;
  if (/^\d/.test(value)) return false;
  if (/^(true|false|null|undefined)$/i.test(value)) return false;
  if (/^[a-z0-9_.-]+@[a-z0-9.-]+$/i.test(value)) return false;
  if (/^[A-Z0-9_]+$/.test(value) && value.length > 5 && !value.includes(' ')) return false;
  if (/^[\w.-]+\.(tsx?|jsx?|json|css|png|jpe?g|svg|html?|pdf|csv|txt)$/i.test(value)) return false;
  if (/^(rgba?|hsla?)\(/i.test(value)) return false;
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

const translateOne = async (text, tl) => {
  const parts = await translateBatch([text], tl);
  return parts?.[0] ?? text;
};

const main = async () => {
  if (!fs.existsSync(SOURCE)) {
    throw new Error(`Missing ${SOURCE}. Run node scripts/extract-i18n.cjs first.`);
  }
  const raw = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const phrases = [...new Set(raw.all)].filter(isLikelyUiString).sort((a, b) => a.localeCompare(b));
  console.log(`Translating ${phrases.length} UI phrases into ${LANGS.length} languages…`);

  const result = {
    en: {},
    hi: {},
    pa: {},
    hr: {},
    mr: {},
  };

  // Apply hand-written overrides first so those values are never machine-mangled.
  for (const [english, values] of Object.entries(OVERRIDES)) {
    for (const { code } of LANGS) {
      if (values[code]) result[code][english] = values[code];
    }
  }

  for (const { code, tl } of LANGS) {
    const pending = phrases.filter((phrase) => !result[code][phrase]);
    let done = 0;
    for (let i = 0; i < pending.length; i += 24) {
      const batch = pending.slice(i, i + 24);
      let translated = null;
      for (let attempt = 0; attempt < 4 && !translated; attempt += 1) {
        try {
          translated = await translateBatch(batch, tl);
        } catch (error) {
          console.warn(`[${code}] batch retry ${attempt + 1}: ${error.message}`);
          await sleep(800 * (attempt + 1));
        }
      }
      if (!translated) {
        translated = [];
        for (const phrase of batch) {
          try {
            translated.push(await translateOne(phrase, tl));
          } catch {
            translated.push(phrase);
          }
          await sleep(120);
        }
      }
      batch.forEach((phrase, index) => {
        const value = translated[index] || phrase;
        // Keep leading emoji/whitespace exactly like the source where possible.
        result[code][phrase] = value;
      });
      done += batch.length;
      if (done % 240 === 0 || done === pending.length) {
        console.log(`[${code}] ${done}/${pending.length}`);
      }
      await sleep(250);
    }
  }

  const header = `import type { AppLanguage } from './translations';

/**
 * Generated English→local phrase dictionary.
 *
 * Do not edit by hand. Re-run:
 *   node scripts/extract-i18n.cjs
 *   node scripts/generate-i18n.cjs
 */
export const PHRASES: Record<AppLanguage, Record<string, string>> = `;
  fs.writeFileSync(TARGET, header + JSON.stringify(result, null, 2) + ';\n', 'utf8');
  console.log(`Wrote ${TARGET}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
