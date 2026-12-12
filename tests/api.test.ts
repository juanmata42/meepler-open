// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// API contra una D1 real en memoria (miniflare), con las migraciones.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import app from '../server/index';
import init from '../migrations/0001_init.sql?raw';
import shapeColumns from '../migrations/0002_shape.sql?raw';
import wallColumn from '../migrations/0003_walls.sql?raw';
import expansionColumns from '../migrations/0004_expansions.sql?raw';
import playedColumn from '../migrations/0005_played_status.sql?raw';
import proposalTables from '../migrations/0006_proposals.sql?raw';
import decorInFront from '../migrations/0007_decor_in_front.sql?raw';
import books from '../migrations/0008_books.sql?raw';
import pricesGuests from '../migrations/0009_prices_guests_scores.sql?raw';
import type { Bootstrap, DecorZone, ExportData, Game, Person, Play, Shelf } from '../shared/types';

const statementsOf = (sql: string) => sql.replace(/^--.*$/gm, '').split(/;\s*$/m).filter((s) => s.trim());

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false, envFiles: [] });
  const db = proxy.env.DB;
  await db.batch(statementsOf(init + shapeColumns).map((s) => db.prepare(s)));
  // Una estantería de antes de los muros, para comprobar que la migración 0003 no pierde nada.
  await db
    .prepare(`INSERT INTO shelves (id, name, kind, room, cols, rows, pos_x, pos_y, blocked) VALUES ('old', 'Vieja', 'kallax', 'Salón', 4, 4, 30, 12.5, '[{"col":0,"row":0,"kind":"drawer","label":"Dados"},{"col":1,"row":0,"kind":"door"}]')`)
    .run();
  await db.batch(statementsOf(wallColumn + expansionColumns).map((s) => db.prepare(s)));
  // Un juego de antes de "¿habéis jugado?", para comprobar que la migración 0005 no pierde nada.
  await db.prepare(`INSERT INTO games (id, name, color_primary) VALUES ('antiguo', 'Zz antiguo', '#123456')`).run();
  await db.batch(statementsOf(playedColumn + proposalTables + decorInFront + books + pricesGuests).map((s) => db.prepare(s)));
}, 60_000);
afterAll(() => proxy?.dispose());

async function call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await app.request(
    `/api${path}`,
    { method, body: body === undefined ? undefined : JSON.stringify(body) },
    { DB: proxy.env.DB },
  );
  return { status: res.status, data: (res.status === 204 ? null : await res.json()) as T };
}

describe('muros', () => {
  it('la migración deja las estanterías que ya había en «Pared 1», sin perder nada', async () => {
    const old = (await call<Shelf>('GET', '/shelves/old')).data;
    expect(old).toMatchObject({ name: 'Vieja', room: 'Salón', wall: 'Pared 1', cols: 4, rows: 4, x: 30, y: 12.5 });
    // Los cajones y puertas de antes siguen ahí, con valores por defecto.
    expect(old.blocked).toEqual([
      { col: 0, row: 0, kind: 'drawer', label: 'Dados', holdsGames: false, drawers: 1, drawerLayout: 'rows', contents: [] },
      { col: 1, row: 0, kind: 'door' },
    ]);
    // Cambiar otra cosa no los toca.
    expect((await call<Shelf>('PATCH', '/shelves/old', { name: 'Vieja 2' })).data.blocked).toEqual(old.blocked);
    expect((await call('DELETE', '/shelves/old')).status).toBe(204);
  });

  it('crea, mueve entre muros y renombra', async () => {
    const a = (await call<Shelf>('POST', '/shelves', { name: 'A', room: 'Sala', cols: 4, rows: 4 })).data;
    expect(a.wall).toBe('Pared 1');
    const b = (await call<Shelf>('POST', '/shelves', { name: 'B', room: 'Sala', wall: 'Pared 2', cols: 2, rows: 4 })).data;
    expect(b.wall).toBe('Pared 2');
    expect((await call('POST', '/shelves', { name: 'C', cols: 1, rows: 1, wall: '' })).status).toBe(400);

    const moved = await call<Shelf[]>('PUT', '/walls/layout', { shelves: [{ id: a.id, x: 77.2, y: 0, wall: 'Pared 2' }, { id: b.id, x: 0, y: 0 }] });
    expect(moved.status).toBe(200);
    expect(moved.data.find((s) => s.id === a.id)).toMatchObject({ x: 77.2, y: 0, wall: 'Pared 2', room: 'Sala' });
    expect((await call('PUT', '/walls/layout', { shelves: [{ id: 'nope', x: 0, y: 0 }] })).status).toBe(404);
    expect((await call('PUT', '/walls/layout', { shelves: [{ id: a.id, x: -1, y: 0 }] })).status).toBe(400);
    // Todo o nada: con un id malo no se mueve ninguna.
    expect((await call('PUT', '/walls/layout', { shelves: [{ id: a.id, x: 5, y: 0 }, { id: 'nope', x: 0, y: 0 }] })).status).toBe(404);
    expect((await call<Shelf>('GET', `/shelves/${a.id}`)).data.x).toBe(77.2);

    const renamed = await call<Shelf[]>('POST', '/walls/rename', { room: 'Sala', from: 'Pared 2', to: 'Pared del sofá' });
    expect(renamed.data.filter((s) => s.wall === 'Pared del sofá').map((s) => s.name).sort()).toEqual(['A', 'B']);
    expect((await call('POST', '/walls/rename', { room: 'Sala', from: 'Pared 9', to: 'X' })).status).toBe(404);
    const c = (await call<Shelf>('POST', '/shelves', { name: 'C', room: 'Sala', cols: 1, rows: 1 })).data;
    expect((await call('POST', '/walls/rename', { room: 'Sala', from: 'Pared 1', to: 'Pared del sofá' })).status).toBe(409);

    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.shelves?.find((s) => s.id === a.id)).toMatchObject({ wall: 'Pared del sofá' });
    for (const s of [a, b, c]) await call('DELETE', `/shelves/${s.id}`);
  });
});

describe('cajones, cajas y vitrinas', () => {
  it('se configuran, guardan objetos de cualquier tipo y solo admiten juegos si se marca', async () => {
    const s = (await call<Shelf>('POST', '/shelves', { name: 'K', cols: 3, rows: 1 })).data;
    const g = (await call<Game>('POST', '/games', { name: 'Love Letter', boxWCm: 10, boxHCm: 14, boxDCm: 3 })).data;
    const blocked = [
      { col: 0, row: 0, kind: 'drawer', drawers: 2, drawerLayout: 'rows', contents: [{ type: 'sneakers', label: 'Zapatillas', qty: 2 }] },
      { col: 1, row: 0, kind: 'box', contents: [{ type: 'whatever-new-id' }] },
      { col: 2, row: 0, kind: 'vitrine', shelves: 1, light: true },
    ];
    const saved = (await call<Shelf>('PATCH', `/shelves/${s.id}`, { blocked })).data;
    expect(saved.blocked[0]).toMatchObject({ kind: 'drawer', drawers: 2, holdsGames: false, contents: [{ type: 'sneakers', label: 'Zapatillas', qty: 2, color: null }] });
    expect(saved.blocked[1]).toMatchObject({ kind: 'box', contents: [{ type: 'whatever-new-id', qty: 1 }] });
    expect((await call('PATCH', `/shelves/${s.id}`, { blocked: [{ col: 0, row: 0, kind: 'drawer', drawers: 7 }] })).status).toBe(400);
    expect((await call('PATCH', `/shelves/${s.id}`, { blocked: [{ col: 0, row: 0, kind: 'box', contents: [{ type: 'no válido!' }] }] })).status).toBe(400);
    expect((await call('PATCH', `/shelves/${s.id}`, { blocked: [...blocked, { col: 0, row: 0, kind: 'door' }] })).status).toBe(400);

    const place = (col: number) => call('PUT', '/placements', { placements: [{ gameId: g.id, shelfId: s.id, col, row: 0, orientation: 'stacked' }] });
    expect((await place(0)).status).toBe(400);
    await call('PATCH', `/shelves/${s.id}`, { blocked: [{ ...blocked[0], holdsGames: true }, blocked[1], blocked[2]] });
    expect((await place(0)).status).toBe(200);
    // Quitarle la marca con un juego dentro: 409.
    expect((await call('PATCH', `/shelves/${s.id}`, { blocked })).status).toBe(409);

    // Decoración: en la vitrina sí, en la caja no; con cualquier id de objeto y cantidad.
    const zone = await call<DecorZone>('POST', '/decor', { shelfId: s.id, col: 2, row: 0, side: 'left', items: [{ type: 'teddy-bear', qty: 3 }] });
    expect(zone.status).toBe(201);
    expect(zone.data.items[0]).toMatchObject({ type: 'teddy-bear', qty: 3 });
    expect((await call('POST', '/decor', { shelfId: s.id, col: 1, row: 0, side: 'left' })).status).toBe(400);

    await call('PUT', '/placements', { placements: [{ gameId: g.id, shelfId: null }] });
    await call('DELETE', `/games/${g.id}`);
    await call('DELETE', `/shelves/${s.id}`);
  });
});

describe('estanterías, decoración y ubicaciones', () => {
  let kallax: Shelf;
  let game: Game;
  let zone: DecorZone;

  it('crea una Kallax con sus medidas y una a medida', async () => {
    const created = await call<Shelf>('POST', '/shelves', { name: 'Salón', room: 'Salón', cols: 2, rows: 2 });
    expect(created.status).toBe(201);
    kallax = created.data;
    expect(kallax).toMatchObject({ kind: 'kallax', colWidthsCm: [33.6, 33.6], rowHeightsCm: [33.6, 33.6], depthCm: 39 });

    const custom = { name: 'Baja', kind: 'custom', cols: 2, rows: 1, colWidthsCm: [50, 60], rowHeightsCm: [30], depthCm: 28 };
    expect((await call<Shelf>('POST', '/shelves', custom)).data).toMatchObject(custom);
    expect((await call('POST', '/shelves', { ...custom, colWidthsCm: [50] })).status).toBe(400);
    expect((await call('PATCH', `/shelves/${kallax.id}`, { kind: 'custom' })).status).toBe(400);
  });

  it('valida las zonas decorativas', async () => {
    const base = { shelfId: kallax.id, col: 0, row: 0, side: 'left' };
    const created = await call<DecorZone>('POST', '/decor', { ...base, widthCm: 20, items: [{ type: 'bonsai' }] });
    expect(created.status).toBe(201);
    zone = created.data;
    expect(zone.items[0]).toMatchObject({ type: 'bonsai', label: null, color: null });
    expect(zone.items[0]?.id).toBeTruthy();

    expect((await call('POST', '/decor', { ...base, widthCm: 5 })).status).toBe(409);
    expect((await call('POST', '/decor', { ...base, side: 'right', widthCm: 20 })).status).toBe(409);
    expect((await call('POST', '/decor', { ...base, col: 1, widthCm: 40 })).status).toBe(400);
    expect((await call('POST', '/decor', { ...base, col: 5 })).status).toBe(400);
    expect((await call<DecorZone>('PATCH', `/decor/${zone.id}`, { heightCm: 10 })).data).toMatchObject({ widthCm: 20, heightCm: 10 });
  });

  it('ubica juegos y protege los huecos ocupados', async () => {
    game = (await call<Game>('POST', '/games', { name: 'Azul' })).data;
    const place = { gameId: game.id, shelfId: kallax.id, col: 1, row: 1, orientation: 'upright' };
    expect((await call('PUT', '/placements', { placements: [place] })).status).toBe(200);
    expect((await call('PATCH', `/shelves/${kallax.id}`, { rows: 1 })).status).toBe(409);
    expect((await call('PATCH', `/shelves/${kallax.id}`, { blocked: [{ col: 0, row: 0, kind: 'door' }] })).status).toBe(409);
  });

  it('salen en bootstrap y en la exportación', async () => {
    const boot = (await call<Bootstrap>('GET', '/bootstrap')).data;
    expect(boot.shelves).toHaveLength(2);
    expect(boot.decor).toHaveLength(1);
    expect(boot.games[0]?.placement).toMatchObject({ shelfId: kallax.id, col: 1, row: 1 });
    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.shelves).toHaveLength(2);
    expect(tables.decor_zones).toHaveLength(1);
  });

  it('borrar la estantería se lleva decoración y ubicaciones', async () => {
    expect((await call('DELETE', `/shelves/${kallax.id}`)).status).toBe(204);
    const boot = (await call<Bootstrap>('GET', '/bootstrap')).data;
    expect(boot.decor).toEqual([]);
    expect(boot.games[0]?.placement).toBeNull();
    expect((await call('GET', `/decor/${zone.id}`)).status).toBe(404);
  });
});

describe('expansiones y sagas', () => {
  const find = async (name: string) => (await call<Game[]>('GET', '/games')).data.find((g) => g.name === name)!;

  it('la importación resuelve expansionOf en el mismo lote o entre los que ya había', async () => {
    // La expansión va antes que su base a propósito.
    const first = await call('POST', '/import/games', {
      games: [{ name: 'Catan Navegantes', expansionOf: ' catan ' }, { name: 'Catan', family: 'Catan' }, { name: 'Suelta', isExpansion: true }],
    });
    expect(first.status).toBe(200);
    const base = await find('Catan');
    expect(base).toMatchObject({ isExpansion: false, baseGameId: null, family: 'Catan' });
    expect(await find('Catan Navegantes')).toMatchObject({ isExpansion: true, baseGameId: base.id });
    expect(await find('Suelta')).toMatchObject({ isExpansion: true, baseGameId: null, family: null });

    expect((await call('POST', '/import/games', { games: [{ name: 'Catan Ciudades', expansionOf: 'Catan' }] })).status).toBe(200);
    expect(await find('Catan Ciudades')).toMatchObject({ baseGameId: base.id });
    // Reimportar sin decir nada no toca el enlace ni la saga.
    await call('POST', '/import/games', { games: [{ name: 'Catan Ciudades', playMin: 90 }, { name: 'Catan' }] });
    expect(await find('Catan Ciudades')).toMatchObject({ isExpansion: true, baseGameId: base.id });
    expect((await find('Catan')).family).toBe('Catan');

    // Todo o nada.
    for (const games of [
      [{ name: 'Nuevo' }, { name: 'X', expansionOf: 'No existe' }],
      [{ name: 'X', expansionOf: 'Catan Ciudades' }],
      [{ name: 'X', expansionOf: 'X' }],
      [{ name: 'X', expansionOf: 'Catan', isExpansion: false }],
      [{ name: 'Catan', isExpansion: true }],
    ]) {
      expect((await call('POST', '/import/games', { games })).status).toBe(400);
    }
    expect(await find('Nuevo')).toBeUndefined();
    expect((await find('Catan')).isExpansion).toBe(false);
  });

  it('se edita, se valida, sale en la exportación y sobrevive a borrar la base', async () => {
    const base = await find('Catan');
    const exp = await find('Catan Navegantes');
    const patch = (id: string, body: unknown) => call<Game>('PATCH', `/games/${id}`, body);
    expect((await patch(exp.id, { baseGameId: exp.id })).status).toBe(400);
    expect((await patch(exp.id, { baseGameId: 'nope' })).status).toBe(400);
    expect((await patch(base.id, { isExpansion: true })).status).toBe(409);
    expect((await patch(exp.id, { isExpansion: false })).data).toMatchObject({ isExpansion: false, baseGameId: null });
    expect((await patch(exp.id, { baseGameId: base.id, family: 'Catan' })).data).toMatchObject({ isExpansion: true, baseGameId: base.id, family: 'Catan' });
    const created = await call<Game>('POST', '/games', { name: 'Mini', baseGameId: base.id });
    expect(created.data).toMatchObject({ isExpansion: true, baseGameId: base.id });

    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.games?.find((g) => g.id === exp.id)).toMatchObject({ is_expansion: 1, base_game_id: base.id, family: 'Catan' });

    expect((await call('DELETE', `/games/${base.id}`)).status).toBe(204);
    expect(await find('Catan Navegantes')).toMatchObject({ isExpansion: true, baseGameId: null });
  });
});

describe('¿habéis jugado? (revisar catálogo)', () => {
  const patch = (id: string, body: unknown) => call<Game>('PATCH', `/games/${id}`, body);

  it('la migración deja los juegos de antes sin revisar', async () => {
    expect((await call<Game>('GET', '/games/antiguo')).data).toMatchObject({ name: 'Zz antiguo', colorPrimary: '#123456', playedStatus: null });
  });

  it('se guarda, se valida, se borra con null y no inventa partidas', async () => {
    const g = (await call<Game>('POST', '/games', { name: 'Revisado', playedStatus: 'long_ago' })).data;
    expect(g).toMatchObject({ playedStatus: 'long_ago', playCount: 0, lastPlayedOn: null });
    expect((await patch(g.id, { playedStatus: 'last_year' })).data.playedStatus).toBe('last_year');
    expect((await patch(g.id, { playedStatus: 'ayer' })).status).toBe(400);
    expect((await patch(g.id, { name: 'Revisado 2' })).data.playedStatus).toBe('last_year');
    expect((await patch(g.id, { playedStatus: null })).data.playedStatus).toBeNull();
    expect((await call<unknown[]>('GET', `/plays?gameId=${g.id}`)).data).toEqual([]);
    await patch(g.id, { playedStatus: 'never' });

    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.games?.find((r) => r.id === g.id)).toMatchObject({ played_status: 'never' });
    expect((await call<Bootstrap>('GET', '/bootstrap')).data.games.find((x) => x.id === g.id)?.playedStatus).toBe('never');
    await call('DELETE', `/games/${g.id}`);
  });

  it('la importación lo acepta y no lo pisa si no viene', async () => {
    await call('POST', '/import/games', { games: [{ name: 'Importado', playedStatus: 'last_year' }, { name: 'Otro' }] });
    const find = async (name: string) => (await call<Game[]>('GET', '/games')).data.find((x) => x.name === name)!;
    expect((await find('Importado')).playedStatus).toBe('last_year');
    expect((await find('Otro')).playedStatus).toBeNull();
    await call('POST', '/import/games', { games: [{ name: 'Importado', playMin: 30 }] });
    expect((await find('Importado')).playedStatus).toBe('last_year');
    expect((await call('POST', '/import/games', { games: [{ name: 'Malo', playedStatus: 'a veces' }] })).status).toBe(400);
    for (const name of ['Importado', 'Otro']) await call('DELETE', `/games/${(await find(name)).id}`);
  });
});

describe('propuestas de ordenación', () => {
  type Summary = import('../shared/types').ProposalSummary;
  type Full = import('../shared/types').Proposal;
  type Applied = import('../shared/types').ProposalApplyResponse;

  it('se guardan, se valoran por persona, se aplican hueco a hueco o de golpe y salen en el export', async () => {
    const shelf = (await call<Shelf>('POST', '/shelves', {
      name: 'Propuestas', room: 'Pruebas', cols: 3, rows: 2, blocked: [{ col: 2, row: 1, kind: 'box', label: 'Ropa' }],
    })).data;
    const mk = async (name: string) => (await call<Game>('POST', '/games', { name, boxWCm: 29.5, boxHCm: 29.5, boxDCm: 7 })).data.id;
    const [a, b, c, d] = [await mk('Prop A'), await mk('Prop B'), await mk('Prop C'), await mk('Prop D')];
    const at = (gameId: string, col: number, row: number, position = 0) => ({ gameId, shelfId: shelf.id, col, row, position, orientation: 'upright' });
    await call('PUT', '/placements', { placements: [at(a, 0, 0), at(b, 0, 0, 1), at(c, 1, 0)] });
    await call('POST', '/decor', { shelfId: shelf.id, col: 1, row: 0, side: 'left', widthCm: 10, items: [{ type: 'plush', label: 'Oso' }] });
    const person = (await call<Bootstrap>('GET', '/bootstrap')).data.people[0]
      ?? (await call<{ id: string }>('POST', '/people', { name: 'Eva', color: '#ff00aa' })).data;

    const body = {
      id: 'prueba-1',
      name: 'Arcoíris',
      description: 'De rojo a morado',
      basedOn: '2026-12-12T19:46:00Z',
      placements: [at(b, 0, 0), at(d, 0, 0, 1), at(a, 1, 0), at(c, 0, 1), at('fantasma', 0, 0, 2)],
      decor: [{ shelfId: shelf.id, col: 0, row: 1, side: 'right', widthCm: 10, heightCm: null, items: [{ type: 'plush', label: 'Oso', color: '#3f8fd8' }] }],
      extra: { cifras: { placed: 5 } },
    };
    expect((await call('POST', '/proposals', { ...body, id: 'no vale' })).status).toBe(400);
    expect((await call('POST', '/proposals', { ...body, placements: [at(a, 0, 0), at(a, 1, 0)] })).status).toBe(400);
    const created = await call<Full>('POST', '/proposals', body);
    expect(created.status).toBe(201);
    expect(created.data).toMatchObject({ id: 'prueba-1', name: 'Arcoíris', status: 'new', gameCount: 5, extra: { cifras: { placed: 5 } }, reviews: [] });
    expect(created.data.decor[0]!.items).toEqual([{ type: 'plush', label: 'Oso', color: '#3f8fd8' }]);
    expect((await call('POST', '/proposals', body)).status).toBe(409);
    expect((await call<Summary[]>('GET', '/proposals')).data.find((p) => p.id === 'prueba-1')).not.toHaveProperty('placements');

    // Valoraciones: cada persona la suya; mandar solo el comentario no borra el "me gusta".
    const review = (data: unknown) => call<Summary>('PUT', `/proposals/prueba-1/reviews/${person.id}`, data);
    expect((await review({ liked: true })).data.reviews).toMatchObject([{ personId: person.id, liked: true, comment: null }]);
    expect((await review({ comment: 'Me encanta el degradado' })).data.reviews).toMatchObject([{ liked: true, comment: 'Me encanta el degradado' }]);
    expect((await review({ comment: 'x'.repeat(281) })).status).toBe(400);
    expect((await call('PUT', '/proposals/prueba-1/reviews/nadie', { liked: false })).status).toBe(404);

    // Un hueco: A1 queda con B y D; A sale (sin sitio hasta hacer B1).
    const placementOf = async (id: string) => (await call<Game>('GET', `/games/${id}`)).data.placement;
    const step = await call<Applied>('POST', '/proposals/prueba-1/steps', { cell: `${shelf.id}:0:0` });
    expect(step.status).toBe(200);
    expect(step.data).toMatchObject({ proposal: { status: 'chosen' }, cells: [`${shelf.id}:0:0`] });
    expect(await placementOf(b)).toMatchObject({ col: 0, row: 0, position: 0 });
    expect(await placementOf(d)).toMatchObject({ col: 0, row: 0, position: 1 });
    expect(await placementOf(a)).toBeNull();
    expect((await call('POST', '/proposals/prueba-1/steps', { cell: `${shelf.id}:2:1` })).status).toBe(404);

    // El resto de golpe ("ya está así").
    const all = await call<Applied>('POST', '/proposals/prueba-1/apply');
    expect(all.data.proposal.status).toBe('applied');
    expect(await placementOf(a)).toMatchObject({ col: 1, row: 0 });
    expect(await placementOf(c)).toMatchObject({ col: 0, row: 1 });
    const decor = (await call<DecorZone[]>('GET', '/decor')).data.filter((z) => z.shelfId === shelf.id);
    expect(decor.map((z) => [z.col, z.row, z.side, z.items.map((i) => i.label)])).toEqual([[0, 1, 'right', ['Oso']]]);

    // Otra propuesta aplicada: la anterior vuelve a "por valorar".
    await call('POST', '/proposals', { ...body, id: 'prueba-2', name: 'Otra' });
    await call('POST', '/proposals/prueba-2/apply');
    expect((await call<Full>('GET', '/proposals/prueba-1')).data.status).toBe('new');
    expect((await call<Full>('PATCH', '/proposals/prueba-1', { status: 'discarded', name: 'Arcoíris 2' })).data).toMatchObject({ status: 'discarded', name: 'Arcoíris 2' });

    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.proposals?.map((p) => p.id).sort()).toEqual(['prueba-1', 'prueba-2']);
    expect(tables.proposal_reviews).toMatchObject([{ proposal_id: 'prueba-1', person_id: person.id, liked: 1 }]);

    expect((await call('DELETE', '/proposals/prueba-1')).status).toBe(204);
    expect((await call('GET', '/proposals/prueba-1')).status).toBe(404);
    expect((await call<ExportData>('GET', '/export')).data.tables.proposal_reviews).toEqual([]);
    await call('DELETE', '/proposals/prueba-2');
    for (const id of [a, b, c, d]) await call('DELETE', `/games/${id}`);
    await call('DELETE', `/shelves/${shelf.id}`);
  });
});

describe('decoración delante', () => {
  it('va delante de un cajón o de los juegos sin quitarles sitio, y sale en el export', async () => {
    const shelf = (await call<Shelf>('POST', '/shelves', {
      name: 'Delante', cols: 2, rows: 1, blocked: [{ col: 1, row: 0, kind: 'drawer', label: 'Ropa' }],
    })).data;
    const zone = (body: object) => call<DecorZone>('POST', '/decor', { shelfId: shelf.id, row: 0, items: [{ type: 'plush', label: 'Rana' }], ...body });
    // Delante de un cajón: solo por fuera.
    expect((await zone({ col: 1, side: 'left' })).status).toBe(400);
    const front = await zone({ col: 1, side: 'left', inFront: true });
    expect(front.status).toBe(201);
    expect(front.data).toMatchObject({ inFront: true, widthCm: null });
    // Una zona entera detrás y otra delante al otro lado no compiten por el ancho.
    const behind = await zone({ col: 0, side: 'left' });
    expect(behind.data.inFront).toBe(false);
    expect((await zone({ col: 0, side: 'right', inFront: true, widthCm: 12 })).status).toBe(201);
    expect((await zone({ col: 0, side: 'right' })).status).toBe(409);
    // Cambiar de capa vuelve a comprobar el ancho: las dos delante ya no caben.
    expect((await call<DecorZone>('PATCH', `/decor/${behind.data.id}`, { inFront: true })).status).toBe(409);
    expect((await call<DecorZone>('PATCH', `/decor/${behind.data.id}`, { inFront: true, widthCm: 20 })).data).toMatchObject({ inFront: true, widthCm: 20 });
    const { tables } = (await call<ExportData>('GET', '/export')).data;
    expect(tables.decor_zones?.find((z) => z.id === front.data.id)).toMatchObject({ in_front: 1 });
    expect((await call('DELETE', `/shelves/${shelf.id}`)).status).toBe(204);
  });
});

describe('libros', () => {
  it('la importación los acepta; se buscan como un juego y se puede apuntar una partida', async () => {
    expect((await call<Game>('GET', '/games/antiguo')).data.kind).toBe('game');
    const res = await call<{ gameIds: string[] }>('POST', '/import/games', {
      games: [{ name: 'Manual del Jugador', kind: 'book', boxWCm: 22, boxHCm: 28, boxDCm: 2.5 }, { name: 'Juego normal' }],
    });
    expect(res.status).toBe(200);
    const [book, normal] = res.data.gameIds as [string, string];
    expect((await call<Game>('GET', `/games/${book}`)).data).toMatchObject({ kind: 'book', boxDCm: 2.5 });
    expect((await call<Game>('GET', `/games/${normal}`)).data.kind).toBe('game');
    expect((await call('POST', '/import/games', { games: [{ name: 'Raro', kind: 'revista' }] })).status).toBe(400);
    expect((await call('PATCH', `/games/${normal}`, { kind: 'comic' })).status).toBe(400);
    expect((await call<Game>('PATCH', `/games/${normal}`, { kind: 'book' })).data.kind).toBe('book');

    const people = (await call<Bootstrap>('GET', '/bootstrap')).data.people;
    const play = await call<{ id: string }>('POST', '/plays', { gameId: book, personIds: [people[0]!.id] });
    expect(play.status).toBe(201);
    expect((await call<Game>('GET', `/games/${book}`)).data.playCount).toBe(1);
    // "Por lo que me apetece" no los propone.
    const suggest = await call<{ cards: Array<{ gameId: string }> }>('POST', '/sessions/suggest', { participantIds: [people[0]!.id] });
    expect(suggest.data.cards?.map((c) => c.gameId) ?? []).not.toContain(book);
    await call('DELETE', `/games/${book}?force=true`);
    await call('DELETE', `/games/${normal}`);
  });
});

describe('precios', () => {
  it('se importan, se editan, se validan y sin precio no hay tipo inventado', async () => {
    expect((await call<Game>('GET', '/games/antiguo')).data).toMatchObject({ priceEur: null, priceType: null });
    const res = await call<{ gameIds: string[] }>('POST', '/import/games', {
      games: [{ name: 'Con precio', priceEur: 39.95, priceType: 'launch' }, { name: 'Sin precio' }],
    });
    const [priced, unpriced] = res.data.gameIds as [string, string];
    expect((await call<Game>('GET', `/games/${priced}`)).data).toMatchObject({ priceEur: 39.95, priceType: 'launch' });
    // Reimportar sin precio no lo borra.
    await call('POST', '/import/games', { games: [{ name: 'Con precio', year: 2020 }] });
    expect((await call<Game>('GET', `/games/${priced}`)).data.priceEur).toBe(39.95);
    expect((await call<Game>('PATCH', `/games/${unpriced}`, { priceEur: 20, priceType: 'estimated' })).data).toMatchObject({ priceEur: 20, priceType: 'estimated' });
    expect((await call('PATCH', `/games/${unpriced}`, { priceEur: -1 })).status).toBe(400);
    expect((await call('PATCH', `/games/${unpriced}`, { priceType: 'regalo' })).status).toBe(400);
    const tables = (await call<ExportData>('GET', '/export')).data.tables;
    expect(tables.games?.find((g) => g.id === priced)).toMatchObject({ price_eur: 39.95, price_type: 'launch' });
    await call('DELETE', `/games/${priced}`);
    await call('DELETE', `/games/${unpriced}`);
  });
});

describe('invitados y puntos', () => {
  it('un invitado juega, gana y puntúa, pero no es una persona de la app', async () => {
    const game = (await call<Game>('POST', '/games', { name: 'Con puntos' })).data;
    const before = (await call<Bootstrap>('GET', '/bootstrap')).data;
    const leo = before.people[0]!;
    const created = await call<Person>('POST', '/guests', { name: 'Invitada' });
    expect(created.status).toBe(201);
    const guest = created.data;
    // Con el mismo nombre se reutiliza.
    expect((await call<Person>('POST', '/guests', { name: ' invitada ' })).data.id).toBe(guest.id);

    const after = (await call<Bootstrap>('GET', '/bootstrap')).data;
    expect(after.people.map((p) => p.id)).toEqual(before.people.map((p) => p.id));
    expect(after.guests.map((g) => g.id)).toContain(guest.id);
    // No valora, no etiqueta, no entra en sesiones ni se gestiona como persona.
    expect((await call('PUT', `/games/${game.id}/rating`, { personId: guest.id, rating: 7 })).status).toBe(400);
    expect((await call('POST', '/tags', { kind: 'custom', name: 'Suya', personId: guest.id })).status).toBe(400);
    expect((await call('POST', '/sessions', { participantIds: [leo.id, guest.id] })).status).toBe(400);
    expect((await call('GET', `/people/${guest.id}`)).status).toBe(404);

    const play = await call<Play>('POST', '/plays', {
      gameId: game.id, personIds: [leo.id, guest.id], winnerPersonId: guest.id, scores: { [leo.id]: 41, [guest.id]: 52.5 },
    });
    expect(play.status).toBe(201);
    expect(play.data).toMatchObject({ winnerPersonId: guest.id, scores: { [leo.id]: 41, [guest.id]: 52.5 } });
    // Sin puntos también vale, y queda {}.
    const plain = await call<Play>('POST', '/plays', { gameId: game.id, personIds: [leo.id, guest.id] });
    expect(plain.data.scores).toEqual({});
    expect((await call('POST', '/plays', { gameId: game.id, personIds: [leo.id], scores: { [guest.id]: 3 } })).status).toBe(400);
    expect((await call('POST', '/plays', { gameId: game.id, personIds: [leo.id], scores: { [leo.id]: 'x' } })).status).toBe(400);

    // Editar otra cosa conserva los puntos; quitar a alguien se lleva los suyos; null los borra.
    expect((await call<Play>('PATCH', `/plays/${play.data.id}`, { notes: 'reñida' })).data.scores).toEqual({ [leo.id]: 41, [guest.id]: 52.5 });
    expect((await call<Play>('PATCH', `/plays/${play.data.id}`, { personIds: [leo.id], winnerPersonId: null })).data.scores).toEqual({ [leo.id]: 41 });
    expect((await call<Play>('PATCH', `/plays/${play.data.id}`, { scores: { [leo.id]: null } })).data.scores).toEqual({});

    // Borrar un invitado con partidas hay que pedirlo.
    expect((await call('PATCH', `/guests/${guest.id}`, { name: 'Invitada 2' })).status).toBe(200);
    expect((await call('DELETE', `/guests/${guest.id}`)).status).toBe(409);
    expect((await call('DELETE', `/guests/${leo.id}`)).status).toBe(404);
    expect((await call('DELETE', `/guests/${guest.id}?force=true`)).status).toBe(204);
    expect((await call<Play>('GET', `/plays/${plain.data.id}`)).data.personIds).toEqual([leo.id]);
    await call('DELETE', `/games/${game.id}?force=true`);
  });
});
