// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Cajones, cajas de tela y vitrinas: capacidad y ordenación.
import { describe, expect, it } from 'vitest';
import { cellCapacity, layoutCell, normalizeFront, proposeArrangements } from '../shared/arrange';
import type { BlockedCell, Game, Shelf } from '../shared/types';

const kallax = (cols: number, rows: number, blocked: BlockedCell[] = []): Shelf => ({
  id: 's', name: 's', kind: 'kallax', room: 'Salón', wall: 'Pared 1', cols, rows, x: 0, y: 0,
  colWidthsCm: Array(cols).fill(33.6), rowHeightsCm: Array(rows).fill(33.6), depthCm: 39, blocked,
});
let n = 0;
const game = (extra: Partial<Game> = {}): Game =>
  ({
    id: `g${++n}`, name: `Juego ${n}`, boxWCm: 20, boxHCm: 13, boxDCm: 5, archived: false, placement: null, colorPrimary: '#888888',
    tagIds: [], playCount: 0, lastPlayedOn: null, setupMin: null, playMin: null, teardownMin: null, minPlayers: 2, maxPlayers: 4,
    bestPlayers: null, ...extra,
  }) as Game;

describe('configuración de un hueco', () => {
  it('los cajones y puertas de antes conservan su tipo y reciben valores por defecto', () => {
    expect(normalizeFront({ col: 1, row: 0, kind: 'drawer', label: 'Dados' })).toEqual({
      col: 1, row: 0, kind: 'drawer', label: 'Dados', holdsGames: false, drawers: 1, drawerLayout: 'rows', contents: [],
    });
    expect(normalizeFront({ col: 0, row: 0, kind: 'door' })).toEqual({ col: 0, row: 0, kind: 'door' });
    // Cada tipo guarda solo lo suyo y los números se acotan.
    expect(normalizeFront({ col: 0, row: 0, kind: 'vitrine', shelves: 9, drawers: 3, contents: [{ type: 'sneakers' }] })).toEqual({
      col: 0, row: 0, kind: 'vitrine', holdsGames: false, shelves: 3, light: false,
    });
  });

  it('un cajón sin marcar no admite juegos; marcado, uno por cajón', () => {
    expect(cellCapacity(kallax(1, 1, [{ col: 0, row: 0, kind: 'drawer', drawers: 2 }]), 0, 0, [])).toMatchObject({ holdsGames: false, freeRects: [] });
    const cap = cellCapacity(kallax(1, 1, [{ col: 0, row: 0, kind: 'drawer', drawers: 2, holdsGames: true }]), 0, 0, []);
    expect(cap.holdsGames).toBe(true);
    expect(cap.freeRects).toHaveLength(2);
    expect(cap.freeRects[0]!.heightCm).toBeLessThan(16);
    // Una caja de 7 cm de grosor apilada cabe en un cajón de ~14 cm; una de 29,5 de pie, no.
    expect(layoutCell(cap, [{ game: game({ boxDCm: 7 }), orientation: 'stacked' }]).overflow).toEqual([]);
    expect(layoutCell(cap, [{ game: game({ boxWCm: 29.5, boxHCm: 29.5 }), orientation: 'upright' }]).overflow).toHaveLength(1);
  });

  it('la caja de tela es un único cajón que ocupa el hueco', () => {
    const cap = cellCapacity(kallax(1, 1, [{ col: 0, row: 0, kind: 'box', holdsGames: true, contents: [{ type: 'sneakers', qty: 2 }] }]), 0, 0, []);
    expect(cap.freeRects).toHaveLength(1);
    expect(cap.front?.contents).toEqual([{ type: 'sneakers', label: null, qty: 2, color: null }]);
  });

  it('las baldas de la vitrina parten el hueco en niveles', () => {
    const cap = cellCapacity(kallax(1, 1, [{ col: 0, row: 0, kind: 'vitrine', shelves: 2, holdsGames: true, light: true }]), 0, 0, []);
    expect(cap.freeRects).toHaveLength(3);
    expect(cap.freeRects.map((r) => r.y)[1]).toBeGreaterThan(10);
    expect(cellCapacity(kallax(1, 1, [{ col: 0, row: 0, kind: 'vitrine' }]), 0, 0, []).freeRects).toEqual([]);
  });
});

describe('ordenar con cajones y vitrinas', () => {
  it('no mete juegos en cajones ni vitrinas salvo que admitan juegos', () => {
    const games = Array.from({ length: 12 }, () => game());
    const closed = kallax(2, 1, [{ col: 0, row: 0, kind: 'drawer', drawers: 2 }, { col: 1, row: 0, kind: 'vitrine' }]);
    const [p] = proposeArrangements({ games, shelves: [closed], decor: [], tags: [], today: '2026-12-12' }, { criteria: ['fit'] });
    expect(p!.placements).toEqual([]);

    const open = kallax(2, 1, [{ col: 0, row: 0, kind: 'drawer', drawers: 2, holdsGames: true }, { col: 1, row: 0, kind: 'vitrine' }]);
    const [q] = proposeArrangements({ games, shelves: [open], decor: [], tags: [], today: '2026-12-12' }, { criteria: ['fit'] });
    expect(q!.placements.length).toBeGreaterThan(0);
    expect(q!.placements.every((pl) => pl.col === 0)).toBe(true);
  });
});
