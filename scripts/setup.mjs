#!/usr/bin/env node
// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Publishes your copy of Meepler to your own Cloudflare account, without questions.
//   node scripts/setup.mjs --cloud --code "mi-codigo" [--name meepler]
// The only manual step it may need is signing in to Cloudflare in the browser.
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const sh = (cmd) => execSync(cmd, { stdio: 'inherit' });
const read = (cmd) => spawnSync(cmd, { shell: true, encoding: 'utf8' });

if (!args.includes('--cloud')) {
  console.log('Usage: node scripts/setup.mjs --cloud --code "<access code>" [--name <name>]');
  process.exit(1);
}
const code = value('--code');
const name = value('--name') ?? 'meepler';
if (!code || !/^[\x20-\x7e]{4,}$/.test(code)) throw new Error('--code is required (ASCII, 4 characters or more).');
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('--name only allows lowercase letters, numbers and hyphens.');

sh('npm install');
if (/not authenticated/i.test(read('npx wrangler whoami').stdout)) sh('npx wrangler login');

let config = readFileSync('wrangler.jsonc', 'utf8')
  .replace(/("name":\s*)"[^"]*"/, `$1"${name}"`);
writeFileSync('wrangler.jsonc', config);

if (/"database_id":\s*"PUT-YOUR-DATABASE-ID"/.test(config)) {
  read(`npx wrangler d1 create ${name}`);
  const list = read('npx wrangler d1 list --json').stdout;
  const id = JSON.parse(list.slice(list.indexOf('['))).find((db) => db.name === name)?.uuid;
  if (!id) throw new Error('Could not create the D1 database.');
  config = config.replace('PUT-YOUR-DATABASE-ID', id).replace(/("database_name":\s*)"[^"]*"/, `$1"${name}"`);
  writeFileSync('wrangler.jsonc', config);
}

sh('npx wrangler d1 migrations apply DB --remote');
sh('npm run build');
sh('npx wrangler deploy');
execSync('npx wrangler secret put ACCESS_CODE', { input: code, stdio: ['pipe', 'inherit', 'inherit'] });
console.log('\nDone. Your app is at the address shown above (…workers.dev).');
console.log('Meepler · Juan Manuel Taboada Álvarez · Zoometrics · MeowMetrics');
