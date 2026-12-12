// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "¿Habéis jugado?": cuándo salió un juego a la mesa por última vez, con o sin partidas apuntadas.
// Una partida apuntada manda; si no la hay, lo que se respondió al revisar el catálogo.
// Sin revisar (null) cuenta igual que "nunca": sin estrenar.
import type { Game, PlayedStatus } from './types';

export const PLAYED_STATUSES: readonly PlayedStatus[] = ['last_year', 'long_ago', 'never'];

/** Las respuestas, en el orden en que se preguntan. */
export const PLAYED_OPTIONS: ReadonlyArray<readonly [PlayedStatus, string]> = [
  ['last_year', 'Sí, este último año'],
  ['long_ago', 'Sí, hace más de un año'],
  ['never', 'Nunca'],
];

/** Días sin jugar que se suponen cuando no hay partidas apuntadas pero sí se sabe algo. */
export const ASSUMED_DAYS = { last_year: 180, long_ago: 540 } as const;

export type PlayedKind = 'logged' | 'last_year' | 'long_ago' | 'never';

type PlayedInfo = Pick<Game, 'lastPlayedOn'> & { playedStatus?: PlayedStatus | null };

export function playedKind(game: PlayedInfo): PlayedKind {
  if (game.lastPlayedOn) return 'logged';
  return game.playedStatus === 'last_year' || game.playedStatus === 'long_ago' ? game.playedStatus : 'never';
}

/** Días sin salir a la mesa (estimados si no hay partidas apuntadas); null si está sin estrenar. */
export function daysWithoutPlay(game: PlayedInfo, daysSince: (day: string) => number): number | null {
  const kind = playedKind(game);
  if (kind === 'logged') return daysSince(game.lastPlayedOn!);
  return kind === 'never' ? null : ASSUMED_DAYS[kind];
}

/** Para comparar: cuanto mayor, más olvidado (sin estrenar el que más). */
export function forgottenScore(game: PlayedInfo, daysSince: (day: string) => number): number {
  return daysWithoutPlay(game, daysSince) ?? Number.MAX_SAFE_INTEGER;
}
