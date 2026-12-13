// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Tarjeta para deslizar: arrastre a derecha (sí) o izquierda (hoy no), o botones y flechas del teclado.
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { DeckCard, Game, Person } from '../../../shared/types';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Chip } from '../../ui';
import { complexityText, gameTags, playersText } from './logic';
import { GameFace, lastTimeText, PlayTimeBar } from './parts';
import { locale, t } from '../../i18n';
import { ts } from '../../i18n/server';

export interface SwipeCardHandle {
  fling: (liked: boolean) => void;
}

interface Props {
  game: Game;
  card: DeckCard;
  /** Quien desliza: se le enseñan sus etiquetas y su nota, no las del resto. */
  person: Person;
  available: number | null;
  onVote: (liked: boolean) => void;
}

const THRESHOLD = 110;

export const SwipeCard = forwardRef<SwipeCardHandle, Props>(function SwipeCard({ game, card, person, available, onVote }, ref) {
  const { data, limited } = useStore();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-16, 16]);
  const yes = useTransform(x, [24, THRESHOLD], [0, 1]);
  const no = useTransform(x, [-THRESHOLD, -24], [1, 0]);
  const gone = useRef(false);

  const fling = (liked: boolean) => {
    if (gone.current) return;
    gone.current = true;
    // Aquí, dentro del gesto: el navegador solo deja sonar si viene de un toque o clic.
    playSound(liked ? 'yes' : 'no');
    const width = typeof window === 'undefined' ? 600 : window.innerWidth;
    void animate(x, (liked ? 1 : -1) * (width * 0.6 + 320), { duration: 0.26, ease: 'easeIn' }).then(() => onVote(liked));
  };
  useImperativeHandle(ref, () => ({ fling }));

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > THRESHOLD || info.velocity.x > 700) fling(true);
    else if (info.offset.x < -THRESHOLD || info.velocity.x < -700) fling(false);
    else void animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 });
  };

  const tags = new Map(data.tags.map((t) => [t.id, t]));
  const { general, mine } = gameTags(game, tags, person.id);
  const myRating = game.ratings.find((r) => r.personId === person.id)?.rating;
  const meta = [playersText(game), complexityText(game.complexity), game.cooperative ? t('Cooperativo') : null].filter(Boolean) as string[];
  // A un invitado no se le cuenta cuándo jugasteis.
  const lastTime = limited ? null : lastTimeText(game);
  // Razones sin las que hablan de otras personas: los votos y gustos de los demás no se enseñan.
  const others = data.people.filter((p) => p.id !== person.id).map((p) => p.name);
  const reasons = card.reasons
    .filter((r) => !others.some((name) => r.includes(name)))
    .filter((r) => !/^(Cabe en vuestro tiempo|Hace |Todavía sin estrenar)/.test(r))
    .slice(0, 2);

  return (
    <motion.article
      className="play-swipe-card"
      style={{ x, rotate }}
      drag="x"
      dragMomentum={false}
      onDragEnd={onDragEnd}
      whileTap={{ cursor: 'grabbing' }}
      initial={{ scale: 0.92, y: 16, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      aria-label={t('{name}. Desliza a la derecha si te apetece, a la izquierda si hoy no.', { name: game.name })}
    >
      <motion.span className="play-stamp play-stamp-yes" style={{ opacity: yes }} aria-hidden="true">{t('¡SÍ!')}</motion.span>
      <motion.span className="play-stamp play-stamp-no" style={{ opacity: no }} aria-hidden="true">{t('HOY NO')}</motion.span>
      <GameFace game={game} className="play-face-swipe" />
      <div className="play-swipe-body">
        {lastTime && <p className="play-last">{lastTime}</p>}
        <PlayTimeBar game={game} available={available} compact />
        <div>
          <span className="play-kicker">{t('Generales')}</span>
          <div className="play-chips-sm">
            {meta.map((m) => <Chip key={m}>{m}</Chip>)}
            {general.slice(0, 5).map((t) => <Chip key={t.id} selected={t.kind === 'mood'}>{t.name}</Chip>)}
          </div>
        </div>
        {(mine.length > 0 || myRating !== undefined) && (
          <div>
            <span className="play-kicker">{t('Tuyas')}</span>
            <div className="play-chips-sm">
              {myRating !== undefined && <span className="play-mine" style={{ background: person.color }}>{t('Tu nota {rating}', { rating: myRating.toLocaleString(locale) })}</span>}
              {mine.map((t) => <span key={t.id} className="play-mine play-mine-tag">{t.name}</span>)}
            </div>
          </div>
        )}
        {reasons.length > 0 && (
          <ul className="play-reasons play-reasons-sm">
            {reasons.map((r) => <li key={r}>{ts(r)}</li>)}
          </ul>
        )}
      </div>
    </motion.article>
  );
});
