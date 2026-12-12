// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Jugar" contra una D1 real en memoria: sugerencias, elección, unirse, deslizar, match y mazo agotado.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import app from '../server/index';
import migration from '../migrations/0001_init.sql?raw';
// Invitados (people.guest): las personas de la app se distinguen de ellos.
import guests from '../migrations/0009_prices_guests_scores.sql?raw';
import type { Game, OpenSessionResponse, Person, Session, SuggestResponse } from '../shared/types';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false, envFiles: [] });
  const statements = (migration + guests).replace(/^--.*$/gm, '').split(/;\s*$/m).filter((s) => s.trim());
  await proxy.env.DB.batch(statements.map((s) => proxy.env.DB.prepare(s)));
}, 60_000);
afterAll(() => proxy?.dispose());

async function call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await app.request(
    `/api${path}`,
    { method, body: body === undefined ? undefined : JSON.stringify(body) },
    { DB: proxy.env.DB },
  );
  return { status: res.status, data: (res.status === 204 ? null : await res.json()) as T };
}

describe('jugar', () => {
  const pair = ['leo', 'eva'];
  let corto: Game;
  let largo: Game;
  let ana: Person;

  it('prepara juegos', async () => {
    corto = (await call<Game>('POST', '/games', { name: 'Corto', minPlayers: 2, maxPlayers: 4, setupMin: 5, playMin: 20, teardownMin: 5 })).data;
    largo = (await call<Game>('POST', '/games', { name: 'Largo', minPlayers: 2, maxPlayers: 4, setupMin: 20, playMin: 120, teardownMin: 15 })).data;
    ana = (await call<Person>('POST', '/people', { name: 'Ana', color: '#2bd4a4' })).data;
    expect(corto.id && largo.id && ana.id).toBeTruthy();
  });

  it('sugiere sin crear sesión y responde vacío si nada encaja', async () => {
    const ok = await call<SuggestResponse>('POST', '/sessions/suggest', { participantIds: pair, filters: { maxTotalMin: 60 } });
    expect(ok.status).toBe(200);
    expect(ok.data.cards.map((c) => c.gameId)).toEqual([corto.id]);
    const none = await call<SuggestResponse>('POST', '/sessions/suggest', { participantIds: pair, filters: { maxTotalMin: 10 } });
    expect(none.data.cards).toEqual([]);
    expect((await call('POST', '/sessions/suggest', { participantIds: [] })).status).toBe(400);
    expect((await call<OpenSessionResponse>('GET', '/sessions/open')).data.session).toBeNull();
  });

  it('guarda la elección rápida como sesión cerrada con el sí de quien eligió', async () => {
    const pick = await call<Session>('POST', '/sessions/picks', {
      participantIds: pair, filters: { maxTotalMin: 200 }, personId: 'eva', shownGameIds: [corto.id, largo.id], chosenGameId: largo.id,
    });
    expect(pick.status).toBe(201);
    expect(pick.data).toMatchObject({ status: 'matched', chosenGameId: largo.id });
    expect(pick.data.deck.map((c) => c.gameId)).toEqual([corto.id, largo.id]);
    expect(pick.data.swipes).toMatchObject([{ personId: 'eva', gameId: largo.id, liked: true }]);
    expect((await call('POST', '/sessions/picks', { participantIds: pair, personId: 'ana', chosenGameId: largo.id })).status).toBe(400);
  });

  it('el sí de la elección rápida sube ese juego para esa persona', async () => {
    const { data } = await call<SuggestResponse>('POST', '/sessions/suggest', { participantIds: ['eva'], filters: { players: 2 } });
    expect(data.cards[0]?.gameId).toBe(largo.id);
  });

  let session: Session;

  it('crea, deja unirse y hace match con los dos síes', async () => {
    const created = await call<Session>('POST', '/sessions', { participantIds: pair, filters: { excludeGameIds: [] } });
    expect(created.status).toBe(201);
    session = created.data;
    expect((await call<OpenSessionResponse>('GET', '/sessions/open')).data.session?.id).toBe(session.id);

    const joined = await call<Session>('POST', `/sessions/${session.id}/join`, { personId: ana.id });
    expect(joined.data.participantIds).toEqual([...pair, ana.id]);
    // Con uno más en la mesa se vuelve a barajar para 3.
    expect(joined.data.filters.players).toBe(3);
    expect(joined.data.deck.map((c) => c.gameId).sort()).toEqual([corto.id, largo.id].sort());
    // Unirse dos veces no duplica.
    expect((await call<Session>('POST', `/sessions/${session.id}/join`, { personId: ana.id })).data.participantIds).toHaveLength(3);

    const swipe = (personId: string, gameId: string, liked: boolean) => call<Session>('POST', `/sessions/${session.id}/swipes`, { personId, gameId, liked });
    expect((await swipe('leo', corto.id, true)).data.status).toBe('open');
    expect((await swipe(ana.id, corto.id, false)).data.status).toBe('open');
    // Con 3, la mayoría no basta si alguien dijo que no.
    expect((await swipe('eva', corto.id, true)).data.status).toBe('open');
    expect((await swipe('leo', largo.id, true)).data.status).toBe('open');
    const match = await swipe('eva', largo.id, true);
    expect(match.data).toMatchObject({ status: 'matched', chosenGameId: largo.id });
    expect((await swipe(ana.id, largo.id, true)).status).toBe(409);
    expect((await call('POST', `/sessions/${session.id}/join`, { personId: 'leo' })).status).toBe(200);
  });

  it('mazo agotado, otra ronda sin repetir y 422 cuando no quedan juegos', async () => {
    const first = (await call<Session>('POST', '/sessions', { participantIds: pair })).data;
    for (const card of first.deck) {
      await call('POST', `/sessions/${first.id}/swipes`, { personId: 'leo', gameId: card.gameId, liked: false });
    }
    let last: Session | undefined;
    for (const card of first.deck) {
      last = (await call<Session>('POST', `/sessions/${first.id}/swipes`, { personId: 'eva', gameId: card.gameId, liked: true })).data;
    }
    expect(last?.status).toBe('exhausted');
    const again = await call('POST', '/sessions', { participantIds: pair, filters: { excludeGameIds: first.deck.map((c) => c.gameId) } });
    expect(again.status).toBe(422);
    // Elegir a mano tras agotar el mazo.
    expect((await call<Session>('PATCH', `/sessions/${first.id}`, { chosenGameId: corto.id })).data).toMatchObject({ status: 'matched', chosenGameId: corto.id });
  });

  it('una sesión nueva cancela la abierta', async () => {
    const a = (await call<Session>('POST', '/sessions', { participantIds: pair })).data;
    const b = (await call<Session>('POST', '/sessions', { participantIds: pair })).data;
    expect((await call<Session>('GET', `/sessions/${a.id}`)).data.status).toBe('cancelled');
    expect((await call('POST', `/sessions/${a.id}/join`, { personId: ana.id })).status).toBe(409);
    expect((await call<Session>('PATCH', `/sessions/${b.id}`, { status: 'cancelled' })).data.status).toBe('cancelled');
    expect((await call<OpenSessionResponse>('GET', '/sessions/open')).data.session).toBeNull();
  });
});
