// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState } from 'react';
import { Link } from 'react-router';
import type { ImportGame, ImportGamesResponse } from '../../../shared/types';
import { api } from '../../lib/api';
import { Button, Card, PageHeader } from '../../ui';
import { useAction } from '../library/common';
import { EXAMPLE, parseImport } from './parseImport';
import { t, tn } from '../../i18n';

export function ImportPage() {
  const { run, busy } = useAction();
  const [text, setText] = useState('');
  const [result, setResult] = useState<ImportGamesResponse | null>(null);

  let games: ImportGame[] = [];
  let problem = '';
  try {
    games = parseImport(text);
  } catch (e) {
    problem = (e as Error).message;
  }

  const change = (next: string) => {
    setText(next);
    setResult(null);
  };

  return (
    <>
      <PageHeader title={t('Importar juegos')} back="/ajustes" />
      <Card className="stack">
        <p>{t('Escribid un nombre por línea, o pegad el JSON que os haya preparado Claude (por ejemplo a partir de fotos de las cajas).')}</p>
        <p className="muted">{t('Si un juego ya existe, se actualiza solo lo que venga; no se duplica.')}</p>
        <label className="field">
          {t('Fichero .json o .txt')}
          <input type="file" accept=".json,.txt,application/json,text/plain" onChange={(e) => void e.target.files?.[0]?.text().then(change)} />
        </label>
        <label className="field">
          {t('O pegad aquí')}
          <textarea className="input settings-import" rows={9} value={text} onChange={(e) => change(e.target.value)} placeholder={'Catan\nAzul\nDixit'} />
        </label>
        <details className="library-details">
          <summary>{t('Ver un ejemplo de JSON')}</summary>
          <pre className="settings-code">{EXAMPLE}</pre>
        </details>
        {problem && <p role="alert">{problem}</p>}
        {games.length > 0 && (
          <p className="muted">
            {games.length > 5
              ? t('{names} y {n} más', { names: games.slice(0, 5).map((g) => g.name).join(', '), n: games.length - 5 })
              : games.map((g) => g.name).join(', ')}
          </p>
        )}
        <Button
          disabled={busy || games.length === 0}
          onClick={() => void run(async () => setResult(await api.games.import({ games })))}
        >
          {games.length ? tn(games.length, 'Importar {n} juego', 'Importar {n} juegos') : t('Importar juegos')}
        </Button>
        {result && (
          <p role="status">
            {t('Listo: {created} nuevos y {updated} actualizados.', { created: result.created, updated: result.updated })} <Link to="/ludoteca">{t('Ver la ludoteca')}</Link>
          </p>
        )}
      </Card>
    </>
  );
}
