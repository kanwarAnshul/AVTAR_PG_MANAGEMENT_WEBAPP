/* eslint-disable no-console */
/**
 * Codemod: swap react-native <Text> imports for the auto-translating AppText.
 * Run once after pulling the i18n layer:
 *   node scripts/codemod-apptext.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGET = path.join(ROOT, 'src', 'components', 'ui', 'AppText.tsx');
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist', '.expo', 'android', 'ios', 'scripts'].includes(entry.name)) continue;
      walk(full);
    } else if (entry.name.endsWith('.tsx') && full !== TARGET) {
      files.push(full);
    }
  }
}

walk(path.join(ROOT, 'app'));
walk(path.join(ROOT, 'src'));

let changed = 0;
for (const file of files) {
  let source = fs.readFileSync(file, 'utf8');
  if (source.includes("from './AppText'") || source.includes("ui/AppText")) continue;
  if (source.includes('AppText')) continue;

  const importRe = /import\s*\{([\s\S]*?)\}\s*from\s*['"]react-native['"];?/;
  const match = source.match(importRe);
  if (!match) continue;

  const specifiers = match[1]
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const textIndex = specifiers.findIndex((specifier) => /^Text\s*$/.test(specifier));
  if (textIndex < 0) continue;

  specifiers.splice(textIndex, 1);
  const nextImport = `import { ${specifiers.join(', ')} } from 'react-native';`;
  const relative = path.relative(path.dirname(file), TARGET).replace(/\\/g, '/');
  const appTextImport = `import Text from '${relative.startsWith('.') ? relative : './' + relative}';`;
  source = source.replace(importRe, `${nextImport}\n${appTextImport}`);
  fs.writeFileSync(file, source, 'utf8');
  changed += 1;
}

console.log(`Updated ${changed} files to use AppText.`);
