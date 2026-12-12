// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Estanterías y su decoración.
import { Hono } from 'hono';
import { normalizeFront } from '../../shared/arrange';
import { blocksGames, zoneFits, zonesFitTogether } from '../../shared/cells';
import type { BlockedCell, DecorItem, DecorSide, DecorType, DecorZone, Shelf, ShelfKind } from '../../shared/types';
import {
  all, getDecor, getShelves, insertMany, mustExist, newId, run, toDecorZone, toShelf, update, type Row,
} from '../db';
import { readBody, type AppEnv } from '../env';
import { bool, fail, int, list, nullable, num, object, oneOf, str, type Check } from '../validate';

export { blocksGames };

/** Id de objeto del catálogo de iconos: el servidor acepta cualquiera con forma de id. */
export const itemType: Check<string> = (v, at) => {
  const id = str(v, at);
  if (!/^[a-z0-9][a-z0-9_-]{0,59}$/i.test(id)) fail(400, `${at}: id de objeto no válido`);
  return id;
};

const cell = object(
  {
    col: int(0, 9),
    row: int(0, 9),
    kind: oneOf<BlockedCell['kind']>('drawer', 'box', 'vitrine', 'door', 'other'),
    label: str,
    holdsGames: bool,
    drawers: int(1, 4),
    drawerLayout: oneOf('rows', 'cols'),
    contents: list(object({ type: itemType, label: nullable(str), qty: int(1, 999), color: nullable(str) }, ['type'])),
    shelves: int(0, 3),
    light: bool,
  },
  ['col', 'row', 'kind'],
);
const cm = num(1, 500);
const wallName: Check<string> = (v, at) => {
  const name = str(v, at);
  if (name.length > 40) fail(400, `${at}: como mucho 40 caracteres`);
  return name;
};
const shelfBody = object({
  name: str,
  kind: oneOf<ShelfKind>('kallax', 'custom'),
  room: nullable(str),
  wall: wallName,
  cols: int(1, 10),
  rows: int(1, 10),
  x: num(),
  y: num(),
  colWidthsCm: list(cm),
  rowHeightsCm: list(cm),
  depthCm: cm,
  blocked: list(cell),
});

async function saveShelf(db: D1Database, id: string | null, input: ReturnType<typeof shelfBody>) {
  const current = id ? toShelf(await mustExist(db, 'shelves', id)) : null;
  const next = { kind: 'kallax', room: null, wall: 'Pared 1', x: 0, y: 0, blocked: [], ...current, ...input } as Shelf;
  if (!next.name || !next.cols || !next.rows) fail(400, 'name, cols y rows son obligatorios');
  if (next.blocked.some((b) => b.col >= next.cols || b.row >= next.rows)) fail(400, 'Hay huecos bloqueados fuera de la estantería');
  const cells = next.blocked.map((b) => `${b.col}:${b.row}`);
  if (new Set(cells).size !== cells.length) fail(400, 'blocked: hay huecos repetidos');
  // Cada tipo guarda solo lo suyo, con sus valores por defecto.
  next.blocked = next.blocked.map((b) => normalizeFront(b));

  const custom = next.kind === 'custom';
  if (custom) {
    // Al pasar de Kallax a medida hay que enviar las medidas: no se heredan las de Kallax.
    const source = current?.kind === 'custom' ? next : (input as Partial<Shelf>);
    if (source.colWidthsCm?.length !== next.cols) fail(400, 'colWidthsCm: hace falta un ancho por columna');
    if (source.rowHeightsCm?.length !== next.rows) fail(400, 'rowHeightsCm: hace falta un alto por fila');
    if (source.depthCm === undefined) fail(400, 'depthCm: obligatorio');
  }

  const row: Row = {
    name: next.name,
    kind: next.kind,
    room: next.room,
    wall: next.wall,
    cols: next.cols,
    rows: next.rows,
    pos_x: next.x,
    pos_y: next.y,
    col_widths: custom ? JSON.stringify(next.colWidthsCm) : null,
    row_heights: custom ? JSON.stringify(next.rowHeightsCm) : null,
    depth_cm: custom ? next.depthCm : null,
    blocked: JSON.stringify(next.blocked),
  };

  if (id) {
    const after = toShelf({ id, ...row });
    const placed = await all<{ col: number; row: number }>(db, 'SELECT col, row FROM placements WHERE shelf_id = ?', id);
    if (placed.some((p) => p.col >= next.cols || p.row >= next.rows || blocksGames(next.blocked, p.col, p.row))) {
      fail(409, 'Hay juegos en huecos que desaparecerían o quedarían bloqueados: muévelos antes');
    }
    const zones = (await all(db, 'SELECT * FROM decor_zones WHERE shelf_id = ?', id)).map(toDecorZone);
    if (!zones.every((z) => zoneFits(after, z))) fail(409, 'Hay decoración que dejaría de caber: quítala antes');
  }

  const shelfId = id ?? newId();
  await run(db, id ? update(db, 'shelves', id, row) : insertMany(db, 'shelves', [{ id: shelfId, ...row }]));
  return toShelf(await mustExist(db, 'shelves', shelfId));
}

export const shelves = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getShelves(c.env.DB)))
  .get('/:id', async (c) => c.json(toShelf(await mustExist(c.env.DB, 'shelves', c.req.param('id')))))
  .post('/', async (c) => c.json(await saveShelf(c.env.DB, null, shelfBody(await readBody(c), 'body')), 201))
  .on(['PUT', 'PATCH'], '/:id', async (c) =>
    c.json(await saveShelf(c.env.DB, c.req.param('id')!, shelfBody(await readBody(c), 'body'))),
  )
  // Los juegos que tuviera quedan sin ubicar y su decoración se borra.
  .delete('/:id', async (c) => {
    await mustExist(c.env.DB, 'shelves', c.req.param('id'));
    await c.env.DB.prepare('DELETE FROM shelves WHERE id = ?').bind(c.req.param('id')).run();
    return c.body(null, 204);
  });

// ---------------------------------------------------------------------------------------------
// Muros: mover varias estanterías a la vez y renombrar un muro.

const position = object({ id: str, x: num(0, 100_000), y: num(0, 100_000), room: nullable(str), wall: wallName }, ['id', 'x', 'y']);
const layoutBody = object({ shelves: list(position) }, ['shelves']);
const renameBody = object({ room: nullable(str), from: wallName, to: wallName }, ['from', 'to']);
/** Misma habitación, con o sin espacios y con null = sin habitación. */
const SAME_ROOM = "COALESCE(TRIM(room), '') = ?";

export const walls = new Hono<AppEnv>()
  .put('/layout', async (c) => {
    const db = c.env.DB;
    const list = layoutBody(await readBody(c), 'body').shelves!;
    const ids = list.map((p) => p.id!);
    if (new Set(ids).size !== ids.length) fail(400, 'shelves: hay estanterías repetidas');
    const known = new Set((await all<{ id: string }>(db, 'SELECT id FROM shelves')).map((r) => r.id));
    const missing = ids.find((id) => !known.has(id));
    if (missing) fail(404, `No existe: shelves/${missing}`);
    await run(
      db,
      list.flatMap((p) =>
        update(db, 'shelves', p.id!, {
          pos_x: p.x,
          pos_y: p.y,
          ...(p.room !== undefined ? { room: p.room } : {}),
          ...(p.wall !== undefined ? { wall: p.wall } : {}),
        }),
      ),
    );
    return c.json(await getShelves(db));
  })
  .post('/rename', async (c) => {
    const db = c.env.DB;
    const body = renameBody(await readBody(c), 'body');
    const room = body.room ?? '';
    const count = async (wall: string) =>
      (await all<{ n: number }>(db, `SELECT COUNT(*) AS n FROM shelves WHERE ${SAME_ROOM} AND wall = ?`, room, wall))[0]!.n;
    if (!(await count(body.from!))) fail(404, `No hay estanterías en «${body.from}»`);
    if (body.to !== body.from) {
      if (await count(body.to!)) fail(409, `Ya hay un muro «${body.to}» en esa habitación`);
      await db.prepare(`UPDATE shelves SET wall = ? WHERE ${SAME_ROOM} AND wall = ?`).bind(body.to, room, body.from).run();
    }
    return c.json(await getShelves(db));
  });

const decorItem = object(
  {
    id: str,
    type: itemType,
    label: nullable(str),
    color: nullable(str),
    qty: int(1, 999),
  },
  ['type'],
);
const zoneBody = object({
  shelfId: str,
  col: int(0, 9),
  row: int(0, 9),
  side: oneOf<DecorSide>('left', 'right'),
  widthCm: nullable(num(1, 500)),
  heightCm: nullable(num(1, 500)),
  inFront: bool,
  items: list(decorItem),
});

async function saveZone(db: D1Database, id: string | null, input: ReturnType<typeof zoneBody>) {
  const current = id ? toDecorZone(await mustExist(db, 'decor_zones', id)) : null;
  const next = { widthCm: null, heightCm: null, inFront: false, items: [], ...current, ...input } as DecorZone;
  if (!next.shelfId || next.col === undefined || next.row === undefined || !next.side) {
    fail(400, 'shelfId, col, row y side son obligatorios');
  }
  const shelf = toShelf(await mustExist(db, 'shelves', next.shelfId));
  if (!zoneFits(shelf, next)) fail(400, 'La zona no cabe: hueco inexistente, bloqueado o demasiado pequeño');

  const other = (await getDecor(db)).filter(
    (z) => z.id !== id && z.shelfId === shelf.id && z.col === next.col && z.row === next.row,
  );
  if (other.some((z) => z.side === next.side)) fail(409, 'Ese lado del hueco ya tiene una zona');
  // Una detrás y otra delante no compiten por el ancho.
  if (other.some((z) => !zonesFitTogether(shelf, [z, next]))) fail(409, 'Las dos zonas del hueco no caben a lo ancho');

  const items: DecorItem[] = next.items.map((i) => ({
    id: i.id ?? newId(), type: i.type, label: i.label ?? null, color: i.color ?? null, ...(i.qty && i.qty > 1 ? { qty: i.qty } : {}),
  }));
  const row: Row = {
    shelf_id: shelf.id,
    col: next.col,
    row: next.row,
    side: next.side,
    width_cm: next.widthCm,
    height_cm: next.heightCm,
    in_front: next.inFront ? 1 : 0,
    items: JSON.stringify(items),
  };
  const zoneId = id ?? newId();
  await run(db, id ? update(db, 'decor_zones', id, row) : insertMany(db, 'decor_zones', [{ id: zoneId, ...row }]));
  return toDecorZone(await mustExist(db, 'decor_zones', zoneId));
}

export const decor = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await getDecor(c.env.DB)))
  .get('/:id', async (c) => c.json(toDecorZone(await mustExist(c.env.DB, 'decor_zones', c.req.param('id')))))
  .post('/', async (c) => c.json(await saveZone(c.env.DB, null, zoneBody(await readBody(c), 'body')), 201))
  .on(['PUT', 'PATCH'], '/:id', async (c) =>
    c.json(await saveZone(c.env.DB, c.req.param('id')!, zoneBody(await readBody(c), 'body'))),
  )
  .delete('/:id', async (c) => {
    await mustExist(c.env.DB, 'decor_zones', c.req.param('id'));
    await c.env.DB.prepare('DELETE FROM decor_zones WHERE id = ?').bind(c.req.param('id')).run();
    return c.body(null, 204);
  });
