// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// ¡Coincidís!: la celebración del match con el juego, dónde está y apuntar partida.
import { motion } from 'motion/react';
import { Link } from 'react-router';
import type { Game, Person, Session } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { MEEPLE_PATH } from '../../ui/meeple';
import { ChosenGame } from './Chosen';
import { namesList } from './logic';
import { t } from '../../i18n';

const CONFETTI = ['var(--tomato)', 'var(--grape)', 'var(--felt)', 'var(--ink)', '#fff'];

function Meeple({ color, delay, flip }: { color: string; delay: number; flip?: boolean }) {
  return (
    <motion.svg
      width="86"
      height="92"
      viewBox="-4 0 108 108"
      aria-hidden="true"
      initial={{ y: 60, rotate: flip ? 20 : -20, opacity: 0 }}
      animate={{ y: [60, -18, 0, -8, 0], rotate: flip ? [20, -8, 6, 0] : [-20, 8, -6, 0], opacity: 1 }}
      transition={{ duration: 1.1, delay, ease: 'easeOut' }}
    >
      <path d={MEEPLE_PATH} fill={color} stroke="var(--ink)" strokeWidth="6" strokeLinejoin="round" />
    </motion.svg>
  );
}

export function MatchView({ session, game, celebrate }: { session: Session; game: Game; celebrate: boolean }) {
  const { playerById } = useStore();
  // También los invitados que han votado.
  const people = session.participantIds.map((id) => playerById.get(id)).filter((p): p is Person => !!p);
  const yes = new Set(session.swipes.filter((s) => s.gameId === game.id && s.liked).map((s) => s.personId));
  const byVotes = people.length > 0 && people.every((p) => yes.has(p.id));
  const majority = !byVotes && people.filter((p) => yes.has(p.id)).length > people.length / 2;
  const subtitle = byVotes
    ? people.length === 2
      ? t('{names}, los dos dijisteis sí a…', { names: namesList(people.map((p) => p.name)) })
      : people.length === 1
        ? t('{name}, dijiste sí a…', { name: people[0]!.name })
        : t('{names}: todos dijisteis sí a…', { names: namesList(people.map((p) => p.name)) })
    : majority
      ? t('La mayoría dijo sí y nadie dijo que no a…')
      : t('Lo habéis elegido vosotros:');
  // Los invitados no votan: son los jugadores de los filtros que no participan.
  const guests = Math.max(0, (session.filters.players ?? 0) - session.participantIds.length);
  const [a, b] = [people[0]?.color ?? 'var(--tomato)', people[1]?.color ?? 'var(--grape)'];
  return (
    <div className="play-match" role="dialog" aria-modal="true" aria-label={t('¡Coincidís!')}>
      <div className="play-match-inner">
        {celebrate && (
          <div className="play-confetti" aria-hidden="true">
            {Array.from({ length: 26 }, (_, i) => (
              <motion.i
                key={i}
                style={{ background: CONFETTI[i % CONFETTI.length], left: `${(i * 37) % 100}%`, borderRadius: i % 3 ? '50%' : '3px' }}
                initial={{ y: -40, opacity: 1, rotate: 0 }}
                animate={{ y: 620 + (i % 5) * 40, opacity: [1, 1, 0], rotate: (i % 2 ? 1 : -1) * 360 }}
                transition={{ duration: 1.8 + (i % 4) * 0.25, delay: (i % 7) * 0.06, ease: 'easeIn' }}
              />
            ))}
          </div>
        )}
        <div className="play-match-hero">
          <motion.div
            className="play-burst"
            initial={{ scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 14 }}
          />
          <div className="play-match-meeples">
            <Meeple color={a} delay={0.15} />
            <Meeple color={b} delay={0.25} flip />
          </div>
        </div>
        <motion.h1 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 0.35, stiffness: 300, damping: 15 }}>
          {byVotes || majority ? t('¡Coincidís!') : t('¡Decidido!')}
        </motion.h1>
        <p className="play-match-sub">{subtitle}</p>
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.55 }}>
          <ChosenGame game={game} participantIds={session.participantIds} sessionId={session.id} guests={guests} />
        </motion.div>
        <Link to="/jugar" className="play-match-back">{t('Volver a Jugar')}</Link>
      </div>
    </div>
  );
}
