// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Jugar: los dos modos de elegir y, si hay una sesión abierta en casa, unirse a ella.
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { progress } from '../../../shared/match';
import type { Person, Session } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { AvatarStack, EmptyState, MeepleIcon, PageHeader, Sheet } from '../../ui';
import { InvitePanel } from '../settings/Invite';
import { usePolling } from './hooks';
import { activeGames, namesList } from './logic';
import { OfflineBanner } from './parts';
import { t, tn } from '../../i18n';
import { emph } from '../../ui/emph';

export function PlayPage() {
  const { data, me, gameById, limited } = useStore();
  const [open, setOpen] = useState<Session | null>(null);
  const [inviting, setInviting] = useState(false);
  const [failing, setFailing] = useState(false);
  usePolling(async () => {
    try {
      setOpen((await api.sessions.open()).session);
      setFailing(false);
    } catch (e) {
      setFailing(true);
      throw e;
    }
  }, 4000);

  const games = activeGames(data.games);
  // Lo que se puede proponer: sin libros ni expansiones (la Ludoteca cuenta todo).
  const playable = games.filter((g) => !g.isExpansion).length;
  const together = data.people.length > 1 ? namesList(data.people.slice(0, 4).map((p) => p.name)) : me.name;

  return (
    <>
      <PageHeader title={t('¿A qué jugamos?')} subtitle={tn(playable, '{n} juego para proponer (sin contar libros ni expansiones)', '{n} juegos para proponer (sin contar libros ni expansiones)')} />
      <OfflineBanner failing={failing} text={t('Sin conexión. «Por lo que me apetece» funciona igual con lo que hay en el móvil.')} />
      {open && <OpenSession session={open} meId={me.id} deckIds={open.deck.map((c) => c.gameId).filter((g) => gameById.has(g))} />}
      {limited ? (
        !open && <EmptyState title={t('Aún no hay ninguna sesión')} text={t('Cuando los de casa empiecen «Decidid juntos», aparecerá aquí para que votes con ellos.')} />
      ) : !games.length ? (
        <EmptyState
          title={t('Aún no hay juegos')}
          text={t('Cuando añadáis vuestros juegos a la ludoteca, aquí os ayudaré a elegir a cuál jugar.')}
          action={<Link to="/ludoteca" className="play-linkbtn btn btn-ink btn-md">{t('Ir a la ludoteca')}</Link>}
        />
      ) : (
        <div className="play-modes">
          <Link to="/jugar/juntos" className="play-mode play-mode-together" data-tour="play-together">
            <span className="play-mode-tag">{t('Cooperativo')}</span>
            <h2>{emph(t('Decidid *juntos*'), 'em')}</h2>
            <p>{t('Unas preguntas y cada uno desliza en su móvil, a ciegas, hasta que coincidís. También pasando un solo móvil.')}</p>
            <span className="play-mode-art" aria-hidden="true">
              <span className="play-mode-card c1" />
              <span className="play-mode-card c2" />
              <span className="play-mode-meeples">
                <MeepleIcon size={44} color={data.people[0]?.color ?? 'var(--tomato)'} />
                <MeepleIcon size={44} color={data.people[1]?.color ?? 'var(--grape)'} />
              </span>
            </span>
            <span className="play-mode-go">{t('Empezar →')}</span>
          </Link>
          <Link to="/jugar/apetece" className="play-mode play-mode-mood">
            <span className="play-mode-tag">{t('Rápido')}</span>
            <h2>{t('Por lo que me apetece')}</h2>
            <p>{t('Ánimo, temática y el tiempo que tenéis. Tres ideas al momento, con lo que tardaréis en montar, jugar y recoger.')}</p>
            <span className="play-mode-art play-mode-art-bars" aria-hidden="true">
              <i style={{ width: '18%', background: 'var(--die)' }} />
              <i style={{ width: '58%', background: 'var(--felt)' }} />
              <i style={{ width: '14%', background: 'var(--lilac)' }} />
            </span>
            <span className="play-mode-go">{t('Ver 3 ideas →')}</span>
          </Link>
        </div>
      )}
      {!limited && (
        <button type="button" className="play-invite card" onClick={() => setInviting(true)} data-tour="play-invite">
          <strong>{t('Invitar')}</strong>
          <span className="muted">{t('Un QR para que vuestros amigos voten desde su móvil')}</span>
          <span aria-hidden="true">→</span>
        </button>
      )}
      <Sheet open={inviting} onClose={() => setInviting(false)} title={t('Invitar')}>
        <InvitePanel />
      </Sheet>
      {!limited && games.length > 0 && (
        <p className="play-foot muted">
          {t('Cada voto se guarda por persona y afina lo que os propongo después. Pensado para {together}.', { together })}
        </p>
      )}
    </>
  );
}

function OpenSession({ session, meId, deckIds }: { session: Session; meId: string; deckIds: string[] }) {
  const { playerById } = useStore();
  const people = session.participantIds.map((id) => playerById.get(id)).filter((p): p is Person => !!p);
  const mine = session.participantIds.includes(meId);
  const done = progress(session.participantIds, deckIds, session.swipes)[meId] ?? 0;
  const full = session.participantIds.length >= 4;
  return (
    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
      <Link to={`/jugar/juntos/${session.id}`} className="play-open">
        <span className="play-open-pulse" aria-hidden="true" />
        <AvatarStack people={people} size={34} />
        <span className="play-open-text">
          <strong>{mine ? (done ? t('Tenéis una sesión a medias') : t('¡Os están esperando para deslizar!')) : t('{names} están decidiendo', { names: namesList(people.map((p) => p.name)) })}</strong>
          <span>{mine ? t('Llevas {done} de {total} tarjetas', { done, total: deckIds.length }) : full ? t('Ya son 4: solo para mirar') : t('Puedes unirte a la sesión')}</span>
        </span>
        <span className="btn btn-ink btn-sm">{mine ? (done ? t('Seguir') : t('Entrar')) : t('Unirme')}</span>
      </Link>
    </motion.div>
  );
}
