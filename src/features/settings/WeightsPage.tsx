// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState } from 'react';
import { DEFAULT_WEIGHTS } from '../../../shared/recommend';
import type { RecommenderWeights } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Card, PageHeader, Stepper } from '../../ui';
import { useAction } from '../library/common';
import { locale, t } from '../../i18n';

type Key = keyof RecommenderWeights;
interface Row {
  key: Key;
  label: string;
  help: string;
  step?: number;
  min?: number;
  max?: number;
  /** El valor son días. */
  days?: boolean;
}

const GROUPS: Array<[string, Row[]]> = [
  [t('Lo que os apetece hoy'), [
    { key: 'moodTag', label: t('El ánimo'), help: t('Cuánto sube un juego si es del ánimo que habéis pedido.') },
    { key: 'themeTag', label: t('La temática'), help: t('Lo mismo, con la temática que habéis pedido.') },
    { key: 'genreTag', label: t('El género'), help: t('Lo mismo, con el género.') },
    { key: 'mechanicTag', label: t('La mecánica'), help: t('Lo mismo, con la mecánica.') },
    { key: 'customTag', label: t('Vuestras etiquetas'), help: t('Lo mismo, con las etiquetas propias.') },
    { key: 'personalTagWanted', label: t('Etiqueta personal pedida'), help: t('Si pedís una etiqueta personal y el juego la tiene.') },
    { key: 'personalTag', label: t('Etiqueta personal sin pedir'), help: t('Empujoncito solo porque quien juega le puso una etiqueta suya.') },
  ]],
  [t('Vuestros gustos'), [
    { key: 'rating', label: t('Las notas'), help: t('Cuánto mandan las valoraciones. Una nota baja resta.') },
    { key: 'swipe', label: t('Los «sí» y «no» al elegir'), help: t('Lo que habéis dicho al deslizar tarjetas otros días.') },
    { key: 'swipeHalfLifeDays', label: t('Memoria de esos «sí» y «no»'), help: t('Pasados estos días, un «sí» o un «no» cuenta la mitad.'), step: 5, min: 5, max: 10000, days: true },
    { key: 'bestPlayers', label: t('Número ideal de jugadores'), help: t('Premio si el juego brilla justo con los que sois.') },
  ]],
  [t('Sacar lo olvidado'), [
    { key: 'staleness', label: t('Tiempo sin jugarse'), help: t('Cuánto sube un juego por llevar tiempo en la estantería.') },
    { key: 'staleDays', label: t('Olvidado del todo a los'), help: t('Con tantos días sin jugarse ya suma el máximo.'), step: 15, min: 15, max: 10000, days: true },
    { key: 'neverPlayed', label: t('Sin estrenar'), help: t('Empujón a los que no habéis estrenado: sin partidas apuntadas y sin un «sí» al revisar el catálogo.') },
  ]],
  [t('La baraja'), [
    { key: 'deckSize', label: t('Cuántas tarjetas salen'), help: t('Juegos que se os enseñan al decidir juntos.'), step: 1, min: 1, max: 100 },
  ]],
];

export function WeightsPage() {
  const { data } = useStore();
  const { run, busy } = useAction();
  // Solo lo que se ha tocado y aún no se ha guardado.
  const [draft, setDraft] = useState<Partial<RecommenderWeights>>({});
  const values = { ...data.settings, ...draft };
  const changed = (Object.keys(draft) as Key[]).some((k) => draft[k] !== data.settings[k]);

  async function save(next: Partial<RecommenderWeights>, message: string) {
    if (await run(() => api.settings.update(next), message)) setDraft({});
  }

  return (
    <>
      <PageHeader title={t('Recomendador')} subtitle={t('Cuánto pesa cada cosa')} back="/ajustes" />
      <p>
        {t('No hay inteligencia artificial: cada juego suma puntos y salen primero los que más tienen. Subid un número para que esa razón mande más; con 0 no cuenta.')}
      </p>
      <div className="settings-columns">
        {GROUPS.map(([title, rows]) => (
          <Card key={title} className="stack">
            <h2>{title}</h2>
            {rows.map(({ key, label, help, step = 0.5, min = 0, max = 10, days }) => (
              <div key={key} className="settings-weight">
                <Stepper
                  label={label}
                  value={values[key]}
                  step={step}
                  min={min}
                  max={Math.max(max, values[key])}
                  format={(v) => (days ? t('{n} d', { n: v.toLocaleString(locale) }) : v.toLocaleString(locale))}
                  onChange={(v) => setDraft((d) => ({ ...d, [key]: v }))}
                />
                <p className="muted">{help}</p>
              </div>
            ))}
          </Card>
        ))}
      </div>
      <Button variant="line" disabled={busy} onClick={() => void save(DEFAULT_WEIGHTS, t('Valores de fábrica'))}>
        {t('Volver a los valores de fábrica')}
      </Button>
      {changed && (
        <div className="settings-savebar">
          <Button variant="line" onClick={() => setDraft({})}>{t('Descartar')}</Button>
          <Button disabled={busy} onClick={() => void save(draft, t('Guardado'))}>{t('Guardar cambios')}</Button>
        </div>
      )}
    </>
  );
}
