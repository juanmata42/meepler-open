// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { Button, Logo, Spinner } from '../ui';
import { t } from '../i18n';

export function Splash({ error, onRetry }: { error?: string; onRetry: () => void }) {
  return (
    <main className="fullscreen">
      <Logo />
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Button onClick={onRetry}>{t('Reintentar')}</Button>
        </>
      ) : (
        <Spinner />
      )}
    </main>
  );
}
