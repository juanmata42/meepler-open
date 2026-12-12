// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Jugar": sugerencias "por lo que me apetece" y "Decidid juntos" (crear mazo, unirse desde otro móvil
// con polling y deslizar).
import { Hono } from 'hono';
import { isDeckExhausted, isMatch } from '../../shared/match';
import { recommend } from '../../shared/recommend';
import type { DeckCard, OpenSessionResponse, SessionFilters, SuggestResponse } from '../../shared/types';
import {
  all, getGames, getPeople, getSession, getTags, getWeights, insertMany, mustAllExist, mustExist, newId, nowIso, run,
  toSwipe,
} from '../db';
import { readBody, type AppEnv } from '../env';
import { bool, fail, int, list, num, object, str } from '../validate';

/** Una sesión sin actividad durante este tiempo deja de ofrecerse para unirse. */
const OPEN_TTL_MS = 12 * 60 * 60 * 1000;
/** Como mucho, sugerencias que se devuelven en "por lo que me apetece" (se enseñan de 3 en 3). */
const SUGGEST_MAX = 30;
const MAX_PEOPLE = 4;

const filtersBody = object({
  players: int(1, 100),
  maxTotalMin: int(1, 10000),
  cooperative: bool,
  minComplexity: num(1, 5),
  maxComplexity: num(1, 5),
  tagIds: list(str),
  excludeGameIds: list(str),
});

function participantsOf(ids: string[] | undefined): string[] {
  const unique = [...new Set(ids ?? [])];
  if (unique.length < 1 || unique.length > MAX_PEOPLE) fail(400, `participantIds: de 1 a ${MAX_PEOPLE} personas`);
  return unique;
}

/** Mazo ordenado para esas personas y filtros, con su historial de swipes y los pesos guardados. */
async function buildDeck(db: D1Database, participantIds: string[], filters: SessionFilters, deckSize?: number): Promise<DeckCard[]> {
  await mustAllExist(db, 'people', participantIds);
  const [people, games, tags, swipes, weights] = await Promise.all([
    getPeople(db), getGames(db), getTags(db), all(db, 'SELECT * FROM swipes'), getWeights(db),
  ]);
  return recommend({
    games,
    tags,
    participants: people.filter((p) => participantIds.includes(p.id)),
    filters,
    swipes: swipes.map(toSwipe),
    weights: deckSize ? { ...weights, deckSize } : weights,
    now: new Date(),
  });
}

/** Cartas cuyo juego sigue existiendo (uno borrado no se puede deslizar). */
async function existingGames(db: D1Database, ids: string[]): Promise<string[]> {
  const rows = await all<{ id: string }>(db, 'SELECT id FROM games WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
  return rows.map((r) => r.id);
}

export const sessions = new Hono<AppEnv>()
  .post('/', async (c) => {
    const db = c.env.DB;
    const body = object({ participantIds: list(str), filters: filtersBody }, ['participantIds'])(await readBody(c), 'body');
    const participantIds = participantsOf(body.participantIds);
    const filters = body.filters ?? {};
    const deck = await buildDeck(db, participantIds, filters);
    if (!deck.length) fail(422, 'Ningún juego cumple los filtros');

    const id = newId();
    const now = nowIso();
    await run(db, [
      // Solo hay una sesión abierta a la vez en casa.
      db.prepare("UPDATE sessions SET status = 'cancelled', updated_at = ? WHERE status = 'open'").bind(now),
      ...insertMany(db, 'sessions', [
        { id, filters: JSON.stringify(filters), deck: JSON.stringify(deck), created_at: now, updated_at: now },
      ]),
      ...insertMany(db, 'session_people', participantIds.map((person_id) => ({ session_id: id, person_id }))),
    ]);
    return c.json(await getSession(db, id), 201);
  })
  // "Por lo que me apetece": solo calcula, no guarda nada.
  .post('/suggest', async (c) => {
    const body = object({ participantIds: list(str), filters: filtersBody }, ['participantIds'])(await readBody(c), 'body');
    const cards = await buildDeck(c.env.DB, participantsOf(body.participantIds), body.filters ?? {}, SUGGEST_MAX);
    return c.json<SuggestResponse>({ cards });
  })
  // "Por lo que me apetece": guarda lo elegido como sesión cerrada y el "sí" de quien eligió.
  .post('/picks', async (c) => {
    const db = c.env.DB;
    const body = object(
      { participantIds: list(str), filters: filtersBody, personId: str, shownGameIds: list(str), chosenGameId: str },
      ['participantIds', 'personId', 'chosenGameId'],
    )(await readBody(c), 'body');
    const participantIds = participantsOf(body.participantIds);
    const personId = body.personId!;
    const chosen = body.chosenGameId!;
    if (!participantIds.includes(personId)) fail(400, 'personId: debe ser uno de los participantes');
    const shown = [...new Set([...(body.shownGameIds ?? []), chosen])];
    await mustAllExist(db, 'games', shown);
    const filters = body.filters ?? {};

    // Se guardan las cartas enseñadas con sus razones (las de ahora; sin ellas, vacías).
    const scored = new Map((await buildDeck(db, participantIds, { ...filters, excludeGameIds: undefined }, 1000)).map((d) => [d.gameId, d]));
    const deck = shown.map((gameId) => scored.get(gameId) ?? { gameId, score: 0, reasons: [] });

    const id = newId();
    const now = nowIso();
    await run(db, [
      ...insertMany(db, 'sessions', [
        {
          id, status: 'matched', filters: JSON.stringify(filters), deck: JSON.stringify(deck), chosen_game_id: chosen,
          created_at: now, updated_at: now,
        },
      ]),
      ...insertMany(db, 'session_people', participantIds.map((person_id) => ({ session_id: id, person_id }))),
      db.prepare('INSERT INTO swipes (session_id, person_id, game_id, liked, created_at) VALUES (?, ?, ?, 1, ?)').bind(id, personId, chosen, now),
    ]);
    return c.json(await getSession(db, id), 201);
  })
  // Antes que /:id para que "open" no se lea como un id.
  .get('/open', async (c) => {
    const row = await c.env.DB.prepare(
      "SELECT id FROM sessions WHERE status = 'open' AND updated_at >= ? ORDER BY created_at DESC LIMIT 1",
    )
      .bind(new Date(Date.now() - OPEN_TTL_MS).toISOString())
      .first<{ id: string }>();
    return c.json<OpenSessionResponse>({ session: row ? await getSession(c.env.DB, row.id) : null });
  })
  .get('/:id', async (c) => c.json(await getSession(c.env.DB, c.req.param('id'))))
  .patch('/:id', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    await mustExist(db, 'sessions', id);
    const body = object({ status: str, chosenGameId: str })(await readBody(c), 'body');
    let status: 'matched' | 'cancelled';
    if (body.chosenGameId) {
      await mustAllExist(db, 'games', [body.chosenGameId]);
      status = 'matched';
    } else if (body.status === 'cancelled') {
      status = 'cancelled';
    } else {
      fail(400, "Envía chosenGameId o status: 'cancelled'");
    }
    await db.prepare('UPDATE sessions SET status = ?, chosen_game_id = ?, updated_at = ? WHERE id = ?')
      .bind(status, body.chosenGameId ?? null, nowIso(), id)
      .run();
    return c.json(await getSession(db, id));
  })
  // Unirse desde otro móvil a una sesión abierta en la que no se estaba.
  .post('/:id/join', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = object({ personId: str }, ['personId'])(await readBody(c), 'body');
    const session = await getSession(db, id);
    if (session.participantIds.includes(body.personId!)) return c.json(session);
    if (session.status !== 'open') fail(409, 'La sesión ya está cerrada');
    if (session.participantIds.length >= MAX_PEOPLE) fail(409, `Ya sois ${MAX_PEOPLE}: no cabe nadie más`);
    await mustAllExist(db, 'people', [body.personId!]);
    // Hay una persona más en la mesa: se vuelve a barajar para todos (que no salgan juegos de 2
    // si ahora sois 3). Si con uno más no encaja nada, se queda el mazo que había.
    const participantIds = [...session.participantIds, body.personId!];
    const filters = { ...session.filters, players: (session.filters.players ?? session.participantIds.length) + 1 };
    const deck = await buildDeck(db, participantIds, filters);
    const now = nowIso();
    await run(db, [
      db.prepare('INSERT OR IGNORE INTO session_people (session_id, person_id) VALUES (?, ?)').bind(id, body.personId),
      deck.length
        ? db.prepare('UPDATE sessions SET filters = ?, deck = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(filters), JSON.stringify(deck), now, id)
        : db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').bind(now, id),
    ]);
    return c.json(await getSession(db, id));
  })
  .post('/:id/swipes', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = object({ personId: str, gameId: str, liked: bool }, ['personId', 'gameId', 'liked'])(await readBody(c), 'body');
    const gameId = body.gameId!;
    const session = await getSession(db, id);
    const deckIds = session.deck.map((card) => card.gameId);
    if (session.status !== 'open') fail(409, 'La sesión ya está cerrada');
    if (!session.participantIds.includes(body.personId!)) fail(400, 'Esa persona no participa en la sesión');
    if (!deckIds.includes(gameId)) fail(400, 'Ese juego no está en el mazo');
    await mustAllExist(db, 'games', [gameId]);

    const now = nowIso();
    await run(db, [
      db.prepare(
        `INSERT INTO swipes (session_id, person_id, game_id, liked, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (session_id, person_id, game_id) DO UPDATE SET liked = excluded.liked, created_at = excluded.created_at`,
      ).bind(id, body.personId, gameId, Number(body.liked), now),
      db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').bind(now, id),
    ]);

    // Se relee después de guardar: si los dos móviles deslizan a la vez, el segundo ve ambos votos.
    const after = await getSession(db, id);
    let next: 'matched' | 'exhausted';
    if (isMatch(after.participantIds, after.swipes, gameId)) next = 'matched';
    else if (isDeckExhausted(after.participantIds, await existingGames(db, deckIds), after.swipes)) next = 'exhausted';
    else return c.json(after);
    // status = 'open': el primer match gana.
    await db.prepare("UPDATE sessions SET status = ?, chosen_game_id = ?, updated_at = ? WHERE id = ? AND status = 'open'")
      .bind(next, next === 'matched' ? gameId : null, now, id)
      .run();
    return c.json(await getSession(db, id));
  });
