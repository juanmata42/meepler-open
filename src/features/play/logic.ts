// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Lógica de "Jugar" sin React: respuestas a las preguntas, filtros, textos de tiempo y ubicación.
import { playedKind } from '../../../shared/played';
import { passesFilters, totalMinutes } from '../../../shared/recommend';
import type { Game, Person, SessionFilters, Shelf, Tag } from '../../../shared/types';
import { t } from '../../i18n';

export type TimeChoice = { kind: 'preset'; min: number | null } | { kind: 'until'; at: string };
export type Weight = 'any' | 'light' | 'medium' | 'heavy';
export type Coop = 'any' | 'coop' | 'versus';

/** Respuestas a las preguntas de los dos modos. Se recuerdan por persona en cada dispositivo. */
export interface Answers {
  participantIds: string[];
  /** Gente en la mesa que no está en la app (no vota, pero cuenta como jugador). */
  guests: number;
  time: TimeChoice;
  moodIds: string[];
  themeIds: string[];
  /** Etiquetas personales de los participantes ("Favorito", "Para merendar"...). */
  personalIds: string[];
  weight: Weight;
  coop: Coop;
}

export const TIME_PRESETS: Array<{ min: number | null; label: string }> = [
  { min: 30, label: t('30 min') },
  { min: 45, label: t('45 min') },
  { min: 60, label: t('1 h') },
  { min: 90, label: t('1 h 30') },
  { min: 120, label: t('2 h') },
  { min: null, label: t('Sin prisa') },
];

export const WEIGHTS: Array<{ id: Weight; label: string; min?: number; max?: number }> = [
  { id: 'any', label: t('Me da igual') },
  { id: 'light', label: t('Ligero'), max: 2 },
  { id: 'medium', label: t('Medio'), min: 1.8, max: 3.2 },
  { id: 'heavy', label: t('Denso'), min: 3 },
];

export function defaultAnswers(meId: string): Answers {
  return { participantIds: [meId], guests: 0, time: { kind: 'preset', min: 90 }, moodIds: [], themeIds: [], personalIds: [], weight: 'any', coop: 'any' };
}

const answersKey = (mode: 'mood' | 'together', personId: string) => `meepler.play.${mode}.${personId}`;

/** Últimas respuestas de esa persona en este dispositivo, limpias de ids que ya no existen. */
export function loadAnswers(mode: 'mood' | 'together', me: Person, people: Person[], tags: Tag[]): Answers {
  const base = defaultAnswers(me.id);
  // Por defecto, la pareja: quien usa el móvil y la primera otra persona.
  base.participantIds = [me.id, ...people.filter((p) => p.id !== me.id).slice(0, 1).map((p) => p.id)];
  try {
    const saved = JSON.parse(localStorage.getItem(answersKey(mode, me.id)) ?? 'null') as Partial<Answers> | null;
    if (!saved) return base;
    const peopleIds = new Set(people.map((p) => p.id));
    const tagIds = new Set(tags.map((t) => t.id));
    const merged = { ...base, ...saved };
    merged.participantIds = merged.participantIds.filter((id) => peopleIds.has(id));
    if (!merged.participantIds.includes(me.id)) merged.participantIds.unshift(me.id);
    merged.participantIds = merged.participantIds.slice(0, 4);
    for (const key of ['moodIds', 'themeIds', 'personalIds'] as const) merged[key] = merged[key].filter((id) => tagIds.has(id));
    // "Nos vamos a las..." solo vale para el momento en que se dijo.
    if (merged.time.kind === 'until') merged.time = base.time;
    return merged;
  } catch {
    return base;
  }
}

export function saveAnswers(mode: 'mood' | 'together', personId: string, answers: Answers) {
  localStorage.setItem(answersKey(mode, personId), JSON.stringify(answers));
}

/** Minutos desde ahora hasta la hora "HH:MM" (si ya pasó hoy, la de mañana). */
export function minutesUntil(at: string, now = new Date()): number {
  const [h, m] = at.split(':').map(Number);
  const target = new Date(now);
  target.setHours(h ?? 0, m ?? 0, 0, 0);
  let diff = Math.round((target.getTime() - now.getTime()) / 60_000);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

export function availableMinutes(time: TimeChoice, now = new Date()): number | null {
  return time.kind === 'preset' ? time.min : minutesUntil(time.at, now);
}

export function playersOf(answers: Answers): number {
  return answers.participantIds.length + answers.guests;
}

export function toFilters(answers: Answers, now = new Date()): SessionFilters {
  const filters: SessionFilters = { players: playersOf(answers) };
  const minutes = availableMinutes(answers.time, now);
  if (minutes !== null) filters.maxTotalMin = Math.max(1, minutes);
  const tagIds = [...answers.moodIds, ...answers.themeIds, ...answers.personalIds];
  if (tagIds.length) filters.tagIds = tagIds;
  const weight = WEIGHTS.find((w) => w.id === answers.weight);
  if (weight?.min !== undefined) filters.minComplexity = weight.min;
  if (weight?.max !== undefined) filters.maxComplexity = weight.max;
  if (answers.coop !== 'any') filters.cooperative = answers.coop === 'coop';
  return filters;
}

/** Los que se pueden proponer para jugar: ni archivados ni libros. */
export const activeGames = (games: Game[]) => games.filter((g) => !g.archived && g.kind !== 'book');

export function countMatching(games: Game[], filters: SessionFilters): number {
  const players = filters.players ?? 2;
  return games.filter((g) => passesFilters(g, filters, players)).length;
}

export interface Relaxation {
  label: string;
  filters: SessionFilters;
  count: number;
}

/** Cuando ningún juego encaja: qué filtro aflojar y cuántos juegos saldrían. De más a menos útil. */
export function relaxations(games: Game[], filters: SessionFilters): Relaxation[] {
  const out: Relaxation[] = [];
  const tryOne = (label: string, next: SessionFilters) => {
    const count = countMatching(games, next);
    if (count > 0) out.push({ label, filters: next, count });
  };
  if (filters.maxTotalMin !== undefined) {
    const more = filters.maxTotalMin + 30;
    tryOne(t('Con {time}', { time: formatMinutes(more) }), { ...filters, maxTotalMin: more });
    const { maxTotalMin: _, ...rest } = filters;
    if (!out.length) tryOne(t('Sin límite de tiempo'), rest);
  }
  if (filters.minComplexity !== undefined || filters.maxComplexity !== undefined) {
    const { minComplexity: _a, maxComplexity: _b, ...rest } = filters;
    tryOne(t('Cualquier complejidad'), rest);
  }
  if (filters.cooperative !== undefined) {
    const { cooperative: _, ...rest } = filters;
    tryOne(filters.cooperative ? t('También competitivos') : t('También cooperativos'), rest);
  }
  if (filters.excludeGameIds?.length) {
    const { excludeGameIds: _, ...rest } = filters;
    tryOne(t('Repetir juegos ya vistos'), rest);
  }
  return out.sort((a, b) => b.count - a.count).slice(0, 3);
}

export function formatMinutes(min: number): string {
  if (min < 60) return t('{n} min', { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? t('{h} h {m}', { h, m: String(m).padStart(2, '0') }) : t('{h} h', { h });
}

export function gameMinutes(game: Game): number | null {
  return totalMinutes(game);
}

export function daysSince(day: string | null, now = new Date()): number | null {
  if (!day) return null;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(day)) / 86_400_000));
}

/** "No jugáis desde hace 47 días", o null si se jugó hace poco. Sin partidas, lo respondido al revisar. */
export function staleText(game: Game, now = new Date()): string | null {
  const kind = playedKind(game);
  if (kind === 'never') return t('Todavía sin estrenar');
  if (kind === 'last_year') return t('Jugado este último año, sin partidas apuntadas');
  if (kind === 'long_ago') return t('No jugáis desde hace más de un año');
  const days = daysSince(game.lastPlayedOn, now)!;
  if (days < 7) return null;
  return t('No jugáis desde hace {days} días', { days });
}

export function playersText(game: Game): string | null {
  const { minPlayers: min, maxPlayers: max } = game;
  if (min === null && max === null) return null;
  if (min === max) return t('{n} jug.', { n: min! });
  return t('{min}–{max} jug.', { min: min ?? 1, max: max ?? '?' });
}

export function complexityText(c: number | null): string | null {
  if (c === null) return null;
  return c < 2 ? t('Ligero') : c < 3 ? t('Medio') : c < 4 ? t('Denso') : t('Muy denso');
}

export const columnLetter = (col: number) => String.fromCharCode(65 + col);

export interface Spot {
  shelf: Shelf;
  /** "B2" */
  cell: string;
  /** "Salón · Kallax del salón" */
  title: string;
  /** "2.ª columna, 2.ª fila" */
  where: string;
  /** "De pie, 3.ª por la izquierda" */
  how: string;
}

export function locate(game: Game, shelves: Shelf[]): Spot | null {
  const p = game.placement;
  if (!p) return null;
  const shelf = shelves.find((s) => s.id === p.shelfId);
  if (!shelf) return null;
  const n = p.position + 1;
  return {
    shelf,
    cell: `${columnLetter(p.col)}${p.row + 1}`,
    title: shelf.room && shelf.room !== shelf.name ? `${shelf.name} · ${shelf.room}` : shelf.name,
    where: t('{col}.ª columna, {row}.ª fila', { col: p.col + 1, row: p.row + 1 }),
    how:
      p.orientation === 'upright'
        ? n === 1 ? t('De pie, la primera por la izquierda') : t('De pie, la {n}.ª por la izquierda', { n })
        : n === 1 ? t('Tumbado, abajo del todo') : t('Tumbado, el {n}.º de la pila', { n }),
  };
}

export function namesList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return t('{list} y {last}', { list: names.slice(0, -1).join(', '), last: names[names.length - 1]! });
}

export const todayLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Etiquetas de un juego separadas: las generales y las personales de una persona. */
export function gameTags(game: Game, tags: Map<string, Tag>, personId?: string) {
  const general: Tag[] = [];
  const mine: Tag[] = [];
  for (const id of game.tagIds) {
    const tag = tags.get(id);
    if (!tag) continue;
    if (tag.personId === null) general.push(tag);
    else if (tag.personId === personId) mine.push(tag);
  }
  const order = { mood: 0, genre: 1, theme: 2, mechanic: 3, custom: 4 };
  general.sort((a, b) => order[a.kind] - order[b.kind]);
  return { general, mine };
}
