// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Piezas visuales de "Jugar": barra de tiempos, dónde está el juego, notas y estado de conexión.
import type { Game, Person, Shelf } from '../../../shared/types';
import { useStore } from '../../lib/store';
import type { ReactNode } from 'react';
import { Avatar, CoverImage, cx, textOn } from '../../ui';
import { useOnline } from './hooks';
import { columnLetter, formatMinutes, gameMinutes, locate } from './logic';
import { playedKind } from '../../../shared/played';
import { ago } from '../library/format';
import { locale, t } from '../../i18n';

const PARTS = [
  ['setupMin', t('Montaje'), 'var(--die)'],
  ['playMin', t('Partida'), 'var(--felt)'],
  ['teardownMin', t('Recogida'), 'var(--lilac)'],
] as const;

/** Montaje, partida y recogida a escala, con una marca en el tiempo que tenéis. */
export function PlayTimeBar({ game, available, compact }: { game: Game; available?: number | null; compact?: boolean }) {
  const total = gameMinutes(game);
  if (total === null) {
    return (
      <div className="play-tb">
        <div className="play-tb-head"><span>{t('Tiempo en mesa')}</span><strong>{t('Sin registrar')}</strong></div>
      </div>
    );
  }
  const scale = Math.max(total, available ?? 0, 1);
  const spare = available != null ? available - total : null;
  return (
    <div className={cx('play-tb', compact && 'play-tb-compact')}>
      <div className="play-tb-head">
        <span>{t('Tiempo en mesa')}</span>
        <strong>{t('{total} min en total', { total })}</strong>
      </div>
      <div className="play-tb-track" role="img" aria-label={t('Montaje {setup}, partida {play}, recogida {teardown} minutos', { setup: game.setupMin ?? '?', play: game.playMin ?? '?', teardown: game.teardownMin ?? '?' })}>
        {PARTS.map(([key, , color]) => {
          const value = game[key] ?? 0;
          return value > 0 ? <i key={key} style={{ width: `${(value / scale) * 100}%`, background: color }} /> : null;
        })}
        {available != null && available > total && <b className="play-tb-limit" style={{ left: `calc(${(available / scale) * 100}% - 2px)` }} />}
      </div>
      <div className="play-tb-legend">
        {PARTS.map(([key, label, color]) => (
          <span key={key}><i style={{ background: color }} />{label} <strong>{game[key] === null ? '–' : `${game[key]}′`}</strong></span>
        ))}
      </div>
      {!compact && spare !== null && (
        <p className={cx('play-tb-spare', spare < 0 && 'over')}>
          {spare >= 0 ? (spare < 5 ? t('Justo para vuestro tiempo') : t('Os sobran {time}', { time: formatMinutes(spare) })) : t('Os pasáis {time}', { time: formatMinutes(-spare) })}
        </p>
      )}
    </div>
  );
}

/** Mini plano de la estantería con el hueco del juego marcado. */
function ShelfMap({ shelf, col, row }: { shelf: Shelf; col: number; row: number }) {
  const gap = 1.6;
  const wall = 3;
  const width = shelf.colWidthsCm.reduce((a, b) => a + b, 0) + gap * (shelf.cols - 1) + wall * 2;
  const height = shelf.rowHeightsCm.reduce((a, b) => a + b, 0) + gap * (shelf.rows - 1) + wall * 2;
  const xs = shelf.colWidthsCm.map((_, i) => wall + shelf.colWidthsCm.slice(0, i).reduce((a, b) => a + b, 0) + gap * i);
  const ys = shelf.rowHeightsCm.map((_, i) => wall + shelf.rowHeightsCm.slice(0, i).reduce((a, b) => a + b, 0) + gap * i);
  const scale = 92 / Math.max(width, height);
  return (
    <svg className="play-map" width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <pattern id="play-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="var(--sunken)" />
          <line x1="0" y1="0" x2="0" y2="4" stroke="var(--ink-soft)" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={width} height={height} rx="3" fill="var(--ink)" />
      {shelf.rowHeightsCm.map((h, r) =>
        shelf.colWidthsCm.map((w, c) => {
          const hit = c === col && r === row;
          const blocked = shelf.blocked.some((b) => b.col === c && b.row === r);
          return (
            <rect
              key={`${c}-${r}`}
              x={xs[c]}
              y={ys[r]}
              width={w}
              height={h}
              rx="1.5"
              fill={hit ? 'var(--tomato)' : blocked ? 'url(#play-hatch)' : 'var(--bg-soft)'}
              className={hit ? 'play-map-hit' : undefined}
            />
          );
        }),
      )}
    </svg>
  );
}

export function WhereIsIt({ game }: { game: Game }) {
  const { data } = useStore();
  const spot = locate(game, data.shelves);
  if (!spot) {
    return (
      <div className="play-where play-where-none">
        <div>
          <span className="play-kicker">{t('Dónde está')}</span>
          <h3>{t('Sin sitio en la estantería')}</h3>
          <p className="muted">{t('Todavía no lo habéis colocado en ninguna. Buscadlo por casa.')}</p>
        </div>
      </div>
    );
  }
  const p = game.placement!;
  return (
    <div className="play-where">
      <ShelfMap shelf={spot.shelf} col={p.col} row={p.row} />
      <div>
        <span className="play-kicker">{t('Dónde está')}</span>
        <h3>{spot.title}</h3>
        <p><strong>{t('Hueco {cell}', { cell: spot.cell })}</strong> · {spot.where}</p>
        <p className="muted">{spot.how}</p>
      </div>
      <span className="play-where-cell" aria-hidden="true">{columnLetter(p.col)}<b>{p.row + 1}</b></span>
    </div>
  );
}

export function Ratings({ game, people }: { game: Game; people: Person[] }) {
  return (
    <div className="play-ratings">
      {people.map((person) => {
        const r = game.ratings.find((x) => x.personId === person.id)?.rating;
        return (
          <div key={person.id} className="play-rating">
            <Avatar person={person} size={24} />
            <span>{person.name}</span>
            <span className="play-rating-bar"><i style={{ width: `${(r ?? 0) * 10}%`, background: person.color }} /></span>
            <strong>{r === undefined ? '–' : r.toLocaleString(locale)}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function OfflineBanner({ failing, text }: { failing?: boolean; text?: string }) {
  const online = useOnline();
  if (online && !failing) return null;
  return (
    <div className="play-offline" role="status">
      <span className="play-offline-dot" />
      {text ?? t('Sin conexión. Seguimos intentándolo.')}
    </div>
  );
}

/**
 * La "carátula" de las tarjetas: la imagen si la hay y carga; debajo, siempre, la caja de color con el
 * nombre (lo que se queda si la imagen falla). Con imagen, el nombre va en un cartel blanco.
 */
/** La última vez que salió a la mesa; aproximada si solo se sabe por la revisión del catálogo. */
export function lastTimeText(game: Game): string {
  const kind = playedKind(game);
  if (kind === 'logged') return t('Última vez: {date}', { date: ago(game.lastPlayedOn!) });
  if (kind === 'last_year') return t('Última vez: en el último año, más o menos');
  if (kind === 'long_ago') return t('Última vez: hace más de un año, más o menos');
  return t('Todavía sin estrenar');
}

export function GameFace({ game, className, children }: { game: Game; className?: string; children?: ReactNode }) {
  const color = game.colorPrimary ?? '#5b3bf0';
  return (
    <div className={cx('play-face', className)} style={{ background: color, color: textOn(color) }}>
      {game.colorSecondary && (
        <span className="play-face-dots" aria-hidden="true">
          <i style={{ background: game.colorSecondary }} />
          <i />
          <i style={{ background: game.colorSecondary }} />
        </span>
      )}
      <CoverImage url={game.imageUrl} eager />
      {children}
      <h2>{game.name}</h2>
    </div>
  );
}
