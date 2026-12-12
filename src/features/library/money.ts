// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Lo invertido en la ludoteca. Cuenta lo que tenéis (sin archivados).
import { playedKind } from '../../../shared/played';
import type { Game, PriceType } from '../../../shared/types';
import { locale, t } from '../../i18n';

export const PRICE_TYPES: ReadonlyArray<readonly [PriceType, string]> = [
  ['current', t('Actual')],
  ['launch', t('De salida')],
  ['estimated', t('Estimado')],
];

const sum = (games: Game[]) => games.reduce((total, g) => total + (g.priceEur ?? 0), 0);

export const euros = (n: number, decimals = n % 1 === 0 ? 0 : 2) =>
  n.toLocaleString(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export function moneyStats(all: Game[]) {
  const owned = all.filter((g) => !g.archived);
  const priced = owned.filter((g) => g.priceEur !== null);
  const books = priced.filter((g) => g.kind === 'book');
  const expansions = priced.filter((g) => g.kind !== 'book' && g.isExpansion);
  const bases = priced.filter((g) => g.kind !== 'book' && !g.isExpansion);

  // Coste por partida de los más jugados: el juego con sus expansiones, entre las partidas apuntadas.
  const withExpansions = (g: Game) => (g.priceEur ?? 0) + sum(owned.filter((e) => e.baseGameId === g.id));
  const perPlay = owned
    .filter((g) => g.kind !== 'book' && !g.isExpansion && g.playCount > 0 && withExpansions(g) > 0)
    .sort((a, b) => b.playCount - a.playCount || a.name.localeCompare(b.name, locale))
    .slice(0, 5)
    .map((game) => ({ game, cost: withExpansions(game), perPlay: withExpansions(game) / game.playCount }));

  return {
    total: sum(priced),
    priced: priced.length,
    /** Sin precio apuntado. */
    missing: owned.filter((g) => g.priceEur === null),
    groups: [
      { key: 'games', total: sum(bases), count: bases.length },
      { key: 'expansions', total: sum(expansions), count: expansions.length },
      { key: 'books', total: sum(books), count: books.length },
    ] as const,
    /** Cuánto de ese total es a ojo. */
    estimated: sum(priced.filter((g) => g.priceType === 'estimated')),
    /** En juegos (no expansiones ni libros) todavía sin estrenar. */
    unplayed: sum(bases.filter((g) => playedKind(g) === 'never')),
    priciest: [...priced].sort((a, b) => b.priceEur! - a.priceEur! || a.name.localeCompare(b.name, locale)).slice(0, 5),
    perPlay,
  };
}
