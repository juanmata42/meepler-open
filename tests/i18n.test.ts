// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// @ts-nocheck: usa módulos de Node y scripts .mjs, fuera de los tipos del Worker.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { collectKeys } from '../scripts/i18n-keys.mjs';
import { LANGS } from '../src/i18n/langs';

const keys: string[] = collectKeys();
const marks = (s: string) => (s.match(/\{\w+\}|\*/g) ?? []).sort();

describe('traducciones', () => {
  it.each(LANGS.map((l) => l.id).filter((id) => id !== 'es'))('%s está completo y conserva las variables', (id) => {
    const dict = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${id}.json`, import.meta.url), 'utf8')) as Record<string, string>;
    expect(keys.filter((k) => !dict[k])).toEqual([]);
    expect(keys.filter((k) => dict[k] && String(marks(dict[k]!)) !== String(marks(k)))).toEqual([]);
  });
});
