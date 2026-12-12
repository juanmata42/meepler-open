// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import { boxFootprint, cellCapacity, outerSizeCm, proposeArrangements, shelfCapacities } from '../shared/arrange';
import type { DecorZone, Game, Shelf } from '../shared/types';

const shelf: Shelf = {
  id: 's', name: 'Salón', kind: 'kallax', room: null, wall: 'Pared 1', cols: 2, rows: 1, x: 0, y: 0,
  colWidthsCm: [33.6, 33.6], rowHeightsCm: [33.6], depthCm: 39, blocked: [{ col: 1, row: 0, kind: 'drawer' }],
};
const zone = (extra: Partial<DecorZone>): DecorZone => ({
  id: 'z', shelfId: 's', col: 0, row: 0, side: 'left', widthCm: 10, heightCm: null, items: [], ...extra,
});
const game = (id: string, w: number | null, h: number | null, d: number | null): Game =>
  ({ id, name: id, boxWCm: w, boxHCm: h, boxDCm: d, archived: false, placement: null }) as Game;

describe('capacidad', () => {
  it('la decoración resta ancho y deja libre lo que hay encima', () => {
    const cell = cellCapacity(shelf, 0, 0, [zone({ heightCm: 12 }), zone({ id: 'z2', side: 'right', widthCm: 5 })]);
    expect(cell.freeWidthCm).toBeCloseTo(18.6);
    expect(cell.freeRects).toHaveLength(2);
    expect(cell.freeRects[0]).toMatchObject({ x: 10, y: 0 });
    expect(cell.freeRects[1]).toMatchObject({ x: 0, y: 12, widthCm: 10 });
  });

  it('decoración a hueco entero y huecos bloqueados', () => {
    expect(cellCapacity(shelf, 0, 0, [zone({ widthCm: null })]).freeWidthCm).toBe(0);
    expect(shelfCapacities([shelf], [])[1]).toMatchObject({ blocked: 'drawer', freeWidthCm: 0, freeRects: [] });
  });

  it('medidas exteriores de una Kallax', () => {
    expect(outerSizeCm(shelf).widthCm).toBeCloseTo(76.2);
  });
});

describe('ordenación mínima', () => {
  it('orienta la caja para que quepa', () => {
    const space = { widthCm: 33.6, heightCm: 33.6, depthCm: 39 };
    expect(boxFootprint(game('a', 30, 37, 7), 'upright', space)).toEqual({ widthCm: 7, heightCm: 30, depthCm: 37 });
    expect(boxFootprint(game('a', 45, 45, 7), 'upright', space)).toBeNull();
  });

  it('coloca lo que cabe y explica el resto', () => {
    const games = [game('a', 29, 29, 20), game('b', 29, 29, 20), game('enorme', 60, 60, 10), game('sin', null, null, null)];
    const [proposal] = proposeArrangements({ games, shelves: [shelf], decor: [] });
    expect(proposal?.placements.map((p) => p.gameId)).toEqual(['a']);
    expect(proposal?.unplaced).toEqual([
      { gameId: 'b', reason: 'no-space' },
      { gameId: 'enorme', reason: 'too-big' },
      { gameId: 'sin', reason: 'no-dimensions' },
    ]);
  });
});
