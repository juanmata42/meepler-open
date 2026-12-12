// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Objetos (decoración expuesta y cosas guardadas en cajones y cajas) con el catálogo de iconos de
// src/ui/itemIcons: nombre para mostrar y buscar, proporción y dibujo dentro del SVG de la estantería.
import * as catalog from '../../ui/itemIcons';
import { ItemIcon } from '../../ui/itemIcons';
import type { StoredItem } from '../../../shared/types';
import { DECOR_ASPECT, DECOR_LABEL } from './Decor';

export { ItemIcon, ItemPicker } from '../../ui/itemIcons';

type Entry = { id?: string; name?: string; label?: string; aliases?: string[]; keywords?: string[] };

/** Entradas del catálogo por id, venga ITEMS como lista o como objeto. */
const ENTRIES: Map<string, Entry> = (() => {
  const raw = (catalog as unknown as { ITEMS?: unknown }).ITEMS;
  const list: Array<[string, Entry]> = Array.isArray(raw)
    ? (raw as Entry[]).filter((e) => e?.id).map((e) => [e.id!, e])
    : raw && typeof raw === 'object'
      ? Object.entries(raw as Record<string, Entry>).map(([id, e]) => [e?.id ?? id, e ?? {}])
      : [];
  return new Map(list);
})();

/** "Zapatillas", "Peluche"… */
export function itemName(type: string): string {
  const e = ENTRIES.get(type);
  return e?.name ?? e?.label ?? (DECOR_LABEL as Record<string, string>)[type] ?? type;
}

/** Palabras por las que se encuentra un objeto: su nombre libre, el del catálogo y sus sinónimos. */
export function itemWords(item: Pick<StoredItem, 'type' | 'label'>): string[] {
  const e = ENTRIES.get(item.type);
  return [item.label ?? '', itemName(item.type), ...(e?.aliases ?? []), ...(e?.keywords ?? [])].filter(Boolean);
}

/** "3 × Zapatillas de Ana". */
export const itemText = (item: Pick<StoredItem, 'type' | 'label' | 'qty'>) =>
  `${(item.qty ?? 1) > 1 ? `${item.qty} × ` : ''}${item.label || itemName(item.type)}`;

/** Proporción ancho/alto para repartir una zona de decoración. */
export const itemAspect = (type: string) => (DECOR_ASPECT as Record<string, number>)[type] ?? 0.8;

/** Icono del objeto dentro de un SVG, de `size` (en unidades del SVG) con la base en (x, y + size). */
export function ItemArt({ type, color, x, y, size, title }: { type: string; color?: string | null; x: number; y: number; size: number; title?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ItemIcon id={type} size={size} color={color ?? undefined} title={title} />
    </g>
  );
}
