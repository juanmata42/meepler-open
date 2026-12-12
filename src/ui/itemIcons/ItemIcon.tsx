// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Dibujo de un objeto a partir del SVG de OpenMoji, incrustable dentro de otro <svg>.
import { ART_META } from './art.gen';
import { ITEMS } from './catalog';

const INK = '#1B1530';
const FILES = import.meta.glob<string>('./svg/*.svg', { query: '?raw', import: 'default', eager: true });
const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));
/** Caja de cartón para los ids desconocidos. */
const FALLBACK = '1F4E6';

/** Interior del SVG con el negro cambiado por la tinta de la app. */
const bodies = new Map<string, string>();
function body(code: string): string {
  let inner = bodies.get(code);
  if (inner === undefined) {
    const svg = FILES[`./svg/${code}.svg`] ?? '';
    inner = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/"#000(000)?"/g, `"${INK}"`);
    bodies.set(code, inner);
  }
  return inner;
}

/**
 * El dibujo se apoya abajo y centrado en un cuadrado de `size`, para posarlo en una balda.
 * `color` sustituye al color principal del dibujo.
 */
export function ItemIcon({ id, size = 32, color, title }: { id: string; size?: number; color?: string; title?: string }) {
  const code = BY_ID.get(id)?.art ?? FALLBACK;
  const [viewBox, main] = ART_META[code] ?? ['0 0 72 72', null];
  let inner = body(code);
  if (color && main) inner = inner.replaceAll(`fill="${main}"`, `fill="${color.replace(/["<>&]/g, '')}"`);
  return (
    <svg
      width={size} height={size} viewBox={viewBox} preserveAspectRatio="xMidYMax meet"
      fill={INK} overflow="visible" focusable="false"
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <g dangerouslySetInnerHTML={{ __html: inner }} />
    </svg>
  );
}
