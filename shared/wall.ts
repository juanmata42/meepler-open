// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Colocar estanterías en un muro: gravedad, imán a las vecinas, guías de alineación, pilas que
// viajan juntas, etiquetas que no se tapan y agrupación por habitación y muro. Funciones puras.
// Todo en cm: x desde la esquina izquierda del muro; y desde el suelo hasta la base del mueble.
import { outerSizeCm } from './arrange';
import type { Shelf, ShelfPosition } from './types';

export interface Box {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 'gravity': se apoya en el suelo o en lo que tenga debajo. 'free': donde la sueltes (colgada). */
export type PlaceMode = 'gravity' | 'free';

/** Línea guía: 'x' es vertical (en x = at, de y = from a y = to); 'y' es horizontal. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
  kind: 'edge' | 'center' | 'touch' | 'floor';
}

export interface Spot {
  /** Posición del mueble que se arrastra (el primero de la pila). */
  x: number;
  y: number;
  guides: Guide[];
  /** Se solaparía con otro mueble (solo puede pasar en modo libre). */
  overlaps: boolean;
}

export const DEFAULT_WALL = 'Pared 1';
/** Tolerancia para considerar que un mueble se apoya en otro (cm). */
export const TOUCH_CM = 1;
const EPS = 0.5;
const round = (n: number) => Math.round(n * 10) / 10;

export const wallOf = (s: { wall?: string | null }) => s.wall?.trim() || DEFAULT_WALL;
export const roomOf = (s: { room: string | null }) => s.room?.trim() || 'Sin habitación';
/** Misma habitación y mismo muro. */
export const sameWall = (a: Shelf, b: Shelf) => (a.room?.trim() ?? '') === (b.room?.trim() ?? '') && wallOf(a) === wallOf(b);
export const compareWalls = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true });

export function boxOf(s: Shelf): Box {
  const size = outerSizeCm(s);
  return { id: s.id, x: s.x, y: s.y, w: size.widthCm, h: size.heightCm };
}

const overlapX = (a: Box, b: Box) => a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS;
const overlapY = (a: Box, b: Box) => a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
export const collides = (a: Box, b: Box) => overlapX(a, b) && overlapY(a, b);

/** Muebles sobre los que se apoya `b` (su base toca el techo de ellos). */
export function supportsOf(b: Box, boxes: Box[]): Box[] {
  return boxes.filter((o) => o.id !== b.id && overlapX(b, o) && Math.abs(b.y - (o.y + o.h)) <= TOUCH_CM);
}

/** Apoyada en el suelo o en otro mueble. */
export const isResting = (b: Box, boxes: Box[]) => b.y <= TOUCH_CM || supportsOf(b, boxes).length > 0;

/**
 * La pila que viaja con `id`: él y, en cadena, lo que tiene encima apoyado solo en la pila. Lo que
 * también se apoya en otro mueble se queda (sigue apoyado en ese). El primero es `id`.
 */
export function stackOf(id: string, boxes: Box[]): string[] {
  const group = [id];
  for (let grew = true; grew; ) {
    grew = false;
    for (const b of boxes) {
      if (group.includes(b.id) || b.y <= TOUCH_CM) continue;
      const below = supportsOf(b, boxes);
      if (below.length && below.every((s) => group.includes(s.id))) {
        group.push(b.id);
        grew = true;
      }
    }
  }
  return group;
}

/** La pila en la posición (x, y) del primero. */
function moved(members: Box[], x: number, y: number): Box[] {
  const p = members[0]!;
  return members.map((m) => ({ ...m, x: m.x - p.x + x, y: m.y - p.y + y }));
}

interface Candidate {
  /** Posición del primero de la pila. */
  value: number;
  /** Dónde se dibuja la guía. */
  line: number;
  kind: Guide['kind'];
  member: number;
  other: Box | null;
}

const KIND_RANK: Record<Guide['kind'], number> = { touch: 0, floor: 0, edge: 1, center: 2 };

/** Posiciones en x que imantan: lados pegados, bordes y centros alineados, y la esquina del muro. */
function xCandidates(members: Box[], others: Box[]): Candidate[] {
  const p = members[0]!;
  const out: Candidate[] = [];
  const left = members.reduce((best, m, i) => (m.x < members[best]!.x ? i : best), 0);
  out.push({ value: p.x - members[left]!.x, line: 0, kind: 'touch', member: left, other: null });
  members.forEach((m, i) => {
    const dx = m.x - p.x;
    for (const o of others) {
      const add = (mx: number, line: number, kind: Guide['kind']) => out.push({ value: mx - dx, line, kind, member: i, other: o });
      add(o.x + o.w, o.x + o.w, 'touch');
      add(o.x - m.w, o.x, 'touch');
      add(o.x, o.x, 'edge');
      add(o.x + o.w - m.w, o.x + o.w, 'edge');
      add(o.x + o.w / 2 - m.w / 2, o.x + o.w / 2, 'center');
      // Centrada sobre dos vecinas pegadas a la misma altura (una 4x2 sobre dos 2x4).
      for (const n of others) {
        if (n !== o && Math.abs(o.x + o.w - n.x) <= TOUCH_CM && Math.abs(o.y - n.y) <= TOUCH_CM) {
          const mid = (o.x + n.x + n.w) / 2;
          add(mid - m.w / 2, mid, 'center');
        }
      }
    }
  });
  return out;
}

/** Lo mismo en vertical (modo libre): suelo, encima, debajo, bases, techos y centros. */
function yCandidates(members: Box[], others: Box[]): Candidate[] {
  const p = members[0]!;
  const out: Candidate[] = [];
  const low = members.reduce((best, m, i) => (m.y < members[best]!.y ? i : best), 0);
  out.push({ value: p.y - members[low]!.y, line: 0, kind: 'floor', member: low, other: null });
  members.forEach((m, i) => {
    const dy = m.y - p.y;
    for (const o of others) {
      const add = (my: number, line: number, kind: Guide['kind']) => out.push({ value: my - dy, line, kind, member: i, other: o });
      add(o.y + o.h, o.y + o.h, 'touch');
      add(o.y - m.h, o.y, 'touch');
      add(o.y, o.y, 'edge');
      add(o.y + o.h - m.h, o.y + o.h, 'edge');
      add(o.y + o.h / 2 - m.h / 2, o.y + o.h / 2, 'center');
    }
  });
  return out;
}

function nearest(candidates: Candidate[], value: number, threshold: number): Candidate | null {
  let best: Candidate | null = null;
  for (const c of candidates) {
    const d = Math.abs(c.value - value);
    if (d > threshold) continue;
    const bd = best ? Math.abs(best.value - value) : Infinity;
    if (!best || d < bd - 0.01 || (Math.abs(d - bd) <= 0.01 && KIND_RANK[c.kind] < KIND_RANK[best.kind])) best = c;
  }
  return best;
}

/**
 * Alturas (del primero de la pila) a las que la pila puede apoyarse en x sin solaparse: el suelo y
 * los techos de los muebles que tenga debajo. De menor a mayor.
 */
export function restingLevels(members: Box[], x: number, others: Box[]): number[] {
  const p = members[0]!;
  const lowest = Math.min(...members.map((m) => m.y - p.y));
  const at = moved(members, x, p.y);
  const levels = new Set<number>([round(-lowest)]);
  at.forEach((m, i) => {
    const dy = members[i]!.y - p.y;
    for (const o of others) if (overlapX(m, o)) levels.add(round(o.y + o.h - dy));
  });
  return [...levels]
    .filter((t) => t >= -lowest - 0.01 && moved(members, x, t).every((m) => others.every((o) => !collides(m, o))))
    .sort((a, b) => a - b);
}

/**
 * Gravedad: el nivel libre más alto que no quede muy por encima de donde se suelta (`preferY`); si
 * no hay ninguno, el más bajo libre (encima de todo). Nunca flota ni se solapa.
 */
export function restY(members: Box[], x: number, preferY: number, others: Box[]): number {
  const levels = restingLevels(members, x, others);
  const reach = preferY + members[0]!.h / 2;
  const below = levels.filter((t) => t <= reach);
  return below.length ? below.at(-1)! : levels[0]!;
}

function guidesFor(members: Box[], x: number, y: number, others: Box[], mode: PlaceMode): Guide[] {
  const at = moved(members, x, y);
  const guides: Guide[] = [];
  const push = (g: Guide) => {
    if (!guides.some((h) => h.axis === g.axis && Math.abs(h.at - g.at) < 0.2 && Math.abs(h.from - g.from) < 0.2 && Math.abs(h.to - g.to) < 0.2)) guides.push(g);
  };
  for (const c of xCandidates(members, others)) {
    if (Math.abs(c.value - x) > 0.05 || (!c.other && x > 0.05)) continue;
    const m = at[c.member]!;
    const o = c.other;
    push({ axis: 'x', at: c.line, from: Math.min(m.y, o?.y ?? 0), to: Math.max(m.y + m.h, o ? o.y + o.h : 0), kind: c.kind });
  }
  if (mode === 'free') {
    for (const c of yCandidates(members, others)) {
      if (Math.abs(c.value - y) > 0.05) continue;
      const m = at[c.member]!;
      const o = c.other;
      push({ axis: 'y', at: c.line, from: Math.min(m.x, o?.x ?? m.x), to: Math.max(m.x + m.w, o ? o.x + o.w : m.x + m.w), kind: c.kind });
    }
  } else {
    // Dónde se apoya: el suelo o los muebles de debajo.
    for (const m of at) {
      if (m.y <= TOUCH_CM) push({ axis: 'y', at: 0, from: m.x, to: m.x + m.w, kind: 'floor' });
      for (const o of supportsOf(m, others)) {
        push({ axis: 'y', at: o.y + o.h, from: Math.min(m.x, o.x), to: Math.max(m.x + m.w, o.x + o.w), kind: 'touch' });
      }
    }
  }
  return guides;
}

/**
 * Dónde queda la pila `members` (el primero es el que se arrastra, en su posición de partida) si se
 * suelta con el primero en `target`. `thresholdCm`: distancia a la que imanta.
 */
export function place(
  members: Box[],
  target: { x: number; y: number },
  others: Box[],
  opts: { mode: PlaceMode; thresholdCm: number },
): Spot {
  const p = members[0]!;
  const minX = p.x - Math.min(...members.map((m) => m.x));
  const minY = p.y - Math.min(...members.map((m) => m.y));
  let x = Math.max(target.x, minX);
  const sx = nearest(xCandidates(members, others), x, opts.thresholdCm);
  if (sx) x = sx.value;
  x = round(Math.max(x, minX));

  let y: number;
  if (opts.mode === 'gravity') y = restY(members, x, Math.max(target.y, minY), others);
  else {
    y = Math.max(target.y, minY);
    const sy = nearest(yCandidates(members, others), y, opts.thresholdCm);
    if (sy) y = sy.value;
    y = round(Math.max(y, minY));
  }
  const overlaps = moved(members, x, y).some((m) => others.some((o) => collides(m, o)));
  return { x, y, guides: guidesFor(members, x, y, others, opts.mode), overlaps };
}

export type Direction = 'left' | 'right' | 'up' | 'down';

/**
 * Flechas: mueve la pila un paso, pero se para antes en cualquier punto de imán que encuentre por
 * el camino (lados pegados, bordes alineados…). Con gravedad, arriba/abajo saltan de nivel de apoyo.
 * null si no se puede mover más en esa dirección.
 */
export function nudge(members: Box[], dir: Direction, step: number, others: Box[], mode: PlaceMode): { x: number; y: number } | null {
  const p = members[0]!;
  const minX = p.x - Math.min(...members.map((m) => m.x));
  const minY = p.y - Math.min(...members.map((m) => m.y));
  const stopAt = (current: number, sign: number, values: number[], min: number) => {
    const ahead = values.filter((v) => sign * (v - current) > 0.05 && sign * (v - current) < step - 0.05);
    const next = ahead.length ? (sign > 0 ? Math.min(...ahead) : Math.max(...ahead)) : current + sign * step;
    return round(Math.max(next, min));
  };

  if (dir === 'left' || dir === 'right') {
    const x = stopAt(p.x, dir === 'right' ? 1 : -1, xCandidates(members, others).map((c) => c.value), minX);
    if (Math.abs(x - p.x) < 0.05) return null;
    return { x, y: mode === 'gravity' ? restY(members, x, p.y, others) : p.y };
  }
  if (mode === 'gravity') {
    const levels = restingLevels(members, p.x, others);
    const y = dir === 'up' ? levels.find((t) => t > p.y + 0.05) : levels.filter((t) => t < p.y - 0.05).at(-1);
    return y === undefined ? null : { x: p.x, y };
  }
  const y = stopAt(p.y, dir === 'up' ? 1 : -1, yCandidates(members, others).map((c) => c.value), minY);
  return Math.abs(y - p.y) < 0.05 ? null : { x: p.x, y };
}

/**
 * Al quitar un mueble (borrarlo o llevarlo a otro muro), lo que se apoyaba solo en él cae, con lo
 * que tenga encima. Devuelve las posiciones nuevas de lo que se mueve.
 */
export function settleAfterRemoval(removedIds: string[], boxes: Box[]): Array<{ id: string; x: number; y: number }> {
  let current = boxes.filter((b) => !removedIds.includes(b.id));
  const moves = new Map<string, { id: string; x: number; y: number }>();
  for (const b of [...current].sort((a, c) => a.y - c.y)) {
    const now = current.find((c) => c.id === b.id)!;
    if (isResting(now, current)) continue;
    const ids = stackOf(now.id, current);
    const members = ids.map((id) => current.find((c) => c.id === id)!);
    const others = current.filter((c) => !ids.includes(c.id));
    const y = restY(members, now.x, now.y, others);
    const dy = y - now.y;
    current = current.map((c) => (ids.includes(c.id) ? { ...c, y: round(c.y + dy) } : c));
    for (const id of ids) {
      const c = current.find((m) => m.id === id)!;
      moves.set(id, { id, x: c.x, y: c.y });
    }
  }
  return [...moves.values()];
}

/** x libre para un mueble nuevo: a la derecha de todo lo que haya, a 10 cm. */
export const nextFreeX = (boxes: Box[]) => (boxes.length ? round(Math.max(...boxes.map((b) => b.x + b.w)) + 10) : 0);

/**
 * Lleva una estantería (con lo que tenga encima) a otro muro, apoyada en el suelo a la derecha de lo
 * que ya haya allí. Lo que en el muro de origen se apoyaba solo en ella, cae.
 */
export function moveToWall(shelves: Shelf[], id: string, room: string | null, wall: string): ShelfPosition[] {
  const shelf = shelves.find((s) => s.id === id);
  if (!shelf) return [];
  const key = room?.trim() ?? '';
  if ((shelf.room?.trim() ?? '') === key && wallOf(shelf) === wall) return [];
  const boxes = shelves.filter((s) => sameWall(s, shelf)).map(boxOf);
  const ids = stackOf(id, boxes);
  const members = ids.map((i) => boxes.find((b) => b.id === i)!);
  const target = shelves.filter((s) => !ids.includes(s.id) && (s.room?.trim() ?? '') === key && wallOf(s) === wall).map(boxOf);
  const p = members[0]!;
  const left = Math.min(...members.map((m) => m.x - p.x));
  const x0 = nextFreeX(target) - left;
  const moves: ShelfPosition[] = members.map((m) => ({ id: m.id, x: round(m.x - p.x + x0), y: round(m.y - p.y), room, wall }));
  return [...moves, ...settleAfterRemoval(ids, boxes)];
}

/** "Pared 2", "Pared 3"…: el primer número libre. */
export function nextWallName(existing: string[]): string {
  for (let n = 2; ; n++) if (!existing.includes(`Pared ${n}`)) return `Pared ${n}`;
}

// ---------------------------------------------------------------------------------------------
// Etiquetas con el nombre

export interface LabelSpot {
  id: string;
  text: string;
  /** Rectángulo de la etiqueta (y = su base, desde el suelo). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Dentro del mueble (encima no cabía). */
  inside: boolean;
}

/**
 * Coloca el nombre de cada mueble: encima, si ahí no hay otro mueble ni otra etiqueta; si no, dentro,
 * arriba a la izquierda. Se recorta con «…» para no pasar del ancho del mueble.
 */
export function placeLabels(
  items: Array<Box & { name: string }>,
  o: { charW: number; pad: number; h: number; gap: number },
): LabelSpot[] {
  const placed: LabelSpot[] = [];
  const free = (r: Box, self: string) =>
    items.every((b) => b.id === self || !collides(r, b)) && placed.every((l) => !collides(r, l));
  for (const b of [...items].sort((a, c) => c.y + c.h - (a.y + a.h) || a.x - c.x)) {
    const fit = (maxW: number) => {
      const max = Math.max(1, Math.floor((maxW - 2 * o.pad) / o.charW));
      const text = b.name.length > max ? `${b.name.slice(0, Math.max(1, max - 1)).trimEnd()}…` : b.name;
      return { text, w: Math.min(maxW, text.length * o.charW + 2 * o.pad) };
    };
    const out = fit(b.w);
    const above: LabelSpot = { id: b.id, ...out, x: b.x, y: b.y + b.h + o.gap, h: o.h, inside: false };
    if (free(above, b.id)) {
      placed.push(above);
      continue;
    }
    const inner = fit(b.w - 2 * o.gap);
    const options = [b.y + b.h - o.gap - o.h, b.y + o.gap].map((y) => ({ id: b.id, ...inner, x: b.x + o.gap, y, h: o.h, inside: true }));
    placed.push(options.find((l) => placed.every((p) => !collides(l, p))) ?? options[0]!);
  }
  return items.map((b) => placed.find((l) => l.id === b.id)!);
}

// ---------------------------------------------------------------------------------------------
// Habitaciones y muros

export interface RoomGroup<T> {
  room: string;
  walls: Array<{ wall: string; items: T[] }>;
}

/** Agrupa por habitación (en el orden en que aparecen) y, dentro, por muro (Pared 1, Pared 2…). */
export function groupByWall<T>(items: T[], shelfOf: (item: T) => Shelf): Array<RoomGroup<T>> {
  const rooms = new Map<string, Map<string, T[]>>();
  for (const item of items) {
    const s = shelfOf(item);
    const room = roomOf(s);
    if (!rooms.has(room)) rooms.set(room, new Map());
    const walls = rooms.get(room)!;
    if (!walls.has(wallOf(s))) walls.set(wallOf(s), []);
    walls.get(wallOf(s))!.push(item);
  }
  return [...rooms].map(([room, walls]) => ({
    room,
    walls: [...walls].sort(([a], [b]) => compareWalls(a, b)).map(([wall, list]) => ({ wall, items: list })),
  }));
}

/** Muros de una habitación (la de `room`, null = sin habitación), ordenados. */
export function wallsIn(shelves: Shelf[], room: string | null): string[] {
  const key = room?.trim() ?? '';
  return [...new Set(shelves.filter((s) => (s.room?.trim() ?? '') === key).map(wallOf))].sort(compareWalls);
}
