// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Ilustraciones originales de la decoración, en un lienzo de 100 x 100 apoyado abajo (y = 100).
// Estilo «Juguete»: trazo de tinta grueso, colores planos. Sin personajes con derechos.
import { t } from '../../i18n';
import type { DecorType } from '../../../shared/types';

const INK = '#1b1530';
const S = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Proporción ancho/alto natural de cada objeto, para repartir el sitio de la zona. */
export const DECOR_ASPECT: Record<DecorType, number> = {
  figurine: 0.55, plush: 0.85, book: 0.7, bonsai: 1, plant: 0.7, frame: 0.8, giant_die: 1, lamp: 0.7, other: 0.6,
};

export const DECOR_LABEL: Record<DecorType, string> = {
  figurine: t('Figurita'), plush: t('Peluche'), book: t('Libros'), bonsai: t('Bonsái'), plant: t('Planta'), frame: t('Marco'),
  giant_die: t('Dado gigante'), lamp: t('Lámpara'), other: t('Otro'),
};

export const DECOR_DEFAULT_COLOR: Record<DecorType, string> = {
  figurine: '#ff5a3c', plush: '#a89b8c', book: '#5b3bf0', bonsai: '#2f7d4f', plant: '#52b788', frame: '#ffc93c',
  giant_die: '#ffffff', lamp: '#ffc93c', other: '#c9beff',
};

export function DecorArt({ type, color }: { type: DecorType; color?: string | null }) {
  const c = color || DECOR_DEFAULT_COLOR[type];
  switch (type) {
    case 'figurine':
      // Un caballero de juguete sobre su peana.
      return (
        <g {...S}>
          <rect x="22" y="88" width="56" height="10" rx="3" fill="#dedcd8" />
          <path d="M34 88 L38 58 Q50 52 62 58 L66 88 Z" fill={c} />
          <circle cx="50" cy="40" r="15" fill={c} />
          <path d="M38 38 H62" fill="none" />
          <path d="M50 25 Q58 12 68 14 Q62 20 60 28" fill="#ffc93c" />
          <path d="M66 60 L80 46" fill="none" strokeWidth="5" />
        </g>
      );
    case 'plush':
      // Osito redondo de peluche.
      return (
        <g {...S}>
          <circle cx="28" cy="30" r="10" fill={c} />
          <circle cx="72" cy="30" r="10" fill={c} />
          <ellipse cx="50" cy="76" rx="36" ry="23" fill={c} />
          <circle cx="50" cy="42" r="24" fill={c} />
          <ellipse cx="50" cy="50" rx="10" ry="7" fill="#f4f3f1" />
          <circle cx="41" cy="38" r="2.4" fill={INK} stroke="none" />
          <circle cx="59" cy="38" r="2.4" fill={INK} stroke="none" />
          <ellipse cx="50" cy="48" rx="3" ry="2" fill={INK} stroke="none" />
          <ellipse cx="50" cy="80" rx="16" ry="12" fill="#f4f3f1" />
        </g>
      );
    case 'book':
      // Tres libros de pie, uno inclinado.
      return (
        <g {...S}>
          <rect x="10" y="22" width="20" height="76" rx="2" fill={c} />
          <path d="M14 34 H26 M14 86 H26" fill="none" />
          <rect x="32" y="32" width="18" height="66" rx="2" fill="#ffc93c" />
          <path d="M36 44 H46" fill="none" />
          <rect x="62" y="28" width="18" height="70" rx="2" fill="#2bd4a4" transform="rotate(14 62 98)" />
        </g>
      );
    case 'bonsai':
      return (
        <g {...S}>
          <path d="M18 84 H82 L76 98 H24 Z" fill="#c8693f" />
          <path d="M14 80 H86 V86 H14 Z" fill="#a8542f" />
          <path d="M50 80 Q44 66 52 56 Q60 46 48 38" fill="none" strokeWidth="6" stroke="#6b4423" />
          <path d="M50 80 Q44 66 52 56 Q60 46 48 38" fill="none" strokeWidth="1.5" />
          <ellipse cx="34" cy="40" rx="20" ry="11" fill={c} />
          <ellipse cx="62" cy="30" rx="22" ry="12" fill={c} />
          <ellipse cx="66" cy="54" rx="16" ry="9" fill={c} />
        </g>
      );
    case 'plant':
      // Poto en maceta, con hojas que cuelgan.
      return (
        <g {...S}>
          <path d="M28 64 H72 L66 98 H34 Z" fill="#ff8a70" />
          <path d="M24 60 H76 V68 H24 Z" fill="#ff5a3c" />
          <path d="M50 60 Q40 34 22 26 Q24 46 50 60 Z" fill={c} />
          <path d="M50 60 Q60 30 80 24 Q78 46 50 60 Z" fill={c} />
          <path d="M50 60 Q50 30 50 12 Q62 30 50 60 Z" fill={c} />
          <path d="M72 66 Q88 74 84 92" fill="none" stroke={c} strokeWidth="5" />
          <circle cx="84" cy="93" r="5" fill={c} />
        </g>
      );
    case 'frame':
      // Marco con un paisaje, apoyado y algo inclinado.
      return (
        <g {...S} transform="rotate(-4 50 98)">
          <rect x="10" y="16" width="80" height="82" rx="4" fill={c} />
          <rect x="20" y="26" width="60" height="62" fill="#c9eefa" />
          <path d="M20 88 L40 60 L52 74 L62 62 L80 88 Z" fill="#2bd4a4" />
          <circle cx="64" cy="40" r="7" fill="#ffc93c" />
        </g>
      );
    case 'giant_die':
      // Dado gigante en perspectiva.
      return (
        <g {...S}>
          <path d="M14 38 L50 24 L86 38 L50 52 Z" fill={c} />
          <path d="M14 38 L50 52 V98 L14 84 Z" fill={c} />
          <path d="M50 52 L86 38 V84 L50 98 Z" fill={c} />
          <path d="M14 38 L50 52 V98 L14 84 Z" fill={INK} opacity="0.12" stroke="none" />
          <ellipse cx="50" cy="38" rx="5" ry="2.6" fill={INK} stroke="none" />
          <circle cx="24" cy="54" r="3.2" fill={INK} stroke="none" />
          <circle cx="40" cy="80" r="3.2" fill={INK} stroke="none" />
          <circle cx="60" cy="60" r="3.2" fill={INK} stroke="none" />
          <circle cx="68" cy="70" r="3.2" fill={INK} stroke="none" />
          <circle cx="76" cy="80" r="3.2" fill={INK} stroke="none" />
        </g>
      );
    case 'lamp':
      // Lámpara de mesa con pantalla.
      return (
        <g {...S}>
          <ellipse cx="50" cy="94" rx="24" ry="5" fill="#dedcd8" />
          <path d="M50 92 V44" fill="none" strokeWidth="5" />
          <path d="M26 44 L36 12 H64 L74 44 Z" fill={c} />
          <path d="M40 48 H60" fill="none" stroke="#ffc93c" strokeWidth="2" opacity="0.8" />
        </g>
      );
    default:
      // Jarrón genérico.
      return (
        <g {...S}>
          <path d="M38 20 H62 V30 Q80 44 76 70 Q72 98 50 98 Q28 98 24 70 Q20 44 38 30 Z" fill={c} />
          <path d="M30 62 H70" fill="none" />
        </g>
      );
  }
}

/** Icono pequeño (para listas y botones). */
export function DecorIcon({ type, color, size = 32 }: { type: DecorType; color?: string | null; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <DecorArt type={type} color={color} />
    </svg>
  );
}
