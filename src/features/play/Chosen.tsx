// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// El juego elegido: a la vista, dónde está y apuntar la partida.
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Game } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Button, Chip, EmptyState, PageHeader } from '../../ui';
import { PlaySheet } from '../journal/PlaySheet';
import { complexityText, playersText } from './logic';
import { GameFace, PlayTimeBar, Ratings, WhereIsIt } from './parts';
import { t } from '../../i18n';

export function ChosenGame({ game, participantIds, sessionId, guests = 0 }: { game: Game; participantIds: string[]; sessionId?: string | null; guests?: number }) {
  const { data, limited } = useStore();
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);
  const people = data.people.filter((p) => participantIds.includes(p.id));
  const meta = [playersText(game), complexityText(game.complexity), game.cooperative ? t('Cooperativo') : null].filter(Boolean);
  return (
    <div className="play-chosen">
      <div className="card play-chosen-card">
        <GameFace game={game} className="play-face-sm" />
        <div className="row">{meta.map((m) => <Chip key={m}>{m}</Chip>)}</div>
        <PlayTimeBar game={game} compact />
        {!limited && people.length > 0 && <Ratings game={game} people={people} />}
      </div>
      <div className="card"><WhereIsIt game={game} /></div>
      {limited ? null : logged ? (
        <div className="play-logged">
          <strong>{t('Partida apuntada.')}</strong> <Link to="/partidas">{t('Ver partidas')}</Link>
        </div>
      ) : (
        <Button size="lg" block onClick={() => setLogging(true)}>{t('+ Apuntar partida')}</Button>
      )}
      {/* El mismo formulario que en Partidas, con el juego, quiénes jugáis y la sesión ya puestos. */}
      <PlaySheet
        target={logging ? { gameId: game.id, personIds: participantIds, sessionId, guests } : null}
        onClose={() => setLogging(false)}
        onSaved={() => setLogged(true)}
      />
    </div>
  );
}

export function ChosenPage() {
  const { gameId } = useParams();
  const [params] = useSearchParams();
  const { gameById, me } = useStore();
  const game = gameById.get(gameId ?? '');
  const participantIds = params.get('con')?.split(',').filter(Boolean) ?? [me.id];
  const guests = Math.max(0, Number(params.get('invitados')) || 0);
  return (
    <>
      <PageHeader title={t('¡A jugar!')} subtitle={t('Lo que habéis elegido')} back="/jugar" />
      {game ? (
        <ChosenGame game={game} participantIds={participantIds} sessionId={params.get('sesion')} guests={guests} />
      ) : (
        <EmptyState title={t('Ese juego ya no está')} text={t('Puede que lo hayáis borrado de la ludoteca.')} action={<Link to="/jugar" className="play-linkbtn btn btn-ink btn-md">{t('Volver a Jugar')}</Link>} />
      )}
    </>
  );
}
