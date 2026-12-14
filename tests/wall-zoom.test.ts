// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import { cameraOn, fitCamera, fitScale, MAX_SCALE, panBy, zoomAt } from '../src/features/shelves/wallZoom';

const wall = { x: 100, y: -280, w: 300, h: 290 };
const view = { w: 600, h: 400 };
/** Punto del muro que se ve en un píxel. */
const at = (c: { x: number; y: number; scale: number }, p: { x: number; y: number }) =>
  [c.x + (p.x - view.w / 2) / c.scale, c.y + (p.y - view.h / 2) / c.scale];

describe('zoom de la pared', () => {
  it('empieza viéndose todo y centrado', () => {
    expect(fitCamera(wall, view)).toEqual({ x: 250, y: -135, scale: 400 / 290 });
  });

  it('al acercar, el punto bajo el dedo no se mueve', () => {
    const c = zoomAt(fitCamera(wall, view), 6, { x: 300, y: 200 }, wall, view);
    const p = { x: 350, y: 120 };
    const closer = zoomAt(c, 1.5, p, wall, view);
    at(closer, p).forEach((v, i) => expect(v).toBeCloseTo(at(c, p)[i]!, 6));
  });

  it('ni se aleja más que la pared entera ni pasa del máximo', () => {
    const c = fitCamera(wall, view);
    expect(zoomAt(c, 0.1, { x: 0, y: 0 }, wall, view)).toEqual(c);
    expect(zoomAt(c, 1000, { x: 0, y: 0 }, wall, view).scale).toBe(MAX_SCALE);
  });

  it('no se puede arrastrar fuera de la pared', () => {
    const c = panBy(cameraOn({ x: 200, y: -200, w: 50, h: 50 }, wall, view), 1e5, -1e5, wall, view);
    expect(c.x - view.w / c.scale / 2).toBeCloseTo(wall.x, 6);
    expect(c.y + view.h / c.scale / 2).toBeCloseTo(wall.y + wall.h, 6);
  });

  it('encuadra una caja', () => {
    const c = cameraOn({ x: 200, y: -200, w: 50, h: 50 }, wall, view);
    expect(c).toEqual({ x: 225, y: -175, scale: 8 });
    expect(c.scale).toBeGreaterThan(fitScale(wall, view));
  });
});
