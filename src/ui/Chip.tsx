// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { ReactNode } from 'react';
import { cx } from './cx';

interface Props {
  children: ReactNode;
  /** Con onClick es un botón conmutable; sin él, una etiqueta. */
  onClick?: () => void;
  selected?: boolean;
  /** Color de fondo cuando no está seleccionado. */
  color?: string;
}

export function Chip({ children, onClick, selected, color }: Props) {
  const style = color && !selected ? { background: color } : undefined;
  if (!onClick) {
    return <span className={cx('chip', selected && 'on')} style={style}>{children}</span>;
  }
  return (
    <button type="button" className={cx('chip', 'chip-btn', selected && 'on')} style={style} aria-pressed={!!selected} onClick={onClick}>
      {children}
    </button>
  );
}
