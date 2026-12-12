#!/usr/bin/env node
// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Publica tu copia de Meepler en Cloudflare sin preguntas.
//   node scripts/setup.mjs --cloud --code "mi-codigo" [--name meepler]
// Solo puede requerir iniciar sesión en Cloudflare en el navegador.
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const sh = (cmd) => execSync(cmd, { stdio: 'inherit' });
const read = (cmd) => spawnSync(cmd, { shell: true, encoding: 'utf8' });

if (!args.includes('--cloud')) {
  console.log('Uso: node scripts/setup.mjs --cloud --code "<código>" [--name <nombre>]');
  process.exit(1);
}
const code = value('--code');
const name = value('--name') ?? 'meepler';
if (!code || !/^[\x20-\x7e]{4,}$/.test(code)) throw new Error('--code es obligatorio (ASCII, 4 caracteres o más).');
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('--name solo admite minúsculas, números y guiones.');

sh('npm install');
if (/not authenticated/i.test(read('npx wrangler whoami').stdout)) sh('npx wrangler login');

let config = readFileSync('wrangler.jsonc', 'utf8')
  .replace(/("name":\s*)"[^"]*"/, `$1"${name}"`);
writeFileSync('wrangler.jsonc', config);

if (/"database_id":\s*"PUT-YOUR-DATABASE-ID"/.test(config)) {
  read(`npx wrangler d1 create ${name}`);
  const list = read('npx wrangler d1 list --json').stdout;
  const id = JSON.parse(list.slice(list.indexOf('['))).find((db) => db.name === name)?.uuid;
  if (!id) throw new Error('No se pudo crear la base de datos D1.');
  config = config.replace('PUT-YOUR-DATABASE-ID', id).replace(/("database_name":\s*)"[^"]*"/, `$1"${name}"`);
  writeFileSync('wrangler.jsonc', config);
}

sh('npx wrangler d1 migrations apply DB --remote');
sh('npm run build');
sh('npx wrangler deploy');
execSync('npx wrangler secret put ACCESS_CODE', { input: code, stdio: ['pipe', 'inherit', 'inherit'] });
console.log('\nListo. La dirección de tu app es la que aparece arriba (…workers.dev).');
console.log('Meepler · Juan Manuel Taboada Álvarez · Zoometrics · MeowMetrics');
