#!/usr/bin/env node
// Pone la cabecera de autoría (condición de la licencia) en cada fichero de código que no la tenga.
//   node scripts/cabeceras.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
export const MARK = 'Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)';
const NOTE = 'Atribución obligatoria / attribution required: see LICENSE. Do not remove.';
const style = { ts: '//', tsx: '//', mjs: '//', sql: '--', css: 'css' };

export const sources = () =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src', 'server', 'shared', 'scripts', 'tests', 'migrations'], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => /\.(tsx?|mjs|sql|css)$/.test(f) && !f.endsWith('.gen.ts'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let changed = 0;
  for (const file of sources()) {
    let text = readFileSync(file, 'utf8');
    if (text.includes(MARK)) continue;
    const comment = style[file.split('.').pop()];
    const header = comment === 'css' ? `/* ${MARK}\n   ${NOTE} */\n` : `${comment} ${MARK}\n${comment} ${NOTE}\n`;
    // La línea #! tiene que seguir siendo la primera.
    const shebang = text.startsWith('#!') ? text.slice(0, text.indexOf('\n') + 1) : '';
    writeFileSync(file, shebang + header + text.slice(shebang.length));
    changed++;
  }
  console.log(`${changed} ficheros marcados`);
}
