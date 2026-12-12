// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Contrato de la API de Meepler (bajo /api). Los errores llegan como ApiError.
// Las fechas son ISO 8601; las fechas de partida, 'YYYY-MM-DD'.

export interface ApiError {
  error: string;
}

export interface Person {
  id: string;
  name: string;
  color: string;
}
export type PersonInput = Omit<Person, 'id'>;

export type TagKind = 'genre' | 'theme' | 'mechanic' | 'mood' | 'custom';

export interface Tag {
  id: string;
  kind: TagKind;
  name: string;
  /** null: etiqueta general; con valor: etiqueta personal de esa persona. */
  personId: string | null;
}
export interface TagInput {
  kind: TagKind;
  name: string;
  personId?: string | null;
}

/** 'last_year': sí, este último año; 'long_ago': sí, hace más de un año; 'never': nunca. */
export type PlayedStatus = 'never' | 'long_ago' | 'last_year';

/** 'game': juego de mesa. 'book': libro (manual de rol, libro de arte): ocupa sitio y se busca, pero no se propone para jugar. */
export type ItemKind = 'game' | 'book';

/** De dónde sale un precio: lo que cuesta ahora, el de salida o uno a ojo. */
export type PriceType = 'current' | 'launch' | 'estimated';

/** 'box': caja normal; 'chest': baúl; 'tower': torre (un Jenga); 'bag': bolsa; 'loose': suelto. */
export type GameShape = 'box' | 'chest' | 'tower' | 'bag' | 'loose';

export interface GameData {
  name: string;
  bggId: number | null;
  year: number | null;
  imageUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  bestPlayers: number | null;
  minAge: number | null;
  /** 1 a 5 */
  complexity: number | null;
  setupMin: number | null;
  playMin: number | null;
  teardownMin: number | null;
  cooperative: boolean;
  boxWCm: number | null;
  boxHCm: number | null;
  boxDCm: number | null;
  colorPrimary: string | null;
  colorSecondary: string | null;
  description: string | null;
  notes: string | null;
  archived: boolean;
  shape: GameShape;
  /** Hecho en casa (o por fans). */
  homemade: boolean;
  /** Qué hay dentro, p. ej. las barajas de un baúl. */
  contents: string | null;
  /** Expansión: no se propone suelta. */
  isExpansion: boolean;
  /** Juego base de una expansión; null si no está en la ludoteca. Ponerlo implica isExpansion. */
  baseGameId: string | null;
  /** Saga o familia de juegos "de lo mismo": en las estanterías van juntos. */
  family: string | null;
  /** Juego o libro. Por defecto, juego. */
  kind: ItemKind;
  /** "¿Habéis jugado?" al revisar el catálogo; null, sin revisar. Una partida apuntada manda sobre esto. */
  playedStatus: PlayedStatus | null;
  /** Precio en euros; null, sin precio. */
  priceEur: number | null;
  priceType: PriceType | null;
}
/** Al crear solo es obligatorio el nombre; al actualizar se cambia solo lo enviado. */
export type GameInput = Partial<GameData>;

export interface Rating {
  personId: string;
  /** 1 a 10 */
  rating: number;
}

/** 'upright' = de pie; 'stacked' = apilado en horizontal. */
export type Orientation = 'upright' | 'stacked';

export interface Placement {
  gameId: string;
  shelfId: string;
  /** Desde 0, de izquierda a derecha. */
  col: number;
  /** Desde 0, de arriba abajo. */
  row: number;
  /** Orden dentro del hueco, desde 0. */
  position: number;
  orientation: Orientation;
}

export interface Game extends GameData {
  id: string;
  createdAt: string;
  updatedAt: string;
  tagIds: string[];
  ratings: Rating[];
  placement: Placement | null;
  lastPlayedOn: string | null;
  playCount: number;
}

/**
 * Lo que tiene un hueco por delante (se guarda en shelves.blocked). Sin entrada, hueco normal.
 * 'drawer': inserto con cajones. 'box': caja o inserto de tela que ocupa el hueco (un único cajón).
 * 'vitrine': vitrina con puerta de cristal. 'door': puerta opaca. 'other': no usable.
 * Cajones, cajas y vitrinas solo admiten juegos con holdsGames.
 */
export interface BlockedCell {
  col: number;
  row: number;
  kind: CellFrontKind;
  label?: string;
  /** Cajón, caja y vitrina: admite juegos (los que quepan). Por defecto, no. */
  holdsGames?: boolean;
  /** Cajón: cuántos cajones (1 a 4). Por defecto 1. */
  drawers?: number;
  /** Cajón: 'rows', uno encima de otro; 'cols', uno al lado de otro. Por defecto 'rows'. */
  drawerLayout?: 'rows' | 'cols';
  /** Cajón y caja: lo que hay guardado (ropa, zapatos, dados...). Solo se ve al abrir. */
  contents?: StoredItem[];
  /** Vitrina: baldas interiores (0 a 3). Por defecto 0. */
  shelves?: number;
  /** Vitrina: con luz. */
  light?: boolean;
}
export type CellFrontKind = 'drawer' | 'box' | 'vitrine' | 'door' | 'other';

/** Un objeto guardado o expuesto. type: id del catálogo de iconos (src/ui/itemIcons), cualquiera. */
export interface StoredItem {
  type: string;
  /** Nombre libre ("Zapatillas de Ana"). */
  label?: string | null;
  /** Cuántos hay (por defecto 1). */
  qty?: number;
  color?: string | null;
}

/** 'kallax': huecos de 33,6 x 33,6 cm y fondo 39. 'custom': medidas propias. */
export type ShelfKind = 'kallax' | 'custom';

export interface Shelf {
  id: string;
  name: string;
  kind: ShelfKind;
  /** Habitación ("Salón", "Despacho"...). */
  room: string | null;
  /** Muro de la habitación ("Pared 1", "Pared del sofá"...). Por defecto "Pared 1". */
  wall: string;
  cols: number;
  rows: number;
  /** Posición en su muro: cm desde la esquina izquierda. */
  x: number;
  /** cm desde el suelo (0 = apoyada). */
  y: number;
  /** Ancho interior de cada columna, de izquierda a derecha (length = cols). La API lo rellena siempre. */
  colWidthsCm: number[];
  /** Alto interior de cada fila, de arriba abajo (length = rows). La API lo rellena siempre. */
  rowHeightsCm: number[];
  depthCm: number;
  blocked: BlockedCell[];
}
/** Para 'custom' son obligatorios colWidthsCm, rowHeightsCm y depthCm; en 'kallax' se ignoran. */
export interface ShelfInput {
  name: string;
  kind?: ShelfKind;
  room?: string | null;
  wall?: string;
  cols: number;
  rows: number;
  x?: number;
  y?: number;
  colWidthsCm?: number[];
  rowHeightsCm?: number[];
  depthCm?: number;
  blocked?: BlockedCell[];
}

/** Posición de una estantería; con room y/o wall, también la cambia de muro. */
export interface ShelfPosition {
  id: string;
  x: number;
  y: number;
  room?: string | null;
  wall?: string;
}
/** PUT /walls/layout: mueve varias estanterías a la vez (todo o nada). Devuelve todas las estanterías. */
export interface WallLayoutRequest {
  shelves: ShelfPosition[];
}
/**
 * POST /walls/rename: renombra un muro de una habitación (room null = sin habitación). 404 si no hay
 * estanterías en ese muro; 409 si ya existe otro con el nombre nuevo. Devuelve todas las estanterías.
 */
export interface RenameWallRequest {
  room: string | null;
  from: string;
  to: string;
}

/** PUT /placements. shelfId null quita el juego de la estantería. */
export interface PlacementsRequest {
  placements: Array<(Omit<Placement, 'position'> & { position?: number }) | { gameId: string; shelfId: null }>;
}

export type DecorType =
  | 'figurine' | 'plush' | 'book' | 'bonsai' | 'plant' | 'frame' | 'giant_die' | 'lamp' | 'other';
export type DecorSide = 'left' | 'right';

/** type: un DecorType de siempre o cualquier id del catálogo de iconos. */
export interface DecorItem {
  id: string;
  type: DecorType | (string & {});
  label: string | null;
  color: string | null;
  /** Cuántos hay (por defecto 1). */
  qty?: number;
}
export interface DecorItemInput {
  /** Si no se envía, lo asigna el servidor. */
  id?: string;
  type: DecorType | (string & {});
  label?: string | null;
  color?: string | null;
  qty?: number;
}

/** Zona decorativa de un hueco. Como mucho una por lado. */
export interface DecorZone {
  id: string;
  shelfId: string;
  col: number;
  row: number;
  side: DecorSide;
  /** null: el hueco entero (no admite zona al otro lado). */
  widthCm: number | null;
  /** null: hasta arriba. */
  heightCm: number | null;
  /** Delante de los juegos: no les quita sitio ni los bloquea, y se dibuja por encima. La API lo rellena siempre. */
  inFront?: boolean;
  items: DecorItem[];
}
/** POST /decor. Con PUT/PATCH solo cambia lo enviado; `items` sustituye la lista entera. */
export interface DecorZoneInput {
  shelfId: string;
  col: number;
  row: number;
  side: DecorSide;
  widthCm?: number | null;
  heightCm?: number | null;
  inFront?: boolean;
  items?: DecorItemInput[];
}

export interface Play {
  id: string;
  gameId: string;
  sessionId: string | null;
  playedOn: string;
  setupMin: number | null;
  playMin: number | null;
  teardownMin: number | null;
  personIds: string[];
  winnerPersonId: string | null;
  /** Puntos por jugador (solo los apuntados; muchos juegos no tienen). */
  scores: Record<string, number>;
  /** Solo cooperativos: ¿ganó el grupo? */
  coopWon: boolean | null;
  notes: string | null;
}
/**
 * Al crear son obligatorios gameId y personIds (personas o invitados). playedOn por defecto: hoy (UTC).
 * scores: puntos por jugador; null o sin entrada, sin puntos. Al editar sustituye a los anteriores.
 */
export type PlayInput = Partial<Omit<Play, 'id' | 'scores'>> & { scores?: Record<string, number | null> };

/** POST /guests: si ya hay un invitado con ese nombre, devuelve ese. El color es opcional. */
export interface GuestInput {
  name: string;
  color?: string;
}

export interface SessionFilters {
  /** Imprescindibles. Por defecto, players = número de participantes. */
  players?: number;
  /** Montaje + partida + recogida. */
  maxTotalMin?: number;
  cooperative?: boolean;
  minComplexity?: number;
  maxComplexity?: number;
  /** No excluyen: suben la puntuación (ánimo, temática, etiquetas...). */
  tagIds?: string[];
  /** Juegos que no deben salir (p. ej. los ya vistos en la ronda anterior). */
  excludeGameIds?: string[];
}

export interface DeckCard {
  gameId: string;
  score: number;
  /** Frases en español para mostrar en la tarjeta. */
  reasons: string[];
}

export interface Swipe {
  personId: string;
  gameId: string;
  liked: boolean;
  createdAt: string;
}

export type SessionStatus = 'open' | 'matched' | 'exhausted' | 'cancelled';

export interface Session {
  id: string;
  status: SessionStatus;
  participantIds: string[];
  filters: SessionFilters;
  deck: DeckCard[];
  swipes: Swipe[];
  /** Juego del match, o el elegido a mano. */
  chosenGameId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** POST /sessions. Cancela cualquier otra sesión abierta. 422 si ningún juego pasa los filtros. */
export interface CreateSessionRequest {
  participantIds: string[];
  filters?: SessionFilters;
}
/** PATCH /sessions/:id: cancelar, o elegir un juego a mano. */
export type UpdateSessionRequest = { status: 'cancelled' } | { chosenGameId: string };

/** POST /sessions/:id/swipes. Devuelve la Session actualizada; 409 si ya está cerrada. */
export interface SwipeRequest {
  personId: string;
  gameId: string;
  liked: boolean;
}

/** GET /sessions/open */
export interface OpenSessionResponse {
  session: Session | null;
}

/**
 * POST /invites (solo la casa): invitación de 12 horas para el móvil de un amigo. El enlace es
 * /invitado#<token>; el token está firmado por el servidor y no contiene el código de casa.
 */
export interface InviteResponse {
  token: string;
  expiresAt: string;
}

/** POST /guest/enter con la cabecera x-guest-invite: entra como invitado con ese nombre (se reutiliza). */
export interface GuestEnterRequest {
  name: string;
}
/** El token va en x-guest-token: mirar la ludoteca y las estanterías y votar en "Decidid juntos". */
export interface GuestEnterResponse {
  token: string;
  person: Person;
  expiresAt: string;
}

/** POST /sessions/:id/join. Añade a la persona (o al invitado) a una sesión abierta (máximo 4). */
export interface JoinSessionRequest {
  personId: string;
}

/** POST /sessions/suggest: "Por lo que me apetece". No crea sesión. */
export interface SuggestRequest {
  participantIds: string[];
  filters?: SessionFilters;
}
/** Ordenadas de mejor a peor; vacía si ningún juego pasa los filtros. */
export interface SuggestResponse {
  cards: DeckCard[];
}

/**
 * POST /sessions/picks: guarda lo elegido en "Por lo que me apetece" como sesión cerrada
 * (status 'matched') y un swipe "sí" de quien eligió. No cancela la sesión abierta.
 */
export interface PickRequest {
  participantIds: string[];
  filters?: SessionFilters;
  /** Quien eligió en este dispositivo. */
  personId: string;
  /** Las sugerencias que se enseñaron, en orden. */
  shownGameIds: string[];
  chosenGameId: string;
}

/** GET y PUT /settings (PUT admite solo las claves que cambian). */
export interface RecommenderWeights {
  moodTag: number;
  themeTag: number;
  genreTag: number;
  mechanicTag: number;
  customTag: number;
  personalTagWanted: number;
  personalTag: number;
  rating: number;
  staleness: number;
  /** Días a partir de los cuales la antigüedad puntúa al máximo. */
  staleDays: number;
  neverPlayed: number;
  bestPlayers: number;
  swipe: number;
  /** Días en los que un swipe pierde la mitad de su peso. */
  swipeHalfLifeDays: number;
  deckSize: number;
}

export interface Bootstrap {
  /** Quienes usan la app (como mucho 4). */
  people: Person[];
  /** Invitados: solo para apuntar partidas y en las estadísticas. */
  guests: Person[];
  games: Game[];
  tags: Tag[];
  shelves: Shelf[];
  decor: DecorZone[];
  settings: RecommenderWeights;
}

export interface ImportGame extends GameInput {
  name: string;
  /** Se crean si no existen; se añaden a las que el juego ya tenga. */
  tags?: Array<{ kind: TagKind; name: string; personName?: string }>;
  ratings?: Array<{ personName: string; rating: number }>;
  /** Nombre del juego base (del mismo lote o ya existente). Implica isExpansion. */
  expansionOf?: string;
}
export interface ImportGamesRequest {
  games: ImportGame[];
}
export interface ImportGamesResponse {
  created: number;
  updated: number;
  /** Ids en el mismo orden que la petición. */
  gameIds: string[];
}

/**
 * Propuesta de ordenación (p. ej. las que prepara una IA). 'new': por valorar;
 * 'chosen': reordenando; 'applied': así están ahora; 'discarded': descartada.
 */
export type ProposalStatus = 'new' | 'chosen' | 'applied' | 'discarded';

/** Zona de decoración propuesta: como DecorZone, sin id. */
export interface ProposalDecor {
  shelfId: string;
  col: number;
  row: number;
  side: DecorSide;
  widthCm: number | null;
  heightCm: number | null;
  /** Delante de los juegos (no les quita sitio). */
  inFront?: boolean;
  items: DecorItemInput[];
}

/** Lo que opina cada persona: me gusta o no (null, sin decidir) y un comentario corto. */
export interface ProposalReview {
  personId: string;
  liked: boolean | null;
  comment: string | null;
  updatedAt: string;
}

export interface ProposalSummary {
  id: string;
  name: string;
  description: string | null;
  /** De qué datos salió (p. ej. la fecha del export). */
  basedOn: string | null;
  status: ProposalStatus;
  /** Datos libres de quien la hizo: cifras, avisos, peluches que tapan algo... */
  extra: Record<string, unknown> | null;
  reviews: ProposalReview[];
  /** Cuántos juegos coloca. */
  gameCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Proposal extends ProposalSummary {
  placements: Placement[];
  decor: ProposalDecor[];
}

/** POST /proposals (409 si ya existe el id). PATCH cambia solo lo enviado. */
export interface ProposalInput {
  /** Opcional: letras, números, - y _. */
  id?: string;
  name: string;
  description?: string | null;
  basedOn?: string | null;
  placements: Placement[];
  decor?: ProposalDecor[];
  extra?: Record<string, unknown> | null;
  status?: ProposalStatus;
}

/** PUT /proposals/:id/reviews/:personId */
export interface ProposalReviewInput {
  liked?: boolean | null;
  comment?: string | null;
}

/**
 * POST /proposals/:id/steps: deja un hueco como dice la propuesta (lo que sobra queda sin sitio;
 * los peluches que van ahí salen de donde estuvieran). POST /proposals/:id/apply: todos los huecos.
 */
export interface ProposalStepRequest {
  /** Hueco: "shelfId:col:row". */
  cell: string;
}
export interface ProposalApplyResponse {
  proposal: ProposalSummary;
  /** Huecos que se han dejado como en la propuesta. */
  cells: string[];
}

export interface ExportData {
  exportedAt: string;
  version: 1;
  /** Filas tal cual están en la base de datos (columnas en snake_case). */
  tables: Record<string, Array<Record<string, unknown>>>;
}
