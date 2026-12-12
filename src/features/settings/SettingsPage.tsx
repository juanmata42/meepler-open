// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState } from 'react';
import { Link } from 'react-router';
import { About } from './About';
import { api, ApiException } from '../../lib/api';
import { playSound, setMuted, useMuted } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { ITEM_CREDITS } from '../../ui/itemIcons';
import { Avatar, Button, Card, Chip, PageHeader, useToast } from '../../ui';
import { localDay } from '../library/format';
import { isInstalled, useInstall } from './install';
import { People } from './People';
import { InvitePanel } from './Invite';
import { useStartTour } from '../tour/Tour';
import { lang, LANGS, nativeScript, setLang, setNativeScript, t, usesNativeScript, type Lang } from '../../i18n';

const MENU = [
  ['/ludoteca/revisar', t('Revisar catálogo'), t('¿Habéis jugado? Juego a juego, como el swipe')],
  ['/propuestas', t('Propuestas de ordenación'), t('Las que prepara Claude: valorarlas y reordenar')],
  ['/ajustes/estanterias', t('Estanterías'), t('Medidas, huecos y habitaciones')],
  ['/ajustes/etiquetas', t('Etiquetas'), t('Renombrar, borrar y crear')],
  ['/ajustes/recomendador', t('Cómo os recomienda juegos'), t('Cuánto pesa cada cosa')],
  ['/ajustes/importar', t('Importar juegos'), t('Muchos de golpe')],
] as const;

export function SettingsPage() {
  const { data, me, setMe } = useStore();
  const muted = useMuted();
  return (
    <>
      <PageHeader title={t('Ajustes')} />
      <div className="settings-columns">
        <Card className="stack">
          <h2>{t('Este dispositivo')}</h2>
          <span>{t('Soy')}</span>
          <div className="row" role="group" aria-label={t('Quién soy')}>
            {data.people.map((p) => (
              <Chip key={p.id} selected={p.id === me.id} onClick={() => setMe(p.id)}>
                <Avatar person={p} size={22} /> {p.name}
              </Chip>
            ))}
          </div>
          <div className="row settings-row">
            <span>{t('Sonidos')}</span>
            <Button
              variant={muted ? 'line' : 'felt'}
              size="sm"
              aria-pressed={!muted}
              onClick={() => {
                setMuted(!muted);
                playSound('yes');
              }}
            >
              {muted ? t('Silenciados') : t('Activados')}
            </Button>
          </div>
          <label className="field">
            {t('Idioma')}
            <select className="input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          {nativeScript !== null && (
            <div className="row settings-row">
              <span>{t('Escritura')}</span>
              <Button variant={usesNativeScript ? 'felt' : 'line'} size="sm" aria-pressed={usesNativeScript} onClick={() => setNativeScript(!usesNativeScript)}>
                {usesNativeScript ? t('Alfabeto propio') : t('Alfabeto latino')}
              </Button>
            </div>
          )}
          <p className="muted">{t('Las traducciones no están revisadas. Si ves un fallo, abre un pull request.')}</p>
        </Card>

        <Card className="stack" data-tour="settings-invite">
          <h2>{t('Invitar')}</h2>
          <InvitePanel />
        </Card>

        <People />

        <Card className="settings-menu">
          {MENU.map(([to, title, help]) => (
            <Link key={to} to={to}>
              <strong>{title}</strong>
              <span className="muted">{help}</span>
            </Link>
          ))}
        </Card>

        <Export />
        <Tour />
        <Install />
      </div>
      <About />
    </>
  );
}

function Export() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const data = await api.export();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `meepler-export-${localDay()}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast(t('Fichero descargado'));
    } catch (e) {
      toast(e instanceof ApiException ? e.message : t('No se pudo exportar'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="stack">
      <h2>{t('Revisión con Claude')}</h2>
      <p className="muted">{t('Descarga todos vuestros datos en un fichero. Adjuntadlo en una conversación con Claude y pedidle sugerencias.')}</p>
      <Button variant="grape" disabled={busy} onClick={() => void download()}>{t('Exportar todo (JSON)')}</Button>
    </Card>
  );
}

function Tour() {
  const start = useStartTour();
  return (
    <Card className="stack" data-tour="settings-tour">
      <h2>{t('Visita guiada')}</h2>
      <p className="muted">{t('Un repaso rápido de dónde está cada cosa. No cambia nada.')}</p>
      <Button variant="line" onClick={start}>{t('Ver la visita guiada')}</Button>
    </Card>
  );
}

function Install() {
  const install = useInstall();
  return (
    <Card className="stack">
      <h2>{t('Instalar la app')}</h2>
      {isInstalled() ? (
        <p>{t('Ya la tenéis instalada en este dispositivo.')}</p>
      ) : (
        <>
          {install && <Button onClick={install}>{t('Instalar Meepler')}</Button>}
          <ul className="settings-steps">
            <li><strong>{t('iPhone o iPad:')}</strong> {t('abridla en Safari, tocad Compartir y «Añadir a pantalla de inicio».')}</li>
            <li><strong>Android:</strong> {t('en Chrome, menú ⋮ y «Instalar aplicación» o «Añadir a pantalla de inicio».')}</li>
            <li><strong>{t('Ordenador:')}</strong> {t('en Chrome o Edge, el icono de instalar de la barra de direcciones.')}</li>
          </ul>
        </>
      )}
      <p className="muted">
        {ITEM_CREDITS.text} <a href={ITEM_CREDITS.sourceUrl} target="_blank" rel="noreferrer">{ITEM_CREDITS.source}</a>{' · '}
        <a href={ITEM_CREDITS.licenseUrl} target="_blank" rel="noreferrer">{ITEM_CREDITS.license}</a>
      </p>
    </Card>
  );
}
