// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { Hono } from 'hono';
import type { GameShape, ImportGamesResponse, ItemKind, PlayedStatus, PriceType, TagKind } from '../../shared/types';
import { all, getGames, insertMany, mustAllExist, mustExist, newId, nowIso, run, update, type Row } from '../db';
import { readBody, type AppEnv } from '../env';
import { bool, fail, int, list, nullable, num, object, oneOf, str, type Check } from '../validate';

const flag: Check<number> = (v, at) => Number(bool(v, at));
const text = nullable(str);

/** Campo de la API -> [columna, validador]. */
const FIELDS: Record<string, [string, Check<unknown>]> = {
  name: ['name', str],
  bggId: ['bgg_id', nullable(int(1))],
  year: ['year', nullable(int(-5000, 3000))],
  imageUrl: ['image_url', text],
  minPlayers: ['min_players', nullable(int(1, 100))],
  maxPlayers: ['max_players', nullable(int(1, 100))],
  bestPlayers: ['best_players', nullable(int(1, 100))],
  minAge: ['min_age', nullable(int(0, 99))],
  complexity: ['complexity', nullable(num(1, 5))],
  setupMin: ['setup_min', nullable(int(0, 10000))],
  playMin: ['play_min', nullable(int(0, 10000))],
  teardownMin: ['teardown_min', nullable(int(0, 10000))],
  cooperative: ['cooperative', flag],
  boxWCm: ['box_w_cm', nullable(num(0.1, 500))],
  boxHCm: ['box_h_cm', nullable(num(0.1, 500))],
  boxDCm: ['box_d_cm', nullable(num(0.1, 500))],
  colorPrimary: ['color_primary', text],
  colorSecondary: ['color_secondary', text],
  description: ['description', text],
  notes: ['notes', text],
  archived: ['archived', flag],
  shape: ['shape', oneOf<GameShape>('box', 'chest', 'tower', 'bag', 'loose')],
  homemade: ['homemade', flag],
  contents: ['contents', text],
  isExpansion: ['is_expansion', flag],
  baseGameId: ['base_game_id', text],
  family: ['family', text],
  kind: ['kind', oneOf<ItemKind>('game', 'book')],
  playedStatus: ['played_status', nullable(oneOf<PlayedStatus>('never', 'long_ago', 'last_year'))],
  priceEur: ['price_eur', nullable(num(0, 1_000_000))],
  priceType: ['price_type', nullable(oneOf<PriceType>('current', 'launch', 'estimated'))],
};

const shape: Record<string, Check<unknown>> = Object.fromEntries(Object.entries(FIELDS).map(([key, [, check]]) => [key, check]));
const gameBody = object(shape);
const toColumns = (input: Record<string, unknown>): Row =>
  Object.fromEntries(Object.entries(FIELDS).flatMap(([key, [column]]) => (key in input ? [[column, input[key]]] : [])));

/** baseGameId implica expansión; dejar de ser expansión suelta el juego base. */
function linkExpansion(row: Row) {
  if (row.base_game_id != null) {
    if (row.is_expansion === 0) fail(400, 'isExpansion: un juego con baseGameId es una expansión');
    row.is_expansion = 1;
  } else if (row.is_expansion === 0) row.base_game_id = null;
}

/** Un solo nivel: el juego base existe, es otro y no es una expansión. */
function checkBase(row: Row, base: Row | null | undefined) {
  if (row.base_game_id == null) return;
  if (row.base_game_id === row.id) fail(400, `${row.name}: no puede ser expansión de sí mismo`);
  if (!base) fail(400, `baseGameId: no existe: games/${row.base_game_id}`);
  if (base.is_expansion) fail(400, `${row.name}: «${base.name}» es una expansión, no puede ser juego base`);
}

async function checkExpansion(db: D1Database, row: Row) {
  if (row.base_game_id != null) {
    checkBase(row, await db.prepare('SELECT * FROM games WHERE id = ?').bind(row.base_game_id).first<Row>());
  }
  if (row.is_expansion) {
    const child = await db.prepare('SELECT 1 AS x FROM games WHERE base_game_id = ?').bind(row.id).first();
    if (child) fail(409, `${row.name}: tiene expansiones, no puede ser una expansión`);
  }
}

function checkPlayers(row: Row) {
  if (row.min_players != null && row.max_players != null && (row.min_players as number) > (row.max_players as number)) {
    fail(400, `${row.name}: minPlayers no puede ser mayor que maxPlayers`);
  }
}

async function checkBggId(db: D1Database, bggId: unknown, gameId?: string) {
  if (bggId == null) return;
  const other = await db.prepare('SELECT id, name FROM games WHERE bgg_id = ?').bind(bggId).first<{ id: string; name: string }>();
  if (other && other.id !== gameId) fail(409, `Ese bggId ya es de «${other.name}»`);
}

export const games = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getGames(c.env.DB)))
  .get('/:id', async (c) => {
    const [game] = await getGames(c.env.DB, c.req.param('id'));
    return game ? c.json(game) : fail(404, 'No existe el juego');
  })
  .post('/', async (c) => {
    const input = gameBody(await readBody(c), 'body');
    if (!input.name) fail(400, 'name: obligatorio');
    // Solo las columnas enviadas, para que apliquen los valores por defecto.
    const row = { id: newId(), ...toColumns(input) };
    linkExpansion(row);
    checkPlayers(row);
    await checkExpansion(c.env.DB, row);
    await checkBggId(c.env.DB, input.bggId);
    await run(c.env.DB, insertMany(c.env.DB, 'games', [row]));
    return c.json((await getGames(c.env.DB, row.id))[0]!, 201);
  })
  .on(['PUT', 'PATCH'], '/:id', async (c) => {
    const id = c.req.param('id')!;
    const current = await mustExist(c.env.DB, 'games', id);
    const input = gameBody(await readBody(c), 'body');
    const row = toColumns(input);
    linkExpansion(row);
    checkPlayers({ ...current, ...row });
    if ('is_expansion' in row || 'base_game_id' in row) await checkExpansion(c.env.DB, { ...current, ...row });
    await checkBggId(c.env.DB, input.bggId, id);
    await run(c.env.DB, update(c.env.DB, 'games', id, { ...row, updated_at: nowIso() }));
    return c.json((await getGames(c.env.DB, id))[0]!);
  })
  // Borrar arrastra las partidas: con historial hay que pedirlo con ?force=true (o archivar).
  .delete('/:id', async (c) => {
    const id = c.req.param('id');
    await mustExist(c.env.DB, 'games', id);
    if (c.req.query('force') !== 'true') {
      const play = await c.env.DB.prepare('SELECT 1 AS x FROM plays WHERE game_id = ?').bind(id).first();
      if (play) fail(409, 'El juego tiene partidas: archívalo o borra con ?force=true');
    }
    await c.env.DB.prepare('DELETE FROM games WHERE id = ?').bind(id).run();
    return c.body(null, 204);
  })
  .put('/:id/tags', async (c) => {
    const id = c.req.param('id');
    await mustExist(c.env.DB, 'games', id);
    const { tagIds } = object({ tagIds: list(str) }, ['tagIds'])(await readBody(c), 'body');
    await mustAllExist(c.env.DB, 'tags', tagIds!);
    await run(c.env.DB, [
      c.env.DB.prepare('DELETE FROM game_tags WHERE game_id = ?').bind(id),
      ...insertMany(c.env.DB, 'game_tags', [...new Set(tagIds)].map((tag_id) => ({ game_id: id, tag_id }))),
    ]);
    return c.json((await getGames(c.env.DB, id))[0]!);
  })
  // rating null borra la valoración.
  .put('/:id/rating', async (c) => {
    const id = c.req.param('id');
    await mustExist(c.env.DB, 'games', id);
    const body = object({ personId: str, rating: nullable(int(1, 10)) }, ['personId', 'rating'])(await readBody(c), 'body');
    await mustAllExist(c.env.DB, 'people', [body.personId!]);
    if (body.rating === null) {
      await c.env.DB.prepare('DELETE FROM ratings WHERE game_id = ? AND person_id = ?').bind(id, body.personId).run();
    } else {
      await c.env.DB.prepare(
        `INSERT INTO ratings (game_id, person_id, rating, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (game_id, person_id) DO UPDATE SET rating = excluded.rating, updated_at = excluded.updated_at`,
      )
        .bind(id, body.personId, body.rating, nowIso())
        .run();
    }
    return c.json((await getGames(c.env.DB, id))[0]!);
  });

const importTag = object(
  { kind: oneOf<TagKind>('genre', 'theme', 'mechanic', 'mood', 'custom'), name: str, personName: str },
  ['kind', 'name'],
);
const importRating = object({ personName: str, rating: int(1, 10) }, ['personName', 'rating']);
const importGame = object({ tags: list(importTag), ratings: list(importRating), expansionOf: str });
const importBody = object(
  {
    // Los campos del juego y, aparte, sus etiquetas y valoraciones.
    games: list((v, at) => {
      const fields = object(shape, ['name'])(v, at);
      return { fields, ...importGame(v, at) };
    }),
  },
  ['games'],
);

/**
 * Carga en bloque e idempotente. Un juego se reconoce por bggId o, si no, por nombre
 * (sin distinguir mayúsculas). Solo cambia los campos enviados. Todo o nada.
 */
export const importGames = new Hono<AppEnv>().post('/games', async (c) => {
  const db = c.env.DB;
  const items = importBody(await readBody(c), 'body').games!;
  const key = (s: unknown) => String(s).trim().toLocaleLowerCase('es');

  const existing = await all(db, 'SELECT * FROM games');
  const people = new Map((await all(db, 'SELECT id, name FROM people WHERE guest = 0')).map((p) => [key(p.name), p.id as string]));
  const tagKey = (kind: unknown, name: unknown, personId: unknown) => JSON.stringify([kind, key(name), personId ?? null]);
  const tagIds = new Map((await all(db, 'SELECT * FROM tags')).map((t) => [tagKey(t.kind, t.name, t.person_id), t.id as string]));
  const personId = (name: string) => people.get(key(name)) ?? fail(400, `No existe la persona «${name}»`);

  const now = nowIso();
  const defaults: Row = Object.fromEntries(Object.values(FIELDS).map(([column]) => [column, null]));
  Object.assign(defaults, { cooperative: 0, archived: 0, shape: 'box', homemade: 0, is_expansion: 0, kind: 'game', id: null, created_at: now, updated_at: now });
  const columns = Object.keys(defaults);

  const touched = new Map<string, Row>();
  const createdIds = new Set<string>();
  const newTags: Row[] = [];
  const gameTags: Row[] = [];
  const ratings = new Map<string, Row>();
  const gameIds: string[] = [];
  // Id de la expansión -> nombre del juego base: se resuelve con todo el lote ya leído.
  const expansions = new Map<string, string>();

  for (const { fields, tags = [], ratings: given = [], expansionOf } of items) {
    const row = toColumns(fields);
    if (expansionOf !== undefined) {
      if (row.base_game_id !== undefined) fail(400, `${row.name}: envía expansionOf o baseGameId, no los dos`);
      if (row.is_expansion === 0) fail(400, `${row.name}: con expansionOf no puede ser isExpansion false`);
      row.is_expansion = 1;
    }
    linkExpansion(row);
    let match =
      (row.bgg_id != null ? existing.find((g) => g.bgg_id === row.bgg_id) : undefined) ??
      existing.find((g) => key(g.name) === key(row.name) && (row.bgg_id == null || g.bgg_id == null));
    if (!match) {
      match = { ...defaults, id: newId() };
      existing.push(match);
      createdIds.add(match.id as string);
    }
    // No pisar un bggId ya conocido con null.
    if (row.bgg_id == null) delete row.bgg_id;
    Object.assign(match, row, { updated_at: now });
    checkPlayers(match);
    const id = match.id as string;
    touched.set(id, match);
    gameIds.push(id);
    if (expansionOf !== undefined) expansions.set(id, expansionOf);
    else if ('base_game_id' in row) expansions.delete(id);

    for (const tag of tags) {
      const owner = tag.personName ? personId(tag.personName) : null;
      const k = tagKey(tag.kind, tag.name, owner);
      let tagId = tagIds.get(k);
      if (!tagId) {
        tagId = newId();
        tagIds.set(k, tagId);
        newTags.push({ id: tagId, kind: tag.kind, name: tag.name, person_id: owner });
      }
      gameTags.push({ game_id: id, tag_id: tagId });
    }
    for (const { personName, rating } of given) {
      const person_id = personId(personName!);
      ratings.set(JSON.stringify([id, person_id]), { game_id: id, person_id, rating, updated_at: now });
    }
  }

  for (const [id, name] of expansions) {
    const named = existing.filter((g) => g.id !== id && key(g.name) === key(name));
    const base = named.find((g) => !g.is_expansion) ?? named[0];
    if (!base) fail(400, `${touched.get(id)!.name}: no existe el juego base «${name}»`);
    touched.get(id)!.base_game_id = base.id;
  }
  const byId = new Map(existing.map((g) => [g.id, g]));
  for (const game of existing) checkBase(game, byId.get(game.base_game_id));

  const set = columns.filter((col) => col !== 'id' && col !== 'created_at').map((col) => `${col} = excluded.${col}`);
  await run(db, [
    ...insertMany(
      db,
      'games',
      [...touched.values()].map((r) => Object.fromEntries(columns.map((col) => [col, r[col]]))),
      `ON CONFLICT (id) DO UPDATE SET ${set.join(', ')}`,
    ),
    ...insertMany(db, 'tags', newTags),
    ...insertMany(db, 'game_tags', gameTags, 'ON CONFLICT DO NOTHING'),
    ...insertMany(
      db,
      'ratings',
      [...ratings.values()],
      'ON CONFLICT (game_id, person_id) DO UPDATE SET rating = excluded.rating, updated_at = excluded.updated_at',
    ),
  ]);

  return c.json<ImportGamesResponse>({ created: createdIds.size, updated: touched.size - createdIds.size, gameIds });
});
