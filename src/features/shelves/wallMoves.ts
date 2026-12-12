// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Mover estanterías en la pared (o entre muros) con cambio optimista y «Deshacer» del último movimiento.
import { useCallback, useState, useSyncExternalStore } from 'react';
import type { Shelf, ShelfPosition } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useToast } from '../../ui';

interface Step {
  /** "mover Kallax 1". */
  label: string;
  before: ShelfPosition[];
}

// El historial vive fuera de los componentes: sobrevive a cambiar de estantería seleccionada.
let history: Step[] = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const setHistory = (next: Step[]) => {
  history = next.slice(-20);
  listeners.forEach((l) => l());
};
let lastRequest = 0;

const positionOf = (s: Shelf): ShelfPosition => ({ id: s.id, x: s.x, y: s.y, room: s.room, wall: s.wall });

export function useWallMoves() {
  const { data, setData, refresh } = useStore();
  const toast = useToast();
  const steps = useSyncExternalStore(subscribe, () => history);
  const [busy, setBusy] = useState(false);

  /** Cambia ya en pantalla y luego en el servidor (todo o nada). */
  const send = useCallback(
    async (moves: ShelfPosition[]) => {
      const byId = new Map(moves.map((m) => [m.id, m]));
      setData((d) => ({
        ...d,
        shelves: d.shelves.map((s) => {
          const m = byId.get(s.id);
          if (!m) return s;
          return { ...s, x: m.x, y: m.y, ...(m.room !== undefined ? { room: m.room } : {}), ...(m.wall !== undefined ? { wall: m.wall } : {}) };
        }),
      }));
      const request = ++lastRequest;
      const shelves = await api.walls.layout({ shelves: moves });
      // Si mientras tanto salió otro movimiento, manda el último.
      if (request === lastRequest) setData((d) => ({ ...d, shelves }));
    },
    [setData],
  );

  const fail = useCallback(
    async (e: unknown) => {
      await refresh();
      toast(e instanceof ApiException ? e.message : 'No se pudo mover', 'error');
    },
    [refresh, toast],
  );

  /** Aplica unas posiciones. Con `label`, se puede deshacer. */
  const apply = useCallback(
    async (moves: ShelfPosition[], label?: string, done?: string): Promise<boolean> => {
      if (!moves.length) return true;
      const before = moves.map((m) => data.shelves.find((s) => s.id === m.id)).filter((s): s is Shelf => !!s).map(positionOf);
      setBusy(true);
      try {
        await send(moves);
        if (label) setHistory([...history, { label, before }]);
        if (done) toast(done);
        return true;
      } catch (e) {
        await fail(e);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [data.shelves, send, fail, toast],
  );

  const undo = useCallback(async () => {
    const step = history.at(-1);
    if (!step) return;
    const alive = step.before.filter((p) => data.shelves.some((s) => s.id === p.id));
    setHistory(history.slice(0, -1));
    setBusy(true);
    try {
      if (alive.length) await send(alive);
      toast(`Deshecho: ${step.label}`);
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  }, [data.shelves, send, fail, toast]);

  return { apply, undo, last: steps.at(-1) ?? null, busy };
}
