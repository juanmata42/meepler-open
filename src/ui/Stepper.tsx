// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { t } from '../i18n';

interface Props {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
}

export function Stepper({ label, value, onChange, min = 0, max = Infinity, step = 1, format = String }: Props) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, Math.round(next * 100) / 100)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="stepper-label">{label}</span>
      <button type="button" onClick={() => set(value - step)} disabled={value <= min} aria-label={t('{label}: menos', { label })}>−</button>
      <output>{format(value)}</output>
      <button type="button" onClick={() => set(value + step)} disabled={value >= max} aria-label={t('{label}: más', { label })}>+</button>
    </div>
  );
}
