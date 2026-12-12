// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Decidid juntos": las pocas preguntas antes de deslizar.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Session, SessionFilters } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { AvatarStack, Button, cx, EmptyState, PageHeader, useToast } from '../../ui';
import { useNow, useOnline, usePolling } from './hooks';
import { activeGames, countMatching, loadAnswers, namesList, relaxations, saveAnswers, toFilters, type Answers } from './logic';
import { OfflineBanner } from './parts';
import { MoreQuestion, PeopleQuestion, Question, TagQuestion, TimeQuestion, useTagsByUse } from './Questions';
import { setDeviceMode, type DeviceMode } from './SessionPage';
import { t, tn } from '../../i18n';
import { emph } from '../../ui/emph';

const DEVICE_KEY = 'meepler.play.device';

export function TogetherPage() {
  const { data, me } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow();
  const online = useOnline();
  const games = useMemo(() => activeGames(data.games), [data.games]);
  const [answers, setAnswers] = useState<Answers>(() => loadAnswers('together', me, data.people, data.tags));
  const [device, setDevice] = useState<DeviceMode>(() => (localStorage.getItem(DEVICE_KEY) === 'shared' ? 'shared' : 'own'));
  const [open, setOpen] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [empty, setEmpty] = useState<SessionFilters | null>(null);
  const moods = useTagsByUse('mood');
  const themes = useTagsByUse('theme');
  usePolling(async () => setOpen((await api.sessions.open()).session), 5000);

  const filters = toFilters(answers, now);
  const count = countMatching(games, filters);
  const people = data.people.filter((p) => answers.participantIds.includes(p.id));

  const start = async (override?: SessionFilters) => {
    saveAnswers('together', me.id, answers);
    localStorage.setItem(DEVICE_KEY, device);
    playSound('take');
    setBusy(true);
    try {
      const session = await api.sessions.create({ participantIds: answers.participantIds, filters: override ?? toFilters(answers) });
      setDeviceMode(session.id, device);
      navigate(`/jugar/juntos/${session.id}`);
    } catch (e) {
      if (e instanceof ApiException && e.status === 422) setEmpty(override ?? toFilters(answers));
      else toast(e instanceof ApiException && e.status === 0 ? t('Sin conexión: para decidir juntos hace falta red. «Por lo que me apetece» funciona sin ella.') : t('No se ha podido empezar'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!games.length) {
    return (
      <>
        <PageHeader title={t('Decidid juntos')} back="/jugar" />
        <EmptyState title={t('Aún no hay juegos')} text={t('Para deslizar hace falta un mazo: añadid vuestros juegos a la ludoteca.')} action={<Link to="/ludoteca" className="play-linkbtn btn btn-ink btn-md">{t('Ir a la ludoteca')}</Link>} />
      </>
    );
  }

  const options = empty ? relaxations(games, empty) : [];
  return (
    <>
      <PageHeader title={t('Decidid juntos')} subtitle={t('Cuatro toques y a deslizar')} back="/jugar" />
      <OfflineBanner text={t('Sin conexión: para decidir juntos hace falta red.')} />
      {open && (
        <div className="play-open-warn">
          <span>{emph(t('*Ya hay una sesión abierta* ({names}). Si empezáis otra, esa se cancela.', { names: namesList(data.people.filter((p) => open.participantIds.includes(p.id)).map((p) => p.name)) }))}</span>
          <Link to={`/jugar/juntos/${open.id}`} className="play-linkbtn btn btn-sm btn-line">{t('Ir a ella')}</Link>
        </div>
      )}
      <div className="play-questions">
        <PeopleQuestion answers={answers} onChange={setAnswers} guestsLabel={t('Invitados (no votan)')} lockMe={device === 'own'} />
        <Question title={t('¿Cómo votáis?')} badge={t('Imprescindible')}>
          <div className="play-devices">
            <button type="button" className={cx('play-device', device === 'own' && 'on')} aria-pressed={device === 'own'} onClick={() => setDevice('own')}>
              <strong>{t('Cada uno en su móvil')}</strong>
              <span>{t('Los demás se unen desde Jugar en el suyo')}</span>
            </button>
            <button type="button" className={cx('play-device', device === 'shared' && 'on')} aria-pressed={device === 'shared'} onClick={() => setDevice('shared')}>
              <strong>{t('Pasando este móvil')}</strong>
              <span>{t('Por turnos de 5 tarjetas, sin mirar')}</span>
            </button>
          </div>
        </Question>
        <TimeQuestion value={answers.time} onChange={(time) => setAnswers({ ...answers, time })} now={now} />
        <TagQuestion title={t('¿Qué os pide el cuerpo?')} badge={t('Ánimo')} tone="mood" tags={moods} selected={answers.moodIds} onChange={(moodIds) => setAnswers({ ...answers, moodIds })} />
        <TagQuestion title={t('¿Alguna temática?')} badge={t('Opcional')} tone="optional" tags={themes} selected={answers.themeIds} onChange={(themeIds) => setAnswers({ ...answers, themeIds })} />
        <MoreQuestion answers={answers} onChange={setAnswers} />
      </div>
      {empty && (
        <div className="card play-empty-filters">
          <h3>{t('Ningún juego encaja')}</h3>
          {options.length ? (
            <>
              <p className="muted">{t('Aflojando un poco sí salen:')}</p>
              <div className="row">
                {options.map((o) => (
                  <Button key={o.label} variant="die" size="sm" onClick={() => void start(o.filters)}>
                    {o.label}: {o.count}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">{t('Ni aflojando los filtros sale nada: cambiad las respuestas.')}</p>
          )}
        </div>
      )}
      <div className="play-cta">
        <p>
          <AvatarStack people={people} size={22} />{' '}
          {count === 0 ? t('Ningún juego encaja todavía') : tn(count, '{n} juego de vuestra ludoteca encaja', '{n} juegos de vuestra ludoteca encajan')}
        </p>
        <Button size="lg" block disabled={busy || !online} onClick={() => void start()}>
          {busy ? t('Barajando…') : t('Empezar a deslizar →')}
        </Button>
      </div>
    </>
  );
}
