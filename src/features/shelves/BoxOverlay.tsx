// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// La caja fuera del hueco: sale, crece, se gira y enseña la portada; al devolverla, lo contrario.
import { locale, t } from '../../i18n';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { gameDims } from '../../../shared/arrange';
import { playedKind } from '../../../shared/played';
import type { Game } from '../../../shared/types';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, Button, CoverImage, cx, textOn, TimeBar } from '../../ui';
import { PlaySheet } from '../journal/PlaySheet';
import { daysSince, placeName, whereInCell, type CellView } from './model';
import { MovePanel } from './MovePanel';

export interface Pulled {
  gameId: string;
  /** Dónde estaba la caja en pantalla. */
  from: { x: number; y: number; width: number; height: number };
}

interface Props {
  pulled: Pulled;
  cell: CellView | undefined;
  /** Tras la animación de vuelta (o al moverla de sitio). */
  onClosed: (landedGameId: string | null) => void;
}

const DESKTOP = 900;
const PANEL_W = 430;

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

export function BoxOverlay({ pulled, cell, onClosed }: Props) {
  const { gameById } = useStore();
  const game = gameById.get(pulled.gameId);
  const reduce = useReducedMotion();
  const viewport = useViewport();
  const [phase, setPhase] = useState<'out' | 'back' | 'gone'>('out');
  const [moving, setMoving] = useState(false);
  const [logging, setLogging] = useState(false);

  const desktop = viewport.w >= DESKTOP;
  const target = useMemo(() => {
    const dims = game ? gameDims(game) : null;
    // Portada de la caja (o frente del objeto): ancho x alto.
    const ratio = dims ? dims.w / dims.h : 1;
    const areaW = desktop ? viewport.w - PANEL_W : viewport.w;
    const areaH = desktop ? viewport.h : viewport.h * 0.36;
    const side = Math.max(120, Math.min(desktop ? 300 : 210, areaW * 0.6, areaH - 40));
    const width = ratio >= 1 ? side : side * ratio;
    const height = ratio >= 1 ? side / ratio : side;
    return { x: (areaW - width) / 2, y: Math.max(16, (areaH - height) / 2), width, height };
  }, [game, desktop, viewport]);

  const back = () => {
    if (phase !== 'out') return;
    playSound('return');
    setMoving(false);
    setPhase('back');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !logging && back();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!game) return null;
  const color = game.colorPrimary ?? '#5b3bf0';
  const ink = textOn(color);
  const out = phase === 'out';
  const from = pulled.from;

  // Ida: crece, se gira de canto (lomo → portada) y queda algo ladeada. Vuelta: al revés.
  const flyAnimate = reduce
    ? out
      ? { left: target.x, top: target.y, width: target.width, height: target.height, opacity: 1 }
      : { left: from.x, top: from.y, width: from.width, height: from.height, opacity: 0 }
    : out
      ? {
          left: [from.x, from.x, target.x, target.x], top: [from.y, from.y - 8, target.y, target.y],
          width: [from.width, from.width, target.width, target.width], height: [from.height, from.height, target.height, target.height],
          scale: [1, 1.14, 1, 1], rotateY: [0, 0, 90, 0], rotate: [0, 0, -3, -5],
        }
      : {
          left: [target.x, target.x, from.x], top: [target.y, target.y, from.y],
          width: [target.width, target.width, from.width], height: [target.height, target.height, from.height],
          scale: [1, 1, 1], rotateY: [0, -90, 0], rotate: [-5, -2, 0],
        };
  const flyTransition = reduce
    ? { duration: 0.15 }
    : out
      ? { duration: 0.62, times: [0, 0.24, 0.55, 1], ease: 'easeOut' as const }
      : { duration: 0.52, times: [0, 0.45, 1], ease: 'easeInOut' as const };
  // La cara cambia justo cuando la caja está de canto.
  const coverOpacity = reduce ? (out ? 1 : 0) : out ? [0, 0, 1, 1] : [1, 0, 0];
  const faceTransition = reduce ? { duration: 0 } : out ? { duration: 0.62, times: [0, 0.549, 0.55, 1] } : { duration: 0.52, times: [0, 0.449, 0.45] };

  return createPortal(
    <div className="shelves-overlay">
      <motion.button
        type="button"
        className="shelves-scrim"
        aria-label={t('Devolver la caja a su hueco')}
        onClick={back}
        initial={{ opacity: 0 }}
        animate={{ opacity: out ? 1 : 0 }}
        transition={{ duration: out ? 0.3 : 0.45 }}
      />
      <motion.div
        className="shelves-fly"
        style={{ transformPerspective: 700, backgroundColor: color, color: ink, left: from.x, top: from.y, width: from.width, height: from.height }}
        initial={false}
        animate={{ ...flyAnimate, borderRadius: out ? 12 : 3, boxShadow: out ? '8px 8px 0 #1b1530' : '0px 0px 0 #1b1530' }}
        transition={flyTransition}
        onAnimationComplete={() => {
          if (phase === 'back') {
            setPhase('gone');
            onClosed(game.id);
          }
        }}
        aria-hidden="true"
      >
        <motion.div
          className={cx('shelves-fly-face', 'shelves-fly-spine', from.width > from.height && 'is-flat')}
          initial={false}
          animate={{ opacity: (Array.isArray(coverOpacity) ? coverOpacity.map((o) => 1 - o) : 1 - coverOpacity) }}
          transition={faceTransition}
        >
          <span>{game.name}</span>
        </motion.div>
        <motion.div className="shelves-fly-face shelves-fly-cover" initial={false} animate={{ opacity: coverOpacity }} transition={faceTransition}>
          {/* Carátula encima de la caja de color; si no carga, se queda la caja con el nombre. */}
          <CoverImage url={game.imageUrl} eager />
          <div className="shelves-fly-top">
            <span className="shelves-fly-players" style={{ borderColor: ink }}>{players(game)}</span>
            <svg width="40" height="40" viewBox="0 0 44 44" aria-hidden="true">
              <rect x="1" y="1" width="18" height="18" rx="5" fill="#ffc93c" stroke="#1b1530" strokeWidth="2" />
              <rect x="25" y="1" width="18" height="18" rx="9" fill={game.colorSecondary ?? '#f4f3f1'} stroke="#1b1530" strokeWidth="2" />
              <rect x="1" y="25" width="18" height="18" rx="9" fill="#2bd4a4" stroke="#1b1530" strokeWidth="2" />
              <rect x="25" y="25" width="18" height="18" rx="5" fill="#ff5a3c" stroke="#1b1530" strokeWidth="2" />
            </svg>
          </div>
          <strong style={{ fontSize: Math.max(18, Math.min(36, target.width / 6.2)) }}>{game.name}</strong>
        </motion.div>
      </motion.div>

      <motion.aside
        className="shelves-panel"
        role="dialog"
        aria-modal="true"
        aria-label={game.name}
        initial={desktop ? { x: '105%' } : { y: '105%' }}
        animate={out ? (desktop ? { x: 0 } : { y: 0 }) : desktop ? { x: '105%' } : { y: '105%' }}
        transition={reduce ? { duration: 0.01 } : out ? { type: 'spring', bounce: 0.25, duration: 0.5, delay: 0.2 } : { duration: 0.32, ease: 'easeIn' }}
      >
        <div className="shelves-panel-grip" />
        {moving ? (
          <MovePanel
            game={game}
            onCancel={() => setMoving(false)}
            onMoved={() => {
              setPhase('gone');
              onClosed(game.id);
            }}
          />
        ) : (
          <Ficha game={game} cell={cell} onBack={back} onMove={() => setMoving(true)} onLog={() => setLogging(true)} />
        )}
      </motion.aside>
      <PlaySheet target={logging ? { gameId: game.id } : null} onClose={() => setLogging(false)} />
    </div>,
    document.body,
  );
}

const players = (g: Game) =>
  g.minPlayers && g.maxPlayers
    ? g.minPlayers === g.maxPlayers
      ? t('{n} jug.', { n: g.minPlayers })
      : t('{min}–{max} jug.', { min: g.minPlayers, max: g.maxPlayers })
    : g.maxPlayers
      ? t('Hasta {n} jug.', { n: g.maxPlayers })
      : t('Jugadores ?');

function Ficha({ game, cell, onBack, onMove, onLog }: { game: Game; cell: CellView | undefined; onBack: () => void; onMove: () => void; onLog: () => void }) {
  const { data, me, limited } = useStore();
  const tags = data.tags.filter((tag) => game.tagIds.includes(tag.id) && (tag.personId === null || tag.personId === me.id));
  const order = { genre: 0, theme: 1, mood: 2, mechanic: 3, custom: 4 };
  tags.sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name, locale));
  // Una partida apuntada manda; si no, lo respondido al revisar el catálogo.
  const kind = playedKind(game);
  const days = daysSince(game.lastPlayedOn);
  const ratings = data.people.map((p) => ({ person: p, rating: game.ratings.find((r) => r.personId === p.id)?.rating ?? null }));
  const rated = ratings.filter((r) => r.rating !== null);
  const best = rated.length >= 2 ? [...rated].sort((a, b) => b.rating! - a.rating!) : [];
  const lead = best.length >= 2 && best[0]!.rating! > best[1]!.rating! ? t('Gana {name} · +{diff}', { name: best[0]!.person.name, diff: fmt(best[0]!.rating! - best[1]!.rating!) }) : best.length >= 2 ? t('Empate') : '';

  return (
    <div className="shelves-ficha">
      <h2 className="shelves-ficha-name">{game.name}</h2>
      {cell && (
        <div className="shelves-ficha-where">
          <span className="shelves-place">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--die)" strokeWidth="2.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M12 4v16M4 12h16" /></svg>
            {placeName(cell.shelf, cell.col, cell.row)}
          </span>
          <span className="muted">{whereInCell(cell, game.id)}</span>
        </div>
      )}
      <TimeBar times={game} />
      <div className="shelves-tags">
        {tags.map((tag) => (
          <span key={tag.id} className={`shelves-tag shelves-tag-${tag.kind}${tag.personId ? ' is-personal' : ''}`}>{tag.name}</span>
        ))}
        <span className="shelves-tag">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.6" /><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6" /><path d="M15.5 14.2c3 0 5.5 2 5.5 5.3" /></svg>
          {players(game)}
        </span>
      </div>
      {!limited && <div className="shelves-notes">
        <div className="shelves-notes-head"><span>{t('Notas')}</span><span>{lead}</span></div>
        {ratings.map(({ person, rating }) => (
          <div key={person.id} className="shelves-note">
            <Avatar person={person} size={24} />
            <span className="shelves-note-name">{person.name}</span>
            <span className="shelves-note-bar"><i style={{ width: `${(rating ?? 0) * 10}%`, background: person.color }} /></span>
            <strong>{rating === null ? '–' : fmt(rating)}</strong>
          </div>
        ))}
      </div>}
      {!limited && <div className={`shelves-days${kind === 'never' ? ' is-new' : ''}`}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
        {kind === 'never' ? t('Aún sin estrenar')
          : kind === 'last_year' ? t('Jugado este último año')
          : kind === 'long_ago' ? t('No jugáis desde hace más de un año')
          : days === 0 ? t('Jugado hoy') : days === 1 ? t('Jugado ayer') : t('No jugáis desde hace {days} días', { days: String(days) })}
      </div>}
      <div className="shelves-ficha-links">
        <Link to={`/ludoteca/${encodeURIComponent(game.id)}`} className="shelves-link">{t('Ver ficha completa')}</Link>
        {!limited && <button type="button" className="shelves-link" onClick={onMove}>{t('Mover a otro hueco')}</button>}
      </div>
      <div className="shelves-ficha-actions">
        <Button variant="line" onClick={onBack} className="shelves-back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V6" /><path d="M6 12l6 7 6-7" /></svg>
          {t('Devolver a su hueco')}
        </Button>
        {!limited && <Button onClick={onLog}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {t('Apuntar partida')}
        </Button>}
      </div>
    </div>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
