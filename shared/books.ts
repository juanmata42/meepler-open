// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Libros en la estantería (manuales de rol, libros de arte): sin medidas, un libro grande típico.
import type { Game } from './types';

/** Tapa de 21,6 × 28 cm y 3 cm de lomo: como un manual de rol de tapa dura. */
export const TYPICAL_BOOK = { boxWCm: 21.6, boxHCm: 28, boxDCm: 3 } as const;

/** Los libros sin medidas toman las de un libro típico (si no, se verían y ordenarían como cajas). */
export function withBookSizes(games: Game[]): Game[] {
  return games.map((g) =>
    g.kind === 'book' && (g.boxWCm === null || g.boxHCm === null || g.boxDCm === null)
      ? { ...g, boxWCm: g.boxWCm ?? TYPICAL_BOOK.boxWCm, boxHCm: g.boxHCm ?? TYPICAL_BOOK.boxHCm, boxDCm: g.boxDCm ?? TYPICAL_BOOK.boxDCm }
      : g,
  );
}
