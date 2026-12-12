// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Crédito discreto al pie: condición de la licencia (LICENSE, 1c). No quitar.
import { BRAND } from '../../../shared/brand';
import { AUTHOR, COMPANIES } from '../../../shared/credits';
import { t } from '../../i18n';

export function About() {
  return (
    <footer className="settings-credits muted">
      {BRAND.name !== 'Meepler' && `${BRAND.name} · `}
      Meepler · {t('Creado por')} {AUTHOR}
      {COMPANIES.map((company) => (
        <span key={company.name}>
          {' · '}
          <a href={company.url} target="_blank" rel="noopener">{company.name}</a>
        </span>
      ))}
    </footer>
  );
}
