// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useCallback, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Play } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Avatar, Button, Card, EmptyState, GameBox, PageHeader, Spinner } from '../../ui';
import { Choice } from '../library/common';
import { lastPlayedText, shortDate } from '../library/format';
import { FirstPlayer } from './FirstPlayer';
import { PlayList } from './PlayList';
import { PlaySheet, type PlayTarget } from './PlaySheet';
import { companions, DUSTY_DAYS, dustyGames, playStats, suggestions } from './stats';
import { usePlays } from './usePlays';
import { t, tn } from '../../i18n';

type Tab = 'history' | 'dust' | 'stats';

export function JournalPage() {
  const { plays, reload } = usePlays();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('history');
  const [target, setTarget] = useState<PlayTarget | null>(null);
  const [limit, setLimit] = useState(20);
  const [choosing, setChoosing] = useState(false);
  const stopChoosing = useCallback(() => setChoosing(false), []);
  // /partidas?apuntar=<gameId> abre directamente la hoja con ese juego.
  const asked = params.get('apuntar');
  const open: PlayTarget | null = target ?? (asked !== null ? { gameId: asked || undefined } : null);

  return (
    <>
      <PageHeader title={t('Partidas')} subtitle={plays ? tn(plays.length, '{n} apuntada', '{n} apuntadas') : undefined} />
      <div className="journal-actions">
        <Button size="lg" className="journal-log" onClick={() => setTarget({})}>{t('+ Apuntar partida')}</Button>
        <Button size="lg" variant="die" className="journal-log" onClick={() => setChoosing(true)} data-tour="journal-first">{t('Seleccionar jugador inicial')}</Button>
      </div>
      {choosing && <FirstPlayer onClose={stopChoosing} />}
      <div data-tour="journal-views">
        <Choice
          label={t('Vista')}
          value={tab}
          onChange={setTab}
          options={[['history', t('Historial')], ['dust', t('Cogiendo polvo')], ['stats', t('Estadísticas')]]}
        />
      </div>

      {tab === 'dust' ? (
        <Dust onPlay={(gameId) => setTarget({ gameId })} />
      ) : !plays ? (
        <Spinner />
      ) : plays.length === 0 ? (
        <EmptyState title={t('Sin partidas todavía')} text={t('Apuntad la primera cuando recojáis la mesa.')} />
      ) : tab === 'history' ? (
        <>
          <PlayList plays={plays.slice(0, limit)} onEdit={(play) => setTarget({ play })} />
          {plays.length > limit && <Button variant="line" onClick={() => setLimit(limit + 30)}>{t('Ver más antiguas')}</Button>}
        </>
      ) : (
        <Stats plays={plays} />
      )}

      <PlaySheet
        target={open}
        onClose={() => {
          setTarget(null);
          if (asked !== null) setParams({}, { replace: true });
        }}
        onSaved={reload}
      />
    </>
  );
}

function Dust({ onPlay }: { onPlay: (gameId: string) => void }) {
  const { data } = useStore();
  const [index, setIndex] = useState(0);
  const dusty = dustyGames(data.games);
  const ideas = suggestions(dusty, Math.min(data.people.length, 2));
  const idea = ideas[index % ideas.length];

  if (!dusty.length) return <EmptyState title={t('Ni una mota de polvo')} text={t('Todo ha salido a la mesa en los últimos {n} días.', { n: DUSTY_DAYS })} />;
  return (
    <div className="journal-columns">
      {idea && (
        <Card className="journal-idea">
          <h2>{t('¿Y si sacáis {name}?', { name: idea.name })}</h2>
          <GameBox game={idea} width={140} height={140} />
          <p className="muted">{lastPlayedText(idea)}</p>
          <div className="row">
            <Button size="sm" onClick={() => onPlay(idea.id)}>{t('Lo hemos jugado')}</Button>
            {ideas.length > 1 && <Button size="sm" variant="die" onClick={() => setIndex(index + 1)}>{t('Otra idea')}</Button>}
          </div>
        </Card>
      )}
      <ul className="journal-list">
        {dusty.map((game) => (
          <li key={game.id}>
            <Link to={`/ludoteca/${game.id}`} className="journal-play">
              <GameBox game={game} width={44} height={44} plate={false} className="journal-thumb" />
              <span className="journal-play-text">
                <strong>{game.name}</strong>
                <span className="muted">{game.lastPlayedOn ? t('Última vez: {date}', { date: shortDate(game.lastPlayedOn) }) : lastPlayedText(game)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bar({ label, value, max, color = 'var(--grape)' }: { label: ReactNode; value: number; max: number; color?: string }) {
  return (
    <div className="journal-bar">
      <span className="journal-bar-label">{label}</span>
      <span className="journal-track">
        <i style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
      </span>
      <strong>{value}</strong>
    </div>
  );
}

function Stats({ plays }: { plays: Play[] }) {
  const { data, gameById, playerById, me } = useStore();
  const stats = playStats(plays, gameById, data.people, data.guests ?? []);
  const together = companions(plays, gameById, me.id, playerById);
  const maxWins = Math.max(...stats.wins.map((w) => w.count));
  const maxMonth = Math.max(...stats.months.map((m) => m.count));

  return (
    <div className="journal-columns">
      <div className="journal-tiles">
        {([
          [stats.total, t('partidas')],
          [stats.recent, t('en los últimos 30 días')],
          [stats.hours, t('horas en la mesa')],
          [stats.distinct, t('juegos distintos')],
        ] as const).map(([value, label]) => (
          <div key={label} className="journal-tile">
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <Card className="stack">
        <h2>{t('Victorias')}</h2>
        {stats.wins.map(({ person, count }) => (
          <Bar key={person.id} label={<><Avatar person={person} size={24} /> {person.name}</>} value={count} max={maxWins} color={person.color} />
        ))}
        {stats.coopTotal > 0 && (
          <p className="muted">{t('En cooperativo habéis ganado {won} de {total}.', { won: stats.coopWon, total: stats.coopTotal })}</p>
        )}
      </Card>
      {together.length > 0 && (
        <Card className="stack">
          <h2>{t('Con quién juegas')}</h2>
          <p className="muted">
            {tn(together.length, '{name} ha jugado con {n} persona distinta.', '{name} ha jugado con {n} personas distintas.', { name: me.name })}
          </p>
          {together.map(({ person, plays: count }) => (
            <Bar key={person.id} label={<><Avatar person={person} size={24} /> {person.name}</>} value={count} max={together[0]!.plays} color={person.color} />
          ))}
        </Card>
      )}
      <Card className="stack">
        <h2>{t('Los más jugados')}</h2>
        {stats.top.map(({ game, count }) => (
          <Bar key={game.id} label={<Link to={`/ludoteca/${game.id}`}>{game.name}</Link>} value={count} max={stats.top[0]!.count} />
        ))}
      </Card>
      <Card className="stack">
        <h2>{t('Partidas por mes')}</h2>
        {stats.months.map((month) => <Bar key={month.key} label={month.label} value={month.count} max={maxMonth} />)}
      </Card>
    </div>
  );
}
