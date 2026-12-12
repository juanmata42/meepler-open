// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Vamos a reordenar": pasos hueco a hueco desde lo que hay ahora hasta una propuesta guardada.
import { describe, expect, it } from 'vitest';
import { cellCapacity } from '../shared/arrange';
import { behindDecor } from '../shared/cells';
import { applyChanges, proposalAfter, reorderPlan, stepChanges, type ProposalState } from '../shared/proposals';
import type { DecorZone, Game, Placement, ProposalDecor, Shelf } from '../shared/types';

const shelf: Shelf = {
  id: 's', name: 'Kallax', kind: 'kallax', room: null, wall: 'Pared 1', cols: 3, rows: 2, x: 0, y: 0,
  colWidthsCm: [33.6, 33.6, 33.6], rowHeightsCm: [33.6, 33.6], depthCm: 39,
  // C2 es un cajón de ropa: no admite juegos (ni peluches delante).
  blocked: [{ col: 2, row: 1, kind: 'drawer' }],
};
const at = (gameId: string, col: number, row: number, position = 0, orientation: Placement['orientation'] = 'upright'): Placement =>
  ({ gameId, shelfId: 's', col, row, position, orientation });
const game = (id: string, placement: Placement | null = null, extra: Partial<Game> = {}): Game =>
  ({ id, name: id, archived: false, placement, boxWCm: 29.5, boxHCm: 29.5, boxDCm: 7, shape: 'box', ...extra }) as Game;
const plush = (label: string, col: number, row: number, extra: Partial<ProposalDecor> = {}): ProposalDecor => ({
  shelfId: 's', col, row, side: 'left', widthCm: 10, heightCm: null, items: [{ type: 'plush', label, color: null }], ...extra,
});
const zone = (id: string, z: ProposalDecor): DecorZone =>
  ({ ...z, id, items: z.items.map((i, n) => ({ id: `${id}-${n}`, type: i.type, label: i.label ?? null, color: i.color ?? null })) });

/** Ahora: A y B en A1, C en B1 con Oso, D sin colocar, E en C1. */
const state = (): ProposalState => ({
  shelves: [shelf],
  games: [game('A', at('A', 0, 0, 0)), game('B', at('B', 0, 0, 1)), game('C', at('C', 1, 0)), game('D'), game('E', at('E', 2, 0)), game('Viejo', null, { archived: true })],
  decor: [zone('z1', plush('Oso', 1, 0))],
});
/** La propuesta: B y D en A1, A en B1, C en A2 con Oso; E en el cajón (ya no se puede); y un juego borrado. */
const proposal = () => ({
  placements: [at('B', 0, 0, 0), at('D', 0, 0, 1, 'stacked'), at('A', 1, 0), at('C', 0, 1), at('E', 2, 1), at('Borrado', 0, 0, 2)],
  decor: [plush('Oso', 0, 1, { side: 'right' })],
});

describe('pasos para reordenar', () => {
  it('hueco a hueco: qué sacar y qué meter, en orden de lectura', () => {
    const plan = reorderPlan(proposal(), state());
    expect(plan.steps.map((s) => [s.col, s.row, s.kind])).toEqual([[0, 0, 'cell'], [1, 0, 'cell'], [0, 1, 'cell']]);
    const [a1, b1, a2] = plan.steps;
    expect(a1).toMatchObject({ out: [{ gameId: 'A', to: { col: 1, row: 0 } }], keep: ['B'], done: false });
    expect(a1!.in).toEqual([{ gameId: 'D', orientation: 'stacked', from: null }]);
    expect(b1).toMatchObject({ out: [{ gameId: 'C', to: { col: 0, row: 1 } }], in: [{ gameId: 'A', from: { col: 0, row: 0 } }] });
    expect(b1!.decorOut.map((i) => i.label)).toEqual(['Oso']);
    expect(a2!.decorIn.map((i) => i.label)).toEqual(['Oso']);
    expect(plan.moved).toEqual(new Set(['D', 'A', 'C']));
    expect([plan.done, plan.total]).toEqual([0, 3]);
  });

  it('avisa de lo que ha cambiado desde que se hizo, sin romper', () => {
    const { issues } = reorderPlan(proposal(), state());
    expect(issues.missingGames).toEqual(['Borrado']);
    expect(issues.closedCells).toEqual([{ key: 's:2:1', shelfId: 's', col: 2, row: 1, games: 1, reason: 'closed' }]);
    // E se queda donde está; los nuevos (no archivados) también.
    const plus = { ...state(), games: [...state().games, game('Nuevo', at('Nuevo', 2, 0))] };
    expect(reorderPlan(proposal(), plus).issues.newGames).toEqual(['Nuevo']);
    // Un peluche delante de un cajón no se pone.
    const drawer = reorderPlan({ ...proposal(), decor: [plush('Zorro', 2, 1)] }, state());
    expect(drawer.issues.decorSkipped).toHaveLength(1);
  });

  it('cada paso deja su hueco como en la propuesta; al final está todo hecho', () => {
    let now = state();
    for (const key of ['s:1:0', 's:0:0', 's:0:1']) {
      const plan = reorderPlan(proposal(), now);
      now = applyChanges(now, stepChanges(plan, now, [key]));
      expect(reorderPlan(proposal(), now).steps.find((s) => s.key === key)?.done).toBe(true);
    }
    const end = reorderPlan(proposal(), now);
    expect(end.steps.every((s) => s.done)).toBe(true);
    const where = (id: string) => now.games.find((g) => g.id === id)!.placement;
    expect(where('B')).toMatchObject({ col: 0, row: 0, position: 0 });
    expect(where('D')).toMatchObject({ col: 0, row: 0, position: 1, orientation: 'stacked' });
    expect(where('E')).toMatchObject({ col: 2, row: 0 });
    expect(now.decor.map((z) => [z.col, z.row, z.side, z.items.map((i) => i.label)])).toEqual([[0, 1, 'right', ['Oso']]]);
  });

  it('lo que sobra en un hueco queda sin sitio hasta que se hace su paso', () => {
    const now = state();
    const after = applyChanges(now, stepChanges(reorderPlan(proposal(), now), now, ['s:1:0']));
    expect(after.games.find((g) => g.id === 'C')!.placement).toBeNull();
    expect(after.games.find((g) => g.id === 'A')!.placement).toMatchObject({ col: 1, row: 0 });
    // Oso sale de B1 al hacer B1 (y vuelve al hacer A2).
    expect(after.decor).toEqual([]);
    const next = reorderPlan(proposal(), after);
    expect(next.steps.find((s) => s.key === 's:0:1')!.in).toEqual([{ gameId: 'C', orientation: 'upright', from: null }]);
    // A1 ya no tiene que sacar A: ya está fuera.
    expect(next.steps.find((s) => s.key === 's:0:0')!.out).toEqual([]);
  });

  it('un peluche que la propuesta cambia de sitio sale de donde esté, aunque ese hueco quede libre', () => {
    const now: ProposalState = { ...state(), decor: [zone('z1', plush('Oso', 2, 0, { widthCm: 8 }))] };
    const plan = reorderPlan({ placements: [], decor: [plush('Oso', 0, 1)] }, now);
    expect(plan.steps.map((s) => [s.key, s.kind])).toEqual([['s:2:0', 'clear'], ['s:0:1', 'cell']]);
    const after = applyChanges(now, stepChanges(plan, now, ['s:0:1']));
    expect(after.decor.map((z) => [z.col, z.row])).toEqual([[0, 1]]);
    expect(reorderPlan({ placements: [], decor: [plush('Oso', 0, 1)] }, after).steps.every((s) => s.done)).toBe(true);
  });

  it('para la primera colocación (nada colocado) solo hay que meter', () => {
    const empty: ProposalState = { ...state(), games: state().games.map((g) => ({ ...g, placement: null })), decor: [] };
    const { plan, after } = proposalAfter(proposal(), empty);
    expect(plan.steps.every((s) => s.out.length === 0)).toBe(true);
    expect(plan.steps.flatMap((s) => s.in.map((i) => i.gameId)).sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(reorderPlan(proposal(), after).steps.every((s) => s.done)).toBe(true);
    // E sigue sin colocar: su hueco es ahora un cajón.
    expect(after.games.find((g) => g.id === 'E')!.placement).toBeNull();
  });

  it('si ya está así no hay nada que hacer', () => {
    const { after } = proposalAfter(proposal(), state());
    const plan = reorderPlan(proposal(), after);
    expect([plan.done, plan.total]).toEqual([3, 3]);
    expect(stepChanges(plan, after)).toMatchObject({ place: [], unplace: [], deleteZones: [], createZones: [] });
  });
});

describe('decoración delante', () => {
  it('no quita sitio a los juegos en el motor de ordenar', () => {
    const decor = [zone('d', plush('Rana', 0, 0, { widthCm: null, inFront: true })), zone('b', plush('Zorro', 1, 0, { widthCm: 10 }))];
    expect(cellCapacity(shelf, 0, 0, behindDecor(decor)).freeWidthCm).toBeCloseTo(33.6);
    expect(cellCapacity(shelf, 1, 0, behindDecor(decor)).freeWidthCm).toBeCloseTo(23.6);
  });

  it('una propuesta puede ponerla delante de un cajón, y reordenar la respeta', () => {
    const p = { placements: [], decor: [plush('Rana', 2, 1, { inFront: true }), plush('Zorro', 2, 1, { side: 'right' })] };
    const plan = reorderPlan(p, state());
    // La de detrás no cabe delante de un cajón; el hueco entero se salta, con aviso.
    expect(plan.issues.decorSkipped).toHaveLength(2);
    const ok = { placements: [], decor: [plush('Rana', 2, 1, { inFront: true })] };
    const { after } = proposalAfter(ok, { ...state(), decor: [] });
    expect(after.decor).toMatchObject([{ col: 2, row: 1, inFront: true, items: [{ label: 'Rana' }] }]);
    expect(reorderPlan(ok, after).steps.every((s) => s.done)).toBe(true);
    // Pasar a estar delante también es un cambio.
    const behind = { ...state(), decor: [zone('z', plush('Rana', 0, 1))] };
    expect(reorderPlan({ placements: [], decor: [plush('Rana', 0, 1, { inFront: true })] }, behind).steps[0]!.done).toBe(false);
  });
});
