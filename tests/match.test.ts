// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { describe, expect, it } from 'vitest';
import { isDeckExhausted, isMatch, nearMatches, nextCard, progress, type Vote } from '../shared/match';

const votes = (...entries: Array<[string, boolean]>): Vote[] => entries.map(([personId, liked]) => ({ personId, gameId: 'g', liked }));

describe('isMatch', () => {
  it('con 2 personas exige los dos síes', () => {
    expect(isMatch(['a', 'b'], votes(['a', true]), 'g')).toBe(false);
    expect(isMatch(['a', 'b'], votes(['a', true], ['b', false]), 'g')).toBe(false);
    expect(isMatch(['a', 'b'], votes(['a', true], ['b', true]), 'g')).toBe(true);
  });

  it('con 3 basta la mayoría si nadie dice no', () => {
    const three = ['a', 'b', 'c'];
    expect(isMatch(three, votes(['a', true]), 'g')).toBe(false);
    expect(isMatch(three, votes(['a', true], ['b', true]), 'g')).toBe(true);
    expect(isMatch(three, votes(['a', true], ['b', true], ['c', false]), 'g')).toBe(false);
  });

  it('con 4 la mitad no es mayoría', () => {
    const four = ['a', 'b', 'c', 'd'];
    expect(isMatch(four, votes(['a', true], ['b', true]), 'g')).toBe(false);
    expect(isMatch(four, votes(['a', true], ['b', true], ['c', true]), 'g')).toBe(true);
    expect(isMatch(four, votes(['a', true], ['b', true], ['c', true], ['d', false]), 'g')).toBe(false);
  });

  it('ignora votos ajenos y usa el último de cada persona', () => {
    expect(isMatch(['a', 'b'], votes(['a', true], ['z', true]), 'g')).toBe(false);
    expect(isMatch(['a', 'b'], votes(['a', false], ['b', true], ['a', true]), 'g')).toBe(true);
    expect(isMatch(['a', 'b'], votes(['a', true], ['b', true]), 'otro')).toBe(false);
  });
});

describe('nextCard y progress', () => {
  const deck = ['g1', 'g2', 'g3'];
  const v = (personId: string, gameId: string, liked = true): Vote => ({ personId, gameId, liked });

  it('la siguiente carta de cada persona es la primera sin votar', () => {
    const all = [v('a', 'g1'), v('b', 'g1'), v('b', 'g2', false)];
    expect(nextCard('a', deck, all)).toBe('g2');
    expect(nextCard('b', deck, all)).toBe('g3');
    expect(nextCard('b', deck, [...all, v('b', 'g3')])).toBeNull();
  });

  it('cuenta cartas respondidas sin repetir ni contar las de fuera del mazo', () => {
    const all = [v('a', 'g1'), v('a', 'g1', false), v('a', 'otro'), v('b', 'g2'), v('z', 'g1')];
    expect(progress(['a', 'b'], deck, all)).toEqual({ a: 1, b: 1 });
  });
});

describe('nearMatches', () => {
  it('ordena por síes, luego por menos noes y luego por el mazo', () => {
    const v = (personId: string, gameId: string, liked: boolean): Vote => ({ personId, gameId, liked });
    const all = [
      v('a', 'g1', true), v('b', 'g1', false), v('c', 'g1', false),
      v('a', 'g2', true), v('b', 'g2', false),
      v('a', 'g3', true), v('b', 'g3', true), v('c', 'g3', false),
      v('a', 'g4', false), v('b', 'g4', false),
    ];
    expect(nearMatches(['a', 'b', 'c'], ['g1', 'g2', 'g3', 'g4'], all)).toEqual([
      { gameId: 'g3', yes: ['a', 'b'], no: ['c'] },
      { gameId: 'g2', yes: ['a'], no: ['b'] },
      { gameId: 'g1', yes: ['a'], no: ['b', 'c'] },
    ]);
  });
});

describe('isDeckExhausted', () => {
  it('solo cuando todos han respondido a todo', () => {
    expect(isDeckExhausted(['a', 'b'], ['g'], votes(['a', false]))).toBe(false);
    expect(isDeckExhausted(['a', 'b'], ['g'], votes(['a', false], ['b', true]))).toBe(true);
  });
});
