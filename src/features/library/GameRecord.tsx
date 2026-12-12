// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Cómo os va" en un juego: victorias y puntos de cada uno a lo largo del tiempo.
// Solo aparece con datos suficientes (ver gameRecord).
import type { Person, Play } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Avatar } from '../../ui';
import { gameRecord, type PlayerRecord } from '../journal/stats';
import { shortDate } from './format';
import { locale, t, tn } from '../../i18n';

const number = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });

/** Fila de puntos: relleno, ganó; hueco, no. De la más antigua a la más reciente. */
function Streak({ results, color }: { results: boolean[]; color: string }) {
  return (
    <span className="library-streak" aria-label={t('Últimas: {won} ganadas de {total}', { won: results.filter(Boolean).length, total: results.length })}>
      {results.map((won, i) => <i key={i} style={won ? { background: color, borderColor: color } : undefined} />)}
    </span>
  );
}

/** Puntos de cada uno partida a partida (una línea por persona, mismo eje). */
function ScoreChart({ players, people }: { players: PlayerRecord[]; people: Map<string, Person> }) {
  const lines = players.filter((p) => p.scores.length >= 2);
  const days = [...new Set(lines.flatMap((p) => p.scores.map((s) => s.playedOn)))].sort();
  if (!lines.length || days.length < 2) return null;
  const all = lines.flatMap((p) => p.scores.map((s) => s.score));
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const W = 300;
  const H = 120;
  const pad = 8;
  const x = (day: string) => pad + (days.indexOf(day) / (days.length - 1)) * (W - pad * 2);
  const y = (score: number) => H - pad - (high === low ? 0.5 : (score - low) / (high - low)) * (H - pad * 2);
  return (
    <figure className="library-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Puntos por partida')}>
        <line x1={pad} x2={W - pad} y1={y(low)} y2={y(low)} className="library-chart-axis" />
        {lines.map((p) => {
          const color = people.get(p.personId)?.color ?? 'var(--ink)';
          return (
            <g key={p.personId}>
              <polyline fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" points={p.scores.map((s) => `${x(s.playedOn)},${y(s.score)}`).join(' ')} />
              {p.scores.map((s, i) => (
                <circle key={i} cx={x(s.playedOn)} cy={y(s.score)} r={4} fill={color} stroke="var(--surface)" strokeWidth={2}>
                  <title>{`${people.get(p.personId)?.name ?? ''} · ${shortDate(s.playedOn)}: ${number(s.score)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="library-chart-legend">
        {lines.map((p) => (
          <span key={p.personId}><i style={{ background: people.get(p.personId)?.color }} />{people.get(p.personId)?.name}</span>
        ))}
      </div>
      <figcaption className="muted">
        {t('De {from} a {to}. Entre {low} y {high} puntos.', { from: shortDate(days[0]!), to: shortDate(days.at(-1)!), low: number(low), high: number(high) })}
      </figcaption>
    </figure>
  );
}

export function GameRecord({ plays }: { plays: Play[] }) {
  const { playerById } = useStore();
  const record = gameRecord(plays);
  if (!record) return null;
  return (
    <div className="stack">
      {record.coop && (
        <div className="row">
          <span>{t('Habéis ganado {won} de {total}.', { won: record.coop.won, total: record.coop.total })}</span>
          <Streak results={record.coop.recent} color="var(--felt)" />
        </div>
      )}
      {record.players.map((r) => {
        const person = playerById.get(r.personId);
        if (!person) return null;
        return (
          <div key={r.personId} className="library-record">
            <Avatar person={person} size={28} />
            <span className="library-record-text">
              <strong>{person.name}</strong>
              <span className="muted">
                {[
                  tn(r.plays, '{n} partida', '{n} partidas'),
                  !record.coop && tn(r.wins, '{n} victoria', '{n} victorias'),
                  r.average !== null && t('media {n}', { n: number(r.average) }),
                  r.best !== null && t('récord {n}', { n: number(r.best) }),
                ].filter(Boolean).join(' · ')}
              </span>
            </span>
            {r.recent.length > 0 && <Streak results={r.recent} color={person.color} />}
          </div>
        );
      })}
      {record.scoredPlays >= 3 && <ScoreChart players={record.players} people={playerById} />}
    </div>
  );
}
