// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Play } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { AvatarStack, GameBox } from '../../ui';
import { shortDate } from '../library/format';
import { locale, t } from '../../i18n';

export function PlayList({ plays, hideGame, onEdit }: { plays: Play[]; hideGame?: boolean; onEdit: (play: Play) => void }) {
  const { gameById, playerById } = useStore();
  return (
    <ul className="journal-list">
      {plays.map((play) => {
        const game = gameById.get(play.gameId);
        const winner = play.winnerPersonId ? playerById.get(play.winnerPersonId) : undefined;
        const players = play.personIds.flatMap((id) => playerById.get(id) ?? []);
        // De más a menos puntos: "Leo 52 · Eva 47".
        const scores = players
          .filter((p) => play.scores?.[p.id] !== undefined)
          .sort((a, b) => play.scores[b.id]! - play.scores[a.id]!)
          .map((p) => `${p.name} ${play.scores[p.id]!.toLocaleString(locale)}`)
          .join(' · ');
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
                {scores && <span className="muted">{scores}</span>}
                {play.notes && play.notes !== '[demo]' && <span className="muted">{play.notes}</span>}
              </span>
              <AvatarStack people={players} size={28} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
