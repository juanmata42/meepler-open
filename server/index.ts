// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { DEFAULT_WEIGHTS } from '../shared/recommend';
import type { Bootstrap, ExportData, RecommenderWeights } from '../shared/types';
import { all, getDecor, getGames, getGuests, getPeople, getShelves, getTags, getWeights, nowIso } from './db';
import { readBody, type AppEnv } from './env';
import { guestBootstrap, guestEntry, guestMayCall, invites, verifyToken } from './guest';
import { guests, people, placements, tags } from './routes/catalog';
import { games, importGames } from './routes/games';
import { plays } from './routes/plays';
import { proposals } from './routes/proposals';
import { sessions } from './routes/sessions';
import { decor, shelves, walls } from './routes/shelves';
import { fail, int, num } from './validate';

const EXPORT_TABLES = [
  'people', 'games', 'tags', 'game_tags', 'ratings', 'shelves', 'placements', 'decor_zones',
  'sessions', 'session_people', 'swipes', 'plays', 'play_people', 'settings', 'proposals', 'proposal_reviews',
];

const app = new Hono<AppEnv>().basePath('/api');

/** Comparación en tiempo constante. */
async function sameText(a: string, b: string): Promise<boolean> {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]!), 0) === 0;
}

// La casa entra con el código (x-access-code). Un invitado, con su token (x-guest-token) y solo a las
// rutas de GUEST_ROUTES; para conseguir el token, con la invitación (x-guest-invite) en /guest/enter.
app.use('*', async (c, next) => {
  c.set('guest', null);
  const code = c.env.ACCESS_CODE;
  const guestToken = c.req.header('x-guest-token');
  const invite = c.req.header('x-guest-invite');
  const host = code ? await sameText(c.req.header('x-access-code') ?? '', code) : guestToken === undefined && invite === undefined;
  if (!host) {
    if (guestToken !== undefined) {
      const claim = await verifyToken(c.env, guestToken, 'guest');
      if (!claim) fail(401, 'La invitación ha caducado o no es válida');
      if (!guestMayCall(c.req.method, c.req.path)) fail(403, 'Los invitados solo pueden mirar y votar');
      c.set('guest', { personId: claim.pid!, expiresAt: claim.exp });
    } else if (invite === undefined || c.req.method !== 'POST' || c.req.path !== '/api/guest/enter') {
      // Con invitación solo se puede pedir el token; la ruta la comprueba.
      fail(401, 'Código de acceso incorrecto');
    }
  }
  await next();
  c.header('cache-control', 'no-store');
});

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: 'Error interno' }, 500);
});

app.get('/bootstrap', async (c) => {
  const db = c.env.DB;
  const guest = c.get('guest');
  if (guest) return c.json<Bootstrap>(await guestBootstrap(db, guest.personId));
  const [peopleList, guestList, gameList, tagList, shelfList, decorList, settings] = await Promise.all([
    getPeople(db), getGuests(db), getGames(db), getTags(db), getShelves(db), getDecor(db), getWeights(db),
  ]);
  return c.json<Bootstrap>({ people: peopleList, guests: guestList, games: gameList, tags: tagList, shelves: shelfList, decor: decorList, settings });
});

app.get('/settings', async (c) => c.json(await getWeights(c.env.DB)));

app.put('/settings', async (c) => {
  const body = await readBody(c);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) fail(400, 'body: debe ser un objeto');
  const statements = Object.entries(body).map(([key, value]) => {
    if (!Object.hasOwn(DEFAULT_WEIGHTS, key)) fail(400, `Ajuste desconocido: ${key}`);
    const name = key as keyof RecommenderWeights;
    const check =
      name === 'deckSize' ? int(1, 100) : name === 'staleDays' || name === 'swipeHalfLifeDays' ? num(1, 10000) : num(0, 1000);
    return c.env.DB.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    ).bind(name, check(value, name));
  });
  if (statements.length) await c.env.DB.batch(statements);
  return c.json(await getWeights(c.env.DB));
});

app.get('/export', async (c) => {
  const tables: ExportData['tables'] = {};
  for (const table of EXPORT_TABLES) tables[table] = await all(c.env.DB, `SELECT * FROM ${table}`);
  c.header('content-disposition', `attachment; filename="meepler-export-${nowIso().slice(0, 10)}.json"`);
  return c.json<ExportData>({ exportedAt: nowIso(), version: 1, tables });
});

app.route('/games', games);
app.route('/import', importGames);
app.route('/people', people);
app.route('/guests', guests);
app.route('/tags', tags);
app.route('/shelves', shelves);
app.route('/walls', walls);
app.route('/decor', decor);
app.route('/placements', placements);
app.route('/plays', plays);
app.route('/sessions', sessions);
app.route('/proposals', proposals);
app.route('/invites', invites);
app.route('/guest', guestEntry);

app.all('*', () => fail(404, 'Ruta no encontrada'));

export default app;
