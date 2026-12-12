// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Encaje en la pared con el caso real: Kallax 4x4 con una 4x2 encima y, al lado, dos 2x4 de pie
// con otra 4x2 encima.
import { describe, expect, it } from 'vitest';
import {
  boxOf, collides, groupByWall, moveToWall, nextWallName, nudge, place, placeLabels, restingLevels, settleAfterRemoval, stackOf,
  wallsIn, type Box,
} from '../shared/wall';
import type { Shelf } from '../shared/types';

const kallax = (id: string, cols: number, rows: number, extra: Partial<Shelf> = {}): Shelf => ({
  id, name: id, kind: 'kallax', room: 'Salón', wall: 'Pared 1', cols, rows, x: 0, y: 0,
  colWidthsCm: Array(cols).fill(33.6), rowHeightsCm: Array(rows).fill(33.6), depthCm: 39, blocked: [], ...extra,
});

const big = boxOf(kallax('big', 4, 4)); // 4x4
const W4 = big.w;
const H4 = big.h;
const wide = (id: string, x: number, y: number) => ({ ...boxOf(kallax(id, 4, 2)), x, y });
const tall = (id: string, x: number) => ({ ...boxOf(kallax(id, 2, 4)), x });

/** La pared del usuario, ya montada. */
function wall(): Box[] {
  const t1 = tall('t1', W4);
  const t2 = tall('t2', W4 + t1.w);
  return [big, wide('top1', 0, H4), t1, t2, wide('top2', W4 + (2 * t1.w - wide('x', 0, 0).w) / 2, H4)];
}
const by = (boxes: Box[], id: string) => boxes.find((b) => b.id === id)!;
const without = (boxes: Box[], ids: string[]) => boxes.filter((b) => !ids.includes(b.id));
const noOverlaps = (boxes: Box[]) => boxes.every((a) => boxes.every((b) => a === b || !collides(a, b)));

describe('gravedad', () => {
  it('al soltar en el aire cae al suelo', () => {
    const shelf = wide('n', 0, 0);
    expect(place([shelf], { x: 500, y: 120 }, [big], { mode: 'gravity', thresholdCm: 8 }).y).toBe(0);
  });

  it('soltada encima de la 4x4 se apoya en ella y se imanta al borde izquierdo', () => {
    const shelf = wide('n', 400, 0);
    const spot = place([shelf], { x: 5, y: H4 - 10 }, [big], { mode: 'gravity', thresholdCm: 8 });
    expect(spot).toMatchObject({ x: 0, y: H4, overlaps: false });
    expect(spot.guides).toContainEqual(expect.objectContaining({ axis: 'x', at: 0 }));
    expect(spot.guides).toContainEqual(expect.objectContaining({ axis: 'x', at: W4, kind: 'edge' }));
    expect(spot.guides).toContainEqual(expect.objectContaining({ axis: 'y', at: H4, kind: 'touch' }));
  });

  it('nunca se solapa: si abajo no cabe, sube encima', () => {
    const shelf = tall('n', 400);
    const spot = place([shelf], { x: 20, y: 0 }, [big], { mode: 'gravity', thresholdCm: 8 });
    expect(spot.y).toBe(H4);
    expect(spot.overlaps).toBe(false);
  });

  it('se imanta pegada al lado de la vecina', () => {
    const shelf = tall('n', 400);
    const spot = place([shelf], { x: W4 + 6, y: 0 }, [big], { mode: 'gravity', thresholdCm: 8 });
    expect(spot).toMatchObject({ x: W4, y: 0 });
    expect(spot.guides).toContainEqual(expect.objectContaining({ axis: 'x', at: W4, kind: 'touch' }));
  });

  it('con el umbral de dedo imanta desde más lejos', () => {
    const shelf = tall('n', 400);
    expect(place([shelf], { x: W4 + 15, y: 0 }, [big], { mode: 'gravity', thresholdCm: 8 }).x).toBe(W4 + 15);
    expect(place([shelf], { x: W4 + 15, y: 0 }, [big], { mode: 'gravity', thresholdCm: 20 }).x).toBe(W4);
  });

  it('la 4x2 se centra sobre las dos 2x4 y se apoya en las dos', () => {
    const boxes = wall();
    const t1 = by(boxes, 't1');
    const top = wide('n', 600, 0);
    const center = t1.x + t1.w - top.w / 2;
    const spot = place([top], { x: center + 0.6, y: 100 }, without(boxes, ['top2']), { mode: 'gravity', thresholdCm: 8 });
    expect(spot.x).toBeCloseTo(center, 1);
    expect(spot.y).toBeCloseTo(H4, 1);
    expect(spot.guides).toContainEqual(expect.objectContaining({ axis: 'x', kind: 'center' }));
    expect(spot.guides.filter((g) => g.axis === 'y' && g.kind === 'touch')).toHaveLength(2);
  });

  it('los niveles de apoyo son el suelo y los techos de lo que hay debajo, sin solaparse', () => {
    const shelf = wide('n', 0, 0);
    expect(restingLevels([shelf], 0, [big])).toEqual([Math.round(H4 * 10) / 10]);
    expect(restingLevels([shelf], 400, [big])).toEqual([0]);
  });
});

describe('modo libre', () => {
  it('se queda colgada donde se suelta y avisa si se solapa', () => {
    const shelf = wide('n', 400, 0);
    expect(place([shelf], { x: 400, y: 120 }, [big], { mode: 'free', thresholdCm: 8 })).toMatchObject({ x: 400, y: 120, overlaps: false });
    expect(place([shelf], { x: 20, y: 40 }, [big], { mode: 'free', thresholdCm: 8 }).overlaps).toBe(true);
  });

  it('imanta también en vertical (alineada con el techo de la vecina)', () => {
    const shelf = wide('n', 400, 0);
    const spot = place([shelf], { x: 300, y: H4 - shelf.h + 4 }, [big], { mode: 'free', thresholdCm: 8 });
    expect(spot.y).toBeCloseTo(H4 - shelf.h, 1);
  });
});

describe('pilas', () => {
  it('lo de encima viaja con la de abajo, salvo si también se apoya en otra', () => {
    const boxes = wall();
    expect(stackOf('big', boxes)).toEqual(['big', 'top1']);
    expect(stackOf('t1', boxes)).toEqual(['t1']);
    expect(stackOf('top1', boxes)).toEqual(['top1']);
  });

  it('al arrastrar la 4x4 con su 4x2, ninguna de las dos se solapa con nada', () => {
    const boxes = wall();
    const ids = stackOf('big', boxes);
    const members = ids.map((id) => by(boxes, id));
    const others = without(boxes, ids);
    const spot = place(members, { x: 30, y: 0 }, others, { mode: 'gravity', thresholdCm: 8 });
    const dx = spot.x - big.x;
    const dy = spot.y - big.y;
    const after = [...others, ...members.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy }))];
    expect(noOverlaps(after)).toBe(true);
  });

  it('si se quita la de abajo, lo que tenía encima cae', () => {
    const boxes = wall();
    expect(settleAfterRemoval(['big'], boxes)).toEqual([{ id: 'top1', x: 0, y: 0 }]);
    // La 4x2 sobre las dos 2x4 sigue apoyada en la otra.
    expect(settleAfterRemoval(['t1'], boxes)).toEqual([]);
  });
});

describe('flechas', () => {
  it('a la derecha se para en el punto de imán que haya por el camino', () => {
    const shelf = tall('n', W4 + 5);
    // Paso de 10 cm, pero a 5 cm está pegada a la 4x4: se para ahí… hacia la izquierda.
    expect(nudge([shelf], 'left', 10, [big], 'gravity')).toEqual({ x: Math.round(W4 * 10) / 10, y: 0 });
    expect(nudge([shelf], 'right', 10, [big], 'gravity')).toEqual({ x: Math.round((W4 + 15) * 10) / 10, y: 0 });
  });

  it('con gravedad, arriba y abajo saltan de nivel de apoyo', () => {
    const shelf = wide('n', 0, 0);
    expect(nudge([shelf], 'up', 10, [], 'gravity')).toBeNull();
    const onTop = { ...shelf, y: H4 };
    expect(nudge([onTop], 'down', 10, [big], 'gravity')).toBeNull();
    const aside = { ...shelf, x: 400 };
    expect(nudge([aside], 'up', 10, [big], 'gravity')).toBeNull();
    // Una colgada (de modo libre) baja al suelo con ↓.
    expect(nudge([{ ...aside, y: 50 }], 'down', 10, [big], 'gravity')).toEqual({ x: 400, y: 0 });
    // Debajo de la 4x2 colgada sobre la 4x4 hay hueco: ↓ la deja en la 4x4 y ↑ vuelve arriba del todo.
    const hanging = { ...shelf, y: H4 + 40 };
    expect(nudge([hanging], 'down', 10, [big], 'gravity')).toEqual({ x: 0, y: Math.round(H4 * 10) / 10 });
  });

  it('al salirse por el borde de la de abajo, cae', () => {
    const top = wide('n', 0, H4);
    let pos = { x: top.x, y: top.y };
    for (let i = 0; i < 30; i++) pos = nudge([{ ...top, ...pos }], 'right', 10, [big], 'gravity') ?? pos;
    expect(pos.y).toBe(0);
    expect(pos.x).toBeGreaterThan(W4 - 1);
  });

  it('no pasa de la esquina izquierda del muro', () => {
    expect(nudge([wide('n', 0, 0)], 'left', 10, [], 'gravity')).toBeNull();
  });
});

describe('etiquetas', () => {
  it('no se tapan: la de la estantería con otra encima va dentro', () => {
    const boxes = wall();
    const names = { big: 'Kallax grande', top1: 'Encima', t1: 'Torre izquierda del salón', t2: 'Torre derecha', top2: 'Encima 2' } as Record<string, string>;
    const labels = placeLabels(boxes.map((b) => ({ ...b, name: names[b.id]! })), { charW: 4.2, pad: 4, h: 13, gap: 2 });
    expect(labels.find((l) => l.id === 'big')!.inside).toBe(true);
    expect(labels.find((l) => l.id === 'top1')!.inside).toBe(false);
    for (const a of labels) {
      const box = by(boxes, a.id);
      expect(a.w).toBeLessThanOrEqual(box.w);
      for (const b of labels) if (a !== b) expect(collides(a, b)).toBe(false);
      // Encima no pisa otras estanterías.
      if (!a.inside) for (const o of boxes) if (o.id !== a.id) expect(collides(a, o)).toBe(false);
    }
    expect(labels.find((l) => l.id === 't1')!.text.endsWith('…')).toBe(true);
  });
});

describe('habitaciones y muros', () => {
  it('agrupa por habitación y muro, con los muros en orden natural', () => {
    const shelves = [
      kallax('a', 1, 1, { wall: 'Pared 10' }),
      kallax('b', 1, 1),
      kallax('c', 1, 1, { room: 'Despacho' }),
      kallax('d', 1, 1, { wall: 'Pared 2' }),
    ];
    const groups = groupByWall(shelves, (s) => s);
    expect(groups.map((g) => [g.room, g.walls.map((w) => [w.wall, w.items.map((s) => s.id)])])).toEqual([
      ['Salón', [['Pared 1', ['b']], ['Pared 2', ['d']], ['Pared 10', ['a']]]],
      ['Despacho', [['Pared 1', ['c']]]],
    ]);
    expect(wallsIn(shelves, ' Salón ')).toEqual(['Pared 1', 'Pared 2', 'Pared 10']);
    expect(nextWallName(['Pared 1', 'Pared 2', 'Pared 10'])).toBe('Pared 3');
  });

  it('cambiar de muro se lleva lo de encima y lo deja en el suelo, a la derecha de lo que haya', () => {
    const shelves = [
      kallax('big', 4, 4),
      kallax('top1', 4, 2, { y: H4 }),
      kallax('other', 2, 4, { wall: 'Pared 2', x: 20 }),
    ];
    const otherW = boxOf(shelves[2]!).w;
    expect(moveToWall(shelves, 'big', 'Salón', 'Pared 2')).toEqual([
      { id: 'big', x: Math.round((20 + otherW + 10) * 10) / 10, y: 0, room: 'Salón', wall: 'Pared 2' },
      { id: 'top1', x: Math.round((20 + otherW + 10) * 10) / 10, y: Math.round(H4 * 10) / 10, room: 'Salón', wall: 'Pared 2' },
    ]);
    // Solo la de arriba: la de abajo se queda.
    expect(moveToWall(shelves, 'top1', 'Salón', 'Pared 3')).toEqual([{ id: 'top1', x: 0, y: 0, room: 'Salón', wall: 'Pared 3' }]);
    expect(moveToWall(shelves, 'big', ' Salón', 'Pared 1')).toEqual([]);
  });
});
