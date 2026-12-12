// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useStore } from '../lib/store';
import { Avatar } from './Avatar';
import { t } from '../i18n';

interface Props {
  title: string;
  subtitle?: ReactNode;
  /** Ruta de "volver". */
  back?: string;
  actions?: ReactNode;
}

/** Cabecera de cada página, con el avatar de quien usa el dispositivo (toca para cambiar). */
export function PageHeader({ title, subtitle, back, actions }: Props) {
  const { me, pickMe } = useStore();
  return (
    <header className="page-header">
      {back && <Link to={back} className="back" aria-label={t('Volver')}>←</Link>}
      <div className="page-title">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions}
      <button type="button" className="me" onClick={pickMe} aria-label={t('Eres {name}. Cambiar de persona', { name: me.name })}>
        <Avatar person={me} />
      </button>
    </header>
  );
}
