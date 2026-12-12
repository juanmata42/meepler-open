// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { DEFAULT_WEIGHTS } from '../shared/recommend';
import { KALLAX, normalizeFront } from '../shared/arrange';
import type { DecorZone, Game, Person, Placement, Play, RecommenderWeights, Session, Shelf, Swipe, Tag } from '../shared/types';
import { fail } from './validate';

export type Row = Record<string, unknown>;

export const newId = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();

export async function all<T = Row>(db: D1Database, sql: string, ...params: unknown[]): Promise<T[]> {
  return (await db.prepare(sql).bind(...params).all<T>()).results;
}

// 'people' son quienes usan la app; 'players', también los invitados (para las partidas).
const source = (table: string) => (table === 'people' ? 'people WHERE guest = 0' : table === 'players' ? 'people WHERE true' : `${table} WHERE true`);

export async function mustExist(db: D1Database, table: 'games' | 'people' | 'tags' | 'shelves' | 'decor_zones' | 'plays' | 'sessions', id: string) {
  const row = await db.prepare(`SELECT * FROM ${source(table)} AND id = ?`).bind(id).first<Row>();
  if (!row) fail(404, `No existe: ${table}/${id}`);
  return row;
}

/** Falla si algún id no está en la tabla. */
export async function mustAllExist(db: D1Database, table: 'games' | 'people' | 'players' | 'tags', ids: string[]) {
  const missing = await all<{ value: string }>(
    db,
    `SELECT value FROM json_each(?) WHERE value NOT IN (SELECT id FROM ${source(table)})`,
    JSON.stringify(ids),
  );
  if (missing.length) fail(400, `No existe: ${table === 'players' ? 'people' : table}/${missing[0]!.value}`);
}

/**
 * INSERT de muchas filas con una sola consulta (D1 limita las consultas por petición).
 * Todas las filas deben tener las columnas de la primera.
 */
export function insertMany(db: D1Database, table: string, rows: Row[], conflict = ''): D1PreparedStatement[] {
  if (!rows.length) return [];
  const columns = Object.keys(rows[0]!);
  const select = columns.map((c) => `value ->> '${c}'`).join(', ');
  return [
    db
      .prepare(`INSERT INTO ${table} (${columns.join(', ')}) SELECT ${select} FROM json_each(?) WHERE true ${conflict}`)
      .bind(JSON.stringify(rows)),
  ];
}

export function update(db: D1Database, table: string, id: string, row: Row): D1PreparedStatement[] {
  const columns = Object.keys(row);
  if (!columns.length) return [];
  return [
    db
      .prepare(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
      .bind(...Object.values(row), id),
  ];
}

export const run = async (db: D1Database, statements: D1PreparedStatement[]) => {
  if (statements.length) await db.batch(statements);
};

const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const fromRow = (row: Row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v]));

export const toPerson = (r: Row): Person => ({ id: r.id as string, name: r.name as string, color: r.color as string });
export const toTag = (r: Row) => fromRow(r) as unknown as Tag;
export const toPlacement = (r: Row) => fromRow(r) as unknown as Placement;
export const toShelf = (r: Row): Shelf => {
  const kallax = r.kind === 'kallax';
  return {
    id: r.id as string,
    name: r.name as string,
    kind: r.kind as Shelf['kind'],
    room: r.room as string | null,
    wall: (r.wall as string | undefined) || 'Pared 1',
    cols: r.cols as number,
    rows: r.rows as number,
    x: r.pos_x as number,
    y: r.pos_y as number,
    colWidthsCm: kallax ? Array<number>(r.cols as number).fill(KALLAX.cellCm) : JSON.parse(r.col_widths as string),
    rowHeightsCm: kallax ? Array<number>(r.rows as number).fill(KALLAX.cellCm) : JSON.parse(r.row_heights as string),
    depthCm: kallax ? KALLAX.depthCm : (r.depth_cm as number),
    blocked: (JSON.parse(r.blocked as string) as Shelf['blocked']).map(normalizeFront),
  };
};
export const toDecorZone = (r: Row): DecorZone => ({
  ...(fromRow(r) as unknown as DecorZone),
  // Una base sin la migración 0007 no trae la columna.
  inFront: r.in_front === 1,
  items: JSON.parse(r.items as string),
});
export const toSwipe = (r: Row): Swipe => ({
  personId: r.person_id as string,
  gameId: r.game_id as string,
  liked: r.liked === 1,
  createdAt: r.created_at as string,
});

export const getPeople = async (db: D1Database) =>
  (await all(db, 'SELECT * FROM people WHERE guest = 0 ORDER BY created_at, rowid')).map(toPerson);
export const getGuests = async (db: D1Database) =>
  (await all(db, 'SELECT * FROM people WHERE guest = 1 ORDER BY name COLLATE NOCASE')).map(toPerson);
export const getTags = async (db: D1Database) => (await all(db, 'SELECT * FROM tags ORDER BY kind, name COLLATE NOCASE')).map(toTag);
export const getShelves = async (db: D1Database) =>
  (await all(db, 'SELECT * FROM shelves ORDER BY room, wall, pos_x, pos_y, name')).map(toShelf);
export const getDecor = async (db: D1Database) =>
  (await all(db, 'SELECT * FROM decor_zones ORDER BY shelf_id, row, col, side')).map(toDecorZone);

/** Juegos con etiquetas, valoraciones, ubicación y resumen de partidas. Con `id`, solo ese. */
export async function getGames(db: D1Database, id?: string): Promise<Game[]> {
  const query = (sql: string, column: string, tail = '') => {
    const statement = db.prepare(`${sql} ${id ? `WHERE ${column} = ?` : ''} ${tail}`);
    return id ? statement.bind(id) : statement;
  };
  const [games, tags, ratings, placements, plays] = await db.batch<Row>([
    query('SELECT * FROM games', 'id', 'ORDER BY name COLLATE NOCASE'),
    query('SELECT * FROM game_tags', 'game_id'),
    query('SELECT * FROM ratings', 'game_id'),
    query('SELECT * FROM placements', 'game_id'),
    query('SELECT game_id, COUNT(*) AS n, MAX(played_on) AS last FROM plays', 'game_id', 'GROUP BY game_id'),
  ]);
  const byId = new Map<unknown, Game>(
    games!.results.map((r) => [
      r.id,
      {
        ...(fromRow(r) as unknown as Game),
        cooperative: r.cooperative === 1,
        archived: r.archived === 1,
        homemade: r.homemade === 1,
        isExpansion: r.is_expansion === 1,
        // Una base sin la migración 0005 no trae la columna.
        playedStatus: (r.played_status as Game['playedStatus'] | undefined) ?? null,
        // Sin la migración 0008, todo son juegos.
        kind: (r.kind as Game['kind'] | undefined) ?? 'game',
        // Sin la migración 0009, sin precio.
        priceEur: (r.price_eur as number | null | undefined) ?? null,
        priceType: (r.price_type as Game['priceType'] | undefined) ?? null,
        tagIds: [],
        ratings: [],
        placement: null,
        lastPlayedOn: null,
        playCount: 0,
      },
    ]),
  );
  for (const r of tags!.results) byId.get(r.game_id)?.tagIds.push(r.tag_id as string);
  for (const r of ratings!.results) byId.get(r.game_id)?.ratings.push({ personId: r.person_id as string, rating: r.rating as number });
  for (const r of placements!.results) {
    const game = byId.get(r.game_id);
    if (game) game.placement = toPlacement(r);
  }
  for (const r of plays!.results) {
    const game = byId.get(r.game_id);
    if (game) {
      game.playCount = r.n as number;
      game.lastPlayedOn = r.last as string;
    }
  }
  return [...byId.values()];
}

export async function getPlays(db: D1Database, filter: { id?: string; gameId?: string } = {}): Promise<Play[]> {
  const rows = await all(
    db,
    `SELECT p.*,
            (SELECT json_group_array(person_id) FROM play_people WHERE play_id = p.id) AS person_ids,
            (SELECT json_group_object(person_id, score) FROM play_people WHERE play_id = p.id AND score IS NOT NULL) AS scores
       FROM plays p
      WHERE (?1 IS NULL OR p.id = ?1) AND (?2 IS NULL OR p.game_id = ?2)
      ORDER BY p.played_on DESC, p.created_at DESC`,
    filter.id ?? null,
    filter.gameId ?? null,
  );
  return rows.map(({ created_at: _, person_ids, scores, coop_won, ...r }) => ({
    ...(fromRow(r) as unknown as Play),
    personIds: JSON.parse(person_ids as string),
    scores: JSON.parse(scores as string),
    coopWon: coop_won === null ? null : coop_won === 1,
  }));
}

export async function getSession(db: D1Database, id: string): Promise<Session> {
  const row = await mustExist(db, 'sessions', id);
  const people = await all<{ person_id: string }>(db, 'SELECT person_id FROM session_people WHERE session_id = ? ORDER BY rowid', id);
  const swipes = await all(db, 'SELECT * FROM swipes WHERE session_id = ? ORDER BY created_at', id);
  return {
    id,
    status: row.status as Session['status'],
    participantIds: people.map((p) => p.person_id),
    filters: JSON.parse(row.filters as string),
    deck: JSON.parse(row.deck as string),
    swipes: swipes.map(toSwipe),
    chosenGameId: row.chosen_game_id as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export async function getWeights(db: D1Database): Promise<RecommenderWeights> {
  const weights = { ...DEFAULT_WEIGHTS };
  for (const { key, value } of await all<{ key: string; value: number }>(db, 'SELECT key, value FROM settings')) {
    if (key in weights) weights[key as keyof RecommenderWeights] = value;
  }
  return weights;
}
