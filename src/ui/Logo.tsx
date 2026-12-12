// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { MEEPLE_PATH } from './meeple';

export function MeepleIcon({ size = 24, color = 'var(--tomato)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="-4 0 108 108" aria-hidden="true">
      <path d={MEEPLE_PATH} fill={color} stroke="var(--ink)" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <MeepleIcon size={32} />
      meepler<b>.</b>
    </span>
  );
}
