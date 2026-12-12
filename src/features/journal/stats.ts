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
export function playStats(allPlays: Play[], games: Map<string, Game>, people: Person[], guests: Person[] = []) {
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
    // Los de casa siempre; los invitados, si han ganado alguna.
    wins: [...people, ...guests]
      .map((person) => ({ person, count: plays.filter((p) => p.winnerPersonId === person.id).length }))
      .filter(({ person, count }) => count > 0 || people.includes(person)),
    coopWon: coop.filter((p) => p.coopWon).length,
    coopTotal: coop.length,
    months,
    top: [...byGame]
      .flatMap(([id, count]) => (games.has(id) ? [{ game: games.get(id)!, count }] : []))
      .sort((a, b) => b.count - a.count || a.game.name.localeCompare(b.game.name, locale))
      .slice(0, 5),
  };
}

/**
 * Con quién ha jugado `meId` (personas de casa e invitados) y cuántas partidas con cada uno,
 * de más a menos. Sin libros.
 */
export function companions(allPlays: Play[], games: Map<string, Game>, meId: string, players: Map<string, Person>) {
  const count = new Map<string, number>();
  for (const play of allPlays) {
    if (games.get(play.gameId)?.kind === 'book' || !play.personIds.includes(meId)) continue;
    for (const id of play.personIds) if (id !== meId && players.has(id)) count.set(id, (count.get(id) ?? 0) + 1);
  }
  return [...count]
    .map(([id, plays]) => ({ person: players.get(id)!, plays }))
    .sort((a, b) => b.plays - a.plays || a.person.name.localeCompare(b.person.name, locale));
}

/** Partidas con resultado (o con puntos) a partir de las cuales las estadísticas de un juego dicen algo. */
export const MIN_PLAYS_FOR_STATS = 3;

export interface PlayerRecord {
  personId: string;
  plays: number;
  wins: number;
  /** Las últimas partidas con ganador en las que jugó, de la más antigua a la más reciente: ¿ganó? */
  recent: boolean[];
  /** Puntos por partida, por orden de fecha. */
  scores: Array<{ playedOn: string; score: number }>;
  average: number | null;
  best: number | null;
}

/**
 * Cómo le va a cada uno en un juego. null si aún no hay datos suficientes: menos de
 * MIN_PLAYS_FOR_STATS partidas con ganador, con puntos o (en cooperativos) con resultado.
 * Solo salen quienes han jugado al menos dos veces.
 */
export function gameRecord(plays: Play[]) {
  const ordered = [...plays].sort((a, b) => a.playedOn.localeCompare(b.playedOn));
  const decided = ordered.filter((p) => p.winnerPersonId !== null);
  const scored = ordered.filter((p) => Object.keys(p.scores ?? {}).length > 0);
  const coop = ordered.filter((p) => p.coopWon !== null);
  if (Math.max(decided.length, scored.length, coop.length) < MIN_PLAYS_FOR_STATS) return null;

  const ids = [...new Set(ordered.flatMap((p) => p.personIds))];
  const players: PlayerRecord[] = ids
    .map((personId) => {
      const mine = ordered.filter((p) => p.personIds.includes(personId));
      const scores = mine.flatMap((p) => (p.scores?.[personId] === undefined ? [] : [{ playedOn: p.playedOn, score: p.scores[personId]! }]));
      return {
        personId,
        plays: mine.length,
        wins: mine.filter((p) => p.winnerPersonId === personId).length,
        recent: decided.filter((p) => p.personIds.includes(personId)).slice(-10).map((p) => p.winnerPersonId === personId),
        scores,
        average: scores.length ? scores.reduce((sum, s) => sum + s.score, 0) / scores.length : null,
        best: scores.length ? Math.max(...scores.map((s) => s.score)) : null,
      };
    })
    .filter((r) => r.plays >= 2)
    .sort((a, b) => b.wins - a.wins || b.plays - a.plays);

  return {
    players,
    /** Hay bastantes partidas con puntos para pintar su evolución. */
    scoredPlays: scored.length,
    coop: coop.length >= MIN_PLAYS_FOR_STATS ? { won: coop.filter((p) => p.coopWon).length, total: coop.length, recent: coop.slice(-10).map((p) => p.coopWon!) } : null,
  };
}
