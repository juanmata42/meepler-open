// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { ImportGame } from '../../../shared/types';
import { t } from '../../i18n';

export const EXAMPLE = JSON.stringify(
  {
    games: [
      {
        name: 'Azul', minPlayers: 2, maxPlayers: 4, setupMin: 3, playMin: 40, teardownMin: 3,
        boxWCm: 26, boxHCm: 26, boxDCm: 7, colorPrimary: '#1d6fb8', playedStatus: 'last_year',
        tags: [{ kind: 'genre', name: 'Abstracto' }],
        ratings: [{ personName: 'Ana', rating: 8 }],
      },
      { name: 'Azul: fichas de cristal', expansionOf: 'Azul', family: 'Azul' },
      { name: 'Manual del Jugador', kind: 'book', boxWCm: 22, boxHCm: 28, boxDCm: 2.5, family: 'Dungeons & Dragons' },
    ],
  },
  null,
  2,
);

/** Admite JSON ({ games: [...] } o una lista) o texto con un nombre por línea. */
export function parseImport(text: string): ImportGame[] {
  const clean = text.trim();
  if (!clean) return [];
  if (!/^[[{]/.test(clean)) {
    return clean.split('\n').map((line) => line.trim()).filter(Boolean).map((name) => ({ name }));
  }
  let json: unknown;
  try {
    json = JSON.parse(clean);
  } catch {
    throw new Error(t('El JSON está mal escrito. Revisad comas y llaves.'));
  }
  const games = Array.isArray(json) ? json : (json as { games?: unknown }).games;
  if (!Array.isArray(games)) throw new Error(t('Falta la lista "games".'));
  if (games.some((g) => typeof g?.name !== 'string' || !g.name.trim())) throw new Error(t('Todos los juegos necesitan "name".'));
  return games as ImportGame[];
}
