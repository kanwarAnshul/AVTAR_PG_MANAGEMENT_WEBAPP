const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const files = [];
const EXCLUDED = new Set([
  path.join('src', 'i18n', 'phrases.ts'),
  path.join('src', 'i18n', 'templates.ts'),
  path.join('src', 'i18n', 'translations.ts'),
  path.join('src', 'i18n', 'translate.ts'),
]);
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (['node_modules', '.git', 'dist', '.expo', 'android', 'ios'].includes(e.name)) continue;
      walk(p);
    } else if (/\.(tsx|ts)$/.test(e.name) && !EXCLUDED.has(p)) files.push(p);
  }
}
walk('app');
walk('src');
const jsxText = new Set();
const strings = new Set();
const props = new Set();
const templates = new Set();
function clean(v) {
  if (typeof v !== 'string') return null;
  v = v.replace(/\s+/g, ' ').trim();
  if (!v || v.length < 2) return null;
  if (!/[A-Za-z]/.test(v)) return null;
  if (/https?:|^\/|^\.\.?\/|^@|^sb_|^EXPO_/i.test(v)) return null;
  // SQL keywords are matched case-sensitively so UI copy such as
  // "Create Password" or "Select your category" is not mistaken for SQL.
  if (/^(SELECT|CREATE|INSERT|UPDATE|ALTER|DROP|REVOKE|GRANT|DO)\s/.test(v)) return null;
  if (/^(BEGIN|END;|DO \$\$)/.test(v)) return null;
  if (/^[#][0-9a-f]{3,8}$/i.test(v)) return null;
  if (/[\\/](?:src|app|components|node_modules|[a-z0-9_-]+\.(?:tsx?|jsx?|json|css|png|jpg|jpeg|svg|html?))[\w./-]*$/i.test(v)) return null;
  if (/^[a-z0-9_-]+\.(tsx?|jsx?|json|css|png|jpe?g|svg|html?|pdf|csv|txt)$/i.test(v)) return null;
  if (/^(rgba?|hsla?)\(/i.test(v) || /^\d+(px|%|deg|ms|s)$/i.test(v)) return null;
  if (/^(row|column|row-reverse|column-reverse|center|flex-start|flex-end|space-between|space-around|space-evenly|baseline|stretch|absolute|relative|static|transparent|bold|normal|italic|uppercase|lowercase|capitalize|wrap|nowrap|hidden|visible|solid|dashed|dotted|contain|cover|auto|none|pointer|default|handled|always|never|interactive|padding-box|border-box|100%|50%|0)$/i.test(v)) return null;
  if (/^[a-z-]+:$/i.test(v)) return null;
  if (/^\d/.test(v) && !/[A-Za-z]{3}/.test(v)) return null;
  if (/^[.·•\-–—:,;!?]+/.test(v) && !/^[.·•\-–—:,;!?]+\s*[A-Z]/.test(v)) return null;
  return v;
}
function add(v, kind) {
  const c = clean(v);
  if (c) (kind === 'jsx' ? jsxText : kind === 'prop' ? props : strings).add(c);
}
// Template literals keep dynamic slots as {0}, {1}, … so the runtime can match
// the rendered string and re-insert the live values.
function addTemplate(node) {
  const parts = [];
  node.quasis.forEach((q, index) => {
    parts.push(q.value.cooked || '');
    if (index < node.expressions.length) parts.push(`{${index}}`);
  });
  const raw = parts.join('').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length < 2) return;
  if (!/[A-Za-z]/.test(raw)) return;
  if (/https?:|^\/|^\.\.?\/|^@|^sb_|^EXPO_|!inner|::|=>/i.test(raw)) return;
  if (/^(SELECT|CREATE|INSERT|UPDATE|ALTER|DROP|REVOKE|GRANT|DO)\s/.test(raw)) return;
  if (/^(BEGIN|END;|DO \$\$)/.test(raw)) return;
  if (/^[a-z0-9_-]+\.(tsx?|jsx?|json|css|png|jpe?g|svg|html?|pdf|csv|txt)$/i.test(raw)) return;
  if (/^tel:|^mailto:/i.test(raw)) return;
  // Storage paths, filenames, MIME fragments and ordinal suffixes are not UI.
  if (/\.(jpg|jpeg|png|svg|pdf|csv|txt|json)\b/i.test(raw)) return;
  if (/charset=|storage\/|\/photo|\/aadhaar|\/avatar|\/complaint|\/reset-password/i.test(raw)) return;
  if (/^\{0\}(st|nd|rd|th)$/i.test(raw)) return;
  if (/^\{0\}[_/]/.test(raw) || /^\{0\}receipts$/i.test(raw)) return;
  // Code identifiers, invoice keys and URLs have no spaces and contain separators.
  if (!/\s/.test(raw) && /[:_=/]|-/.test(raw.replace(/\{\d+\}/g, ''))) return;
  // A template that is only placeholders/punctuation has no copy to translate.
  if (!/[A-Za-z]{2}/.test(raw.replace(/\{\d+\}/g, ''))) return;
  templates.add(raw);
}
function walkNode(n, parent) {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) {
    n.forEach((x) => walkNode(x, parent));
    return;
  }
  if (n.type === 'ImportDeclaration') return;
  if (n.type === 'JSXText') add(n.value, 'jsx');
  if (n.type === 'StringLiteral' && !(parent && ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(parent.type))) add(n.value, 'string');
  if (n.type === 'TemplateLiteral') {
    if (n.expressions.length === 0) {
      add(n.quasis.map((q) => q.value.cooked).join(''), 'string');
    } else {
      addTemplate(n);
      n.expressions.forEach((e) => walkNode(e, n));
    }
  }
  if (
    n.type === 'JSXAttribute' &&
    n.value &&
    n.value.type === 'StringLiteral' &&
    ['title', 'subtitle', 'label', 'placeholder', 'description', 'hint', 'message', 'text', 'header', 'buttonText', 'confirmText', 'cancelText', 'emptyTitle', 'emptyDescription', 'actionLabel', 'accessibilityLabel'].includes(n.name.name)
  ) {
    add(n.value.value, 'prop');
  }
  if (
    n.type === 'ObjectProperty' &&
    n.key &&
    (n.key.name || n.key.value) &&
    ['label', 'title', 'subtitle', 'placeholder', 'description', 'hint', 'message', 'text', 'name', 'header', 'buttonText', 'confirmText', 'cancelText', 'emptyTitle', 'emptyDescription', 'actionLabel', 'status', 'reason', 'summary', 'body', 'action', 'category'].includes(n.key.name || n.key.value)
  ) {
    if (n.value && n.value.type === 'StringLiteral') add(n.value.value, 'prop');
  }
  if (
    n.type === 'CallExpression' &&
    n.callee &&
    n.callee.type === 'MemberExpression' &&
    n.callee.object &&
    n.callee.object.name === 'Alert' &&
    n.callee.property &&
    n.callee.property.name === 'alert'
  ) {
    const args = n.arguments || [];
    for (const a of args.slice(0, 2)) {
      if (a.type === 'StringLiteral') add(a.value, 'prop');
      if (a.type === 'TemplateLiteral' && a.expressions.length === 0) add(a.quasis.map((q) => q.value.cooked).join(''), 'prop');
    }
  }
  for (const k in n) {
    if (['loc', 'start', 'end', 'extra', 'tokens', 'comments', 'leadingComments', 'trailingComments', 'innerComments'].includes(k)) continue;
    walkNode(n[k], n);
  }
}
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  let ast;
  try {
    ast = parser.parse(s, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  } catch (e) {
    console.error('parse fail', f, e.message);
    continue;
  }
  walkNode(ast.program);
}
const all = new Set([...jsxText, ...strings, ...props]);
const arr = [...all].sort((a, b) => a.localeCompare(b));
fs.writeFileSync(require('path').join(__dirname, 'ui-strings.json'), JSON.stringify({ jsxText: [...jsxText].sort(), strings: [...strings].sort(), props: [...props].sort(), all: arr, templates: [...templates].sort() }, null, 1));
console.log('jsx', jsxText.size, 'strings', strings.size, 'props', props.size, 'templates', templates.size, 'all', all.size);
console.log(arr.slice(0, 120).join('\n'));
