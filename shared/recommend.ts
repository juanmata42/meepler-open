// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Recomendador sin IA: filtros imprescindibles y puntuación por reglas. Función pura y determinista.
import { playedKind } from './played';
import type { DeckCard, Game, Person, RecommenderWeights, SessionFilters, Swipe, Tag, TagKind } from './types';

export const DEFAULT_WEIGHTS: RecommenderWeights = {
  moodTag: 3,
  themeTag: 2.5,
  genreTag: 2,
  mechanicTag: 1.5,
  customTag: 1.5,
  personalTagWanted: 2,
  personalTag: 0.5,
  rating: 3,
  staleness: 2,
  staleDays: 90,
  neverPlayed: 2,
  bestPlayers: 1,
  swipe: 2,
  swipeHalfLifeDays: 30,
  deckSize: 15,
};

export interface RecommendInput {
  games: Game[];
  tags: Tag[];
  participants: Person[];
  filters: SessionFilters;
  /** Historial completo de swipes de sesiones anteriores. */
  swipes: Swipe[];
  weights?: Partial<RecommenderWeights>;
  now: Date;
}

const DAY_MS = 86_400_000;

const TAG_WEIGHT: Record<TagKind, keyof RecommenderWeights> = {
  mood: 'moodTag',
  theme: 'themeTag',
  genre: 'genreTag',
  mechanic: 'mechanicTag',
  custom: 'customTag',
};

/** Montaje + partida + recogida; null si no se sabe cuánto dura la partida. */
export function totalMinutes(game: Pick<Game, 'setupMin' | 'playMin' | 'teardownMin'>): number | null {
  if (game.playMin === null) return null;
  return (game.setupMin ?? 0) + game.playMin + (game.teardownMin ?? 0);
}

/** Filtros imprescindibles. Un dato sin registrar no excluye el juego. */
export function passesFilters(game: Game, filters: SessionFilters, players: number): boolean {
  // Una expansión no se saca a la mesa sola; un libro no se propone.
  if (game.archived || game.isExpansion || game.kind === 'book') return false;
  if (filters.excludeGameIds?.includes(game.id)) return false;
  if (game.minPlayers !== null && players < game.minPlayers) return false;
  if (game.maxPlayers !== null && players > game.maxPlayers) return false;
  const total = totalMinutes(game);
  if (filters.maxTotalMin !== undefined && total !== null && total > filters.maxTotalMin) return false;
  if (filters.cooperative !== undefined && game.cooperative !== filters.cooperative) return false;
  if (game.complexity !== null) {
    if (filters.minComplexity !== undefined && game.complexity < filters.minComplexity) return false;
    if (filters.maxComplexity !== undefined && game.complexity > filters.maxComplexity) return false;
  }
  return true;
}

function elapsed(days: number): string {
  if (days < 14) return `${days} días`;
  if (days < 60) return `${Math.floor(days / 7)} semanas`;
  if (days < 365) return `${Math.floor(days / 30)} meses`;
  return days < 730 ? 'más de un año' : `${Math.floor(days / 365)} años`;
}

function score(game: Game, input: RecommendInput, weights: RecommenderWeights, players: number): DeckCard {
  const { participants, filters, swipes, now } = input;
  // Cada razón lleva su aportación para enseñar primero la que más pesa.
  const reasons: Array<[number, string]> = [];
  let total = 0;
  const add = (points: number, reason?: string) => {
    total += points;
    if (reason && points !== 0) reasons.push([Math.abs(points), reason]);
  };
  const names = new Map(participants.map((p) => [p.id, p.name]));
  const wanted = new Set(filters.tagIds ?? []);
  const gameTagIds = new Set(game.tagIds);

  for (const tag of input.tags) {
    if (!gameTagIds.has(tag.id)) continue;
    if (tag.personId === null) {
      if (wanted.has(tag.id)) add(weights[TAG_WEIGHT[tag.kind]], `Encaja con lo que os apetece: ${tag.name}`);
    } else {
      const owner = names.get(tag.personId);
      if (owner === undefined) continue;
      add(wanted.has(tag.id) ? weights.personalTagWanted : weights.personalTag, `${owner} lo tiene como «${tag.name}»`);
    }
  }

  // Valoraciones: de -1 (un 1) a +1 (un 10), media de los participantes. Sin valorar cuenta 0.
  for (const { personId, rating } of game.ratings) {
    const name = names.get(personId);
    if (name === undefined) continue;
    const points = (weights.rating * ((rating - 5.5) / 4.5)) / participants.length;
    add(points, rating >= 8 ? `${name} le pone un ${rating}` : rating <= 4 ? `Ojo: ${name} le pone un ${rating}` : undefined);
  }

  // Una partida apuntada manda; sin ella, lo respondido al revisar el catálogo (sin revisar = sin estrenar).
  // "Hace más de un año" cuenta como olvidado del todo; "este último año", como medio olvidado.
  const kind = playedKind(game);
  if (kind === 'never') {
    add(weights.neverPlayed, 'Todavía sin estrenar');
  } else if (kind === 'long_ago') {
    add(weights.staleness, 'Hace más de un año que no sale a la mesa');
  } else if (kind === 'last_year') {
    add(weights.staleness * 0.5);
  } else {
    const days = Math.max(0, Math.floor((now.getTime() - Date.parse(game.lastPlayedOn!)) / DAY_MS));
    add(weights.staleness * Math.min(days / weights.staleDays, 1), days >= 14 ? `Hace ${elapsed(days)} que no sale a la mesa` : undefined);
  }

  if (game.bestPlayers === players) add(weights.bestPlayers, players === 1 ? 'Ideal en solitario' : `Ideal para ${players}`);

  // Swipes: cada uno pesa 0,5^(edad / vida media). El +1 del divisor evita que un único swipe antiguo cuente mucho.
  for (const person of participants) {
    let sum = 0;
    let mass = 0;
    for (const swipe of swipes) {
      if (swipe.personId !== person.id || swipe.gameId !== game.id) continue;
      const age = Math.max(0, (now.getTime() - Date.parse(swipe.createdAt)) / DAY_MS);
      const w = 0.5 ** (age / weights.swipeHalfLifeDays);
      sum += swipe.liked ? w : -w;
      mass += w;
    }
    const lean = sum / (mass + 1);
    add(
      (weights.swipe * lean) / participants.length,
      lean >= 0.25 ? `A ${person.name} le ha apetecido últimamente` : lean <= -0.25 ? `A ${person.name} no le ha apetecido últimamente` : undefined,
    );
  }

  const sentences = reasons.sort((a, b) => b[0] - a[0]).map(([, text]) => text);

  const minutes = totalMinutes(game);
  if (minutes === null) sentences.push('Duración sin registrar');
  else if (filters.maxTotalMin !== undefined) sentences.push(`Cabe en vuestro tiempo: ${minutes} min en total`);
  if (game.minPlayers === null && game.maxPlayers === null) sentences.push('Número de jugadores sin registrar');
  if (game.complexity === null && (filters.minComplexity !== undefined || filters.maxComplexity !== undefined)) {
    sentences.push('Complejidad sin registrar');
  }

  return { gameId: game.id, score: Math.round(total * 1000) / 1000, reasons: sentences };
}

/** Devuelve el mazo: juegos que cumplen los filtros, de mayor a menor puntuación. */
export function recommend(input: RecommendInput): DeckCard[] {
  const weights = { ...DEFAULT_WEIGHTS, ...input.weights };
  const players = input.filters.players ?? input.participants.length;
  const names = new Map(input.games.map((g) => [g.id, g.name]));
  return input.games
    .filter((game) => passesFilters(game, input.filters, players))
    .map((game) => score(game, input, weights, players))
    .sort((a, b) => b.score - a.score || names.get(a.gameId)!.localeCompare(names.get(b.gameId)!, 'es'))
    .slice(0, weights.deckSize);
}
