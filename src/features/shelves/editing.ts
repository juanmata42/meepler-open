// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Cambios en estanterías con los 409 resueltos a mano: qué juegos o qué decoración estorban.
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';
import { useCallback, useState } from 'react';
import { cellDims, KALLAX, outerSizeCm } from '../../../shared/arrange';
import type { DecorZone, Game, Shelf, ShelfInput } from '../../../shared/types';
import { sameWall } from '../../../shared/wall';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useToast } from '../../ui';

export interface Conflict {
  message: string;
  games: Game[];
  zones: DecorZone[];
  /** Quita lo que estorba y vuelve a intentarlo. */
  resolve: () => Promise<void>;
}

/** Cómo quedaría la estantería tras el cambio (para saber qué estorba). */
export function preview(shelf: Shelf, patch: Partial<ShelfInput>): Shelf {
  const next = { ...shelf, ...patch } as Shelf;
  if (next.kind === 'kallax') {
    next.colWidthsCm = Array(next.cols).fill(KALLAX.cellCm);
    next.rowHeightsCm = Array(next.rows).fill(KALLAX.cellCm);
    next.depthCm = KALLAX.depthCm;
  }
  return next;
}

const frontAt = (s: Shelf, col: number, row: number) => s.blocked.find((b) => b.col === col && b.row === row);

/** Juegos y zonas que no caben en la estantería tal como quedaría. */
export function obstacles(next: Shelf, games: Game[], decor: DecorZone[]) {
  const outside = (col: number, row: number) => col >= next.cols || row >= next.rows;
  const noGames = (col: number, row: number) => {
    const f = frontAt(next, col, row);
    return outside(col, row) || (!!f && !(f.kind !== 'door' && f.kind !== 'other' && f.holdsGames));
  };
  const noDecor = (col: number, row: number) => {
    const f = frontAt(next, col, row);
    return outside(col, row) || (!!f && f.kind !== 'vitrine');
  };
  return {
    games: games.filter((g) => g.placement?.shelfId === next.id && noGames(g.placement.col, g.placement.row)),
    zones: decor.filter((z) => {
      if (z.shelfId !== next.id) return false;
      if (z.inFront ? outside(z.col, z.row) || ['door', 'other'].includes(frontAt(next, z.col, z.row)?.kind ?? '') : noDecor(z.col, z.row)) return true;
      const { widthCm, heightCm } = cellDims(next, z.col, z.row);
      return (z.widthCm ?? 0) > widthCm || (z.heightCm ?? 0) > heightCm;
    }),
  };
}

export function useShelfEditing() {
  const { data, refresh } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const clear = useCallback(async (games: Game[], zones: DecorZone[]) => {
    if (games.length) await api.placements.update({ placements: games.map((g) => ({ gameId: g.id, shelfId: null })) });
    for (const z of zones) await api.decor.remove(z.id);
  }, []);

  /** PATCH con manejo de 409. Devuelve true si se guardó. */
  const save = useCallback(
    async (shelf: Shelf, patch: Partial<ShelfInput>, done = t('Guardado')): Promise<boolean> => {
      setBusy(true);
      try {
        await api.shelves.update(shelf.id, patch);
        await refresh();
        setConflict(null);
        if (done) toast(done);
        return true;
      } catch (e) {
        if (e instanceof ApiException && e.status === 409) {
          const found = obstacles(preview(shelf, patch), data.games, data.decor);
          setConflict({
            message: e.message,
            ...found,
            resolve: async () => {
              setBusy(true);
              try {
                await clear(found.games, found.zones);
                await api.shelves.update(shelf.id, patch);
                await refresh();
                setConflict(null);
                toast(done || t('Guardado'));
              } catch (err) {
                await refresh();
                toast(err instanceof ApiException ? ts(err.message) : t('No se pudo guardar'), 'error');
              } finally {
                setBusy(false);
              }
            },
          });
        } else {
          toast(e instanceof ApiException ? ts(e.message) : t('No se pudo guardar'), 'error');
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [data.games, data.decor, refresh, toast, clear],
  );

  /**
   * Gira la estantería 90° (en el sentido de las agujas del reloj): una 2 × 4 pasa a 4 × 2. Cada
   * hueco conserva sus cajas, su decoración y si es cajón o puerta.
   */
  const rotate = useCallback(
    async (shelf: Shelf) => {
      const map = (col: number, row: number) => ({ col: shelf.rows - 1 - row, row: col });
      const patch: Partial<ShelfInput> = {
        cols: shelf.rows,
        rows: shelf.cols,
        blocked: shelf.blocked.map((b) => ({ ...b, ...map(b.col, b.row) })),
        ...(shelf.kind === 'custom'
          ? { colWidthsCm: [...shelf.rowHeightsCm].reverse(), rowHeightsCm: [...shelf.colWidthsCm], depthCm: shelf.depthCm }
          : {}),
      };
      // Mantener el centro en la pared y que siga apoyada donde estaba.
      const before = outerSizeCm(shelf);
      const after = outerSizeCm(preview(shelf, patch));
      patch.x = Math.max(0, Math.round((shelf.x + (before.widthCm - after.widthCm) / 2) * 10) / 10);
      const games = data.games.filter((g) => g.placement?.shelfId === shelf.id);
      const zones = data.decor.filter((z) => z.shelfId === shelf.id);
      setBusy(true);
      try {
        await clear(games, zones);
        const saved = await api.shelves.update(shelf.id, patch);
        if (games.length) {
          await api.placements.update({
            placements: games.map((g) => ({ ...g.placement!, ...map(g.placement!.col, g.placement!.row) })),
          });
        }
        let lost = 0;
        for (const z of zones) {
          const at = map(z.col, z.row);
          const dims = cellDims(saved, at.col, at.row);
          const widthCm = z.widthCm === null ? null : Math.min(z.widthCm, dims.widthCm);
          const heightCm = z.heightCm === null ? null : Math.min(z.heightCm, dims.heightCm);
          try {
            await api.decor.create({ shelfId: shelf.id, ...at, side: z.side, widthCm, heightCm, inFront: z.inFront, items: z.items });
          } catch {
            lost++;
          }
        }
        await refresh();
        toast(lost ? tn(lost, 'Girada. {n} zona de decoración no cabía y se ha quitado', 'Girada. {n} zonas de decoración no cabían y se han quitado') : t('Girada: ahora es {cols} × {rows}', { cols: saved.cols, rows: saved.rows }));
      } catch (e) {
        await refresh();
        toast(e instanceof ApiException ? ts(e.message) : t('No se pudo girar'), 'error');
      } finally {
        setBusy(false);
      }
    },
    [data.games, data.decor, refresh, toast, clear],
  );

  return { save, rotate, busy, conflict, dismiss: () => setConflict(null) };
}

/** "A 44 cm a la izquierda de Salón lateral", "Apoyada encima de…", "Se solapa con…". */
export function relation(shelf: Shelf, others: Shelf[]): { text: string; warn: boolean } {
  const r = { ...outerSizeCm(shelf), x: shelf.x, y: shelf.y };
  const same = others.filter((o) => o.id !== shelf.id && sameWall(o, shelf));
  const box = (o: Shelf) => ({ ...outerSizeCm(o), x: o.x, y: o.y });
  for (const o of same) {
    const b = box(o);
    if (r.x < b.x + b.widthCm - 0.5 && b.x < r.x + r.widthCm - 0.5 && r.y < b.y + b.heightCm - 0.5 && b.y < r.y + r.heightCm - 0.5) {
      return { text: t('Se solapa con {name}. Arrástrala o muévela con las flechas.', { name: o.name }), warn: true };
    }
  }
  for (const o of same) {
    const b = box(o);
    const over = r.x < b.x + b.widthCm && b.x < r.x + r.widthCm;
    if (over && Math.abs(r.y - (b.y + b.heightCm)) <= 1) return { text: t('Apoyada encima de {name}.', { name: o.name }), warn: false };
  }
  let best: { gap: number; right: boolean; name: string } | null = null;
  for (const o of same) {
    const b = box(o);
    if (!(r.y < b.y + b.heightCm && b.y < r.y + r.heightCm)) continue;
    const right = r.x >= b.x + b.widthCm - 0.5;
    const gap = right ? r.x - (b.x + b.widthCm) : b.x - (r.x + r.widthCm);
    if (!best || gap < best.gap) best = { gap, right, name: o.name };
  }
  if (best) {
    const vars = { name: best.name, gap: Math.round(best.gap) };
    const text = best.gap < 1
      ? best.right ? t('Pegada a la derecha de {name}.', vars) : t('Pegada a la izquierda de {name}.', vars)
      : best.right ? t('A {gap} cm a la derecha de {name}.', vars) : t('A {gap} cm a la izquierda de {name}.', vars);
    return { text, warn: false };
  }
  return { text: shelf.y > 0 ? t('Colgada a {height} cm del suelo.', { height: Math.round(shelf.y) }) : t('Sola en esta pared.'), warn: false };
}
