// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// El motor de las propuestas: medidas en cualquier orden, holgura, cajas de pie y apiladas
// mezcladas, huecos pegados entre muebles y sagas que nunca se separan.
import { describe, expect, it } from 'vitest';
import {
  arrangeGames, boxAxes, cellCapacity, cellKey, cellNeighbors, fitsEmptyCell, itemsByCell, layoutCell, orderCells,
  packCell, shelfCapacities, type ArrangeResult,
} from '../shared/arrange';
import type { DecorZone, Game, Shelf } from '../shared/types';

const kallax = (id: string, cols: number, rows: number, extra: Partial<Shelf> = {}): Shelf => ({
  id, name: id, kind: 'kallax', room: 'Ludoteca', wall: 'Pared 1', cols, rows, x: 0, y: 0,
  colWidthsCm: Array(cols).fill(33.6), rowHeightsCm: Array(rows).fill(33.6), depthCm: 39, blocked: [], ...extra,
});
/** Un altillo de 302 x 22 encima de una Kallax 4x2 (como en casa). */
const altillo = (extra: Partial<Shelf> = {}): Shelf => ({
  ...kallax('altillo', 1, 1), kind: 'custom', colWidthsCm: [302], rowHeightsCm: [22], depthCm: 39, x: -5.2, y: 76.2, ...extra,
});

let n = 0;
const game = (extra: Partial<Game> = {}): Game =>
  ({
    id: `g${++n}`, name: `Juego ${String(n).padStart(3, '0')}`, boxWCm: 29.5, boxHCm: 29.5, boxDCm: 7, archived: false, placement: null,
    colorPrimary: '#888888', tagIds: [], playCount: 0, lastPlayedOn: null, setupMin: null, playMin: null, teardownMin: null,
    shape: 'box', ...extra,
  }) as Game;

/** Cada hueco del resultado es físicamente posible (con la holgura dada) y no hay juegos repetidos. */
function expectValid(result: ArrangeResult, games: Game[], shelves: Shelf[], decor: DecorZone[], slackCm = 0) {
  const placed = games.map((g) => ({ ...g, placement: result.placements.find((p) => p.gameId === g.id) ?? null }));
  for (const cap of shelfCapacities(shelves, decor)) {
    const items = itemsByCell(placed).get(cellKey(cap)) ?? [];
    expect(layoutCell(cap, items, { slackCm }).overflow).toEqual([]);
  }
  const ids = [...result.placements.map((p) => p.gameId), ...result.unplaced.map((u) => u.gameId)];
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(games.length);
}

describe('medidas y holgura', () => {
  const cap = cellCapacity(kallax('s', 1, 1), 0, 0, []);

  it('el grosor de una caja es su lado más corto, vengan como vengan las medidas', () => {
    expect(boxAxes({ w: 42, h: 19, d: 28 })).toEqual({ w: 42, h: 28, d: 19 });
    // Una torre no se toca: su alto es su alto.
    expect(boxAxes({ w: 8, h: 27, d: 8 }, 'tower')).toEqual({ w: 8, h: 27, d: 8 });
    // 24 x 5 x 17 es una caja de 5 de grosor: de pie ocupa 5 de ancho.
    const flat = game({ boxWCm: 24, boxHCm: 5, boxDCm: 17 });
    expect(layoutCell(cap, [{ game: flat, orientation: 'upright' }]).boxes[0]).toMatchObject({ widthCm: 5, heightCm: 24, depthCm: 17 });
  });

  it('una caja que solo cabe tumbada en el altillo, aunque sus medidas vengan desordenadas', () => {
    const top = cellCapacity(altillo(), 0, 0, []);
    const unsettled = game({ boxWCm: 42, boxHCm: 19, boxDCm: 28 });
    expect(fitsEmptyCell(cap, unsettled)).toBe(false);
    expect(layoutCell(top, [{ game: unsettled, orientation: 'stacked' }]).boxes[0]).toMatchObject({ widthCm: 42, heightCm: 19, depthCm: 28 });
  });

  it('la holgura deja fuera lo que entraría a presión', () => {
    const tall = game({ boxWCm: 34, boxHCm: 33.4, boxDCm: 7 });
    expect(fitsEmptyCell(cap, tall)).toBe(true);
    expect(fitsEmptyCell(cap, tall, 0.5)).toBe(false);
    const four = Array.from({ length: 4 }, () => ({ game: game({ boxDCm: 8.3 }), orientation: 'upright' as const }));
    expect(layoutCell(cap, four).overflow).toEqual([]);
    expect(layoutCell(cap, four, { slackCm: 1 }).overflow).toHaveLength(1);
  });
});

describe('cajas de pie y apiladas mezcladas', () => {
  const cap = cellCapacity(kallax('s', 1, 1), 0, 0, []);

  it('si de pie no caben, apila las que haga falta', () => {
    // Seis cajas de 25 x 25 x 6: de pie ocupan 36 cm (no caben); cinco apiladas (30 de alto) y una de pie, sí.
    const items = Array.from({ length: 6 }, () => ({ game: game({ boxWCm: 25, boxHCm: 25, boxDCm: 6 }), orientation: 'upright' as const }));
    expect(layoutCell(cap, items).overflow).toHaveLength(1);
    const packed = packCell(cap, items)!;
    expect(packed).not.toBeNull();
    expect(layoutCell(cap, packed).overflow).toEqual([]);
    expect(new Set(packed.map((i) => i.orientation))).toEqual(new Set(['upright', 'stacked']));
  });

  it('no inventa sitio: si no caben de ninguna forma, null', () => {
    const items = Array.from({ length: 6 }, () => ({ game: game({ boxDCm: 7 }), orientation: 'upright' as const }));
    expect(packCell(cap, items)).toBeNull();
  });

  it('la ordenación aprovecha la mezcla: seis cajas en un solo hueco', () => {
    const shelves = [kallax('s', 2, 1)];
    const games = Array.from({ length: 6 }, () => game({ boxWCm: 25, boxHCm: 25, boxDCm: 6 }));
    const cells = orderCells(shelves, [], 'reading');
    const result = arrangeGames({ games, shelves, decor: [] }, { list: games.map((g) => ({ game: g })), cells, density: 'pack' });
    expect(result.unplaced).toEqual([]);
    expect(result.cellsUsed).toBe(1);
    expectValid(result, games, shelves, []);
  });
});

describe('huecos pegados entre muebles', () => {
  const low = kallax('k', 2, 2);
  const top = altillo({ x: 0, y: 76.2, colWidthsCm: [68.8] });
  const side = kallax('lado', 1, 2, { x: 76.2 });
  const far = kallax('lejos', 1, 1, { x: 300 });
  const otherWall = kallax('otra', 1, 2, { x: 76.2, wall: 'Pared 2' });
  const touch = cellNeighbors([low, top, side, far, otherWall]);

  it('dentro del mueble, los de al lado (no en diagonal)', () => {
    expect(touch({ shelfId: 'k', col: 0, row: 0 }, { shelfId: 'k', col: 1, row: 0 })).toBe(true);
    expect(touch({ shelfId: 'k', col: 0, row: 0 }, { shelfId: 'k', col: 1, row: 1 })).toBe(false);
  });

  it('el altillo toca la fila de arriba de la Kallax; la de al lado, su columna pegada', () => {
    expect(touch({ shelfId: 'altillo', col: 0, row: 0 }, { shelfId: 'k', col: 1, row: 0 })).toBe(true);
    expect(touch({ shelfId: 'altillo', col: 0, row: 0 }, { shelfId: 'k', col: 1, row: 1 })).toBe(false);
    expect(touch({ shelfId: 'k', col: 1, row: 1 }, { shelfId: 'lado', col: 0, row: 1 })).toBe(true);
    expect(touch({ shelfId: 'k', col: 0, row: 1 }, { shelfId: 'lado', col: 0, row: 1 })).toBe(false);
    expect(touch({ shelfId: 'lado', col: 0, row: 0 }, { shelfId: 'lejos', col: 0, row: 0 })).toBe(false);
    expect(touch({ shelfId: 'k', col: 1, row: 1 }, { shelfId: 'otra', col: 0, row: 1 })).toBe(false);
  });

  it('una saga sigue en el mueble de al lado si en el suyo no queda sitio', () => {
    const shelves = [kallax('a', 1, 1), kallax('b', 1, 1, { x: 41.1 })];
    const family = Array.from({ length: 6 }, () => game({ family: 'Larga', boxDCm: 8 }));
    const cells = orderCells(shelves, [], 'reading');
    const result = arrangeGames({ games: family, shelves, decor: [] }, { list: family.map((g) => ({ game: g })), cells, together: 'always' });
    expect(result.unplaced).toEqual([]);
    expect(new Set(result.placements.map((p) => p.shelfId))).toEqual(new Set(['a', 'b']));
  });
});

describe('orden de los huecos con sagas', () => {
  it('una saga no se salta el orden para irse entera al último hueco (un altillo enorme)', () => {
    const shelves = [kallax('k', 2, 1), altillo({ x: 0, y: 41.1, colWidthsCm: [68.8] })];
    const caps = shelfCapacities(shelves, []);
    const cells = [...caps.filter((c) => c.shelfId === 'k'), ...caps.filter((c) => c.shelfId === 'altillo')];
    // Seis cajas de 7: no caben en un hueco de Kallax, pero sí (apiladas de tres) en el altillo.
    const family = Array.from({ length: 6 }, () => game({ family: 'Seis' }));
    const result = arrangeGames({ games: family, shelves, decor: [] }, { list: family.map((g) => ({ game: g })), cells, together: 'always', density: 'pack' });
    expect(result.unplaced).toEqual([]);
    expect(result.placements.every((p) => p.shelfId === 'k')).toBe(true);
  });
});

describe('sagas siempre juntas', () => {
  // Dos huecos separados (muebles lejos): en cada uno caben cuatro cajas de 8.
  const shelves = [kallax('a', 1, 1), kallax('b', 1, 1, { x: 200 })];
  const cells = orderCells(shelves, [], 'reading');
  const filler = Array.from({ length: 3 }, () => game({ boxDCm: 8 }));
  const family = Array.from({ length: 3 }, () => game({ family: 'Trilogía', boxDCm: 8 }));
  const games = [...filler, ...family];
  const list = games.map((g) => ({ game: g }));

  it("con 'prefer' se separan si así cabe todo", () => {
    const result = arrangeGames({ games, shelves, decor: [] }, { list, cells, density: 'pack' });
    expect(result.unplaced).toEqual([]);
    expectValid(result, games, shelves, []);
  });

  it("con 'always' no: lo que no cabe junto a los suyos se queda fuera y se dice por qué", () => {
    const result = arrangeGames({ games, shelves, decor: [] }, { list, cells, density: 'pack', together: 'always' });
    const shelvesOf = new Set(result.placements.filter((p) => family.some((g) => g.id === p.gameId)).map((p) => p.shelfId));
    expect(shelvesOf.size).toBeLessThanOrEqual(1);
    for (const u of result.unplaced) expect(['apart', 'no-space']).toContain(u.reason);
    expectValid(result, games, shelves, []);
  });

  it('las expansiones van con su juego base aunque se llamen distinto', () => {
    const many = [kallax('k', 4, 4)];
    const base = game({ name: 'A base', colorPrimary: '#ff0000' });
    const expansions = [game({ name: 'Z1', isExpansion: true, baseGameId: base.id }), game({ name: 'Z2', isExpansion: true, baseGameId: base.id })];
    const others = Array.from({ length: 40 }, () => game({ boxDCm: 5 + (n % 4) }));
    const all = [...expansions, ...others, base];
    const result = arrangeGames(
      { games: all, shelves: many, decor: [] },
      { list: all.map((g) => ({ game: g })), cells: orderCells(many, [], 'reading'), together: 'always', slackCm: 0.5 },
    );
    expect(result.unplaced).toEqual([]);
    const spots = [base, ...expansions].map((g) => result.placements.find((p) => p.gameId === g.id)!);
    const touch = cellNeighbors(many);
    for (const s of spots) expect(spots.some((o) => o !== s && (cellKey(o) === cellKey(s) || touch(o, s)))).toBe(true);
    expectValid(result, all, many, [], 0.5);
  });
});

describe('arrangeGames', () => {
  it('respeta el orden de huecos que se le da y lo que no se mueve', () => {
    const shelves = [kallax('k', 2, 2)];
    const caps = shelfCapacities(shelves, []);
    // Primero el hueco de abajo a la derecha.
    const cells = [...caps].reverse();
    const stay = game();
    const games = [stay, game(), game()];
    const fixed = [{ gameId: stay.id, shelfId: 'k', col: 0, row: 0, position: 0, orientation: 'upright' as const }];
    const result = arrangeGames({ games, shelves, decor: [] }, { list: games.slice(1).map((g) => ({ game: g })), cells, fixed });
    expect(result.placements.find((p) => p.gameId === stay.id)).toMatchObject({ col: 0, row: 0 });
    for (const g of games.slice(1)) expect(result.placements.find((p) => p.gameId === g.id)).toMatchObject({ col: 1, row: 1 });
  });

  it('lo fijo en huecos que no se le dan se conserva tal cual', () => {
    const shelves = [kallax('k', 2, 1)];
    const [left, right] = shelfCapacities(shelves, []);
    const stay = game();
    const other = game();
    const fixed = [{ gameId: stay.id, shelfId: 'k', col: 1, row: 0, position: 0, orientation: 'upright' as const }];
    const result = arrangeGames({ games: [stay, other], shelves, decor: [] }, { list: [{ game: other }], cells: [left!], fixed });
    expect(result.placements).toContainEqual(fixed[0]);
    expect(result.placements.find((p) => p.gameId === other.id)).toMatchObject({ col: 0 });
    expect(right).toBeTruthy();
  });

  it('la decoración a hueco entero deja el hueco sin juegos; la baja deja sitio encima', () => {
    const shelves = [kallax('k', 2, 1)];
    const decor: DecorZone[] = [
      { id: 'd1', shelfId: 'k', col: 0, row: 0, side: 'left', widthCm: null, heightCm: null, items: [] },
      { id: 'd2', shelfId: 'k', col: 1, row: 0, side: 'left', widthCm: 20, heightCm: 23, items: [] },
    ];
    const small = Array.from({ length: 4 }, () => game({ boxWCm: 13, boxHCm: 10, boxDCm: 2.5 }));
    const cells = orderCells(shelves, decor, 'reading');
    const result = arrangeGames({ games: small, shelves, decor }, { list: small.map((g) => ({ game: g })), cells, density: 'pack' });
    expect(result.unplaced).toEqual([]);
    expect(result.placements.every((p) => p.col === 1)).toBe(true);
    expectValid(result, small, shelves, decor);
  });
});
