// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { daysWithoutPlay, playedKind } from '../../../shared/played';
import { totalMinutes } from '../../../shared/recommend';
import type { Game } from '../../../shared/types';
import { locale, t } from '../../i18n';

export { totalMinutes };

/** Hoy (o hace `back` días) en la zona del móvil, 'YYYY-MM-DD'. */
export function localDay(back = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const daysSince = (day: string) => Math.max(0, Math.round((Date.parse(localDay()) - Date.parse(day)) / 86_400_000));

export function ago(day: string): string {
  const days = daysSince(day);
  if (days === 0) return t('hoy');
  if (days === 1) return t('ayer');
  if (days < 60) return t('hace {n} días', { n: days });
  if (days < 365) return t('hace {n} meses', { n: Math.floor(days / 30) });
  return days < 730 ? t('hace más de un año') : t('hace {n} años', { n: Math.floor(days / 365) });
}

type Played = Pick<Game, 'lastPlayedOn' | 'playedStatus'>;

/** Días sin jugar (estimados si no hay partidas apuntadas); null si está sin estrenar. */
export const daysWithout = (game: Played) => daysWithoutPlay(game, daysSince);

/** La partida apuntada manda; si no, lo respondido al revisar el catálogo. */
export function lastPlayedText(game: Played): string {
  const kind = playedKind(game);
  if (kind === 'never') return t('Todavía sin estrenar');
  if (kind === 'last_year') return t('Jugado este último año');
  if (kind === 'long_ago') return t('No jugáis desde hace más de un año');
  const days = daysSince(game.lastPlayedOn!);
  if (days === 0) return t('Jugasteis hoy');
  if (days === 1) return t('Jugasteis ayer');
  if (days < 60) return t('No jugáis desde hace {n} días', { n: days });
  if (days < 365) return t('No jugáis desde hace {n} meses', { n: Math.floor(days / 30) });
  return days < 730 ? t('No jugáis desde hace más de un año') : t('No jugáis desde hace {n} años', { n: Math.floor(days / 365) });
}

/** Corto, para listas: "hace 3 meses", "este último año", "sin estrenar". */
export function lastPlayedShort(game: Played): string {
  const kind = playedKind(game);
  if (kind === 'logged') return ago(game.lastPlayedOn!);
  return kind === 'last_year' ? t('este último año') : kind === 'long_ago' ? t('hace más de un año') : t('sin estrenar');
}

export const shortDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) !== localDay().slice(0, 4) && { year: 'numeric' }),
  });

export function playersText(g: Pick<Game, 'minPlayers' | 'maxPlayers'>): string | null {
  const { minPlayers: a, maxPlayers: b } = g;
  if (a === null && b === null) return null;
  if (a === b) return t('{n} jug.', { n: a! });
  if (a === null) return t('hasta {n} jug.', { n: b! });
  if (b === null) return t('{n}+ jug.', { n: a });
  return t('{a}–{b} jug.', { a, b });
}

export const averageRating = (g: Pick<Game, 'ratings'>) =>
  g.ratings.length ? g.ratings.reduce((s, r) => s + r.rating, 0) / g.ratings.length : null;

/** Minúsculas y sin tildes, para buscar. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
