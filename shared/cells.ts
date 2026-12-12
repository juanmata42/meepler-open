// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Qué admite cada hueco (juegos, decoración), igual en el servidor y en la app.
import { cellDims } from './arrange';
import type { BlockedCell, DecorZone, Shelf } from './types';

const frontAt = (blocked: BlockedCell[], col: number, row: number) => blocked.find((b) => b.col === col && b.row === row);

/** El hueco no admite juegos: puerta, no usable, o cajón/vitrina sin marcar. */
export const blocksGames = (blocked: BlockedCell[], col: number, row: number) => {
  const f = frontAt(blocked, col, row);
  return !!f && !(f.kind !== 'door' && f.kind !== 'other' && f.holdsGames);
};

/** El hueco no admite decoración: todo lo que tenga delante salvo una vitrina. */
export const blocksDecor = (blocked: BlockedCell[], col: number, row: number) => {
  const f = frontAt(blocked, col, row);
  return !!f && f.kind !== 'vitrine';
};

/** El hueco existe y admite juegos. */
export const holdsGames = (shelf: Shelf, col: number, row: number) =>
  col < shelf.cols && row < shelf.rows && !blocksGames(shelf.blocked, col, row);

type ZoneShape = Pick<DecorZone, 'col' | 'row' | 'side' | 'widthCm' | 'heightCm'> & { inFront?: boolean };

/**
 * true si la zona cabe en su hueco (que existe y no está bloqueado). La de delante va por fuera:
 * puede estar delante de un cajón o de una caja, pero no de una puerta ni de lo no usable.
 */
export const zoneFits = (shelf: Shelf, z: ZoneShape) => {
  if (z.col >= shelf.cols || z.row >= shelf.rows) return false;
  const front = shelf.blocked.find((b) => b.col === z.col && b.row === z.row);
  if (z.inFront ? front?.kind === 'door' || front?.kind === 'other' : blocksDecor(shelf.blocked, z.col, z.row)) return false;
  const { widthCm, heightCm } = cellDims(shelf, z.col, z.row);
  return (z.widthCm ?? 0) <= widthCm && (z.heightCm ?? 0) <= heightCm;
};

/**
 * Las zonas de un mismo hueco caben juntas: una por lado y, si hay dos en la misma capa (las dos
 * detrás o las dos delante), que quepan a lo ancho.
 */
export const zonesFitTogether = (shelf: Shelf, zones: ZoneShape[]) => {
  if (zones.length < 2) return true;
  if (zones.length > 2 || zones[0]!.side === zones[1]!.side) return false;
  const [a, b] = zones as [ZoneShape, ZoneShape];
  if (!!a.inFront !== !!b.inFront) return true;
  if (a.widthCm === null || b.widthCm === null) return false;
  return a.widthCm + b.widthCm <= cellDims(shelf, a.col, a.row).widthCm;
};

/** La decoración que quita sitio a los juegos (la de delante no). Es la que entra en el motor de ordenar. */
export const behindDecor = <T extends { inFront?: boolean }>(decor: T[]): T[] => decor.filter((z) => !z.inFront);
