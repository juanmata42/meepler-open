// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent } from 'react';
import { getAccessCode, setAccessCode } from '../lib/api';
import { Button, Card, Logo } from '../ui';
import { t } from '../i18n';

export function AccessGate({ onSubmit }: { onSubmit: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const rejected = getAccessCode() !== '';

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setAccessCode(code.trim());
    await onSubmit();
    setBusy(false);
  }

  return (
    <main className="fullscreen">
      <Logo />
      <Card>
        <form className="stack" onSubmit={submit}>
          <label className="field">
            {t('Código de acceso')}
            <input className="input" type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          {rejected && <p role="alert">{t('Ese código no es. Probad otra vez.')}</p>}
          <Button type="submit" disabled={busy || !code.trim()}>{t('Entrar')}</Button>
        </form>
      </Card>
    </main>
  );
}
