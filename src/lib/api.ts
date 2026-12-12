// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Cliente tipado de todas las rutas de la API. Usar siempre esto, nunca fetch directo.
import type {
  Bootstrap, CreateSessionRequest, DecorZone, DecorZoneInput, ExportData, Game, GameInput, GuestInput, ImportGamesRequest,
  ImportGamesResponse, OpenSessionResponse, Person, PersonInput, Placement, PlacementsRequest, Play, PlayInput,
  RecommenderWeights, RenameWallRequest, Session, Shelf, ShelfInput, SwipeRequest, WallLayoutRequest, Tag, TagInput, UpdateSessionRequest,
} from '../../shared/types';
import type { GuestEnterRequest, GuestEnterResponse, InviteResponse } from '../../shared/types';
import type { JoinSessionRequest, PickRequest, SuggestRequest, SuggestResponse } from '../../shared/types';
import type {
  Proposal, ProposalApplyResponse, ProposalInput, ProposalReviewInput, ProposalSummary,
} from '../../shared/types';
import { t } from '../i18n';
import { ts } from '../i18n/server';

export class ApiException extends Error {
  constructor(
    /** 0: sin conexión. */
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const CODE_KEY = 'meepler.accessCode';
export const getAccessCode = () => localStorage.getItem(CODE_KEY) ?? '';
export const setAccessCode = (code: string) => localStorage.setItem(CODE_KEY, code);

/** Invitado en su propio móvil (entró con un enlace de invitación). Con esto no se manda el código de casa. */
export interface GuestPass {
  token: string;
  personId: string;
  expiresAt: string;
  /** La invitación, para cambiar de nombre si se pasa el móvil a otro invitado. */
  invite: string;
}
const GUEST_KEY = 'meepler.guestPass';
export function getGuestPass(): GuestPass | null {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY) ?? 'null') as GuestPass | null;
  } catch {
    return null;
  }
}
export const setGuestPass = (pass: GuestPass | null) =>
  pass ? localStorage.setItem(GUEST_KEY, JSON.stringify(pass)) : localStorage.removeItem(GUEST_KEY);

const unauthorized = new Set<() => void>();
/** Avisa cuando cualquier petición devuelve 401. */
export function onUnauthorized(listener: () => void) {
  unauthorized.add(listener);
  return () => void unauthorized.delete(listener);
}

async function request<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<T> {
  const headers: Record<string, string> = { ...extra };
  const code = getAccessCode();
  // Para entrar con una invitación basta la invitación.
  const pass = extra?.['x-guest-invite'] ? null : getGuestPass();
  // Las cabeceras no admiten caracteres fuera de ASCII.
  if (pass) headers['x-guest-token'] = pass.token;
  else if (code) headers['x-access-code'] = code.replace(/[^\x20-\x7e]/g, '');
  if (body !== undefined) headers['content-type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiException(0, t('Sin conexión'));
  }
  if (res.status === 401) unauthorized.forEach((l) => l());
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok || data === null) throw new ApiException(res.status, data?.error ? ts(data.error) : t('Error {status}', { status: res.status }));
  return data as T;
}

const get = <T>(path: string) => request<T>('GET', path);
const post = <T>(path: string, body: unknown) => request<T>('POST', path, body);
const put = <T>(path: string, body: unknown) => request<T>('PUT', path, body);
const patch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body);
const del = (path: string) => request<void>('DELETE', path);
const id = encodeURIComponent;
const force = (yes?: boolean) => (yes ? '?force=true' : '');

/** get/list/create/update de un recurso. `update` solo cambia lo enviado. */
const resource = <T, Input>(base: string) => ({
  list: () => get<T[]>(base),
  get: (key: string) => get<T>(`${base}/${id(key)}`),
  create: (input: Input) => post<T>(base, input),
  update: (key: string, input: Partial<Input>) => patch<T>(`${base}/${id(key)}`, input),
});
const removable = (base: string) => (key: string) => del(`${base}/${id(key)}`);

export const api = {
  bootstrap: () => get<Bootstrap>('/bootstrap'),
  /** Invitación de 12 horas (solo la casa). */
  invite: () => post<InviteResponse>('/invites', {}),
  /** Entrar como invitado con la invitación del enlace. */
  enterAsGuest: (invite: string, name: string) =>
    request<GuestEnterResponse>('POST', '/guest/enter', { name } satisfies GuestEnterRequest, { 'x-guest-invite': invite }),
  export: () => get<ExportData>('/export'),
  settings: {
    get: () => get<RecommenderWeights>('/settings'),
    update: (weights: Partial<RecommenderWeights>) => put<RecommenderWeights>('/settings', weights),
  },
  games: {
    ...resource<Game, GameInput>('/games'),
    /** 409 si tiene partidas y no se pasa force. */
    remove: (key: string, opts?: { force?: boolean }) => del(`/games/${id(key)}${force(opts?.force)}`),
    setTags: (key: string, tagIds: string[]) => put<Game>(`/games/${id(key)}/tags`, { tagIds }),
    /** rating null borra la valoración. */
    setRating: (key: string, personId: string, rating: number | null) =>
      put<Game>(`/games/${id(key)}/rating`, { personId, rating }),
    import: (body: ImportGamesRequest) => post<ImportGamesResponse>('/import/games', body),
  },
  people: {
    ...resource<Person, PersonInput>('/people'),
    remove: (key: string, opts?: { force?: boolean }) => del(`/people/${id(key)}${force(opts?.force)}`),
  },
  /** Invitados: solo para apuntar partidas. create reutiliza uno con el mismo nombre. */
  guests: {
    ...resource<Person, GuestInput>('/guests'),
    remove: (key: string, opts?: { force?: boolean }) => del(`/guests/${id(key)}${force(opts?.force)}`),
  },
  tags: { ...resource<Tag, TagInput>('/tags'), remove: removable('/tags') },
  shelves: { ...resource<Shelf, ShelfInput>('/shelves'), remove: removable('/shelves') },
  walls: {
    /** Mueve varias estanterías a la vez (todo o nada). Devuelve todas. */
    layout: (body: WallLayoutRequest) => put<Shelf[]>('/walls/layout', body),
    rename: (body: RenameWallRequest) => post<Shelf[]>('/walls/rename', body),
  },
  decor: { ...resource<DecorZone, DecorZoneInput>('/decor'), remove: removable('/decor') },
  placements: {
    list: () => get<Placement[]>('/placements'),
    /** Cambia solo los juegos enviados (todo o nada). Devuelve todas las ubicaciones. */
    update: (body: PlacementsRequest) => put<Placement[]>('/placements', body),
  },
  plays: {
    ...resource<Play, PlayInput>('/plays'),
    list: (gameId?: string) => get<Play[]>(`/plays${gameId ? `?gameId=${id(gameId)}` : ''}`),
    remove: removable('/plays'),
  },
  sessions: {
    create: (body: CreateSessionRequest) => post<Session>('/sessions', body),
    /** La sesión abierta en casa, o null. Para unirse desde otro móvil (polling). */
    open: () => get<OpenSessionResponse>('/sessions/open'),
    get: (key: string) => get<Session>(`/sessions/${id(key)}`),
    update: (key: string, body: UpdateSessionRequest) => patch<Session>(`/sessions/${id(key)}`, body),
    swipe: (key: string, body: SwipeRequest) => post<Session>(`/sessions/${id(key)}/swipes`, body),
    join: (key: string, body: JoinSessionRequest) => post<Session>(`/sessions/${id(key)}/join`, body),
    /** "Por lo que me apetece": sugerencias sin crear sesión. */
    suggest: (body: SuggestRequest) => post<SuggestResponse>('/sessions/suggest', body),
    /** Guarda lo elegido en "Por lo que me apetece". */
    pick: (body: PickRequest) => post<Session>('/sessions/picks', body),
  },
  proposals: {
    list: () => get<ProposalSummary[]>('/proposals'),
    get: (key: string) => get<Proposal>(`/proposals/${id(key)}`),
    create: (input: ProposalInput) => post<Proposal>('/proposals', input),
    update: (key: string, input: Partial<ProposalInput>) => patch<Proposal>(`/proposals/${id(key)}`, input),
    remove: removable('/proposals'),
    review: (key: string, personId: string, body: ProposalReviewInput) =>
      put<ProposalSummary>(`/proposals/${id(key)}/reviews/${id(personId)}`, body),
    /** Deja un hueco ("shelfId:col:row") como en la propuesta. */
    step: (key: string, cell: string) => post<ProposalApplyResponse>(`/proposals/${id(key)}/steps`, { cell }),
    /** "Ya está así": todos los huecos de golpe. */
    apply: (key: string) => post<ProposalApplyResponse>(`/proposals/${id(key)}/apply`, {}),
  },
};
