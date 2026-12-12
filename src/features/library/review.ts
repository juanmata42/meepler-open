// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Revisar catálogo" sin React: qué juegos se revisan, en qué orden y qué se ha saltado.
import type { Game } from '../../../shared/types';
import { locale } from '../../i18n';

// Un solo Collator: localeCompare(…, locale) crea uno en cada comparación y con 200 juegos se nota.
const collator = new Intl.Collator(locale);

/** Se revisan los juegos base no archivados sin partidas apuntadas (si las hay, mandan ellas). */
export const reviewable = (g: Game) => !g.archived && !g.isExpansion && g.kind !== 'book' && g.playCount === 0;

/** Cuántos hay que revisar y cuántos quedan sin contestar. */
export function reviewCounts(games: Game[]) {
  let total = 0;
  let pending = 0;
  for (const g of games) {
    if (!reviewable(g)) continue;
    total++;
    if (g.playedStatus === null || g.playedStatus === undefined) pending++;
  }
  return { total, pending };
}

/**
 * Cola de la revisión: los que quedan sin contestar por orden alfabético y, al final, los saltados
 * en el orden en que se saltaron. Así, al volver, se sigue donde se dejó.
 */
export function reviewQueue(games: Game[], skipped: readonly string[]): Game[] {
  const pending = games
    .filter((g) => reviewable(g) && (g.playedStatus ?? null) === null)
    .sort((a, b) => collator.compare(a.name, b.name));
  const byId = new Map(pending.map((g) => [g.id, g]));
  const later = new Set(skipped);
  return [...pending.filter((g) => !later.has(g.id)), ...skipped.flatMap((id) => byId.get(id) ?? [])];
}
