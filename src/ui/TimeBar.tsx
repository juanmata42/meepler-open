// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Game } from '../../shared/types';
import { t } from '../i18n';

type Times = Pick<Game, 'setupMin' | 'playMin' | 'teardownMin'>;

const PARTS = [
  ['setupMin', t('Montaje'), 'var(--die)'],
  ['playMin', t('Partida'), 'var(--felt)'],
  ['teardownMin', t('Recogida'), 'var(--lilac)'],
] as const;

/** Montaje / partida / recogida. Los tiempos sin registrar salen como "–". */
export function TimeBar({ times }: { times: Times }) {
  const total = PARTS.reduce((sum, [key]) => sum + (times[key] ?? 0), 0);
  return (
    <div className="timebar">
      <div className="timebar-head">
        <span>{t('Tiempo en mesa')}</span>
        <strong>{total ? t('{total} min en total', { total }) : t('Sin registrar')}</strong>
      </div>
      <div className="timebar-parts">
        {PARTS.map(([key, label, color]) => (
          <div key={key} className="timebar-part" style={{ background: color }}>
            <span>{label}</span>
            <strong>{times[key] === null ? '–' : `${times[key]}′`}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
