// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// @ts-nocheck: lee el código de src/ con Node, fuera de los tipos del Worker.
// La visita guiada (src/features/tour/steps.ts) tiene que seguir apuntando a pantallas y elementos que existen.
// Si falla: habéis movido, renombrado o quitado una ruta o un data-tour. Actualizad los pasos o el atributo.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TOUR_STEPS } from '../src/features/tour/steps';

const src = fileURLToPath(new URL('../src', import.meta.url));
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.tsx$/.test(name) ? [path] : [];
  });
const files = walk(src).map((path) => readFileSync(path, 'utf8'));
const routes = new Set(files.flatMap((text) => [...text.matchAll(/\bpath:\s*'([^']+)'/g)].map((m) => m[1])));
const targets = new Set(files.flatMap((text) => [...text.matchAll(/data-tour="([\w-]+)"/g)].map((m) => m[1])));

describe('visita guiada', () => {
  it('tiene pasos con título y texto cortos', () => {
    expect(TOUR_STEPS.length).toBeGreaterThan(5);
    for (const step of TOUR_STEPS) {
      expect(step.title.length).toBeLessThanOrEqual(40);
      expect(step.text.length).toBeLessThanOrEqual(140);
    }
  });

  it.each(TOUR_STEPS.map((s) => [s.target, s.route]))('el paso «%s» está en una ruta que existe (%s)', (_target, route) => {
    expect([...routes]).toContain(route);
  });

  it.each(TOUR_STEPS.map((s) => [s.target]))('data-tour="%s" sigue en el código', (target) => {
    expect([...targets]).toContain(target);
  });
});
