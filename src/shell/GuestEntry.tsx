// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Modo invitado: escribir el nombre para entrar (con un enlace de invitación o con "Solo estoy mirando"),
// cambiar de invitado al pasar el móvil, salir, y el aviso de invitación caducada.
import { useState, type FormEvent } from 'react';
import { ApiException } from '../lib/api';
import { Button, Card, Logo } from '../ui';
import { t } from '../i18n';

interface Props {
  title: string;
  text: string;
  onEnter: (name: string) => Promise<void>;
  /** Volver sin cambiar nada. */
  onCancel?: () => void;
  /** Salir del modo invitado. */
  onLeave?: () => void;
  /** Encima de la app (cambiar de invitado) en lugar de pantalla propia. */
  overlay?: boolean;
}

export function GuestEntry({ title, text, onEnter, onCancel, onLeave, overlay }: Props) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onEnter(name.trim());
    } catch (e) {
      setError(e instanceof ApiException ? e.message : t('Error inesperado'));
      setBusy(false);
    }
  }

  return (
    <main className={overlay ? 'fullscreen who' : 'fullscreen'} role={overlay ? 'dialog' : undefined} aria-modal={overlay || undefined} aria-label={title}>
      <Logo />
      <Card>
        <form className="stack guest-entry" onSubmit={submit}>
          <h1>{title}</h1>
          <p className="muted">{text}</p>
          <label className="field">
            {t('Tu nombre')}
            <input className="input" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !name.trim()}>{t('Entrar')}</Button>
          {onCancel && <Button variant="ghost" onClick={onCancel}>{t('Cancelar')}</Button>}
          {onLeave && <Button variant="line" onClick={onLeave}>{t('Salir del modo invitado')}</Button>}
        </form>
      </Card>
    </main>
  );
}

export function GuestExpired({ onLeave }: { onLeave: () => void }) {
  return (
    <main className="fullscreen">
      <Logo />
      <Card>
        <div className="stack guest-entry">
          <h1>{t('La invitación ha caducado')}</h1>
          <p className="muted">{t('Las invitaciones duran 12 horas. Pedid un enlace nuevo a quien os invitó.')}</p>
          <Button variant="line" onClick={onLeave}>{t('Tengo el código de casa')}</Button>
        </div>
      </Card>
    </main>
  );
}
