// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Campos de medidas en cm (coma o punto decimal).
import { locale } from '../../i18n';
import { cx } from '../../ui/cx';

/** Número con coma o punto, o null si no es válido. */
export const parseCm = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 1 && n <= 500 ? n : null;
};
export const showCm = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1, useGrouping: false });

export function MeasureInputs({ label, values, onChange, prefix, letters }: { label: string; values: string[]; onChange: (v: string[]) => void; prefix: string; letters?: boolean }) {
  return (
    <fieldset className="shelves-measures">
      <legend>{label}</legend>
      {values.map((v, i) => (
        <label key={i} className={cx('field', parseCm(v) === null && 'is-bad')}>
          {prefix} {letters ? String.fromCharCode(65 + i) : i + 1}
          <input className="input" inputMode="decimal" value={v} onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
    </fieldset>
  );
}

