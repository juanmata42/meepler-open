// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import { recommend, type RecommendInput } from '../shared/recommend';
import type { Game, Person, Swipe, Tag } from '../shared/types';

const now = new Date('2026-12-12T20:00:00Z');
const leo: Person = { id: 'leo', name: 'Leo', color: '#000' };
const eva: Person = { id: 'eva', name: 'Eva', color: '#111' };

const game = (id: string, extra: Partial<Game> = {}): Game => ({
  id, name: id, bggId: null, year: null, imageUrl: null, minPlayers: 2, maxPlayers: 4, bestPlayers: null, minAge: null,
  complexity: 2, setupMin: 5, playMin: 30, teardownMin: 5, cooperative: false, boxWCm: null, boxHCm: null, boxDCm: null,
  colorPrimary: null, colorSecondary: null, description: null, notes: null, archived: false, shape: 'box', homemade: false, contents: null, isExpansion: false, baseGameId: null, family: null, playedStatus: null, kind: 'game', priceEur: null, priceType: null, createdAt: '', updatedAt: '',
  tagIds: [], ratings: [], placement: null, lastPlayedOn: '2026-12-12', playCount: 1,
  ...extra,
});

const deck = (games: Game[], extra: Partial<RecommendInput> = {}) =>
  recommend({ games, tags: [], participants: [leo, eva], filters: {}, swipes: [], now, ...extra });
const ids = (games: Game[], extra: Partial<RecommendInput> = {}) => deck(games, extra).map((c) => c.gameId);

const swipe = (gameId: string, liked: boolean, createdAt: string, personId = 'eva'): Swipe => ({ personId, gameId, liked, createdAt });

describe('filtros imprescindibles', () => {
  it('por jugadores (por defecto, los participantes) y archivados', () => {
    const games = [game('vale'), game('solo', { maxPlayers: 1 }), game('grupo', { minPlayers: 3 }), game('viejo', { archived: true })];
    expect(ids(games)).toEqual(['vale']);
    expect(ids(games, { filters: { players: 3 } })).toEqual(['grupo', 'vale']);
  });

  it('los libros no se proponen nunca', () => {
    expect(ids([game('catan'), game('manual', { kind: 'book' }), game('arte', { kind: 'book', playCount: 0, lastPlayedOn: null })])).toEqual(['catan']);
  });

  it('las expansiones no se proponen sueltas', () => {
    const games = [game('base'), game('exp', { isExpansion: true, baseGameId: 'base' }), game('huerfana', { isExpansion: true })];
    expect(ids(games)).toEqual(['base']);
  });

  it('el tiempo suma montaje, partida y recogida', () => {
    const games = [game('justo'), game('montaje-largo', { setupMin: 20 })];
    expect(ids(games, { filters: { maxTotalMin: 40 } })).toEqual(['justo']);
  });

  it('cooperativo y complejidad', () => {
    const games = [game('versus'), game('coop', { cooperative: true }), game('duro', { complexity: 4.2 })];
    expect(ids(games, { filters: { cooperative: true } })).toEqual(['coop']);
    expect(ids(games, { filters: { maxComplexity: 3 } })).toEqual(['coop', 'versus']);
    expect(ids(games, { filters: { minComplexity: 3 } })).toEqual(['duro']);
  });

  it('excluye los juegos ya vistos', () => {
    expect(ids([game('a'), game('b'), game('c')], { filters: { excludeGameIds: ['a', 'c'] } })).toEqual(['b']);
  });

  it('un dato sin registrar no excluye, pero se avisa', () => {
    const [card] = deck([game('nuevo', { playMin: null })], { filters: { maxTotalMin: 10 } });
    expect(card?.reasons).toContain('Duración sin registrar');
  });
});

describe('puntuación', () => {
  const tags: Tag[] = [
    { id: 'relax', kind: 'mood', name: 'Relajado', personId: null },
    { id: 'fav', kind: 'custom', name: 'Favorito', personId: 'eva' },
    { id: 'otro', kind: 'custom', name: 'De Ana', personId: 'ana' },
  ];

  it('premia lo que apetece y lo explica', () => {
    const [first] = deck([game('a'), game('b', { tagIds: ['relax'] })], { tags, filters: { tagIds: ['relax'] } });
    expect(first?.gameId).toBe('b');
    expect(first?.reasons).toContain('Encaja con lo que os apetece: Relajado');
  });

  it('las etiquetas personales solo cuentan si participa su dueño', () => {
    const games = [game('a', { tagIds: ['otro'] }), game('b', { tagIds: ['fav'] })];
    const [first, second] = deck(games, { tags });
    expect(first?.gameId).toBe('b');
    expect(first?.reasons).toContain('Eva lo tiene como «Favorito»');
    expect(second?.score).toBe(0);
  });

  it('valoraciones', () => {
    const games = [game('a', { ratings: [{ personId: 'leo', rating: 3 }] }), game('b', { ratings: [{ personId: 'eva', rating: 9 }] })];
    expect(ids(games)).toEqual(['b', 'a']);
    expect(deck(games)[0]?.reasons).toContain('Eva le pone un 9');
  });

  it('tiempo sin jugarse', () => {
    const games = [game('reciente'), game('olvidado', { lastPlayedOn: '2026-06-01' }), game('nuevo', { lastPlayedOn: null })];
    expect(ids(games)).toEqual(['nuevo', 'olvidado', 'reciente']);
    expect(deck(games)[1]?.reasons).toContain('Hace 6 meses que no sale a la mesa');
  });

  it('sin partidas apuntadas cuenta lo respondido al revisar el catálogo; una partida manda', () => {
    const none = { lastPlayedOn: null, playCount: 0 };
    const games = [
      game('reciente'),
      game('este-año', { ...none, playedStatus: 'last_year' }),
      game('hace-años', { ...none, playedStatus: 'long_ago' }),
      game('nunca', { ...none, playedStatus: 'never' }),
      game('sin-revisar', none),
      // Dice "nunca", pero tiene una partida de hoy: manda la partida.
      game('apuntado', { playedStatus: 'never' }),
    ];
    // Por pesos (sin estrenar 2, olvidado 2): sin estrenar y "hace años" arriba, "este año" a medias.
    const cards = deck(games, { weights: { neverPlayed: 3 } });
    expect(cards.map((c) => c.gameId)).toEqual(['nunca', 'sin-revisar', 'hace-años', 'este-año', 'apuntado', 'reciente']);
    const byId = new Map(cards.map((c) => [c.gameId, c]));
    expect(byId.get('nunca')?.score).toBe(3);
    expect(byId.get('sin-revisar')?.reasons).toContain('Todavía sin estrenar');
    expect(byId.get('hace-años')?.reasons).toContain('Hace más de un año que no sale a la mesa');
    expect(byId.get('hace-años')?.score).toBe(2);
    expect(byId.get('este-año')?.score).toBe(1);
    expect(byId.get('apuntado')?.score).toBe(0);
    expect(byId.get('apuntado')?.reasons.join()).not.toContain('estrenar');
  });

  it('el historial de swipes pesa menos cuanto más antiguo', () => {
    const games = [game('a'), game('b'), game('c')];
    const swipes = [swipe('a', false, '2026-12-11T00:00:00Z'), swipe('b', false, '2026-10-11T00:00:00Z')];
    expect(ids(games, { swipes })).toEqual(['c', 'b', 'a']);
    expect(deck(games, { swipes })[2]?.reasons).toContain('A Eva no le ha apetecido últimamente');
  });

  it('ignora swipes de quien no participa', () => {
    expect(deck([game('a')], { swipes: [swipe('a', false, '2026-12-11T00:00:00Z', 'ana')] })[0]?.score).toBe(0);
  });

  it('los pesos y el tamaño del mazo son configurables', () => {
    const games = [game('a', { bestPlayers: 2 }), game('b', { lastPlayedOn: null })];
    expect(ids(games)).toEqual(['b', 'a']);
    expect(ids(games, { weights: { bestPlayers: 10 } })).toEqual(['a', 'b']);
    expect(ids(games, { weights: { deckSize: 1 } })).toEqual(['b']);
  });
});
