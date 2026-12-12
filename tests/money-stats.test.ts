// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import type { Game, Person, Play } from '../shared/types';
import { companions, gameRecord } from '../src/features/journal/stats';
import { moneyStats } from '../src/features/library/money';
import { pickShelf } from '../src/features/shelves/remember';

const g = (id: string, extra: Partial<Game> = {}) =>
  ({ id, name: id, archived: false, isExpansion: false, baseGameId: null, kind: 'game', playCount: 0, lastPlayedOn: null, playedStatus: null, priceEur: null, priceType: null, ratings: [], ...extra }) as Game;

let n = 0;
const play = (gameId: string, personIds: string[], extra: Partial<Play> = {}): Play => ({
  id: `p${++n}`, gameId, sessionId: null, playedOn: `2026-0${(n % 9) + 1}-01`, setupMin: null, playMin: null, teardownMin: null,
  personIds, winnerPersonId: null, coopWon: null, notes: null, scores: {}, ...extra,
});

describe('lo invertido', () => {
  it('suma lo que tenéis, separa juegos, expansiones y libros, y cuenta lo que falta', () => {
    const games = [
      g('base', { priceEur: 60, priceType: 'current', playCount: 10, lastPlayedOn: '2026-01-01' }),
      g('exp', { priceEur: 20, isExpansion: true, baseGameId: 'base', priceType: 'estimated' }),
      g('libro', { kind: 'book', priceEur: 45 }),
      g('nuevo', { priceEur: 30 }),
      g('sinprecio'),
      g('vendido', { archived: true, priceEur: 999 }),
    ];
    const stats = moneyStats(games);
    expect(stats.total).toBe(155);
    expect(stats.missing.map((x) => x.id)).toEqual(['sinprecio']);
    expect(stats.groups.map((x) => [x.key, x.total, x.count])).toEqual([['games', 90, 2], ['expansions', 20, 1], ['books', 45, 1]]);
    expect(stats.estimated).toBe(20);
    expect(stats.unplayed).toBe(30);
    expect(stats.priciest[0]!.id).toBe('base');
    // El juego con su expansión, entre sus partidas.
    expect(stats.perPlay).toEqual([{ game: games[0], cost: 80, perPlay: 8 }]);
  });
});

describe('cómo os va en un juego', () => {
  it('sin datos suficientes no dice nada', () => {
    expect(gameRecord([play('x', ['leo', 'eva'], { winnerPersonId: 'leo' }), play('x', ['leo', 'eva'], { winnerPersonId: 'eva' })])).toBeNull();
  });

  it('victorias, racha y puntos por persona; solo quienes han jugado al menos dos', () => {
    const plays = [
      play('x', ['leo', 'eva'], { playedOn: '2026-01-01', winnerPersonId: 'leo', scores: { leo: 50, eva: 40 } }),
      play('x', ['leo', 'eva', 'invitado'], { playedOn: '2026-02-01', winnerPersonId: 'eva', scores: { leo: 30, eva: 60 } }),
      play('x', ['leo', 'eva'], { playedOn: '2026-03-01', winnerPersonId: 'leo' }),
    ];
    const record = gameRecord(plays)!;
    expect(record.players.map((p) => p.personId)).toEqual(['leo', 'eva']);
    expect(record.players[0]).toMatchObject({ plays: 3, wins: 2, recent: [true, false, true], average: 40, best: 50 });
    expect(record.scoredPlays).toBe(2);
    expect(record.coop).toBeNull();
  });
});

describe('con quién juegas', () => {
  it('cuenta personas e invitados con los que has jugado, sin libros', () => {
    const people = new Map<string, Person>(['leo', 'eva', 'inv'].map((id) => [id, { id, name: id, color: '#000' }]));
    const games = new Map([['juego', g('juego')], ['libro', g('libro', { kind: 'book' })]]);
    const plays = [play('juego', ['leo', 'eva']), play('juego', ['leo', 'eva', 'inv']), play('libro', ['leo', 'inv']), play('juego', ['eva', 'inv'])];
    expect(companions(plays, games, 'leo', people).map((c) => [c.person.id, c.plays])).toEqual([['eva', 2], ['inv', 1]]);
  });
});

describe('qué estantería se ve al entrar', () => {
  const views = [
    { shelf: { id: 'a', room: 'Salón' }, count: 10 },
    { shelf: { id: 'b', room: 'Salón' }, count: 30 },
    { shelf: { id: 'c', room: 'Despacho' }, count: 5 },
    { shelf: { id: 'd', room: 'Despacho' }, count: 8 },
  ];
  it('sin recuerdo, la que más cajas tiene', () => expect(pickShelf(views, null)?.shelf.id).toBe('b'));
  it('la última vista en la última habitación', () => {
    expect(pickShelf(views, { room: 'Despacho', byRoom: { Salón: 'a', Despacho: 'c' } })?.shelf.id).toBe('c');
    expect(pickShelf(views, { room: 'Salón', byRoom: { Salón: 'a', Despacho: 'c' } })?.shelf.id).toBe('a');
  });
  it('si ya no existe, la más llena de esa habitación', () => {
    expect(pickShelf(views, { room: 'Despacho', byRoom: { Despacho: 'borrada' } })?.shelf.id).toBe('d');
  });
  it('lo guardado antes (solo la estantería) sigue valiendo', () => {
    expect(pickShelf(views, { room: '', byRoom: { '': 'c' } })?.shelf.id).toBe('c');
  });
});
