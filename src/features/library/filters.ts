// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Filtros y orden de la ludoteca. Dentro de un grupo suman (o); entre grupos se combinan (y).
// Un dato sin registrar no excluye el juego, igual que en el recomendador.
import { forgottenScore } from '../../../shared/played';
import type { Game, Tag } from '../../../shared/types';
import { averageRating, daysSince, plain, totalMinutes } from './format';
import { locale, t } from '../../i18n';

// Un solo Collator: localeCompare(…, locale) crea uno en cada comparación y con 200 juegos se nota.
const collator = new Intl.Collator(locale);

export const COLORS = [
  ['rojo', t('Rojo'), '#d62828'],
  ['naranja', t('Naranja'), '#f77f00'],
  ['amarillo', t('Amarillo'), '#ffc93c'],
  ['verde', t('Verde'), '#3a9d4f'],
  ['azul', t('Azul'), '#1f6fc2'],
  ['morado', t('Morado'), '#6a4c93'],
  ['rosa', t('Rosa'), '#e56b9a'],
  ['marron', t('Marrón'), '#8c5a2b'],
  ['negro', t('Negro'), '#1d1d1d'],
  ['claro', t('Blanco o gris'), '#d9d9d9'],
] as const;
export type ColorKey = (typeof COLORS)[number][0];

export function colorFamily(hex: string | null): ColorKey | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < 0.13) return 'negro';
  if (l > 0.88 || s < 0.15) return l < 0.3 ? 'negro' : 'claro';
  let h = d === 0 ? 0 : max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 345 || h < 14) return l > 0.7 ? 'rosa' : 'rojo';
  if (h < 45) return l < 0.45 ? 'marron' : 'naranja';
  if (h < 65) return l < 0.35 ? 'marron' : 'amarillo';
  if (h < 175) return 'verde';
  if (h < 245) return 'azul';
  if (h < 300) return 'morado';
  return 'rosa';
}

export const SORTS = [
  ['name', t('Orden: nombre')],
  ['stale', t('Orden: más tiempo sin jugar')],
  ['rating', t('Orden: mejor valorados')],
  ['plays', t('Orden: más jugados')],
  ['short', t('Orden: más cortos')],
  ['easy', t('Orden: más sencillos')],
  ['new', t('Orden: añadidos hace poco')],
  ['price', t('Orden: más caros')],
] as const;
export type SortKey = (typeof SORTS)[number][0];

export interface Filters {
  query: string;
  tagIds: string[];
  colors: ColorKey[];
  players: number | null;
  maxTotalMin: number | null;
  cooperative: boolean | null;
  archived: boolean;
  /** 'hide': solo juegos base; 'only': solo expansiones. */
  expansions: 'show' | 'hide' | 'only';
  /** 'hide': sin libros; 'only': solo libros (manuales de rol, libros de arte). */
  books: 'show' | 'hide' | 'only';
  sort: SortKey;
}

export const NO_FILTERS: Filters = {
  query: '', tagIds: [], colors: [], players: null, maxTotalMin: null, cooperative: null, archived: false, expansions: 'show', books: 'show', sort: 'name',
};

export const activeCount = (f: Filters) =>
  f.tagIds.length + f.colors.length + Number(f.players !== null) + Number(f.maxTotalMin !== null) +
  Number(f.cooperative !== null) + Number(f.archived) + Number(f.expansions !== 'show') + Number((f.books ?? 'show') !== 'show');

/** Las etiquetas personales forman un solo grupo ("propias") junto con las de tipo 'custom'. */
export const tagGroup = (tag: Tag) => (tag.personId || tag.kind === 'custom' ? 'own' : tag.kind);

export function applyFilters(games: Game[], tags: Tag[], f: Filters): Game[] {
  const query = plain(f.query.trim());
  const groups = new Map<string, string[]>();
  for (const tag of tags) {
    if (!f.tagIds.includes(tag.id)) continue;
    const key = tagGroup(tag);
    groups.set(key, [...(groups.get(key) ?? []), tag.id]);
  }

  const found = games.filter((g) => {
    if (g.archived !== f.archived) return false;
    if (f.expansions !== 'show' && !!g.isExpansion !== (f.expansions === 'only')) return false;
    if ((f.books ?? 'show') !== 'show' && (g.kind === 'book') !== (f.books === 'only')) return false;
    if (query && !plain(`${g.name} ${g.family ?? ''} ${g.contents ?? ''}`).includes(query)) return false;
    for (const ids of groups.values()) if (!ids.some((id) => g.tagIds.includes(id))) return false;
    if (f.colors.length && !f.colors.includes(colorFamily(g.colorPrimary)!)) return false;
    if (f.players !== null) {
      if (g.minPlayers !== null && f.players < g.minPlayers) return false;
      if (g.maxPlayers !== null && f.players > g.maxPlayers) return false;
    }
    const total = totalMinutes(g);
    if (f.maxTotalMin !== null && total !== null && total > f.maxTotalMin) return false;
    return f.cooperative === null || g.cooperative === f.cooperative;
  });

  const by: Record<SortKey, (g: Game) => number> = {
    name: () => 0,
    // Sin estrenar primero; sin partidas apuntadas, lo respondido al revisar el catálogo.
    stale: (g) => -forgottenScore(g, daysSince),
    rating: (g) => -(averageRating(g) ?? 0),
    plays: (g) => -g.playCount,
    short: (g) => totalMinutes(g) ?? 1e9,
    easy: (g) => g.complexity ?? 1e9,
    new: (g) => -Date.parse(g.createdAt),
    // Los que no tienen precio, al final.
    price: (g) => (g.priceEur === null ? Infinity : -g.priceEur),
  };
  const key = by[f.sort];
  return found.sort((a, b) => key(a) - key(b) || collator.compare(a.name, b.name));
}
