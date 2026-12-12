// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Capacidad de los huecos, cómo se colocan las cajas dentro y propuestas de ordenación.
// Funciones puras (frontend y worker). Sin IA: reglas programáticas.
//
// Medidas de una caja: boxWCm x boxHCm es la portada y boxDCm el grosor.
// Coordenadas dentro de un hueco, en cm: x desde la izquierda, y desde el suelo del hueco.
//
// Cómo se leen las ubicaciones de un hueco (Placement.position, de menor a mayor): cada caja se
// coloca en la primera zona libre donde quepa. De pie, a la derecha de la anterior; apilada, encima
// de la última pila si cabe y si no, en una pila nueva a la derecha. Es lo que hace `layoutCell`, y
// tanto el dibujo como las propuestas usan esa misma función: lo que se propone es lo que se dibuja.
import type { BlockedCell, DecorZone, Game, GameShape, Orientation, Placement, PlacementsRequest, Shelf, Tag } from './types';

export const KALLAX = {
  cellCm: 33.6,
  depthCm: 39,
  /** Balda interior. */
  innerWallCm: 1.6,
  /** Lateral, techo y base exteriores. */
  outerWallCm: 3.7,
} as const;

export interface CellRef {
  shelfId: string;
  col: number;
  row: number;
}

export interface Size {
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface Rect {
  x: number;
  y: number;
  widthCm: number;
  heightCm: number;
}

export interface CellCapacity extends CellRef, Size {
  /** Lo que tiene delante (cajón, vitrina, puerta, no usable) o null si es un hueco normal. */
  blocked: BlockedCell['kind'] | null;
  /** Su configuración completa, con los valores por defecto puestos. */
  front: BlockedCell | null;
  /** Admite juegos: hueco normal, o cajón/vitrina marcados para ello. */
  holdsGames: boolean;
  /** Zonas decorativas de este hueco. */
  decor: DecorZone[];
  /** Ancho libre a toda altura, entre las zonas decorativas. 0 si está bloqueado. */
  freeWidthCm: number;
  /** Zonas libres para juegos: la primera es la franja a toda altura; luego, lo que quede sobre la decoración. */
  freeRects: Rect[];
}

/** Cajones y vitrinas: grosores para calcular lo que cabe dentro. */
export const FRONT = { drawerWallCm: 1.2, drawerGapCm: 0.8, drawerBackCm: 4, vitrineShelfCm: 1.2 } as const;

/** Configuración con sus valores por defecto (los cajones y puertas de antes no traían nada). */
export function normalizeFront(b: BlockedCell): BlockedCell {
  const base = { col: b.col, row: b.row, kind: b.kind, ...(b.label ? { label: b.label } : {}) };
  const clamp = (n: number | undefined, min: number, max: number, def: number) => Math.min(max, Math.max(min, Math.round(n ?? def)));
  const contents = (b.contents ?? [])
    .filter((c) => c && typeof c.type === 'string' && c.type)
    .map((c) => ({ type: c.type, label: c.label?.trim() || null, qty: clamp(c.qty, 1, 999, 1), color: c.color ?? null }));
  if (b.kind === 'drawer') {
    return { ...base, holdsGames: !!b.holdsGames, drawers: clamp(b.drawers, 1, 4, 1), drawerLayout: b.drawerLayout === 'cols' ? 'cols' : 'rows', contents };
  }
  if (b.kind === 'box') return { ...base, holdsGames: !!b.holdsGames, contents };
  if (b.kind === 'vitrine') return { ...base, holdsGames: !!b.holdsGames, shelves: clamp(b.shelves, 0, 3, 0), light: !!b.light };
  return base;
}

/** Bandas (desde abajo) de cada cajón o de cada nivel de la vitrina, en cm dentro del hueco. */
export function frontRegions(front: BlockedCell, widthCm: number, heightCm: number): Rect[] {
  const f = normalizeFront(front);
  if (f.kind === 'drawer' || f.kind === 'box') {
    const n = f.drawers ?? 1;
    const { drawerWallCm: wall, drawerGapCm: gap } = FRONT;
    if (f.drawerLayout === 'cols') {
      const s = (widthCm - (n - 1) * gap) / n;
      return Array.from({ length: n }, (_, i) => ({ x: i * (s + gap) + wall, y: wall, widthCm: Math.max(0, s - 2 * wall), heightCm: Math.max(0, heightCm - 2 * wall) }));
    }
    const s = (heightCm - (n - 1) * gap) / n;
    return Array.from({ length: n }, (_, i) => ({ x: wall, y: i * (s + gap) + wall, widthCm: Math.max(0, widthCm - 2 * wall), heightCm: Math.max(0, s - 2 * wall) }));
  }
  if (f.kind === 'vitrine') {
    const n = f.shelves! + 1;
    const t = FRONT.vitrineShelfCm;
    const level = (heightCm - (n - 1) * t) / n;
    return Array.from({ length: n }, (_, i) => ({ x: 0, y: i * (level + t), widthCm, heightCm: level }));
  }
  return [];
}

/** Medidas interiores de un hueco. */
export function cellDims(shelf: Shelf, col: number, row: number): Size {
  return { widthCm: shelf.colWidthsCm[col] ?? 0, heightCm: shelf.rowHeightsCm[row] ?? 0, depthCm: shelf.depthCm };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const wallsCm = (n: number) => (n - 1) * KALLAX.innerWallCm + 2 * KALLAX.outerWallCm;

/** Medidas exteriores del mueble, para dibujarlo en la pared. */
export function outerSizeCm(shelf: Shelf): Size {
  return {
    widthCm: sum(shelf.colWidthsCm) + wallsCm(shelf.cols),
    heightCm: sum(shelf.rowHeightsCm) + wallsCm(shelf.rows),
    depthCm: shelf.depthCm,
  };
}

/** Esquina superior izquierda del interior de un hueco, en cm desde la esquina superior izquierda del mueble. */
export function cellOriginCm(shelf: Shelf, col: number, row: number): { x: number; y: number } {
  return {
    x: KALLAX.outerWallCm + sum(shelf.colWidthsCm.slice(0, col)) + col * KALLAX.innerWallCm,
    y: KALLAX.outerWallCm + sum(shelf.rowHeightsCm.slice(0, row)) + row * KALLAX.innerWallCm,
  };
}

/** Altura del suelo de un hueco sobre el suelo de la habitación, en cm. */
export function cellFloorCm(shelf: Shelf, row: number): number {
  const below = shelf.rowHeightsCm.slice(row + 1);
  return shelf.y + KALLAX.outerWallCm + sum(below) + below.length * KALLAX.innerWallCm;
}

/** "A1": columna en letra y fila en número, como en el diseño. */
export function cellLabel(col: number, row: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export function cellCapacity(shelf: Shelf, col: number, row: number, decor: DecorZone[]): CellCapacity {
  const dims = cellDims(shelf, col, row);
  const raw = shelf.blocked.find((b) => b.col === col && b.row === row);
  const front = raw ? normalizeFront(raw) : null;
  const blocked = front?.kind ?? null;
  const holdsGames = !front || (front.kind !== 'door' && front.kind !== 'other' && !!front.holdsGames);
  if (front?.kind === 'drawer' || front?.kind === 'box') {
    const freeRects = holdsGames ? frontRegions(front, dims.widthCm, dims.heightCm).filter((r) => r.widthCm > 1 && r.heightCm > 1) : [];
    return {
      shelfId: shelf.id, col, row, ...dims, depthCm: Math.max(1, dims.depthCm - FRONT.drawerBackCm), blocked, front, holdsGames,
      decor: [], freeWidthCm: freeRects[0]?.widthCm ?? 0, freeRects,
    };
  }
  const zones = decor.filter((z) => z.shelfId === shelf.id && z.col === col && z.row === row);
  const widthOf = (z: DecorZone) => Math.min(z.widthCm ?? dims.widthCm, dims.widthCm);
  const left = zones.filter((z) => z.side === 'left').reduce((total, z) => total + widthOf(z), 0);
  const taken = zones.reduce((total, z) => total + widthOf(z), 0);
  const open = !front || front.kind === 'vitrine';
  let freeWidthCm = open ? Math.max(0, dims.widthCm - taken) : 0;

  let freeRects: Rect[] = [];
  if (open) {
    if (freeWidthCm > 0) freeRects.push({ x: left, y: 0, widthCm: freeWidthCm, heightCm: dims.heightCm });
    for (const z of zones) {
      if (z.heightCm === null || z.heightCm >= dims.heightCm) continue;
      const x = z.side === 'left' ? 0 : dims.widthCm - widthOf(z);
      freeRects.push({ x, y: z.heightCm, widthCm: widthOf(z), heightCm: dims.heightCm - z.heightCm });
    }
  }
  if (front?.kind === 'vitrine') {
    // Las baldas parten cada zona libre en niveles.
    const levels = frontRegions(front, dims.widthCm, dims.heightCm);
    freeRects = !holdsGames ? [] : levels.flatMap((band) =>
      freeRects.flatMap((r) => {
        const y0 = Math.max(r.y, band.y);
        const y1 = Math.min(r.y + r.heightCm, band.y + band.heightCm);
        return y1 - y0 > 1 ? [{ x: r.x, y: y0, widthCm: r.widthCm, heightCm: y1 - y0 }] : [];
      }),
    );
    if (!holdsGames) freeWidthCm = 0;
  }
  return { shelfId: shelf.id, col, row, ...dims, blocked, front, holdsGames, decor: open ? zones : [], freeWidthCm, freeRects };
}

/**
 * Orden de lectura de las estanterías: por habitación (primero la que más huecos tiene, que suele
 * ser la principal) y, dentro, muro a muro y de izquierda a derecha.
 */
export function sortShelves(shelves: Shelf[]): Shelf[] {
  const room = (s: Shelf) => s.room?.trim() || '￿';
  const wall = (s: Shelf) => s.wall?.trim() || 'Pared 1';
  const cells = new Map<string, number>();
  for (const s of shelves) cells.set(room(s), (cells.get(room(s)) ?? 0) + s.cols * s.rows);
  return [...shelves].sort(
    (a, b) =>
      cells.get(room(b))! - cells.get(room(a))! || room(a).localeCompare(room(b), 'es') ||
      wall(a).localeCompare(wall(b), 'es', { numeric: true }) || a.x - b.x || b.y - a.y || a.name.localeCompare(b.name, 'es'),
  );
}

/** Todos los huecos, por estantería y en orden de lectura (fila a fila). */
export function shelfCapacities(shelves: Shelf[], decor: DecorZone[]): CellCapacity[] {
  return shelves.flatMap((shelf) =>
    Array.from({ length: shelf.rows * shelf.cols }, (_, i) =>
      cellCapacity(shelf, i % shelf.cols, Math.floor(i / shelf.cols), decor),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Cajas

export interface BoxDims {
  w: number;
  h: number;
  d: number;
}

/** Medidas de la caja, o null si falta alguna. */
export function gameDims(game: Pick<Game, 'boxWCm' | 'boxHCm' | 'boxDCm'>): BoxDims | null {
  const { boxWCm: w, boxHCm: h, boxDCm: d } = game;
  if (w === null || h === null || d === null || w <= 0 || h <= 0 || d <= 0) return null;
  return { w, h, d };
}

/** Caja típica, para dibujar juegos sin medidas (nunca para proponer). */
export const TYPICAL_BOX: BoxDims = { w: 29.5, h: 29.5, d: 7 };

/*
 * Forma del juego (GameShape). 'box': caja normal (w x h portada, d grosor). Las demás son objetos que no se
 * giran: w ancho, h alto y d fondo, siempre apoyados en su base. 'chest' (baúl) admite cosas encima
 * y se guarda como 'stacked'; 'tower', 'bag' y 'loose' no admiten nada encima y se guardan como 'upright'.
 */
export type { GameShape };

/** Forma del juego; sin el campo (datos antiguos), caja. */
export const shapeOf = (game: Partial<Pick<Game, 'shape'>>): GameShape => game.shape ?? 'box';

/** Orientaciones posibles según la forma. */
export function allowedOrientations(shape: GameShape): Orientation[] {
  return shape === 'box' ? ['upright', 'stacked'] : shape === 'chest' ? ['stacked'] : ['upright'];
}

/**
 * Una caja es un ortoedro: su grosor es el lado más corto y la portada, los otros dos, vengan las
 * medidas en el orden que vengan (p. ej. 42 x 19 x 28 es una portada de 42 x 28 y 19 de grosor).
 * Lo que no es caja se queda como está: su alto es el alto.
 */
export function boxAxes(dims: BoxDims, shape: GameShape = 'box'): BoxDims {
  if (shape !== 'box') return dims;
  const [d, h, w] = [dims.w, dims.h, dims.d].sort((a, b) => a - b) as [number, number, number];
  return { w, h, d };
}

/**
 * Formas de colocar una caja en una orientación. 'upright': de canto, el ancho es el grosor
 * (primero con el lado largo en vertical). 'stacked': tumbada, el alto es el grosor (primero la
 * opción más estrecha, que deja más sitio a lo ancho). Lo que no es caja solo gira sobre su base.
 */
export function footprintOptions(raw: BoxDims, orientation: Orientation, shape: GameShape = 'box'): Size[] {
  if (shape !== 'box') {
    if (!allowedOrientations(shape).includes(orientation)) return [];
    return [{ widthCm: raw.w, heightCm: raw.h, depthCm: raw.d }, { widthCm: raw.d, heightCm: raw.h, depthCm: raw.w }];
  }
  const dims = boxAxes(raw);
  const long = Math.max(dims.w, dims.h);
  const short = Math.min(dims.w, dims.h);
  return orientation === 'upright'
    ? [{ widthCm: dims.d, heightCm: long, depthCm: short }, { widthCm: dims.d, heightCm: short, depthCm: long }]
    : [{ widthCm: short, heightCm: dims.d, depthCm: long }, { widthCm: long, heightCm: dims.d, depthCm: short }];
}

const EPS = 0.01;
const fitsIn = (o: Size, space: Size) =>
  o.widthCm <= space.widthCm + EPS && o.heightCm <= space.heightCm + EPS && o.depthCm <= space.depthCm + EPS;

/**
 * Lo que ocupa una caja en esa orientación dentro de un espacio dado, o null si no cabe
 * o faltan medidas.
 */
export function boxFootprint(game: Game, orientation: Orientation, space: Size): Size | null {
  const dims = gameDims(game);
  if (!dims) return null;
  return footprintOptions(dims, orientation, shapeOf(game)).find((o) => fitsIn(o, space)) ?? null;
}

/** Orientaciones permitidas, en el orden preferido para ese juego. */
export function preferredOrientations(dims: BoxDims, shape: GameShape = 'box'): Orientation[] {
  if (shape !== 'box') return allowedOrientations(shape);
  // Las cajas pequeñas (cartas, juegos de bolsillo) quedan mejor apiladas; las grandes, de pie.
  const { w, h } = boxAxes(dims);
  return Math.max(w, h) < 18 ? ['stacked', 'upright'] : ['upright', 'stacked'];
}

// ---------------------------------------------------------------------------------------------
// Disposición dentro de un hueco

export interface CellItem {
  game: Game;
  orientation: Orientation;
}

export interface LaidBox extends Rect {
  gameId: string;
  orientation: Orientation;
  depthCm: number;
  /** Índice en `freeRects` donde ha quedado. */
  region: number;
  /** De abajo arriba dentro de su pila (solo apiladas), desde 0. */
  level: number;
  /** Sin medidas: dibujada con la caja típica. */
  estimated: boolean;
  /** No cabe: se dibuja igualmente, a la derecha. */
  overflow: boolean;
}

export interface CellLayout {
  boxes: LaidBox[];
  /** Juegos que no caben en el hueco con esas orientaciones y ese orden. */
  overflow: string[];
}

interface Column {
  x: number;
  widthCm: number;
  pile: boolean;
  heightCm: number;
  boxes: number;
}

export interface LayoutOptions {
  /** Los juegos sin medidas se dibujan con la caja típica. */
  estimateMissing?: boolean;
  /**
   * Holgura en cm: cada zona libre se usa como si fuera así de más estrecha y de más baja, para que
   * las cajas no entren a presión y se puedan sacar (y por si las medidas estimadas se quedan cortas).
   */
  slackCm?: number;
}

/** Coloca las cajas de un hueco en el orden dado (ver comentario de cabecera). */
export function layoutCell(cap: CellCapacity, items: CellItem[], opts: LayoutOptions = {}): CellLayout {
  const slack = Math.max(0, opts.slackCm ?? 0);
  const regions = cap.freeRects.map((free) => ({
    rect: { ...free, widthCm: Math.max(0, free.widthCm - slack), heightCm: Math.max(0, free.heightCm - slack) },
    columns: [] as Column[],
    usedCm: 0,
  }));
  const boxes: LaidBox[] = [];
  const overflow: string[] = [];
  let spillX = Math.max(0, ...cap.freeRects.map((r) => r.x + r.widthCm));

  for (const { game, orientation } of items) {
    const real = gameDims(game);
    const dims = real ?? (opts.estimateMissing ? TYPICAL_BOX : null);
    if (!dims) {
      overflow.push(game.id);
      continue;
    }
    const shape = shapeOf(game);
    const options = footprintOptions(dims, orientation, shape);
    let placed: LaidBox | null = null;

    for (const [index, region] of regions.entries()) {
      const { rect, columns } = region;
      const remaining = rect.widthCm - region.usedCm;
      // Un baúl siempre va abajo del todo, sobre su base.
      if (orientation === 'stacked' && shape !== 'chest') {
        for (const [i, column] of columns.entries()) {
          if (!column.pile) continue;
          const last = i === columns.length - 1;
          const space = { widthCm: last ? column.widthCm + remaining : column.widthCm, heightCm: rect.heightCm - column.heightCm, depthCm: cap.depthCm };
          const fp = options.find((o) => fitsIn(o, space));
          if (!fp) continue;
          placed = {
            gameId: game.id, orientation, x: rect.x + column.x, y: rect.y + column.heightCm,
            widthCm: fp.widthCm, heightCm: fp.heightCm, depthCm: fp.depthCm, region: index, level: column.boxes,
            estimated: !real, overflow: false,
          };
          column.heightCm += fp.heightCm;
          column.boxes += 1;
          if (fp.widthCm > column.widthCm) {
            region.usedCm += fp.widthCm - column.widthCm;
            column.widthCm = fp.widthCm;
          }
          break;
        }
        if (placed) break;
      }
      const fp = options.find((o) => fitsIn(o, { widthCm: remaining, heightCm: rect.heightCm, depthCm: cap.depthCm }));
      if (!fp) continue;
      columns.push({ x: region.usedCm, widthCm: fp.widthCm, pile: orientation === 'stacked', heightCm: fp.heightCm, boxes: 1 });
      placed = {
        gameId: game.id, orientation, x: rect.x + region.usedCm, y: rect.y,
        widthCm: fp.widthCm, heightCm: fp.heightCm, depthCm: fp.depthCm, region: index, level: 0,
        estimated: !real, overflow: false,
      };
      region.usedCm += fp.widthCm;
      break;
    }

    if (!placed) {
      overflow.push(game.id);
      if (!opts.estimateMissing) continue;
      // Para dibujar: se pone fuera, a la derecha, con la primera opción (o como caja de canto).
      const fp = options[0] ?? footprintOptions(dims, 'upright')[0]!;
      placed = {
        gameId: game.id, orientation, x: spillX, y: 0, widthCm: fp.widthCm, heightCm: Math.min(fp.heightCm, cap.heightCm),
        depthCm: fp.depthCm, region: -1, level: 0, estimated: !real, overflow: true,
      };
      spillX += fp.widthCm;
    }
    boxes.push(placed);
  }
  return { boxes, overflow };
}

/** Las cajas de cada hueco, en orden de `position`. Clave: `shelfId:col:row`. */
export function itemsByCell(games: Game[]): Map<string, CellItem[]> {
  const map = new Map<string, Array<CellItem & { position: number }>>();
  for (const game of games) {
    const p = game.placement;
    if (!p) continue;
    const key = cellKey(p);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push({ game, orientation: p.orientation, position: p.position });
  }
  for (const list of map.values()) list.sort((a, b) => a.position - b.position || a.game.name.localeCompare(b.game.name, 'es'));
  return map as Map<string, CellItem[]>;
}

export const cellKey = (c: CellRef) => `${c.shelfId}:${c.col}:${c.row}`;

/** ¿Cabe la caja en el hueco vacío, en alguna orientación? */
export function fitsEmptyCell(cap: CellCapacity, game: Game, slackCm = 0): boolean {
  return (['upright', 'stacked'] as const).some((orientation) => !layoutCell(cap, [{ game, orientation }], { slackCm }).overflow.length);
}

// ---------------------------------------------------------------------------------------------
// Ordenación

export type ArrangeCriterion = 'fit' | 'color' | 'size' | 'duration' | 'genre' | 'players' | 'frequency' | 'mixed';

export const ARRANGE_CRITERIA: ArrangeCriterion[] = ['fit', 'color', 'size', 'duration', 'genre', 'players', 'frequency', 'mixed'];

export interface ArrangeInput {
  games: Game[];
  shelves: Shelf[];
  decor: DecorZone[];
  /** Para ordenar por género. */
  tags?: Tag[];
  /** Para la frecuencia de uso ('YYYY-MM-DD'). Por defecto, hoy. */
  today?: string;
}

export interface ArrangeOptions {
  /** Criterios a proponer. Por defecto, todos. */
  criteria?: ArrangeCriterion[];
  /** true: no mueve los juegos ya ubicados (si siguen cabiendo). 'fit' siempre los respeta. */
  keepPlaced?: boolean;
}

export interface UnplacedGame {
  gameId: string;
  /** 'apart': habría sitio, pero no junto a su saga o su juego base (con `together: 'always'`). */
  reason: 'no-dimensions' | 'too-big' | 'no-space' | 'apart';
}

export interface ArrangeStep {
  gameId: string;
  from: Placement | null;
  /** null: sale de las estanterías. */
  to: Placement | null;
}

export interface ArrangeProposal {
  criterion: ArrangeCriterion;
  title: string;
  description: string;
  /** Ubicación resultante de todos los juegos colocados (no solo los que cambian). */
  placements: Placement[];
  unplaced: UnplacedGame[];
  /** Juegos que cambian de hueco u orientación respecto a la situación actual. */
  movedGameIds: string[];
  /** Movimientos a hacer, agrupables por hueco de destino: primero lo que sale, luego hueco a hueco. */
  steps: ArrangeStep[];
  /** Huecos con al menos una caja. */
  cellsUsed: number;
}

const META: Record<ArrangeCriterion, { title: string; description: string }> = {
  fit: { title: 'Lo justo', description: 'Deja cada caja donde está y busca sitio a las que faltan.' },
  color: { title: 'Por color', description: 'Un arcoíris: de rojo a violeta, fila a fila; los grises y negros al final.' },
  size: { title: 'Por tamaño', description: 'Las cajas grandes y pesadas abajo; las pequeñas, arriba.' },
  duration: { title: 'Por duración', description: 'De las partidas más cortas a las más largas (montaje + partida + recogida).' },
  genre: { title: 'Por género', description: 'Cada género junto y, si hay sitio, empezando hueco.' },
  players: { title: 'Por jugadores', description: 'Primero los de dos, luego hasta cuatro y al final los de grupo.' },
  frequency: { title: 'Por uso', description: 'Lo que más jugáis, a la altura de la mano; lo olvidado, abajo del todo.' },
  mixed: { title: 'Mixto', description: 'Lo frecuente a mano y, dentro, por género y color.' },
};

/** Tono (0-360), saturación y luminosidad (0-1) de un #rrggbb. */
export function hsl(hex: string | null): { h: number; s: number; l: number } | null {
  const m = hex && /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l };
  const s = delta / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/** Clave de orden por color: arcoíris empezando en el rojo; los colores apagados, al final por luminosidad. */
export function colorRank(hex: string | null): number {
  const c = hsl(hex);
  if (!c) return 2000;
  if (c.s < 0.18 || c.l < 0.1 || c.l > 0.93) return 1000 + (1 - c.l) * 100;
  return ((c.h + 15) % 360) + c.l * 0.5;
}

const totalMinutes = (g: Game) =>
  g.setupMin === null && g.playMin === null && g.teardownMin === null ? null : (g.setupMin ?? 0) + (g.playMin ?? 0) + (g.teardownMin ?? 0);

/** Puntos de uso: partidas, y más si son recientes. */
export function usageScore(game: Game, today: string): number {
  if (!game.playCount) return 0;
  const days = game.lastPlayedOn ? Math.max(0, (Date.parse(today) - Date.parse(game.lastPlayedOn)) / 86_400_000) : 365;
  return game.playCount + 3 * Math.exp(-days / 90);
}

type CellOrder = 'reading' | 'access' | 'bottom-up';

/** Huecos en el orden en que se van llenando. */
export function orderCells(shelves: Shelf[], decor: DecorZone[], order: CellOrder): CellCapacity[] {
  const sorted = sortShelves(shelves);
  const reading = shelfCapacities(sorted, decor);
  if (order === 'reading') return reading;
  const shelfById = new Map(sorted.map((s) => [s.id, s]));
  const center = (c: CellCapacity) => cellFloorCm(shelfById.get(c.shelfId)!, c.row) + c.heightCm / 2;
  const index = new Map(reading.map((c, i) => [c, i]));
  const key = order === 'access' ? (c: CellCapacity) => Math.abs(center(c) - 115) : (c: CellCapacity) => center(c);
  return [...reading].sort((a, b) => Math.round(key(a)) - Math.round(key(b)) || index.get(a)! - index.get(b)!);
}

interface Slot {
  cap: CellCapacity;
  items: CellItem[];
}

/** De pie primero (en su orden) y luego las apiladas, la más grande abajo. */
function canonical(items: CellItem[]): CellItem[] {
  const upright = items.filter((i) => i.orientation === 'upright');
  const stacked = items.filter((i) => i.orientation === 'stacked').sort((a, b) => Number(shapeOf(b.game) === 'chest') - Number(shapeOf(a.game) === 'chest') || boxArea(b.game) - boxArea(a.game));
  return [...upright, ...stacked];
}

/** Lo que llega más a la derecha en la zona principal (para comparar formas de colocar). */
const usedWidth = (layout: CellLayout) => Math.max(0, ...layout.boxes.filter((b) => b.region === 0).map((b) => b.x + b.widthCm));

/**
 * Las cajas de un hueco colocadas de la forma más compacta que se encuentre, o null si no caben.
 * Primero tal cual (de pie primero y luego las pilas); si no caben, prueba a girar cajas una a una
 * (de pie a tumbada o al revés) quedándose con cada giro que ahorre sitio: así se mezclan de pie y
 * apiladas cuando hace falta. Solo las cajas con medidas.
 */
export function packCell(cap: CellCapacity, items: CellItem[], opts: LayoutOptions = {}): CellItem[] | null {
  if (!cap.freeRects.length || items.some((i) => !gameDims(i.game))) return null;
  const best = canonical(items);
  const layout = layoutCell(cap, best, opts);
  if (!layout.overflow.length) return best;

  // Si ni con la huella más pequeña de cada caja llega el área, no merece la pena probar.
  const slack = opts.slackCm ?? 0;
  const area = cap.freeRects.reduce((s, r) => s + Math.max(0, r.widthCm - slack) * Math.max(0, r.heightCm - slack), 0);
  const minArea = items.reduce((s, i) => {
    const dims = gameDims(i.game)!;
    const options = allowedOrientations(shapeOf(i.game)).flatMap((o) => footprintOptions(dims, o, shapeOf(i.game)));
    return s + Math.min(...options.map((o) => o.widthCm * o.heightCm));
  }, 0);
  if (minArea > area + EPS) return null;

  const cost = (l: CellLayout) => l.overflow.length * 10_000 + usedWidth(l);
  const flippable = new Set(items.filter((i) => allowedOrientations(shapeOf(i.game)).length > 1).map((i) => i.game.id));
  if (!flippable.size) return null;
  const all = (orientation: Orientation) => canonical(items.map((i) => (flippable.has(i.game.id) ? { ...i, orientation } : i)));
  // Desde como venían, desde todo apilado y desde todo de pie: girando de una en una mientras mejore.
  for (const start of [best, all('stacked'), all('upright')]) {
    let current = start;
    let currentCost = cost(layoutCell(cap, current, opts));
    for (let pass = 0; pass < 3; pass++) {
      let improved = false;
      for (const id of flippable) {
        const next = canonical(current.map((i) => (i.game.id === id ? { ...i, orientation: i.orientation === 'upright' ? 'stacked' : 'upright' } : i)));
        const l = layoutCell(cap, next, opts);
        if (!l.overflow.length) return next;
        const c = cost(l);
        if (c < currentCost - EPS) {
          current = next;
          currentCost = c;
          improved = true;
        }
      }
      if (!improved) break;
    }
    if (!layoutCell(cap, current, opts).overflow.length) return current;
  }
  return null;
}

/** Parte del ancho libre a toda altura que ocupan las cajas (0 a 1). */
function fullness(cap: CellCapacity, layout: CellLayout): number {
  const main = cap.freeRects[0];
  if (!main || cap.freeWidthCm <= 0) return 1;
  const end = Math.max(main.x, ...layout.boxes.filter((b) => b.region === 0).map((b) => b.x + b.widthCm));
  return (end - main.x) / main.widthCm;
}

/** Cómo se reparte: holgura, vecindad entre huecos y si las sagas pueden separarse. */
interface Context {
  layout: LayoutOptions;
  adjacent: (a: CellCapacity, b: CellCapacity) => boolean;
  together: 'always' | 'prefer';
}

/** Con `limit` < 1 no llena un hueco por encima de esa proporción (salvo su primera caja). */
function tryAdd(ctx: Context, slot: Slot, game: Game, orientations: Orientation[], limit = 1): boolean {
  if (!slot.cap.holdsGames || !slot.cap.freeRects.length) return false;
  for (const orientation of orientations) {
    const items = packCell(slot.cap, [...slot.items, { game, orientation }], ctx.layout);
    if (!items) continue;
    if (limit >= 1 || !slot.items.length || fullness(slot.cap, layoutCell(slot.cap, items, ctx.layout)) <= limit + EPS) {
      slot.items = items;
      return true;
    }
  }
  return false;
}

/** Un juego de la lista ordenada. `group`: al cambiar de grupo se intenta empezar hueco. */
export interface SortedGame {
  game: Game;
  group?: string;
}

/**
 * Proporción a la que conviene llenar cada hueco para repartir las cajas por todas las estanterías
 * (y que quede holgura para sacarlas), según lo que ocupan entre todas y el sitio que hay.
 */
function comfortableFill(slots: Slot[], list: SortedGame[]): number {
  const capacity = slots.reduce((s, x) => s + (x.cap.holdsGames ? x.cap.freeWidthCm : 0), 0);
  if (!capacity) return 1;
  const demand = list.reduce((s, { game }) => {
    const dims = gameDims(game);
    if (!dims) return s;
    const [first] = preferredOrientations(dims, shapeOf(game));
    const fp = footprintOptions(dims, first!, shapeOf(game))[0];
    if (!fp) return s;
    // Las apiladas comparten ancho con las de su pila (unas 4 por pila).
    return s + (first === 'stacked' && shapeOf(game) === 'box' ? fp.widthCm / 4 : fp.widthCm);
  }, 0);
  return Math.min(1, Math.max(0.5, (demand / capacity) * 1.25 + 0.1));
}

/** Juegos que van juntos (una saga, o un base con sus expansiones). Lo normal es un bloque de uno. */
interface Block {
  /** El principal, primero. */
  members: Game[];
  group?: string;
  /** Huecos de los miembros que no se mueven (`cellKey`). */
  anchors: string[];
}

const boxArea = (g: Game) => {
  const d = gameDims(g);
  return d ? d.w * d.h : 0;
};

/**
 * Sagas y bases con sus expansiones: para cada juego, la clave de su grupo (la misma para todos los
 * del grupo). Lo que no va con nadie, su propio id.
 */
export function familyKeys(games: Game[]): Map<string, string> {
  const parent = new Map<string, string>();
  const root = (key: string): string => {
    const up = parent.get(key);
    return up === undefined ? key : root(up);
  };
  const join = (a: string, b: string) => {
    if (root(a) !== root(b)) parent.set(root(a), root(b));
  };
  const ids = new Set(games.map((g) => g.id));
  for (const game of games) {
    const family = game.family?.trim().toLocaleLowerCase('es');
    if (family) join(game.id, `family:${family}`);
    if (game.baseGameId && ids.has(game.baseGameId)) join(game.id, game.baseGameId);
  }
  return new Map(games.map((g) => [g.id, root(g.id)]));
}

/** El principal de un grupo primero: un juego base antes que una expansión; luego, el más usado y el más grande. */
export function byImportance(today: string) {
  return (a: Game, b: Game) =>
    Number(!!a.isExpansion) - Number(!!b.isExpansion) || usageScore(b, today) - usageScore(a, today) ||
    boxArea(b) - boxArea(a) || a.name.localeCompare(b.name, 'es');
}

/**
 * Agrupa la lista ya ordenada en bloques. Cada bloque ocupa el sitio (y el grupo) de su miembro
 * principal.
 */
function toBlocks(list: SortedGame[], today: string): Block[] {
  const keys = familyKeys(list.map((s) => s.game));
  const members = new Map<string, Game[]>();
  for (const { game } of list) members.set(keys.get(game.id)!, [...(members.get(keys.get(game.id)!) ?? []), game]);
  for (const games of members.values()) games.sort(byImportance(today));
  return list.flatMap(({ game, group }) => {
    const games = members.get(keys.get(game.id)!)!;
    return games[0]!.id === game.id ? [{ members: games, group, anchors: [] }] : [];
  });
}

/** Rectángulo interior de un hueco en su muro: x desde la izquierda e y desde el suelo, en cm. */
export function cellWallRect(shelf: Shelf, col: number, row: number): Rect {
  const { widthCm, heightCm } = cellDims(shelf, col, row);
  return { x: shelf.x + cellOriginCm(shelf, col, row).x, y: cellFloorCm(shelf, row), widthCm, heightCm };
}

/**
 * Huecos pegados: en el mismo mueble, los de al lado; entre muebles del mismo muro, los que se tocan
 * (con sus laterales de por medio y alguna rendija), como un altillo sobre una Kallax.
 */
export function cellNeighbors(shelves: Shelf[]): (a: CellRef, b: CellRef) => boolean {
  const byId = new Map(shelves.map((s) => [s.id, s]));
  const wallKey = (s: Shelf) => `${s.room?.trim() ?? ''}|${s.wall?.trim() || 'Pared 1'}`;
  const near = 2 * KALLAX.outerWallCm + 5;
  const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
  return (a, b) => {
    if (a.shelfId === b.shelfId) return Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1;
    const sa = byId.get(a.shelfId);
    const sb = byId.get(b.shelfId);
    if (!sa || !sb || wallKey(sa) !== wallKey(sb)) return false;
    const ra = cellWallRect(sa, a.col, a.row);
    const rb = cellWallRect(sb, b.col, b.row);
    const gapX = Math.max(rb.x - (ra.x + ra.widthCm), ra.x - (rb.x + rb.widthCm));
    const gapY = Math.max(rb.y - (ra.y + ra.heightCm), ra.y - (rb.y + rb.heightCm));
    const side = gapX >= -EPS && gapX <= near && overlap(ra.y, ra.y + ra.heightCm, rb.y, rb.y + rb.heightCm) >= 10;
    const stacked = gapY >= -EPS && gapY <= near && overlap(ra.x, ra.x + ra.widthCm, rb.x, rb.x + rb.widthCm) >= 10;
    return side || stacked;
  };
}

/**
 * Mete el juego en la zona (huecos del bloque) o, con `spread`, en un hueco pegado a ella, que
 * pasa a formar parte de la zona.
 */
function addToRegion(ctx: Context, slots: Slot[], region: Slot[], game: Game, spread: boolean): boolean {
  const orientations = preferredOrientations(gameDims(game)!, shapeOf(game));
  if (region.some((s) => tryAdd(ctx, s, game, orientations))) return true;
  if (!spread) return false;
  for (const slot of slots) {
    if (region.includes(slot) || !region.some((r) => ctx.adjacent(r.cap, slot.cap))) continue;
    if (tryAdd(ctx, slot, game, orientations)) {
      region.push(slot);
      return true;
    }
  }
  return false;
}

/** Todo el bloque a partir de `start`: en ese hueco o, con `spread`, también en los pegados. Todo o nada. */
function gather(ctx: Context, slots: Slot[], games: Game[], start: Slot, limit: number, spread: boolean): boolean {
  const before = slots.map((s) => s.items);
  const [first, ...rest] = games;
  const region = [start];
  if (
    tryAdd(ctx, start, first!, preferredOrientations(gameDims(first!)!, shapeOf(first!)), limit) &&
    rest.every((game) => addToRegion(ctx, slots, region, game, spread))
  ) return true;
  slots.forEach((s, i) => (s.items = before[i]!));
  return false;
}

/** Llena los huecos en orden manteniendo el orden de los juegos tanto como se pueda. */
function fill(ctx: Context, slots: Slot[], blocks: Block[], breakGroups: boolean, density: Density): UnplacedGame[] {
  // Repartiendo con holgura; si así no cabe todo, se repite apretando más (sin perder el orden) y,
  // como último recurso, rellenando los huecos que hayan quedado atrás.
  const before = slots.map((s) => s.items);
  const list = blocks.flatMap((b) => b.members.map((game) => ({ game })));
  const start = density === 'pack' ? 1 : typeof density === 'number' ? Math.min(1, Math.max(0.3, density)) : comfortableFill(slots, list);
  for (let limit = start, backfill = false; ; ) {
    slots.forEach((s, i) => (s.items = before[i]!));
    const unplaced = fillPass(ctx, slots, blocks, breakGroups, limit, backfill);
    if (backfill || !unplaced.some((u) => u.reason === 'no-space' || u.reason === 'apart')) return unplaced;
    if (limit >= 1) backfill = true;
    limit = Math.min(1, limit + 0.15);
  }
}

function fillPass(ctx: Context, all: Slot[], blocks: Block[], breakGroups: boolean, limit: number, backfill: boolean): UnplacedGame[] {
  const unplaced: UnplacedGame[] = [];
  // Solo los huecos que admiten juegos (ni cerrados ni ocupados enteros por decoración). Cajones y
  // vitrinas, solo si están marcados para ello.
  const slots = all.filter((s) => s.cap.holdsGames && s.cap.freeRects.length);
  const fitsEmpty = (s: Slot, game: Game) => fitsEmptyCell(s.cap, game, ctx.layout.slackCm);
  const fitsSomewhere = (game: Game) => !!gameDims(game) && slots.some((s) => fitsEmpty(s, game));
  const anchored = (block: Block) => slots.filter((s) => block.anchors.includes(cellKey(s.cap)));
  const done = new Set<string>();
  /** ¿Cabría en algún hueco tal como están ahora? (sin colocarlo) */
  const roomSomewhere = (game: Game) => {
    const orientations = preferredOrientations(gameDims(game)!, shapeOf(game));
    return slots.some((s) => orientations.some((o) => s.cap.holdsGames && !!packCell(s.cap, [...s.items, { game, orientation: o }], ctx.layout)));
  };

  // Primero, las cajas que solo caben en pocos huecos (muy grandes o muy hondas): si no, esos huecos
  // se llenan de cajas pequeñas y luego no quedan sitio para ellas. Arrastran a su bloque.
  for (const block of blocks) {
    const hard = block.members.filter((game) => {
      if (!gameDims(game)) return false;
      const fitting = slots.filter((s) => fitsEmpty(s, game)).length;
      return fitting > 0 && fitting < slots.length / 2;
    });
    if (!hard.length) continue;
    const games = block.members.filter(fitsSomewhere);
    const region = anchored(block);
    if (region.length) {
      for (const game of games) if (addToRegion(ctx, slots, region, game, true)) done.add(game.id);
    } else if (games.length === 1) {
      const game = games[0]!;
      const orientations = preferredOrientations(gameDims(game)!, shapeOf(game));
      if (slots.some((s) => tryAdd(ctx, s, game, orientations))) done.add(game.id);
    } else if ([false, true].some((spread) => slots.some((s) => gather(ctx, slots, games, s, 1, spread)))) {
      for (const game of games) done.add(game.id);
    }
  }

  let cursor = 0;
  let lastGroup: string | undefined;

  /** Coloca un juego por orden; devuelve el hueco donde queda. */
  const placeOne = (game: Game): Slot | undefined => {
    const dims = gameDims(game);
    if (!dims) {
      unplaced.push({ gameId: game.id, reason: 'no-dimensions' });
      return;
    }
    const orientations = preferredOrientations(dims, shapeOf(game));
    let placedAt = -1;
    for (let i = cursor; i < slots.length && placedAt < 0; i++) if (tryAdd(ctx, slots[i]!, game, orientations, limit)) placedAt = i;
    if (placedAt >= 0) {
      // Solo avanza si el hueco actual se ha quedado sin sitio para esta caja (no si es que no le cabe nunca).
      const current = slots[cursor];
      if (placedAt > cursor && current && fitsEmpty(current, game)) cursor = placedAt;
      return slots[placedAt];
    }
    // Rellenar huecos anteriores con lo que haya sobrado.
    if (backfill) for (let i = 0; i < cursor && placedAt < 0; i++) if (tryAdd(ctx, slots[i]!, game, orientations)) placedAt = i;
    if (placedAt >= 0) return slots[placedAt];
    unplaced.push({ gameId: game.id, reason: slots.some((s) => fitsEmpty(s, game)) ? 'no-space' : 'too-big' });
    return;
  };

  for (const block of blocks) {
    const pending = block.members.filter((game) => !done.has(game.id));
    if (!pending.length) continue;
    if (breakGroups && block.group !== lastGroup && lastGroup !== undefined && slots[cursor]?.items.length) {
      cursor = Math.min(cursor + 1, slots.length - 1);
    }
    lastGroup = block.group;

    // Lo que ya tiene sitio de este bloque: los que no se mueven o los colocados al principio.
    const ids = new Set(block.members.map((g) => g.id));
    const region = slots.filter((s) => block.anchors.includes(cellKey(s.cap)) || s.items.some((i) => ids.has(i.game.id)));
    const games = pending.filter(fitsSomewhere);
    if (!region.length && games.length > 1) {
      // Desde el hueco actual en adelante (y, apurando, también los de atrás), sin saltarse el orden:
      // en cada hueco, antes todos en él que repartidos con los pegados. Así una saga no se va al
      // último hueco de la lista (un altillo enorme) solo porque allí cabe entera.
      const starts = [...slots.slice(cursor), ...(backfill ? slots.slice(0, cursor) : [])];
      if (starts.some((s) => [false, true].some((spread) => gather(ctx, slots, games, s, limit, spread)))) {
        for (const game of pending) if (!games.includes(game)) placeOne(game);
        continue;
      }
    }
    // Uno a uno, arrimando cada cual a los anteriores si se puede.
    for (const game of pending) {
      if (region.length && fitsSomewhere(game)) {
        if (addToRegion(ctx, slots, region, game, true)) continue;
        if (ctx.together === 'always') {
          // No se separa de los suyos: se queda fuera, diciendo si había sitio en otra parte.
          unplaced.push({ gameId: game.id, reason: roomSomewhere(game) ? 'apart' : 'no-space' });
          continue;
        }
      }
      const slot = placeOne(game);
      if (slot && !region.includes(slot)) region.push(slot);
    }
  }
  return unplaced;
}

export type Density = 'spread' | 'pack' | number;

/** Cómo repartir una lista ya ordenada (ver `arrangeGames`). */
export interface ArrangePlan {
  /** Los juegos en el orden en que se colocan (sin los archivados). */
  list: SortedGame[];
  /** Los huecos en el orden en que se llenan (de `shelfCapacities`, en el orden que se quiera). */
  cells: CellCapacity[];
  /** Al cambiar de grupo, empezar hueco. */
  breakGroups?: boolean;
  /** 'always': una saga o un base con sus expansiones nunca se separan; lo que no quepa junto a los suyos se queda fuera ('apart'). 'prefer' (por defecto): juntos, pero se separan si así cabe alguna caja más. */
  together?: 'always' | 'prefer';
  /** 'spread' (por defecto): reparte dejando holgura en los huecos; 'pack': llena cada hueco al máximo; un número: hasta esa parte del ancho (0,3 a 1). Si así no cabe todo, aprieta más. */
  density?: Density;
  /** Holgura por hueco (ver `LayoutOptions.slackCm`). */
  slackCm?: number;
  /** Juegos que ya tienen hueco y no se mueven de él (su orientación sí puede cambiar para hacer sitio). */
  fixed?: Placement[];
}

export interface ArrangeResult {
  placements: Placement[];
  unplaced: UnplacedGame[];
  /** Huecos con al menos una caja. */
  cellsUsed: number;
}

/**
 * Reparte la lista en los huecos, en ese orden: el motor de las propuestas, para quien quiera su
 * propio orden de juegos y de huecos. Las sagas y los bases con sus expansiones van juntos (en el
 * mismo hueco o en huecos pegados, también entre muebles que se tocan).
 */
export function arrangeGames(input: ArrangeInput, plan: ArrangePlan): ArrangeResult {
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const together = plan.together ?? 'prefer';
  const neighbors = cellNeighbors(input.shelves);
  const ctx: Context = { layout: { slackCm: plan.slackCm ?? 0 }, adjacent: neighbors, together };
  const list = plan.list.filter((s) => !s.game.archived);
  const byId = new Map(input.games.map((g) => [g.id, g]));

  const makeSlots = () => {
    const slots = plan.cells.map((cap) => ({ cap, items: [] as CellItem[] }));
    const byKey = new Map(slots.map((s) => [cellKey(s.cap), s]));
    for (const p of [...(plan.fixed ?? [])].sort((a, b) => a.position - b.position)) {
      const game = byId.get(p.gameId);
      const slot = byKey.get(cellKey(p));
      // Los que no tienen medidas no cuentan para el sitio: se quedan al final de su hueco.
      if (game && slot && gameDims(game)) slot.items = canonical([...slot.items, { game, orientation: p.orientation }]);
    }
    return slots;
  };
  const unmeasured = (plan.fixed ?? []).filter((p) => byId.has(p.gameId) && !gameDims(byId.get(p.gameId)!));
  const fixedCell = new Map((plan.fixed ?? []).map((p) => [p.gameId, cellKey(p)]));
  const fixedIds = new Set(fixedCell.keys());

  const blocks = toBlocks(list, today);
  const loose: Block[] = list.map(({ game, group }) => ({ members: [game], group, anchors: [] }));
  const run = (from: Block[], breakGroups: boolean) => {
    const slots = makeSlots();
    const pending = from.map((block) => ({
      ...block,
      members: block.members.filter((g) => !fixedIds.has(g.id)),
      anchors: from === loose ? [] : block.members.flatMap((g) => fixedCell.get(g.id) ?? []),
    }));
    const unplaced = fill(ctx, slots, pending, breakGroups, plan.density ?? 'spread');
    return { slots, unplaced };
  };
  const best = (from: Block[]) => {
    const plain = run(from, false);
    if (!plan.breakGroups) return plain;
    const grouped = run(from, true);
    return grouped.unplaced.length <= plain.unplaced.length ? grouped : plain;
  };
  let result = best(blocks);
  if (together === 'prefer' && result.unplaced.length && blocks.length < list.length) {
    const apart = best(loose);
    if (apart.unplaced.length < result.unplaced.length) result = apart;
  }
  const placements = result.slots.flatMap(({ cap, items }) => {
    const extra = unmeasured.filter((p) => cellKey(p) === cellKey(cap)).map((p) => ({ gameId: p.gameId, orientation: p.orientation }));
    return [...items.map((i) => ({ gameId: i.game.id, orientation: i.orientation })), ...extra].map(({ gameId, orientation }, position) => ({
      gameId, shelfId: cap.shelfId, col: cap.col, row: cap.row, position, orientation,
    }));
  });
  // Lo fijo en huecos que no están en `cells` se queda como estaba.
  const inPlan = new Set(plan.cells.map(cellKey));
  const outside = (plan.fixed ?? []).filter((p) => !inPlan.has(cellKey(p)));
  return { placements: [...placements, ...outside], unplaced: result.unplaced, cellsUsed: result.slots.filter((s) => s.items.length).length };
}

function sortFor(criterion: ArrangeCriterion, games: Game[], input: ArrangeInput): { list: SortedGame[]; order: CellOrder; groups: boolean } {
  const byName = (a: Game, b: Game) => a.name.localeCompare(b.name, 'es');
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const tagById = new Map((input.tags ?? []).map((t) => [t.id, t]));
  const genreOf = (g: Game) =>
    g.tagIds
      ?.map((id) => tagById.get(id))
      .filter((t): t is Tag => !!t && t.kind === 'genre' && t.personId === null)
      .map((t) => t.name)
      .sort((a, b) => a.localeCompare(b, 'es'))[0] ?? null;
  const plain = (list: Game[]) => list.map((game) => ({ game }));

  switch (criterion) {
    case 'color':
      return { list: plain([...games].sort((a, b) => colorRank(a.colorPrimary) - colorRank(b.colorPrimary) || byName(a, b))), order: 'reading', groups: false };
    case 'size': {
      const area = (g: Game) => {
        const d = gameDims(g);
        return d ? d.w * d.h * 1000 + d.d : 0;
      };
      return { list: plain([...games].sort((a, b) => area(b) - area(a) || byName(a, b))), order: 'bottom-up', groups: false };
    }
    case 'duration': {
      const t = (g: Game) => totalMinutes(g) ?? Infinity;
      return { list: plain([...games].sort((a, b) => t(a) - t(b) || byName(a, b))), order: 'reading', groups: false };
    }
    case 'genre': {
      const key = (g: Game) => genreOf(g) ?? '￿';
      const sorted = [...games].sort((a, b) => key(a).localeCompare(key(b), 'es') || byName(a, b));
      return { list: sorted.map((game) => ({ game, group: key(game) })), order: 'reading', groups: true };
    }
    case 'players': {
      const max = (g: Game) => g.maxPlayers ?? g.bestPlayers ?? 99;
      const bucket = (g: Game) => (max(g) <= 2 ? 'dos' : max(g) <= 4 ? 'cuatro' : 'grupo');
      const sorted = [...games].sort(
        (a, b) => max(a) - max(b) || (a.minPlayers ?? 0) - (b.minPlayers ?? 0) || byName(a, b),
      );
      return { list: sorted.map((game) => ({ game, group: bucket(game) })), order: 'reading', groups: true };
    }
    case 'frequency': {
      const score = (g: Game) => usageScore(g, today);
      return { list: plain([...games].sort((a, b) => score(b) - score(a) || byName(a, b))), order: 'access', groups: false };
    }
    case 'mixed': {
      const score = (g: Game) => usageScore(g, today);
      const ranked = [...games].sort((a, b) => score(b) - score(a));
      const tier = new Map(ranked.map((g, i) => [g.id, score(g) === 0 ? 2 : Math.min(2, Math.floor((3 * i) / ranked.length))]));
      const genre = (g: Game) => genreOf(g) ?? '￿';
      const sorted = [...games].sort(
        (a, b) =>
          tier.get(a.id)! - tier.get(b.id)! || genre(a).localeCompare(genre(b), 'es') ||
          colorRank(a.colorPrimary) - colorRank(b.colorPrimary) || byName(a, b),
      );
      return { list: sorted.map((game) => ({ game, group: String(tier.get(game.id)) })), order: 'access', groups: true };
    }
    case 'fit':
    default:
      return { list: plain([...games].sort(byName)), order: 'reading', groups: false };
  }
}

const samePlace = (a: Placement | null | undefined, b: Placement | null | undefined) =>
  !!a && !!b && a.shelfId === b.shelfId && a.col === b.col && a.row === b.row && a.orientation === b.orientation;

function propose(criterion: ArrangeCriterion, input: ArrangeInput, keepPlaced: boolean): ArrangeProposal {
  const games = input.games.filter((g) => !g.archived);
  const { list, order, groups } = sortFor(criterion, games, input);
  const cells = orderCells(input.shelves, input.decor, order);

  // Los que se quedan donde están (si caben ahí, con el resto de los que se quedan).
  // Los que no tienen medidas también se quedan: no se sabe lo que ocupan, pero alguien los puso ahí.
  const fixed: Placement[] = [];
  if (keepPlaced) {
    const byKey = new Map(cells.map((cap) => [cellKey(cap), { cap, items: [] as CellItem[] }]));
    for (const [key, items] of itemsByCell(games)) {
      const slot = byKey.get(key);
      if (!slot?.cap.holdsGames) continue;
      for (const item of items) {
        if (gameDims(item.game)) {
          const next = [...slot.items, item];
          if (layoutCell(slot.cap, next).overflow.length) continue;
          slot.items = next;
        }
        fixed.push({ ...item.game.placement!, gameId: item.game.id });
      }
    }
  }
  // Sagas y expansiones juntas, salvo que así se quede alguna caja más sin sitio.
  const result = arrangeGames({ ...input, games }, { list, cells, breakGroups: groups, fixed });
  const placements = result.placements;
  const after = new Map(placements.map((p) => [p.gameId, p]));
  const movedGameIds = games.filter((g) => (g.placement || after.has(g.id)) && !samePlace(g.placement, after.get(g.id))).map((g) => g.id);

  // Pasos: primero lo que sale de las estanterías; luego, hueco a hueco en orden de lectura.
  const readingIndex = new Map(shelfCapacities(sortShelves(input.shelves), []).map((c, i) => [cellKey(c), i]));
  const byId = new Map(games.map((g) => [g.id, g]));
  const steps: ArrangeStep[] = movedGameIds
    .map((id) => ({ gameId: id, from: byId.get(id)!.placement, to: after.get(id) ?? null }))
    .sort((a, b) => {
      if (!a.to || !b.to) return a.to ? 1 : b.to ? -1 : 0;
      return readingIndex.get(cellKey(a.to))! - readingIndex.get(cellKey(b.to))! || a.to.position - b.to.position;
    });

  return { criterion, ...META[criterion], placements, unplaced: result.unplaced, movedGameIds, steps, cellsUsed: result.cellsUsed };
}

/** Una propuesta por criterio, comparables entre sí. 'fit' (si se pide) va siempre la primera. */
export function proposeArrangements(input: ArrangeInput, options: ArrangeOptions = {}): ArrangeProposal[] {
  const criteria = ARRANGE_CRITERIA.filter((c) => !options.criteria || options.criteria.includes(c));
  return criteria.map((c) => propose(c, input, c === 'fit' || !!options.keepPlaced));
}

/** Cuerpo de PUT /placements para aplicar una propuesta. */
export function toPlacementsRequest(proposal: ArrangeProposal): PlacementsRequest {
  return {
    placements: [...proposal.placements, ...proposal.unplaced.map((u) => ({ gameId: u.gameId, shelfId: null }))],
  };
}
