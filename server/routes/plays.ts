// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { Hono } from 'hono';
import { getPlays, insertMany, mustAllExist, mustExist, newId, run, update, type Row } from '../db';
import { readBody, type AppEnv } from '../env';
import { bool, day, fail, int, list, nullable, object, str } from '../validate';

const minutes = nullable(int(0, 10000));
const playBody = object({
  gameId: str,
  sessionId: nullable(str),
  playedOn: day,
  setupMin: minutes,
  playMin: minutes,
  teardownMin: minutes,
  personIds: list(str),
  winnerPersonId: nullable(str),
  coopWon: nullable(bool),
  notes: nullable(str),
});

async function savePlay(db: D1Database, id: string | null, input: ReturnType<typeof playBody>) {
  const [current] = id ? await getPlays(db, { id }) : [];
  if (id && !current) fail(404, 'No existe la partida');
  const next = {
    sessionId: null, playedOn: new Date().toISOString().slice(0, 10), setupMin: null, playMin: null,
    teardownMin: null, winnerPersonId: null, coopWon: null, notes: null,
    ...current,
    ...input,
  };
  if (!next.gameId || !next.personIds?.length) fail(400, 'gameId y personIds son obligatorios');
  const personIds = [...new Set(next.personIds)];
  await mustExist(db, 'games', next.gameId);
  await mustAllExist(db, 'people', personIds);
  if (next.sessionId) await mustExist(db, 'sessions', next.sessionId);
  if (next.winnerPersonId && !personIds.includes(next.winnerPersonId)) fail(400, 'El ganador no está entre los jugadores');

  const playId = id ?? newId();
  const row: Row = {
    game_id: next.gameId,
    session_id: next.sessionId,
    played_on: next.playedOn,
    setup_min: next.setupMin,
    play_min: next.playMin,
    teardown_min: next.teardownMin,
    winner_person_id: next.winnerPersonId,
    coop_won: next.coopWon === null ? null : Number(next.coopWon),
    notes: next.notes,
  };
  await run(db, [
    ...(id ? update(db, 'plays', id, row) : insertMany(db, 'plays', [{ id: playId, ...row }])),
    db.prepare('DELETE FROM play_people WHERE play_id = ?').bind(playId),
    ...insertMany(db, 'play_people', personIds.map((person_id) => ({ play_id: playId, person_id }))),
  ]);
  return (await getPlays(db, { id: playId }))[0]!;
}

export const plays = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getPlays(c.env.DB, { gameId: c.req.query('gameId') })))
  .get('/:id', async (c) => {
    const [play] = await getPlays(c.env.DB, { id: c.req.param('id') });
    return play ? c.json(play) : fail(404, 'No existe la partida');
  })
  .post('/', async (c) => c.json(await savePlay(c.env.DB, null, playBody(await readBody(c), 'body')), 201))
  .on(['PUT', 'PATCH'], '/:id', async (c) =>
    c.json(await savePlay(c.env.DB, c.req.param('id')!, playBody(await readBody(c), 'body'))),
  )
  .delete('/:id', async (c) => {
    await mustExist(c.env.DB, 'plays', c.req.param('id'));
    await c.env.DB.prepare('DELETE FROM plays WHERE id = ?').bind(c.req.param('id')).run();
    return c.body(null, 204);
  });
