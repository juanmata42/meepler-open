// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Revisar catálogo: los juegos base de uno en uno, como el swipe. "¿Habéis jugado?"
// Derecha: sí, este último año. Arriba: sí, hace más de un año. Izquierda: nunca.
// Se guarda al momento (sin esperar al servidor) y se retoma donde se dejó.
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { PLAYED_OPTIONS } from '../../../shared/played';
import type { Game, PlayedStatus } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Button, Card, CoverImage, cx, PageHeader, textOn, useToast } from '../../ui';
import { playersText, totalMinutes } from './format';
import { reviewable, reviewQueue } from './review';
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';

type Dir = 'left' | 'up' | 'right';
const STATUS: Record<Dir, PlayedStatus> = { right: 'last_year', up: 'long_ago', left: 'never' };
const LABEL = Object.fromEntries(PLAYED_OPTIONS) as Record<PlayedStatus, string>;

/** Lo que se puede deshacer, del último al primero. */
type Step =
  | { kind: 'status'; gameId: string; before: PlayedStatus | null }
  | { kind: 'rating'; gameId: string; before: number | null }
  | { kind: 'skip'; gameId: string; before: string[] };

// Sobreviven a salir y volver a la página (mientras no se recargue la app).
let history: Step[] = [];

const SKIPPED_KEY = 'meepler.review.skipped';
function loadSkipped(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function ReviewPage() {
  const { data, me, setData, refresh } = useStore();
  const toast = useToast();
  const [skipped, setSkippedState] = useState(loadSkipped);
  const [steps, setSteps] = useState(history.length);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const card = useRef<ReviewCardHandle>(null);

  const all = useMemo(() => data.games.filter(reviewable), [data.games]);
  const queue = useMemo(() => reviewQueue(data.games, skipped), [data.games, skipped]);
  const current = queue[0];
  const next = queue[1];
  const answered = all.length - queue.length;
  const skippedLeft = queue.filter((g) => skipped.includes(g.id)).length;

  const setSkipped = (ids: string[]) => {
    localStorage.setItem(SKIPPED_KEY, JSON.stringify(ids));
    setSkippedState(ids);
  };
  const push = (step: Step) => {
    history.push(step);
    setSteps(history.length);
  };
  /** Cambio inmediato en pantalla; al servidor, en orden. Si falla, se avisa y se recarga lo que haya. */
  const save = (gameId: string, change: Partial<Game>, send: () => Promise<unknown>) => {
    setData((d) => ({ ...d, games: d.games.map((g) => (g.id === gameId ? { ...g, ...change } : g)) }));
    chain.current = chain.current.then(send).catch((e: unknown) => {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo guardar'), 'error');
      void refresh();
    });
  };
  const setStatus = (game: Game, status: PlayedStatus | null) =>
    save(game.id, { playedStatus: status }, () => api.games.update(game.id, { playedStatus: status }));
  const setRating = (game: Game, rating: number | null) => {
    const ratings = game.ratings.filter((r) => r.personId !== me.id);
    save(game.id, { ratings: rating === null ? ratings : [...ratings, { personId: me.id, rating }] }, () =>
      api.games.setRating(game.id, me.id, rating),
    );
  };

  const answer = (game: Game, status: PlayedStatus) => {
    push({ kind: 'status', gameId: game.id, before: game.playedStatus ?? null });
    setStatus(game, status);
    if (skipped.includes(game.id)) setSkipped(skipped.filter((id) => id !== game.id));
  };
  const skip = (game: Game) => {
    push({ kind: 'skip', gameId: game.id, before: skipped });
    playSound('take');
    setSkipped([...skipped.filter((id) => id !== game.id), game.id]);
  };
  const rate = (game: Game, rating: number | null) => {
    push({ kind: 'rating', gameId: game.id, before: game.ratings.find((r) => r.personId === me.id)?.rating ?? null });
    setRating(game, rating);
  };
  const undo = () => {
    const step = history.pop();
    setSteps(history.length);
    if (!step) return;
    playSound('return');
    const game = data.games.find((g) => g.id === step.gameId);
    if (step.kind === 'skip') setSkipped(step.before);
    else if (!game) return;
    else if (step.kind === 'status') setStatus(game, step.before);
    else setRating(game, step.before);
  };

  // Teclado: flechas para contestar, abajo o S para saltar, Z o retroceso para deshacer.
  const keys = useRef({ current, skip, undo });
  keys.current = { current, skip, undo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const { current: game, skip: doSkip, undo: doUndo } = keys.current;
      const dir = ({ ArrowRight: 'right', ArrowUp: 'up', ArrowLeft: 'left' } as const)[e.key as 'ArrowRight'];
      if (dir && game) {
        e.preventDefault();
        card.current?.fling(dir);
      } else if ((e.key === 'ArrowDown' || e.key === 's') && game) {
        e.preventDefault();
        doSkip(game);
      } else if (e.key === 'z' || e.key === 'Backspace') {
        e.preventDefault();
        doUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = all.length ? answered / all.length : 1;
  const subtitle = all.length
    ? [t('{n} de {total} revisados', { n: answered, total: all.length }), skippedLeft > 0 && tn(skippedLeft, '{n} saltado', '{n} saltados')].filter(Boolean).join(' · ')
    : undefined;

  return (
    <div className="library-review">
      <PageHeader title={t('Revisar catálogo')} subtitle={subtitle} back="/ludoteca" />
      <div className="library-review-bar" role="progressbar" aria-label={t('Revisados')} aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={answered}>
        <i style={{ width: `${progress * 100}%` }} />
      </div>

      {!current ? (
        <Done games={all} onUndo={steps ? undo : undefined} />
      ) : (
        <>
          <p className="library-review-ask">
            {t('¿Habéis jugado a este?')}
            {skipped.includes(current.id) && <span className="muted"> · {t('lo saltasteis antes')}</span>}
          </p>
          <div className="library-review-deck">
            {next && <ReviewFace key={next.id} game={next} className="library-review-next" />}
            <ReviewCard key={current.id} ref={card} game={current} onAnswer={(dir) => answer(current, STATUS[dir])} />
          </div>

          <div className="library-review-answers">
            {(['left', 'up', 'right'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                className={`library-review-answer is-${dir}`}
                onClick={() => card.current?.fling(dir)}
              >
                <span aria-hidden="true">{dir === 'left' ? '←' : dir === 'up' ? '↑' : '→'}</span>
                {ts(LABEL[STATUS[dir]])}
              </button>
            ))}
          </div>

          <div className="library-review-tools">
            <button type="button" className="library-review-tool" onClick={undo} disabled={!steps}>
              ↶ {t('Deshacer')}
            </button>
            <MyRating game={current} onRate={(n) => rate(current, n)} />
            <button type="button" className="library-review-tool" onClick={() => skip(current)}>
              {t('Saltar')} ↓
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Nota opcional de quien usa el móvil. */
function MyRating({ game, onRate }: { game: Game; onRate: (rating: number | null) => void }) {
  const { me } = useStore();
  const [open, setOpen] = useState(false);
  const rating = game.ratings.find((r) => r.personId === me.id)?.rating ?? null;
  return (
    <>
      <button
        type="button"
        className={cx('library-review-tool', rating !== null && 'is-rated')}
        style={rating !== null ? { background: me.color, color: textOn(me.color) } : undefined}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {rating === null ? t('Nota de {name}', { name: me.name }) : `${me.name}: ${rating}`}
      </button>
      {open && (
        <div className="library-scale library-review-scale" role="group" aria-label={t('Nota de {name}', { name: me.name })}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={`${me.name}: ${n}`}
              style={rating !== null && n <= rating ? { background: me.color } : undefined}
              onClick={() => {
                onRate(rating === n ? null : n);
                setOpen(false);
              }}
            >
              <span>{n}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Done({ games, onUndo }: { games: Game[]; onUndo?: () => void }) {
  const count = (s: PlayedStatus) => games.filter((g) => g.playedStatus === s).length;
  return (
    <Card className="stack library-review-done">
      <h2>{games.length ? t('¡Catálogo revisado!') : t('Nada que revisar')}</h2>
      {games.length > 0 && (
        <ul className="stack">
          {PLAYED_OPTIONS.map(([status, label]) => (
            <li key={status} className="row library-review-count">
              <span>{ts(label)}</span>
              <strong>{count(status)}</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">{t('Los que tienen partidas apuntadas no hace falta revisarlos: mandan las partidas. Cada respuesta se puede cambiar en la ficha del juego.')}</p>
      <div className="row">
        <Link to="/ludoteca" className="btn btn-ink">{t('Ir a la ludoteca')}</Link>
        {onUndo && <Button variant="line" onClick={onUndo}>↶ {t('Deshacer el último')}</Button>}
      </div>
    </Card>
  );
}

/** La cara de la tarjeta: carátula si la hay y carga; si no, la caja de color con el nombre. */
function ReviewFace({ game, className }: { game: Game; className?: string }) {
  const color = game.colorPrimary ?? '#5b3bf0';
  return (
    <div className={cx('library-review-face', className)} style={{ background: color, color: textOn(color) }}>
      {game.colorSecondary && <i className="library-review-dot" style={{ background: game.colorSecondary }} />}
      <CoverImage url={game.imageUrl} eager />
      <h2>{game.name}</h2>
    </div>
  );
}

interface ReviewCardHandle {
  fling: (dir: Dir) => void;
}

const THRESHOLD = 100;

const ReviewCard = forwardRef<ReviewCardHandle, { game: Game; onAnswer: (dir: Dir) => void }>(function ReviewCard({ game, onAnswer }, ref) {
  const { data } = useStore();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-14, 14]);
  const yes = useTransform(x, [24, THRESHOLD], [0, 1]);
  const never = useTransform(x, [-THRESHOLD, -24], [1, 0]);
  const old = useTransform(y, [-THRESHOLD, -24], [1, 0]);
  const gone = useRef(false);

  const fling = (dir: Dir) => {
    if (gone.current) return;
    gone.current = true;
    playSound(dir === 'left' ? 'no' : 'yes');
    const far = typeof window === 'undefined' ? 900 : Math.max(window.innerWidth, window.innerHeight) + 200;
    const target = dir === 'up' ? animate(y, -far, { duration: 0.24, ease: 'easeIn' }) : animate(x, (dir === 'right' ? 1 : -1) * far, { duration: 0.24, ease: 'easeIn' });
    void target.then(() => onAnswer(dir));
  };
  useImperativeHandle(ref, () => ({ fling }));

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset: o, velocity: v } = info;
    if (Math.abs(o.x) >= Math.abs(o.y)) {
      if (o.x > THRESHOLD || v.x > 700) return fling('right');
      if (o.x < -THRESHOLD || v.x < -700) return fling('left');
    } else if (o.y < -THRESHOLD || v.y < -700) {
      return fling('up');
    }
    void animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 });
    void animate(y, 0, { type: 'spring', stiffness: 500, damping: 30 });
  };

  const minutes = totalMinutes(game);
  const expansions = data.games.filter((g) => g.baseGameId === game.id).length;
  const facts = [
    game.year && String(game.year),
    playersText(game),
    minutes !== null && t('{n} min', { n: minutes }),
    game.family && game.family !== game.name && t('Saga {name}', { name: game.family }),
    expansions > 0 && tn(expansions, '{n} expansión', '{n} expansiones'),
  ].filter(Boolean) as string[];

  return (
    <motion.article
      className="library-review-card"
      style={{ x, y, rotate }}
      drag
      dragMomentum={false}
      onDragEnd={onDragEnd}
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      aria-label={t('{name}. Derecha: este último año. Arriba: hace más de un año. Izquierda: nunca.', { name: game.name })}
    >
      <motion.span className="library-review-stamp is-right" style={{ opacity: yes }} aria-hidden="true">{t('ESTE AÑO')}</motion.span>
      <motion.span className="library-review-stamp is-left" style={{ opacity: never }} aria-hidden="true">{t('NUNCA')}</motion.span>
      <motion.span className="library-review-stamp is-up" style={{ opacity: old }} aria-hidden="true">{t('HACE AÑOS')}</motion.span>
      <ReviewFace game={game} />
      {facts.length > 0 && <p className="library-review-facts">{facts.join(' · ')}</p>}
    </motion.article>
  );
});
