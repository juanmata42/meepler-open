// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { ButtonHTMLAttributes, Ref } from 'react';
import { cx } from './cx';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** ink: acción principal. line: secundaria. tomato/grape/felt/die: acentos. ghost: sin borde. */
  variant?: 'ink' | 'line' | 'tomato' | 'grape' | 'felt' | 'die' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  /** Ocupa todo el ancho. */
  block?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant = 'ink', size = 'md', block, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cx('btn', `btn-${variant}`, `btn-${size}`, block && 'btn-block', className)} {...props} />;
}
