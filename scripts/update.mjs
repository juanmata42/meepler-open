#!/usr/bin/env node
// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
//
// Brings your copy up to date without losing your own changes or your data.
//   node scripts/update.mjs            local database
//   node scripts/update.mjs --cloud    also back up, migrate and deploy your Cloudflare copy
//   --no-test                          skip the tests
// Stop the app before running it. See UPDATE.md.
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const UPSTREAM = 'https://github.com/juanmata42/meepler-open.git';
const cloud = process.argv.includes('--cloud');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const stop = (message) => {
  console.error(`\n${message}`);
  process.exit(2);
};

if (!existsSync('.git')) stop('This copy has no git history (downloaded as ZIP). Follow "Copies without git" in UPDATE.md.');
if (git('diff', '--name-only', '--diff-filter=U')) stop('There are unresolved conflicts from a previous update. Resolve and commit them first.');

// 1. Backup of the data.
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backup = `local/backups/${stamp}`;
mkdirSync(backup, { recursive: true });
if (existsSync('.wrangler/state')) cpSync('.wrangler/state', `${backup}/state`, { recursive: true });
if (cloud) run(`npx wrangler d1 export DB --remote --output "${backup}/cloud.sql"`);
console.log(`Backup in ${backup}`);

// 2. The person's own changes are committed, so that nothing can be overwritten.
const identity = git('config', '--default', '', 'user.email') ? [] : ['-c', 'user.name=Me', '-c', 'user.email=me@localhost'];
if (git('status', '--porcelain')) {
  git('add', '-A');
  git(...identity, 'commit', '-q', '--no-verify', '-m', 'My own changes');
}
const before = git('rev-parse', 'HEAD');

// 3. Merge the new version.
if (!git('remote').split('\n').includes('meepler')) git('remote', 'add', 'meepler', UPSTREAM);
git('fetch', '-q', 'meepler', 'main');
if (git('rev-list', '--count', 'HEAD..meepler/main') === '0') {
  console.log('You already have the latest version.');
  process.exit(0);
}
console.log(`\nWhat is new:\n${git('log', '--format=- %s', 'HEAD..meepler/main')}\n`);
try {
  git(...identity, 'merge', '-q', '--no-edit', 'meepler/main');
} catch {
  stop(
    `Your changes and the new ones touch the same lines:\n${git('diff', '--name-only', '--diff-filter=U')}\n\n` +
      `Resolve them keeping the person's customisations AND the new features (see UPDATE.md), commit, and run this again.\n` +
      `To go back instead: git merge --abort`,
  );
}

// 4. Install, check and apply database changes.
run('npm install');
if (!process.argv.includes('--no-test')) run('npm test');
run('npm run db:migrate:local');
run('npm run build');
if (cloud) {
  run('npm run db:migrate:remote');
  run('npx wrangler deploy');
}
console.log(`\nUpdated. Previous version: ${before.slice(0, 7)}. Data backup: ${backup}. Start the app again.`);
