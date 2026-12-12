// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import {
  ARRANGE_CRITERIA, cellCapacity, cellFloorCm, cellKey, colorRank, itemsByCell, layoutCell, proposeArrangements,
  shelfCapacities, toPlacementsRequest, type ArrangeProposal,
} from '../shared/arrange';
import type { DecorZone, Game, Placement, Shelf, Tag } from '../shared/types';

const kallax = (id: string, cols: number, rows: number, extra: Partial<Shelf> = {}): Shelf => ({
  id, name: id, kind: 'kallax', room: 'Salón', wall: 'Pared 1', cols, rows, x: 0, y: 0,
  colWidthsCm: Array(cols).fill(33.6), rowHeightsCm: Array(rows).fill(33.6), depthCm: 39, blocked: [], ...extra,
});

let n = 0;
const game = (extra: Partial<Game> = {}): Game =>
  ({
    id: `g${++n}`, name: `Juego ${String(n).padStart(2, '0')}`, boxWCm: 29.5, boxHCm: 29.5, boxDCm: 7, archived: false, placement: null,
    colorPrimary: '#888888', tagIds: [], playCount: 0, lastPlayedOn: null, setupMin: null, playMin: null, teardownMin: null,
    minPlayers: 2, maxPlayers: 4, bestPlayers: null, ...extra,
  }) as Game;

/** Comprueba que cada hueco de la propuesta es físicamente posible. */
function expectValid(proposal: ArrangeProposal, games: Game[], shelves: Shelf[], decor: DecorZone[]) {
  const byId = new Map(games.map((g) => [g.id, g]));
  const placed = games.map((g) => ({ ...g, placement: proposal.placements.find((p) => p.gameId === g.id) ?? null }));
  for (const cap of shelfCapacities(shelves, decor)) {
    const items = itemsByCell(placed).get(cellKey(cap)) ?? [];
    if (!cap.holdsGames) expect(items).toHaveLength(0);
    expect(layoutCell(cap, items).overflow).toEqual([]);
  }
  const ids = [...proposal.placements.map((p) => p.gameId), ...proposal.unplaced.map((u) => u.gameId)];
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.sort()).toEqual(games.filter((g) => !g.archived).map((g) => g.id).sort());
  for (const p of proposal.placements) expect(byId.has(p.gameId)).toBe(true);
}

describe('dentro de un hueco', () => {
  const cap = cellCapacity(kallax('s', 1, 1), 0, 0, []);

  it('de pie, una al lado de otra', () => {
    const [a, b] = [game({ boxDCm: 7 }), game({ boxDCm: 9 })];
    const { boxes, overflow } = layoutCell(cap, [{ game: a, orientation: 'upright' }, { game: b, orientation: 'upright' }]);
    expect(overflow).toEqual([]);
    expect(boxes.map((x) => [x.x, x.widthCm, x.heightCm])).toEqual([[0, 7, 29.5], [7, 9, 29.5]]);
  });

  it('apiladas, en pila hasta arriba y luego otra pila', () => {
    const items = Array.from({ length: 6 }, () => ({ game: game({ boxWCm: 13, boxHCm: 10, boxDCm: 7 }), orientation: 'stacked' as const }));
    const { boxes, overflow } = layoutCell(cap, items);
    expect(overflow).toEqual([]);
    // 4 cajas de 7 cm caben en 33,6 de alto; la quinta abre pila nueva a la derecha.
    expect(boxes.map((b) => [b.x, b.y, b.level])).toEqual([[0, 0, 0], [0, 7, 1], [0, 14, 2], [0, 21, 3], [10, 0, 0], [10, 7, 1]]);
  });

  it('usa el hueco sobre una decoración baja', () => {
    const zone: DecorZone = { id: 'z', shelfId: 's', col: 0, row: 0, side: 'left', widthCm: 30, heightCm: 15, items: [] };
    const small = cellCapacity(kallax('s', 1, 1), 0, 0, [zone]);
    const box = game({ boxWCm: 13, boxHCm: 10, boxDCm: 4 });
    const { boxes } = layoutCell(small, [{ game: box, orientation: 'stacked' }]);
    expect(boxes[0]).toMatchObject({ region: 1, x: 0, y: 15 });
  });

  it('gira la caja para que quepa y respeta el fondo', () => {
    const tall = game({ boxWCm: 30, boxHCm: 37, boxDCm: 7 });
    expect(layoutCell(cap, [{ game: tall, orientation: 'upright' }]).boxes[0]).toMatchObject({ widthCm: 7, heightCm: 30, depthCm: 37 });
    const deep = game({ boxWCm: 41, boxHCm: 30, boxDCm: 19 });
    expect(layoutCell(cap, [{ game: deep, orientation: 'upright' }]).overflow).toEqual([deep.id]);
    expect(layoutCell(cap, [{ game: deep, orientation: 'stacked' }]).overflow).toEqual([deep.id]);
  });

  it('formas: el baúl no se gira ni se pone encima; torre, bolsa y suelto no admiten nada encima', () => {
    const chest = game({ boxWCm: 30, boxHCm: 12, boxDCm: 20, shape: 'chest' });
    const tower = game({ boxWCm: 8, boxHCm: 27, boxDCm: 8, shape: 'tower' });
    const card = game({ boxWCm: 13, boxHCm: 10, boxDCm: 4 });
    expect(layoutCell(cap, [{ game: chest, orientation: 'upright' }]).overflow).toEqual([chest.id]);
    expect(layoutCell(cap, [{ game: tower, orientation: 'stacked' }]).overflow).toEqual([tower.id]);
    // La carta va encima del baúl; un baúl nunca va encima de otra cosa.
    const onChest = layoutCell(cap, [{ game: chest, orientation: 'stacked' }, { game: card, orientation: 'stacked' }]);
    expect(onChest.boxes.map((b) => [b.x, b.y, b.heightCm])).toEqual([[0, 0, 12], [0, 12, 4]]);
    const chest2 = game({ boxWCm: 3, boxHCm: 5, boxDCm: 3, shape: 'chest' });
    expect(layoutCell(cap, [{ game: card, orientation: 'stacked' }, { game: chest2, orientation: 'stacked' }]).boxes[1]).toMatchObject({ y: 0, level: 0 });
    const [p] = proposeArrangements({ games: [chest, tower, card], shelves: [kallax('s', 1, 1)], decor: [] }, { criteria: ['fit'] });
    expect(p!.placements.find((x) => x.gameId === chest.id)?.orientation).toBe('stacked');
    expect(p!.placements.find((x) => x.gameId === tower.id)?.orientation).toBe('upright');
    // La torre de 27 de alto, de pie (ancho 8): sin girarla.
    const towerBox = layoutCell(cap, [{ game: tower, orientation: 'upright' }]).boxes[0];
    expect(towerBox).toMatchObject({ widthCm: 8, heightCm: 27 });
  });

  it('sin medidas: no se coloca, pero se puede dibujar con la caja típica', () => {
    const unknown = game({ boxWCm: null, boxHCm: null, boxDCm: null });
    expect(layoutCell(cap, [{ game: unknown, orientation: 'upright' }]).overflow).toEqual([unknown.id]);
    const drawn = layoutCell(cap, [{ game: unknown, orientation: 'upright' }], { estimateMissing: true });
    expect(drawn.boxes[0]).toMatchObject({ estimated: true, overflow: false });
  });
});

describe('propuestas', () => {
  const shelves = [
    kallax('salon', 2, 3, { blocked: [{ col: 1, row: 2, kind: 'drawer' }] }),
    { ...kallax('despacho', 1, 1, { x: 200, room: 'Despacho' }), kind: 'custom' as const, colWidthsCm: [60], rowHeightsCm: [35], depthCm: 45 },
  ];
  const decor: DecorZone[] = [
    { id: 'd1', shelfId: 'salon', col: 0, row: 0, side: 'left', widthCm: null, heightCm: null, items: [{ id: 'i', type: 'bonsai', label: null, color: null }] },
    { id: 'd2', shelfId: 'salon', col: 1, row: 1, side: 'right', widthCm: 12, heightCm: 10, items: [] },
  ];
  const genre = (id: string, name: string): Tag => ({ id, kind: 'genre', name, personId: null });
  const tags = [genre('t-fam', 'Familiar'), genre('t-est', 'Estrategia'), genre('t-car', 'Cartas')];
  const colors = ['#c8322b', '#1f5fa8', '#2f7d4f', '#ffc93c', '#6a4c93', '#e07a3f', '#222222', '#48cae4'];
  const games = [
    ...colors.map((c, i) =>
      game({
        colorPrimary: c, boxDCm: 6 + (i % 4), boxWCm: 25 + (i % 3) * 2, boxHCm: 25 + (i % 3) * 2,
        tagIds: [i % 2 ? 't-fam' : 't-est'], playCount: i, lastPlayedOn: i ? '2026-11-01' : null,
        playMin: 20 + i * 15, maxPlayers: i % 3 === 0 ? 2 : 5,
      }),
    ),
    ...Array.from({ length: 5 }, (_, i) => game({ boxWCm: 9.5, boxHCm: 13, boxDCm: 3.5, tagIds: ['t-car'], colorPrimary: colors[i]!, maxPlayers: 6 })),
    game({ name: 'Enorme', boxWCm: 41, boxHCm: 30, boxDCm: 19, playCount: 1 }),
    game({ name: 'Sin medidas', boxWCm: null, boxHCm: null, boxDCm: null }),
    game({ name: 'Archivado', archived: true }),
  ];
  const input = { games, shelves, decor, tags, today: '2026-12-12' };
  const proposals = proposeArrangements(input);

  it('una propuesta por criterio, todas válidas y comparables', () => {
    expect(proposals.map((p) => p.criterion)).toEqual(ARRANGE_CRITERIA);
    for (const p of proposals) {
      expectValid(p, games, shelves, decor);
      expect(p.title).toBeTruthy();
      expect(p.steps).toHaveLength(p.movedGameIds.length);
      expect(p.unplaced).toContainEqual({ gameId: games.find((g) => g.name === 'Sin medidas')!.id, reason: 'no-dimensions' });
      // La caja enorme (41 x 30 x 19) solo cabe en el mueble del despacho (fondo 45), de canto con el lado largo hacia el fondo.
      const big = p.placements.find((x) => x.gameId === games.find((g) => g.name === 'Enorme')!.id);
      expect(big).toMatchObject({ shelfId: 'despacho', orientation: 'upright' });
      // Nada en el hueco con decoración entera.
      expect(p.placements.some((x) => x.shelfId === 'salon' && x.col === 0 && x.row === 0)).toBe(false);
    }
  });

  it('por color: arcoíris en orden de lectura dentro de cada mueble', () => {
    const p = proposals.find((x) => x.criterion === 'color')!;
    const order = shelfCapacities(shelves, []).map(cellKey);
    const ranks = [...p.placements]
      .filter((x) => x.shelfId === 'salon' && x.orientation === 'upright')
      .sort((a, b) => order.indexOf(cellKey(a)) - order.indexOf(cellKey(b)) || a.position - b.position)
      .map((x) => colorRank(games.find((g) => g.id === x.gameId)!.colorPrimary));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it('por tamaño: las grandes abajo', () => {
    const p = proposals.find((x) => x.criterion === 'size')!;
    const height = (pl: Placement) => cellFloorCm(shelves.find((s) => s.id === pl.shelfId)!, pl.row);
    const big = p.placements.filter((x) => games.find((g) => g.id === x.gameId)!.boxWCm! >= 25 && x.shelfId === 'salon');
    const small = p.placements.filter((x) => games.find((g) => g.id === x.gameId)!.boxWCm! < 10);
    expect(Math.min(...big.map(height))).toBeLessThanOrEqual(Math.min(...small.map(height)));
  });

  it('por uso: el más jugado, en el hueco más a mano', () => {
    const p = proposals.find((x) => x.criterion === 'frequency')!;
    const top = games.reduce((a, b) => (b.playCount > a.playCount && !b.archived ? b : a));
    const spot = p.placements.find((x) => x.gameId === top.id)!;
    const center = (pl: Placement) => cellFloorCm(shelves.find((s) => s.id === pl.shelfId)!, pl.row) + 16.8;
    const best = Math.min(...p.placements.map((x) => Math.abs(center(x) - 115)));
    expect(Math.abs(center(spot) - 115)).toBe(best);
  });

  it('por género: cada género junto', () => {
    const p = proposals.find((x) => x.criterion === 'genre')!;
    const order = shelfCapacities(shelves, []).map(cellKey);
    const sequence = [...p.placements]
      .filter((x) => x.shelfId === 'salon')
      .sort((a, b) => order.indexOf(cellKey(a)) - order.indexOf(cellKey(b)) || a.position - b.position)
      .map((x) => games.find((g) => g.id === x.gameId)!.tagIds[0] ?? '-');
    const runs = sequence.filter((t, i) => t !== sequence[i - 1]);
    expect(new Set(runs).size).toBe(runs.length);
  });

  it('lo justo: no mueve nada que ya quepa y coloca lo que falta', () => {
    const color = proposals.find((x) => x.criterion === 'color')!;
    const placedGames = games.map((g) => {
      const p = color.placements.find((x) => x.gameId === g.id) ?? null;
      return { ...g, placement: g.name === 'Juego 01' ? null : p };
    });
    const [fit] = proposeArrangements({ ...input, games: placedGames }, { criteria: ['fit'] });
    expect(fit!.movedGameIds).toEqual([placedGames[0]!.id]);
    expect(fit!.steps[0]).toMatchObject({ gameId: placedGames[0]!.id, from: null });
    expectValid(fit!, placedGames, shelves, decor);
  });

  it('los juegos sin medidas que ya estaban colocados se quedan en "lo justo"', () => {
    const unknown = { ...games.find((g) => g.name === 'Sin medidas')!, placement: { gameId: '', shelfId: 'salon', col: 1, row: 0, position: 0, orientation: 'upright' as const } };
    unknown.placement.gameId = unknown.id;
    const [fit] = proposeArrangements({ ...input, games: [unknown] }, { criteria: ['fit'] });
    expect(fit!.placements).toEqual([unknown.placement]);
    expect(fit!.movedGameIds).toEqual([]);
  });

  it('los pasos sacan primero lo que no cabe y la petición lo quita de la estantería', () => {
    const p = proposals.find((x) => x.criterion === 'duration')!;
    const body = toPlacementsRequest(p);
    expect(body.placements).toHaveLength(games.filter((g) => !g.archived).length);
    expect(body.placements.filter((x) => x.shelfId === null).map((x) => x.gameId)).toEqual(p.unplaced.map((u) => u.gameId));
  });

  it('sin sitio para todos: lo explica', () => {
    const tiny = [kallax('mini', 1, 1)];
    const many = Array.from({ length: 8 }, () => game({ boxDCm: 7 }));
    const [p] = proposeArrangements({ games: many, shelves: tiny, decor: [] }, { criteria: ['size'] });
    expect(p!.placements.length).toBeGreaterThan(3);
    expect(p!.unplaced.every((u) => u.reason === 'no-space')).toBe(true);
    expectValid(p!, many, tiny, []);
  });
});

describe('sagas y expansiones', () => {
  const shelves = [kallax('s', 4, 4)];

  /** Los huecos que ocupan esos juegos forman una sola mancha (mismo hueco o pegados). */
  function together(proposal: ArrangeProposal, ids: string[]): boolean {
    const cells = ids.map((id) => proposal.placements.find((p) => p.gameId === id)!);
    const reached = [cells[0]!];
    for (const a of reached) {
      for (const b of cells) {
        if (!reached.includes(b) && a.shelfId === b.shelfId && Math.abs(a.col - b.col) + Math.abs(a.row - b.row) <= 1) reached.push(b);
      }
    }
    return reached.length === cells.length;
  }

  const tags: Tag[] = ['Aventura', 'Zoo'].map((name) => ({ id: name, kind: 'genre', name, personId: null }));

  it('van juntos en todos los criterios, aunque no se parezcan en nada', () => {
    const family = [
      game({ name: 'Dinosaur World', family: 'Dinosaur', colorPrimary: '#ff0000', tagIds: ['Aventura'], maxPlayers: 2, playMin: 10 }),
      game({ name: 'Dinosaur Island', family: 'dinosaur ', colorPrimary: '#0000ff', tagIds: ['Zoo'], maxPlayers: 8, playMin: 200, playCount: 20 }),
      game({ name: 'Duelosaur Island', family: 'Dinosaur', colorPrimary: '#111111', boxWCm: 13, boxHCm: 10, boxDCm: 4 }),
    ];
    const base = game({ name: 'A base', colorPrimary: '#ffff00' });
    const expansion = game({ name: 'Z expansión', colorPrimary: '#ff00ff', isExpansion: true, baseGameId: base.id });
    const others = Array.from({ length: 30 }, (_, i) =>
      game({ colorPrimary: ['#00aa00', '#aa5500'][i % 2]!, tagIds: [tags[i % 2]!.id], playCount: i % 5, playMin: i * 5, boxDCm: 4 + (i % 4) }),
    );
    const games = [expansion, ...others, ...family, base];
    for (const proposal of proposeArrangements({ games, shelves, decor: [], tags, today: '2026-12-12' })) {
      expectValid(proposal, games, shelves, []);
      expect(proposal.unplaced, proposal.criterion).toEqual([]);
      expect(together(proposal, family.map((g) => g.id)), proposal.criterion).toBe(true);
      expect(together(proposal, [base.id, expansion.id]), proposal.criterion).toBe(true);
    }
  });

  it('una saga que no cabe en un hueco ocupa huecos pegados', () => {
    const family = Array.from({ length: 8 }, () => game({ family: 'Grande' }));
    const games = [...Array.from({ length: 10 }, () => game()), ...family];
    for (const proposal of proposeArrangements({ games, shelves, decor: [] })) {
      expect(together(proposal, family.map((g) => g.id)), proposal.criterion).toBe(true);
    }
  });

  it('se arriman al que no se mueve', () => {
    const base = game({ placement: { gameId: '', shelfId: 's', col: 2, row: 3, position: 0, orientation: 'upright' } });
    const expansion = game({ isExpansion: true, baseGameId: base.id });
    const [fit] = proposeArrangements({ games: [base, expansion], shelves, decor: [] }, { criteria: ['fit'] });
    expect(fit!.placements.find((p) => p.gameId === expansion.id)).toMatchObject({ col: 2, row: 3 });
  });
});
