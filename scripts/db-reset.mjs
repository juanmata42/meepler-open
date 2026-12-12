// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Borra la base D1 LOCAL y vuelve a aplicar las migraciones. Parar antes `npm run dev`.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

rmSync(new URL('../.wrangler/state/v3/d1', import.meta.url), { recursive: true, force: true });
execSync('npx wrangler d1 migrations apply DB --local', {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  stdio: 'inherit',
  env: { ...process.env, CI: 'true' },
});
