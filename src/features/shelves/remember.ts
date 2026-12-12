// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Qué estantería se ve al entrar, recordado en cada móvil: la última vista en la última habitación
// visitada. Si ya no existe, la que más cajas tiene de esa habitación (o de todas).
import { roomOf } from '../../../shared/wall';

export interface Remembered {
  room: string;
  /** Habitación -> última estantería vista en ella. */
  byRoom: Record<string, string>;
}

interface Option {
  shelf: { id: string; room: string | null };
  count: number;
}

const KEY = 'meepler.shelfView';
// Antes solo se guardaba la última estantería.
const OLD_KEY = 'meepler.shelf';

export function loadRemembered(): Remembered | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Remembered | null;
    if (saved?.room && saved.byRoom) return saved;
  } catch {
    // Guardado roto: como si no hubiera nada.
  }
  const old = localStorage.getItem(OLD_KEY);
  return old ? { room: '', byRoom: { '': old } } : null;
}

export function pickShelf<T extends Option>(views: T[], saved: Remembered | null): T | undefined {
  const fullest = (list: T[]) => [...list].sort((a, b) => b.count - a.count)[0];
  if (saved) {
    const wanted = saved.byRoom[saved.room];
    const inRoom = views.filter((v) => roomOf(v.shelf) === saved.room);
    const exact = views.find((v) => v.shelf.id === wanted && (saved.room === '' || roomOf(v.shelf) === saved.room));
    if (exact) return exact;
    if (inRoom.length) return fullest(inRoom);
  }
  return fullest(views);
}

export function remember(saved: Remembered | null, shelf: Option['shelf']): Remembered {
  const room = roomOf(shelf);
  const next = { room, byRoom: { ...saved?.byRoom, [room]: shelf.id } };
  delete next.byRoom[''];
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
