// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { forgottenScore } from '../../../shared/played';
import type { Game, Person, Play } from '../../../shared/types';
import { averageRating, daysSince, daysWithout, localDay, totalMinutes } from '../library/format';
import { locale } from '../../i18n';

/** Días sin salir a la mesa a partir de los cuales un juego "coge polvo". */
export const DUSTY_DAYS = 60;

/**
 * Sin estrenar o sin jugar desde hace tiempo, los más olvidados primero. Sin partidas apuntadas cuenta
 * lo respondido al revisar el catálogo ("este último año" o "hace más de un año", con días estimados).
 */
export function dustyGames(games: Game[]): Game[] {
  const forgotten = new Map(games.map((g) => [g.id, forgottenScore(g, daysSince)]));
  return games
    .filter((g) => !g.archived && !g.isExpansion && g.kind !== 'book' && forgotten.get(g.id)! >= DUSTY_DAYS)
    .sort((a, b) => forgotten.get(b.id)! - forgotten.get(a.id)! || (averageRating(b) ?? 0) - (averageRating(a) ?? 0));
}

/** De los olvidados que admiten a todos, primero los mejor valorados (sin valorar cuenta como un 6). */
export function suggestions(dusty: Game[], players: number): Game[] {
  const score = (g: Game) => {
    const days = daysWithout(g);
    return (averageRating(g) ?? 6) + (days === null ? 1 : Math.min(days / 120, 2));
  };
  return dusty
    .filter((g) => (g.minPlayers ?? 0) <= players && (g.maxPlayers ?? 99) >= players)
    .sort((a, b) => score(b) - score(a));
}

/** Estadísticas de partidas. Las de libros (un manual de rol) se apuntan, pero aquí no cuentan. */
export function playStats(allPlays: Play[], games: Map<string, Game>, people: Person[]) {
  const plays = allPlays.filter((p) => games.get(p.gameId)?.kind !== 'book');
  const byGame = new Map<string, number>();
  let minutes = 0;
  for (const play of plays) {
    byGame.set(play.gameId, (byGame.get(play.gameId) ?? 0) + 1);
    const game = games.get(play.gameId);
    // El tiempo real si se apuntó; si no, el estimado del juego.
    const real = (play.setupMin ?? 0) + (play.playMin ?? 0) + (play.teardownMin ?? 0);
    minutes += play.playMin !== null ? real : ((game && totalMinutes(game)) ?? 0);
  }

  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(`${localDay().slice(0, 7)}-15T12:00:00`);
    date.setMonth(date.getMonth() - (5 - i));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: date.toLocaleDateString(locale, { month: 'long' }),
      count: plays.filter((p) => p.playedOn.startsWith(key)).length,
    };
  });

  const coop = plays.filter((p) => p.coopWon !== null);
  return {
    total: plays.length,
    recent: plays.filter((p) => daysSince(p.playedOn) < 30).length,
    hours: Math.round(minutes / 60),
    distinct: byGame.size,
    wins: people.map((person) => ({ person, count: plays.filter((p) => p.winnerPersonId === person.id).length })),
    coopWon: coop.filter((p) => p.coopWon).length,
    coopTotal: coop.length,
    months,
    top: [...byGame]
      .flatMap(([id, count]) => (games.has(id) ? [{ game: games.get(id)!, count }] : []))
      .sort((a, b) => b.count - a.count || a.game.name.localeCompare(b.game.name, locale))
      .slice(0, 5),
  };
}
