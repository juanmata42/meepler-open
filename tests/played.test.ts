// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import { daysWithoutPlay, forgottenScore, playedKind } from '../shared/played';
import type { Game } from '../shared/types';
import { dustyGames, playStats } from '../src/features/journal/stats';
import { reviewCounts, reviewQueue } from '../src/features/library/review';
import { spineText, textWidthEm } from '../src/features/shelves/spine';

const days = (day: string) => Math.round((Date.parse('2026-12-12') - Date.parse(day)) / 86_400_000);

describe('¿habéis jugado?', () => {
  it('una partida apuntada manda; sin revisar cuenta como sin estrenar', () => {
    expect(playedKind({ lastPlayedOn: '2026-12-01', playedStatus: 'never' })).toBe('logged');
    expect(playedKind({ lastPlayedOn: null, playedStatus: null })).toBe('never');
    expect(playedKind({ lastPlayedOn: null })).toBe('never');
    expect(playedKind({ lastPlayedOn: null, playedStatus: 'long_ago' })).toBe('long_ago');
    expect(daysWithoutPlay({ lastPlayedOn: '2026-12-01', playedStatus: 'long_ago' }, days)).toBe(11);
    expect(daysWithoutPlay({ lastPlayedOn: null, playedStatus: 'last_year' }, days)).toBe(180);
    expect(daysWithoutPlay({ lastPlayedOn: null, playedStatus: 'never' }, days)).toBeNull();
    // Orden de "más olvidado": sin estrenar > hace años > este año > jugado hace poco.
    const order = [
      { lastPlayedOn: '2026-12-01', playedStatus: null },
      { lastPlayedOn: null, playedStatus: 'last_year' as const },
      { lastPlayedOn: null, playedStatus: 'long_ago' as const },
      { lastPlayedOn: null, playedStatus: null },
    ].map((g) => forgottenScore(g, days));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('cola de revisar catálogo', () => {
  const g = (id: string, extra: Partial<Game> = {}) =>
    ({ id, name: id, archived: false, isExpansion: false, playCount: 0, playedStatus: null, ...extra }) as Game;
  const games = [
    g('Catan'), g('Azul'), g('Dixit', { playedStatus: 'never' }), g('Brass'),
    g('Exp', { isExpansion: true }), g('Viejo', { archived: true }), g('Jugado', { playCount: 2 }), g('Manual', { kind: 'book' }),
  ];

  it('solo juegos base (ni libros) sin archivar y sin partidas; por nombre, y los saltados al final', () => {
    expect(reviewCounts(games)).toEqual({ total: 4, pending: 3 });
    expect(reviewQueue(games, []).map((x) => x.id)).toEqual(['Azul', 'Brass', 'Catan']);
    expect(reviewQueue(games, ['Brass', 'Azul', 'Dixit', 'nope']).map((x) => x.id)).toEqual(['Catan', 'Brass', 'Azul']);
  });
});

describe('libros', () => {
  const g = (id: string, extra: Partial<Game> = {}) =>
    ({ id, name: id, archived: false, isExpansion: false, playCount: 0, lastPlayedOn: null, playedStatus: null, ratings: [], kind: 'game', ...extra }) as Game;

  it('no cogen polvo ni cuentan en las estadísticas de partidas, aunque se apunten', () => {
    const games = [g('Catan'), g('Manual de rol', { kind: 'book' })];
    expect(dustyGames(games).map((x) => x.id)).toEqual(['Catan']);
    const play = (id: string, gameId: string) => ({ id, gameId, sessionId: null, playedOn: '2026-12-01', setupMin: null, playMin: 60, teardownMin: null, personIds: [], winnerPersonId: null, coopWon: null, notes: null, scores: {} });
    const stats = playStats([play('p1', 'Catan'), play('p2', 'Manual de rol')], new Map(games.map((x) => [x.id, x])), []);
    expect(stats).toMatchObject({ total: 1, distinct: 1, hours: 1 });
    expect(stats.top.map((t) => t.game.id)).toEqual(['Catan']);
  });
});

describe('cartel del lomo', () => {
  it('el nombre entero si cabe', () => {
    expect(spineText('Azul', 10)).toBe('Azul');
  });

  it('abrevia con criterio: sin paréntesis, saga y subtítulo, iniciales, y lo que distingue', () => {
    expect(spineText('League of Dungeoneers (caja estrecha)', 12)).toBe('League of Dungeoneers');
    expect(spineText('Primal: The Awakening - Nightmare Expansion', 10, true)).toBe('Primal: Nightmare');
    const tm = spineText('Terraforming Mars: Expedición Ares', 11);
    expect(['TM: Expedición Ares', 'Terraforming Mars']).toContain(tm);
    expect(spineText('Terraforming Mars: Expedición Ares', 8, true)).toBe('Expedición Ares');
    expect(spineText('Cartógrafos: Un relato de Roll Player', 7)).toBe('Cartógrafos');
  });

  it('si nada cabe, corta por palabras o letras con "…" y nunca se pasa', () => {
    const text = spineText('Clank! Una aventura de construcción de mazos', 8);
    expect(text.endsWith('…')).toBe(true);
    expect(text.startsWith('Clank!')).toBe(true);
    for (const [name, max] of [['Supercalifragilístico', 4], ['Hot Room: El escape room erótico', 5], ['Nemesis: Represalia - Recompensas de la campaña', 9]] as const) {
      const out = spineText(name, max);
      expect(textWidthEm(out)).toBeLessThanOrEqual(max);
    }
    expect(spineText('Catan', 1)).toBe('');
  });
});
