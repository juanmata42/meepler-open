// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { BRAND } from '../../shared/brand';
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
      {BRAND.logo ? <img src={`/${BRAND.logo}`} alt="" height={32} /> : <MeepleIcon size={32} />}
      {BRAND.name === 'Meepler' ? 'meepler' : BRAND.name}
      <b>.</b>
    </span>
  );
}
