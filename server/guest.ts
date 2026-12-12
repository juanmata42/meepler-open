// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Modo invitado. Un amigo abre en su móvil el enlace (o el QR) que da la casa, escribe su nombre y
// entra sin el código de casa. El servidor decide lo que puede hacer, no la interfaz:
// - Las invitaciones y los tokens de invitado van firmados (HMAC) con un secreto del servidor y caducan
//   a las 12 horas. Cambiar el código de casa los invalida todos. Nunca llevan el código.
// - Denegado por defecto: un token de invitado solo vale para las rutas de GUEST_ROUTES, y lo que
//   devuelven pasa por una lista de campos permitidos (sin precios, notas, valoraciones, partidas,
//   contenido de cajones ni etiquetas personales).
import { Hono } from 'hono';
import { DEFAULT_WEIGHTS } from '../shared/recommend';
import type { BlockedCell, Bootstrap, DecorZone, Game, GuestEnterResponse, InviteResponse, Session, Shelf } from '../shared/types';
import { all, getDecor, getGames, getPeople, getShelves, getTags, toPerson } from './db';
import { readBody, type AppEnv, type Env } from './env';
import { guestNamed } from './routes/catalog';
import { fail, object, str } from './validate';

export const GUEST_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_NAME = 40;

/** Lo único que puede pedir un token de invitado. Todo lo demás: 403. */
const GUEST_ROUTES: Array<[method: string, path: RegExp]> = [
  ['GET', /^\/api\/bootstrap$/],
  ['GET', /^\/api\/sessions\/open$/],
  ['GET', /^\/api\/sessions\/[^/]+$/],
  ['POST', /^\/api\/sessions\/[^/]+\/join$/],
  ['POST', /^\/api\/sessions\/[^/]+\/swipes$/],
];
export const guestMayCall = (method: string, path: string) => GUEST_ROUTES.some(([m, re]) => m === method && re.test(path));

interface Claim {
  /** 'invite': el enlace que se comparte. 'guest': ya con nombre. */
  k: 'invite' | 'guest';
  /** Caducidad, en ms desde 1970. */
  exp: number;
  /** Solo 'guest': el invitado (people.guest = 1). */
  pid?: string;
}

const encoder = new TextEncoder();
const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));

/** Clave HMAC: un secreto aleatorio guardado en la base (se crea la primera vez) más el código de casa. */
async function signingKey(env: Env): Promise<CryptoKey> {
  const read = () => env.DB.prepare("SELECT value FROM secrets WHERE key = 'guest'").first<{ value: string }>();
  let row = await read();
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO secrets (key, value) VALUES ('guest', ?)").bind(toB64(crypto.getRandomValues(new Uint8Array(32)))).run();
    row = await read();
  }
  const material = encoder.encode(`${row!.value}\n${env.ACCESS_CODE ?? ''}`);
  return crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function sign(env: Env, claim: Claim): Promise<string> {
  const body = toB64(encoder.encode(JSON.stringify(claim)));
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await signingKey(env), encoder.encode(body)));
  return `${body}.${toB64(signature)}`;
}

/** El contenido del token si la firma es buena, es de ese tipo y no ha caducado; si no, null. */
export async function verifyToken(env: Env, token: string, kind: Claim['k']): Promise<Claim | null> {
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await signingKey(env), fromB64(signature), encoder.encode(body));
    if (!ok) return null;
    const claim = JSON.parse(new TextDecoder().decode(fromB64(body))) as Claim;
    if (claim.k !== kind || typeof claim.exp !== 'number' || claim.exp <= Date.now()) return null;
    if (kind === 'guest' && typeof claim.pid !== 'string') return null;
    return claim;
  } catch {
    return null;
  }
}

// --- Lo que ve un invitado: solo los campos de esta lista. ---

function guestGame(g: Game, publicTags: Set<string>): Game {
  return {
    id: g.id, name: g.name, bggId: g.bggId, year: g.year, imageUrl: g.imageUrl,
    minPlayers: g.minPlayers, maxPlayers: g.maxPlayers, bestPlayers: g.bestPlayers, minAge: g.minAge, complexity: g.complexity,
    setupMin: g.setupMin, playMin: g.playMin, teardownMin: g.teardownMin, cooperative: g.cooperative,
    boxWCm: g.boxWCm, boxHCm: g.boxHCm, boxDCm: g.boxDCm, colorPrimary: g.colorPrimary, colorSecondary: g.colorSecondary,
    description: g.description, shape: g.shape, homemade: g.homemade, contents: g.contents,
    isExpansion: g.isExpansion, baseGameId: g.baseGameId, family: g.family, kind: g.kind,
    placement: g.placement, createdAt: g.createdAt, updatedAt: g.updatedAt,
    tagIds: g.tagIds.filter((id) => publicTags.has(id)),
    // Privado: notas, precio, valoraciones, partidas y la revisión del catálogo.
    notes: null, priceEur: null, priceType: null, ratings: [], playCount: 0, lastPlayedOn: null, playedStatus: null, archived: false,
  };
}

/** El frente de un hueco sin lo que hay guardado dentro ni su nombre. */
const guestFront = (f: BlockedCell): BlockedCell => ({
  col: f.col, row: f.row, kind: f.kind, holdsGames: f.holdsGames, drawers: f.drawers, drawerLayout: f.drawerLayout,
  shelves: f.shelves, light: f.light, ...(f.contents ? { contents: [] } : {}),
});
const guestShelf = (s: Shelf): Shelf => ({ ...s, blocked: s.blocked.map(guestFront) });
const guestDecor = (z: DecorZone): DecorZone => ({
  ...z, items: z.items.map((item) => ({ id: item.id, type: item.type, qty: item.qty, color: item.color, label: null })),
});

export async function guestBootstrap(db: D1Database, personId: string): Promise<Bootstrap> {
  const since = new Date(Date.now() - GUEST_TTL_MS).toISOString();
  const [people, games, tags, shelves, decor, guests] = await Promise.all([
    getPeople(db), getGames(db), getTags(db), getShelves(db), getDecor(db),
    // Él mismo y los invitados de las sesiones recientes (para ver con quién vota).
    all(db, `SELECT * FROM people WHERE guest = 1 AND (id = ? OR id IN (
               SELECT sp.person_id FROM session_people sp JOIN sessions s ON s.id = sp.session_id WHERE s.updated_at >= ?))
             ORDER BY name COLLATE NOCASE`, personId, since),
  ]);
  const publicTags = tags.filter((tag) => tag.personId === null);
  const publicIds = new Set(publicTags.map((tag) => tag.id));
  return {
    people,
    guests: guests.map(toPerson),
    games: games.filter((g) => !g.archived).map((g) => guestGame(g, publicIds)),
    tags: publicTags,
    shelves: shelves.map(guestShelf),
    decor: decor.map(guestDecor),
    settings: { ...DEFAULT_WEIGHTS },
  };
}

/**
 * Una sesión vista por un invitado: sin los motivos de cada carta (dicen la nota de cada uno) y, mientras
 * está abierta, sin los "sí" de los demás (los votos son a ciegas).
 */
export function guestSession(session: Session, personId: string): Session {
  return {
    ...session,
    filters: { players: session.filters.players, maxTotalMin: session.filters.maxTotalMin },
    deck: session.deck.map((card) => ({ gameId: card.gameId, score: 0, reasons: [] })),
    swipes: session.status === 'open' ? session.swipes.map((s) => (s.personId === personId ? s : { ...s, liked: false })) : session.swipes,
  };
}

/** POST /invites: solo la casa (no está en GUEST_ROUTES). */
export const invites = new Hono<AppEnv>().post('/', async (c) => {
  const exp = Date.now() + GUEST_TTL_MS;
  return c.json<InviteResponse>({ token: await sign(c.env, { k: 'invite', exp }), expiresAt: new Date(exp).toISOString() }, 201);
});

/** POST /guest/enter con x-guest-invite: nombre → token de invitado, que caduca con la invitación. */
export const guestEntry = new Hono<AppEnv>().post('/enter', async (c) => {
  const invite = await verifyToken(c.env, c.req.header('x-guest-invite') ?? '', 'invite');
  if (!invite) fail(401, 'La invitación ha caducado o no es válida');
  const { name } = object({ name: str }, ['name'])(await readBody(c), 'body');
  if (name!.length > MAX_NAME) fail(400, `name: como mucho ${MAX_NAME} caracteres`);
  const { person } = await guestNamed(c.env.DB, name!);
  const token = await sign(c.env, { k: 'guest', pid: person.id, exp: invite.exp });
  return c.json<GuestEnterResponse>({ token, person, expiresAt: new Date(invite.exp).toISOString() });
});
