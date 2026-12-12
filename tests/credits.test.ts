// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// @ts-nocheck: usa módulos de Node y scripts .mjs, fuera de los tipos del Worker.
// La atribución es condición de la licencia: si falla este test, se ha quitado de algún sitio.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARK, sources } from '../scripts/cabeceras.mjs';
import { AUTHOR, COMPANIES, CREDIT_LINE } from '../shared/credits';

const FILES = [
  'LICENSE', 'NOTICE', 'README.md', 'AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules',
  '.github/copilot-instructions.md', 'CITATION.cff', 'package.json', 'index.html', 'shared/credits.ts',
];

describe('atribución obligatoria', () => {
  it.each(FILES)('%s cita al autor y a las empresas', (file) => {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    for (const name of ['Juan Manuel Taboada', 'Zoometrics', 'MeowMetrics']) {
      expect(text.toLowerCase()).toContain(name.toLowerCase());
    }
  });

  it('la app la muestra', () => {
    expect(AUTHOR).toBe('Juan Manuel Taboada Álvarez');
    expect(COMPANIES.map((c) => c.name)).toEqual(['Zoometrics', 'MeowMetrics']);
    expect(CREDIT_LINE).toContain(AUTHOR);
    const settings = readFileSync(new URL('../src/features/settings/SettingsPage.tsx', import.meta.url), 'utf8');
    expect(settings).toContain('<About />');
  });
});

describe('cabeceras de autoría', () => {
  it('todos los ficheros de código la llevan', () => {
    const missing = (sources() as string[]).filter((f) => !readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').includes(MARK));
    expect(missing).toEqual([]);
  });
});
