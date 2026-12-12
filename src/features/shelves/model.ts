// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Datos derivados para dibujar las estanterías: capacidad y disposición de cada hueco.
import { t } from '../../i18n';
import { useMemo } from 'react';
import {
  cellCapacity, cellKey, cellLabel, itemsByCell, layoutCell, shapeOf, sortShelves, type CellCapacity, type CellItem,
  type CellLayout, type GameShape,
} from '../../../shared/arrange';
import { withBookSizes } from '../../../shared/books';
import { behindDecor } from '../../../shared/cells';
import type { DecorZone, Game, Orientation, Placement, Shelf } from '../../../shared/types';
import { useStore } from '../../lib/store';

/** Colores de cada mueble (marco e interior), por orden en la pared. Como en el diseño «Juguete». */
export const PALETTE = [
  { frame: '#ffffff', inner: '#eadfcf' },
  { frame: '#ffc93c', inner: '#e8ae24' },
  { frame: '#2bd4a4', inner: '#1fa984' },
  { frame: '#c9beff', inner: '#a897f2' },
  { frame: '#ff8a70', inner: '#e86a50' },
] as const;
export type Palette = (typeof PALETTE)[number];

export interface CellView {
  shelf: Shelf;
  col: number;
  row: number;
  cap: CellCapacity;
  items: CellItem[];
  layout: CellLayout;
  /** Decoración delante de los juegos: no les quita sitio, se dibuja encima. */
  front: DecorZone[];
}

export interface ShelfView {
  shelf: Shelf;
  palette: Palette;
  cells: CellView[];
  /** Juegos colocados en huecos visibles. */
  count: number;
  /** Detrás de cajón o puerta. */
  hidden: number;
  free: number;
}

/** Vista de cada estantería con unas ubicaciones dadas (las actuales o las de una propuesta). */
export function buildViews(shelves: Shelf[], decor: DecorZone[], games: Game[]): ShelfView[] {
  const byCell = itemsByCell(withBookSizes(games));
  const behind = behindDecor(decor);
  const ahead = new Map<string, DecorZone[]>();
  for (const z of decor) {
    if (!z.inFront) continue;
    const key = cellKey(z);
    if (!ahead.has(key)) ahead.set(key, []);
    ahead.get(key)!.push(z);
  }
  return sortShelves(shelves).map((shelf, index) => {
    const cells: CellView[] = [];
    let count = 0;
    let hidden = 0;
    let free = 0;
    for (let row = 0; row < shelf.rows; row++) {
      for (let col = 0; col < shelf.cols; col++) {
        const cap = cellCapacity(shelf, col, row, behind);
        const items = byCell.get(cellKey(cap)) ?? [];
        const layout = layoutCell(cap, items, { estimateMissing: true });
        // Tras un cajón o una puerta no se ven; en una vitrina, sí.
        if (cap.blocked && cap.blocked !== 'vitrine') hidden += items.length;
        else {
          count += items.length;
          if (!items.length && cap.freeRects.length) free++;
        }
        cells.push({ shelf, col, row, cap, items, layout, front: ahead.get(cellKey(cap)) ?? [] });
      }
    }
    return { shelf, palette: PALETTE[index % PALETTE.length]!, cells, count, hidden, free };
  });
}

export function useShelfViews(): ShelfView[] {
  const { data } = useStore();
  return useMemo(() => buildViews(data.shelves, data.decor, data.games), [data.shelves, data.decor, data.games]);
}

/** Juegos con las ubicaciones de una propuesta en lugar de las actuales. */
export function withPlacements(games: Game[], placements: Placement[]): Game[] {
  const map = new Map(placements.map((p) => [p.gameId, p]));
  return games.map((g) => ({ ...g, placement: map.get(g.id) ?? null }));
}

export const ordinal = (n: number) => t('{n}.ª', { n });

/** Nombre de habitación para mostrar: traduce solo el de relleno de shared/wall. */
export const roomName = (room: string) => (room === 'Sin habitación' ? t('Sin habitación') : room);

/** "De pie, 2.ª por la izquierda" / "Apilada, 1.ª desde abajo". */
export function whereInCell(view: CellView | undefined, gameId: string): string {
  const box = view?.layout.boxes.find((b) => b.gameId === gameId);
  if (!view || !box) return '';
  const game = view.items.find((i) => i.game.id === gameId)?.game;
  const shape = game ? shapeOf(game) : 'box';
  if (box.overflow) return t('No cabe en el hueco según sus medidas');
  if (box.orientation === 'stacked') {
    if (shape === 'chest') return t('Apoyado en su base');
    return t('Apilada, {position} desde abajo', { position: ordinal(box.level + 1) });
  }
  const upright = view.layout.boxes.filter((b) => b.orientation === 'upright' && b.region === box.region && !b.overflow);
  const label = shape === 'box' ? t('De pie') : SHAPE_LABEL[shape];
  return t('{label}, {position} por la izquierda', { label, position: ordinal(upright.indexOf(box) + 1) });
}

export const SHAPE_LABEL: Record<GameShape, string> = {
  box: t('Caja'),
  chest: t('Baúl'),
  tower: t('Torre'),
  bag: t('Bolsa'),
  loose: t('Suelto'),
};

export const ORIENTATION_LABEL: Record<Orientation, string> = { upright: t('De pie'), stacked: t('Apilada') };

export const placeName = (shelf: Shelf | undefined, col: number, row: number) =>
  shelf ? `${shelf.name} · ${cellLabel(col, row)}` : cellLabel(col, row);

/** Días desde una fecha 'YYYY-MM-DD' hasta hoy (hora local). */
export function daysSince(day: string | null): number | null {
  if (!day) return null;
  const [y, m, d] = day.split('-').map(Number);
  const then = new Date(y!, m! - 1, d!);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today.getTime() - then.getTime()) / 86_400_000));
}

export const BLOCKED_LABEL = { drawer: t('Cajón'), box: t('Caja'), vitrine: t('Vitrina'), door: t('Puerta'), other: t('No usable') };

/** Normaliza para buscar sin tildes ni mayúsculas. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
