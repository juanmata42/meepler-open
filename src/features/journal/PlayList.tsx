// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Play } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { AvatarStack, GameBox } from '../../ui';
import { shortDate } from '../library/format';
import { t } from '../../i18n';

export function PlayList({ plays, hideGame, onEdit }: { plays: Play[]; hideGame?: boolean; onEdit: (play: Play) => void }) {
  const { data, gameById } = useStore();
  return (
    <ul className="journal-list">
      {plays.map((play) => {
        const game = gameById.get(play.gameId);
        const winner = data.people.find((p) => p.id === play.winnerPersonId);
        const result = winner ? t('Ganó {name}', { name: winner.name }) : play.coopWon === null ? '' : play.coopWon ? t('Ganasteis') : t('Ganó el juego');
        const minutes = (play.setupMin ?? 0) + (play.playMin ?? 0) + (play.teardownMin ?? 0);
        return (
          <li key={play.id}>
            <button type="button" className="journal-play" onClick={() => onEdit(play)}>
              {!hideGame && game && <GameBox game={game} width={44} height={44} plate={false} className="journal-thumb" />}
              <span className="journal-play-text">
                <strong>{hideGame ? shortDate(play.playedOn) : game?.name}</strong>
                <span className="muted">
                  {[!hideGame && shortDate(play.playedOn), result, minutes > 0 && t('{n} min', { n: minutes })].filter(Boolean).join(' · ')}
                </span>
                {play.notes && play.notes !== '[demo]' && <span className="muted">{play.notes}</span>}
              </span>
              <AvatarStack people={data.people.filter((p) => play.personIds.includes(p.id))} size={28} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
