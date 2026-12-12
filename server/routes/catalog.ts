// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Personas, invitados, etiquetas y ubicaciones.
import { Hono } from 'hono';
import type { Orientation, TagKind } from '../../shared/types';
import {
  all, getGuests, getPeople, getShelves, getTags, insertMany, mustAllExist, mustExist, newId, run, toPerson, toPlacement, toTag,
  update, type Row,
} from '../db';
import { readBody, type AppEnv } from '../env';
import { fail, int, list, nullable, object, oneOf, str } from '../validate';
import { blocksGames } from './shelves';

const MAX_PEOPLE = 4;

const personBody = object({ name: str, color: str });

export const people = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getPeople(c.env.DB)))
  .get('/:id', async (c) => c.json(toPerson(await mustExist(c.env.DB, 'people', c.req.param('id')))))
  .post('/', async (c) => {
    const { name, color } = personBody(await readBody(c), 'body');
    if (!name || !color) fail(400, 'name y color son obligatorios');
    if ((await getPeople(c.env.DB)).length >= MAX_PEOPLE) fail(409, `Máximo ${MAX_PEOPLE} personas`);
    const row = { id: newId(), name, color };
    await run(c.env.DB, insertMany(c.env.DB, 'people', [row]));
    return c.json(row, 201);
  })
  .on(['PUT', 'PATCH'], '/:id', async (c) => {
    const id = c.req.param('id')!;
    await mustExist(c.env.DB, 'people', id);
    await run(c.env.DB, update(c.env.DB, 'people', id, personBody(await readBody(c), 'body')));
    return c.json(toPerson(await mustExist(c.env.DB, 'people', id)));
  })
  .delete('/:id', async (c) => {
    const id = c.req.param('id');
    await mustExist(c.env.DB, 'people', id);
    const history = await c.env.DB.prepare(
      'SELECT 1 AS x FROM play_people WHERE person_id = ?1 UNION SELECT 1 FROM session_people WHERE person_id = ?1',
    )
      .bind(id)
      .first();
    if (history && c.req.query('force') !== 'true') fail(409, 'Tiene historial: borra con ?force=true');
    await c.env.DB.prepare('DELETE FROM people WHERE id = ?').bind(id).run();
    return c.body(null, 204);
  });

// Colores de los invitados, por turnos.
const GUEST_COLORS = ['#8d99ae', '#e9a23b', '#2a9d8f', '#c06c84', '#6c757d', '#7f5539', '#577590', '#90be6d'];

async function mustBeGuest(db: D1Database, id: string) {
  const row = await db.prepare('SELECT * FROM people WHERE id = ? AND guest = 1').bind(id).first<Row>();
  return row ?? fail(404, `No existe: guests/${id}`);
}

/** El invitado con ese nombre (sin distinguir mayúsculas) o uno nuevo. created: si se ha creado ahora. */
export async function guestNamed(db: D1Database, name: string, color?: string) {
  const same = await db.prepare('SELECT * FROM people WHERE guest = 1 AND name = ? COLLATE NOCASE').bind(name).first<Row>();
  if (same) return { person: toPerson(same), created: false };
  const count = (await getGuests(db)).length;
  const row = { id: newId(), name, color: color ?? GUEST_COLORS[count % GUEST_COLORS.length]!, guest: 1 };
  await run(db, insertMany(db, 'people', [row]));
  return { person: toPerson(row), created: true };
}

/** Invitados: juegan y salen en las estadísticas, pero no usan la app. */
export const guests = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getGuests(c.env.DB)))
  // Si ya hay uno con ese nombre, se reutiliza.
  .post('/', async (c) => {
    const { name, color } = personBody(await readBody(c), 'body');
    if (!name) fail(400, 'name: obligatorio');
    const { person, created } = await guestNamed(c.env.DB, name, color);
    return c.json(person, created ? 201 : 200);
  })
  .on(['PUT', 'PATCH'], '/:id', async (c) => {
    const id = c.req.param('id')!;
    await mustBeGuest(c.env.DB, id);
    await run(c.env.DB, update(c.env.DB, 'people', id, personBody(await readBody(c), 'body')));
    return c.json(toPerson(await mustBeGuest(c.env.DB, id)));
  })
  // Con partidas apuntadas hay que pedirlo con ?force=true: desaparece de ellas.
  .delete('/:id', async (c) => {
    const id = c.req.param('id');
    await mustBeGuest(c.env.DB, id);
    const history = await c.env.DB.prepare('SELECT 1 AS x FROM play_people WHERE person_id = ?').bind(id).first();
    if (history && c.req.query('force') !== 'true') fail(409, 'Tiene historial: borra con ?force=true');
    await c.env.DB.prepare('DELETE FROM people WHERE id = ?').bind(id).run();
    return c.body(null, 204);
  });

const tagBody = object({
  kind: oneOf<TagKind>('genre', 'theme', 'mechanic', 'mood', 'custom'),
  name: str,
  personId: nullable(str),
});

async function saveTag(db: D1Database, id: string | null, input: ReturnType<typeof tagBody>) {
  const current = id ? toTag(await mustExist(db, 'tags', id)) : null;
  const kind = input.kind ?? current?.kind;
  const name = input.name ?? current?.name;
  const personId = input.personId !== undefined ? input.personId : (current?.personId ?? null);
  if (!kind || !name) fail(400, 'kind y name son obligatorios');
  if (personId) await mustAllExist(db, 'people', [personId]);
  const clash = await db
    .prepare("SELECT id FROM tags WHERE kind = ? AND name = ? COLLATE NOCASE AND ifnull(person_id, '') = ?")
    .bind(kind, name, personId ?? '')
    .first<{ id: string }>();
  if (clash && clash.id !== id) fail(409, 'Ya existe esa etiqueta');
  const row = { kind, name, person_id: personId };
  const tagId = id ?? newId();
  await run(db, id ? update(db, 'tags', id, row) : insertMany(db, 'tags', [{ id: tagId, ...row }]));
  return { id: tagId, kind, name, personId };
}

export const tags = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getTags(c.env.DB)))
  .get('/:id', async (c) => c.json(toTag(await mustExist(c.env.DB, 'tags', c.req.param('id')))))
  .post('/', async (c) => c.json(await saveTag(c.env.DB, null, tagBody(await readBody(c), 'body')), 201))
  .on(['PUT', 'PATCH'], '/:id', async (c) =>
    c.json(await saveTag(c.env.DB, c.req.param('id')!, tagBody(await readBody(c), 'body'))),
  )
  .delete('/:id', async (c) => {
    await mustExist(c.env.DB, 'tags', c.req.param('id'));
    await c.env.DB.prepare('DELETE FROM tags WHERE id = ?').bind(c.req.param('id')).run();
    return c.body(null, 204);
  });

const placementBody = object(
  {
    gameId: str,
    shelfId: nullable(str),
    col: int(0),
    row: int(0),
    position: int(0),
    orientation: oneOf<Orientation>('upright', 'stacked'),
  },
  ['gameId', 'shelfId'],
);

export const placements = new Hono<AppEnv>()
  .get('/', async (c) => c.json((await all(c.env.DB, 'SELECT * FROM placements')).map(toPlacement)))
  // Cambia solo los juegos enviados. Todo o nada.
  .put('/', async (c) => {
    const db = c.env.DB;
    const body = object({ placements: list(placementBody) }, ['placements'])(await readBody(c), 'body');
    const items = body.placements!;
    const gameIds = items.map((p) => p.gameId!);
    if (new Set(gameIds).size !== gameIds.length) fail(400, 'Hay juegos repetidos');
    await mustAllExist(db, 'games', gameIds);
    const shelves = new Map((await getShelves(db)).map((k) => [k.id, k]));
    const rows: Row[] = [];
    for (const p of items) {
      if (p.shelfId === null) continue;
      const shelf = shelves.get(p.shelfId!) ?? fail(400, `No existe: shelves/${p.shelfId}`);
      const { col, row, position = 0, orientation } = p;
      if (col === undefined || row === undefined || !orientation) fail(400, 'col, row y orientation son obligatorios');
      if (col >= shelf.cols || row >= shelf.rows) fail(400, `Hueco fuera de «${shelf.name}»`);
      if (blocksGames(shelf.blocked, col, row)) fail(400, `Ese hueco de «${shelf.name}» (${col}, ${row}) no admite juegos`);
      rows.push({ game_id: p.gameId, shelf_id: shelf.id, col, row, position, orientation });
    }
    await run(db, [
      db.prepare('DELETE FROM placements WHERE game_id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(gameIds)),
      ...insertMany(db, 'placements', rows),
    ]);
    return c.json((await all(db, 'SELECT * FROM placements')).map(toPlacement));
  });
