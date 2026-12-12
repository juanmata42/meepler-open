// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Modo invitado contra una D1 real en memoria: lo que un token de invitado NO puede hacer ni ver.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import app from '../server/index';
import init from '../migrations/0001_init.sql?raw';
import m2 from '../migrations/0002_shape.sql?raw';
import m3 from '../migrations/0003_walls.sql?raw';
import m4 from '../migrations/0004_expansions.sql?raw';
import m5 from '../migrations/0005_played_status.sql?raw';
import m6 from '../migrations/0006_proposals.sql?raw';
import m7 from '../migrations/0007_decor_in_front.sql?raw';
import m8 from '../migrations/0008_books.sql?raw';
import m9 from '../migrations/0009_prices_guests_scores.sql?raw';
import m10 from '../migrations/0010_guest_secret.sql?raw';
import type { Bootstrap, ExportData, Game, GuestEnterResponse, InviteResponse, OpenSessionResponse, Session, Shelf, Tag } from '../shared/types';

const CODE = 'casa-de-prueba';
let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false, envFiles: [] });
  const sql = [init, m2, m3, m4, m5, m6, m7, m8, m9, m10].join('\n');
  const statements = sql.replace(/^--.*$/gm, '').split(/;\s*$/m).filter((s) => s.trim());
  await proxy.env.DB.batch(statements.map((s) => proxy.env.DB.prepare(s)));
}, 60_000);
afterAll(() => proxy?.dispose());

type Headers = Record<string, string>;
async function call<T>(method: string, path: string, headers: Headers, body?: unknown, code = CODE) {
  const res = await app.request(
    `/api${path}`,
    { method, headers, body: body === undefined ? undefined : JSON.stringify(body) },
    { DB: proxy.env.DB, ACCESS_CODE: code },
  );
  return { status: res.status, text: res.status === 204 ? '' : await res.clone().text(), data: (res.status === 204 ? null : await res.json()) as T };
}
const HOST = { 'x-access-code': CODE };
const host = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, HOST, body);

describe('modo invitado', () => {
  let game: Game;
  let archived: Game;
  let guestToken = '';
  let guestId = '';
  const asGuest = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, { 'x-guest-token': guestToken }, body);

  it('la casa prepara datos privados y crea una invitación de 12 horas', async () => {
    game = (await host<Game>('POST', '/games', {
      name: 'Azul', minPlayers: 1, maxPlayers: 6, priceEur: 39.95, priceType: 'current', notes: 'NOTA-PRIVADA', description: 'Losetas bonitas',
    })).data;
    await host('POST', '/games', { name: 'Carcassonne', minPlayers: 1, maxPlayers: 6 });
    archived = (await host<Game>('POST', '/games', { name: 'Archivado', archived: true })).data;
    await host('PUT', `/games/${game.id}/rating`, { personId: 'leo', rating: 9 });
    const mine = (await host<Tag>('POST', '/tags', { kind: 'custom', name: 'ETIQUETA-DE-LEO', personId: 'leo' })).data;
    const general = (await host<Tag>('POST', '/tags', { kind: 'theme', name: 'Arte' })).data;
    await host('PUT', `/games/${game.id}/tags`, { tagIds: [mine.id, general.id] });
    const shelf = (await host<Shelf>('POST', '/shelves', {
      name: 'Salón', cols: 2, rows: 1, blocked: [{ col: 1, row: 0, kind: 'drawer', label: 'CAJON-SECRETO', contents: [{ type: 'sneakers', label: 'ZAPATILLAS-DE-EVA' }] }],
    })).data;
    await host('PUT', '/placements', { placements: [{ gameId: game.id, shelfId: shelf.id, col: 0, row: 0, orientation: 'upright' }] });
    await host('POST', '/decor', { shelfId: shelf.id, col: 0, row: 0, side: 'left', widthCm: 10, items: [{ type: 'plush', label: 'PELUCHE-DE-LEO' }] });
    expect((await host('POST', '/plays', { gameId: game.id, personIds: ['leo', 'eva'], notes: 'PARTIDA-PRIVADA' })).status).toBe(201);

    const invite = await host<InviteResponse>('POST', '/invites');
    expect(invite.status).toBe(201);
    const hours = (Date.parse(invite.data.expiresAt) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(11.9);
    expect(hours).toBeLessThanOrEqual(12);
    // El token no lleva el código de casa.
    expect(atob(invite.data.token.split('.')[0]!.replace(/-/g, '+').replace(/_/g, '/'))).not.toContain(CODE);

    // Sin código ni token: fuera. Con la invitación solo se puede entrar, nada más.
    expect((await call('GET', '/bootstrap', {})).status).toBe(401);
    const inviteHeader = { 'x-guest-invite': invite.data.token };
    expect((await call('GET', '/bootstrap', inviteHeader)).status).toBe(401);
    expect((await call('POST', '/guest/enter', { 'x-guest-invite': invite.data.token + 'x' }, { name: 'Ana' })).status).toBe(401);
    expect((await call('POST', '/guest/enter', inviteHeader, { name: '' })).status).toBe(400);
    expect((await call('POST', '/guest/enter', inviteHeader, { name: 'x'.repeat(41) })).status).toBe(400);

    const entered = await call<GuestEnterResponse>('POST', '/guest/enter', inviteHeader, { name: 'Invitada' });
    expect(entered.status).toBe(200);
    expect(entered.data.expiresAt).toBe(invite.data.expiresAt);
    guestToken = entered.data.token;
    guestId = entered.data.person.id;
    // Es un invitado de los de siempre (people.guest = 1), reutilizado por nombre.
    expect((await host<Bootstrap>('GET', '/bootstrap')).data.guests.map((g) => g.id)).toContain(guestId);
    expect((await call<GuestEnterResponse>('POST', '/guest/enter', inviteHeader, { name: ' invitada ' })).data.person.id).toBe(guestId);
    // Una invitación no sirve como token de invitado, ni al revés.
    expect((await call('GET', '/bootstrap', { 'x-guest-token': invite.data.token })).status).toBe(401);
    expect((await call('POST', '/guest/enter', { 'x-guest-invite': guestToken }, { name: 'Otra' })).status).toBe(401);
  });

  it('ve la ludoteca y las estanterías sin precios, notas, valoraciones, partidas ni cajones', async () => {
    const res = await asGuest<Bootstrap>('GET', '/bootstrap');
    expect(res.status).toBe(200);
    for (const secret of ['39.95', 'NOTA-PRIVADA', 'ETIQUETA-DE-LEO', 'CAJON-SECRETO', 'ZAPATILLAS-DE-EVA', 'PELUCHE-DE-LEO', 'PARTIDA-PRIVADA', 'Archivado']) {
      expect(res.text).not.toContain(secret);
    }
    const seen = res.data.games.find((g) => g.id === game.id)!;
    expect(seen).toMatchObject({ name: 'Azul', description: 'Losetas bonitas', priceEur: null, priceType: null, notes: null, ratings: [], playCount: 0, lastPlayedOn: null });
    expect(seen.placement).not.toBeNull();
    expect(seen.tagIds).toHaveLength(1);
    expect(res.data.games.some((g) => g.id === archived.id)).toBe(false);
    expect(res.data.tags.every((t) => t.personId === null)).toBe(true);
    const drawer = res.data.shelves.find((s) => s.name === 'Salón')!.blocked[0]!;
    expect(drawer).toMatchObject({ kind: 'drawer', contents: [] });
    expect(drawer.label).toBeUndefined();
    // Solo se ve a sí mismo entre los invitados.
    expect(res.data.guests.map((g) => g.id)).toEqual([guestId]);
    expect(res.data.people.map((p) => p.name)).toEqual(['Leo', 'Eva']);
  });

  it('no puede editar, borrar, apuntar partidas, ver dinero, exportar ni tocar ajustes', async () => {
    const denied: Array<[string, string, unknown?]> = [
      ['GET', '/export'],
      ['GET', '/settings'],
      ['PUT', '/settings', { deckSize: 3 }],
      ['GET', '/games'],
      ['GET', `/games/${game.id}`],
      ['POST', '/games', { name: 'Nuevo' }],
      ['PATCH', `/games/${game.id}`, { name: 'Cambiado' }],
      ['DELETE', `/games/${game.id}?force=true`],
      ['PUT', `/games/${game.id}/rating`, { personId: guestId, rating: 1 }],
      ['PUT', `/games/${game.id}/tags`, { tagIds: [] }],
      ['POST', '/import/games', { games: [{ name: 'X' }] }],
      ['GET', '/plays'],
      ['GET', `/plays?gameId=${game.id}`],
      ['POST', '/plays', { gameId: game.id, personIds: [guestId] }],
      ['GET', '/people'],
      ['POST', '/people', { name: 'Intrusa', color: '#000000' }],
      ['GET', '/guests'],
      ['POST', '/guests', { name: 'Otro' }],
      ['DELETE', `/guests/${guestId}`],
      ['GET', '/tags'],
      ['GET', '/shelves'],
      ['DELETE', `/shelves/${(await host<Shelf[]>('GET', '/shelves')).data[0]!.id}`],
      ['PUT', '/placements', { placements: [{ gameId: game.id, shelfId: null }] }],
      ['GET', '/decor'],
      ['GET', '/proposals'],
      ['POST', '/invites'],
      ['POST', '/sessions', { participantIds: ['leo'] }],
      ['POST', '/sessions/suggest', { participantIds: ['leo'] }],
      ['POST', '/sessions/picks', { participantIds: ['leo'], personId: 'leo', chosenGameId: game.id }],
      ['GET', '/bootstrap/'],
      ['GET', '/nada'],
    ];
    for (const [method, path, body] of denied) {
      const res = await asGuest(method, path, body);
      expect.soft(res.status, `${method} ${path}`).toBe(403);
    }
    // Con un código de casa equivocado al lado, sigue siendo invitado.
    expect((await call('GET', '/export', { 'x-guest-token': guestToken, 'x-access-code': 'mal' })).status).toBe(403);
    // Nada ha cambiado.
    const after = (await host<Game>('GET', `/games/${game.id}`)).data;
    expect(after).toMatchObject({ name: 'Azul', priceEur: 39.95, playCount: 1 });
    expect(after.ratings).toEqual([{ personId: 'leo', rating: 9 }]);
  });

  it('vota en «Decidid juntos» como sí mismo y su voto cuenta para coincidir', async () => {
    const session = (await host<Session>('POST', '/sessions', { participantIds: ['leo'] })).data;
    expect(session.deck.some((c) => c.reasons.length > 0)).toBe(true);
    const open = (await asGuest<OpenSessionResponse>('GET', '/sessions/open')).data.session!;
    expect(open.id).toBe(session.id);
    // Los motivos dicen las notas de cada uno: el invitado no los ve.
    expect(open.deck.every((c) => c.reasons.length === 0)).toBe(true);
    expect((await asGuest('PATCH', `/sessions/${session.id}`, { status: 'cancelled' })).status).toBe(403);

    // Se une como él mismo aunque diga otra cosa.
    const joined = await asGuest<Session>('POST', `/sessions/${session.id}/join`, { personId: 'eva' });
    expect(joined.status).toBe(200);
    expect(joined.data.participantIds).toEqual(['leo', guestId]);
    const deck = joined.data.deck.map((c) => c.gameId);
    expect(deck.length).toBeGreaterThan(1);
    const [first, second] = deck as [string, string];

    // No puede votar por otro.
    expect((await asGuest('POST', `/sessions/${session.id}/swipes`, { personId: 'leo', gameId: first, liked: false })).status).toBe(403);
    // Mientras está abierta, no ve los "sí" de los demás.
    await host('POST', `/sessions/${session.id}/swipes`, { personId: 'leo', gameId: second, liked: true });
    const blind = (await asGuest<Session>('GET', `/sessions/${session.id}`)).data;
    expect(blind.swipes.find((s) => s.personId === 'leo')?.liked).toBe(false);
    expect((await asGuest<Session>('POST', `/sessions/${session.id}/swipes`, { personId: guestId, gameId: first, liked: false })).data.status).toBe('open');
    const matched = await asGuest<Session>('POST', `/sessions/${session.id}/swipes`, { personId: guestId, gameId: second, liked: true });
    expect(matched.data).toMatchObject({ status: 'matched', chosenGameId: second });
    expect((await asGuest<Session>('GET', `/sessions/${session.id}`)).status).toBe(200);

    // Una sesión cerrada en la que no estaba: no existe para él.
    const other = (await host<Session>('POST', '/sessions/picks', { participantIds: ['leo'], personId: 'leo', chosenGameId: game.id })).data;
    expect((await asGuest('GET', `/sessions/${other.id}`)).status).toBe(404);
  });

  it('caduca a las 12 horas, con un token manipulado o si cambia el código de casa', async () => {
    const [body, signature] = guestToken.split('.') as [string, string];
    const claim = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
    const forged = btoa(JSON.stringify({ ...claim, pid: 'leo' })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect((await call('GET', '/bootstrap', { 'x-guest-token': `${forged}.${signature}` })).status).toBe(401);
    expect((await call('GET', '/bootstrap', { 'x-guest-token': guestToken }, undefined, 'otro-codigo')).status).toBe(401);

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 12 * 3_600_000 + 1000);
      expect((await asGuest('GET', '/bootstrap')).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
    expect((await asGuest('GET', '/bootstrap')).status).toBe(200);
  });

  it('el secreto de firma no sale en la exportación', async () => {
    const { tables } = (await host<ExportData>('GET', '/export')).data;
    expect(Object.keys(tables)).not.toContain('secrets');
  });
});
