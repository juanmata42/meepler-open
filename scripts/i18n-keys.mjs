// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Claves de traducción: todo literal pasado a t(), tn() o emph(), más SERVER_TEMPLATES.
//   node scripts/i18n-keys.mjs            escribe src/i18n/keys.json
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.tsx?$/.test(name) ? [path] : [];
  });

export function collectKeys() {
  const keys = new Set();
  const literals = (node) => {
    if (!node) return;
    if (ts.isStringLiteralLike(node)) keys.add(node.text);
    else if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(literals);
    else if (ts.isParenthesizedExpression(node)) literals(node.expression);
  };
  for (const file of walk(join(root, 'src'))) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const serverKeys = file.endsWith('serverKeys.ts');
    const visit = (node) => {
      if (serverKeys && ts.isArrayLiteralExpression(node)) node.elements.forEach(literals);
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const fn = node.expression.text;
        if (fn === 't' || fn === 'emph') literals(node.arguments[0]);
        if (fn === 'tn') node.arguments.slice(1, 3).forEach(literals);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return [...keys].filter((k) => /\p{L}/u.test(k)).sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const keys = collectKeys();
  writeFileSync(join(root, 'src/i18n/keys.json'), JSON.stringify(keys, null, 1) + '\n');
  console.log(`${keys.length} claves`);
}
