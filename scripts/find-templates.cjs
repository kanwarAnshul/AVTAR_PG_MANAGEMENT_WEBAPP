const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (['node_modules', '.git', 'dist', '.expo', 'android', 'ios', 'scripts'].includes(e.name)) continue;
      walk(p);
    } else if (/\.(tsx|ts)$/.test(e.name)) files.push(p);
  }
}
walk('app');
walk('src');
const seen = new Set();
function walkNode(n, inJsx) {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach((x) => walkNode(x, inJsx));
  const nowJsx = inJsx || n.type === 'JSXElement' || n.type === 'JSXFragment';
  if (n.type === 'TemplateLiteral' && n.expressions.length && nowJsx) {
    const text = n.quasis.map((q) => q.value.cooked).join('${…}').replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]/.test(text)) seen.add(text);
  }
  for (const k in n) {
    if (['loc', 'start', 'end', 'extra', 'tokens', 'comments', 'leadingComments', 'trailingComments', 'innerComments'].includes(k)) continue;
    walkNode(n[k], nowJsx);
  }
}
for (const f of files) {
  try {
    const ast = parser.parse(fs.readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx', 'typescript'] });
    walkNode(ast.program, false);
  } catch {}
}
console.log([...seen].sort().join('\n'));
console.log('COUNT', seen.size);
