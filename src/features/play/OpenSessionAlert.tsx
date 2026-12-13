// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Modal de "ya se está eligiendo juego": en cualquier pantalla, una vez por sesión; en las preguntas
// de "Decidid juntos", cada vez que se entra, porque empezar otra cancela la que hay.
import { useEffect, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router';
import { nextCard } from '../../../shared/match';
import type { Session } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { AvatarStack, Button, Sheet } from '../../ui';
import { useTouring } from '../tour/Tour';
import { usePolling } from './hooks';
import { namesList } from './logic';
import { t, tn } from '../../i18n';

const SEEN_KEY = 'meepler.play.seen';

export function OpenSessionAlert() {
  const { me, playerById, gameById } = useStore();
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const touring = useTouring();
  const [open, setOpen] = useState<Session | null>(null);
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY));
  /** En las preguntas: la visita en la que ya se cerró. */
  const [closed, setClosed] = useState<string | null>(null);
  const viewing = matchPath('/jugar/juntos/:id', pathname)?.params.id;
  const asking = pathname === '/jugar/juntos';

  const markSeen = (id: string) => {
    localStorage.setItem(SEEN_KEY, id);
    setSeen(id);
  };

  usePolling(async () => setOpen((await api.sessions.open()).session), 6000, !viewing);

  // Quien está dentro de una sesión ya la conoce.
  useEffect(() => {
    if (!viewing) return;
    markSeen(viewing);
    setOpen(null);
  }, [viewing]);

  const mine = !!open && open.participantIds.includes(me.id);
  const deckIds = open?.deck.map((c) => c.gameId).filter((id) => gameById.has(id)) ?? [];
  const done = mine && nextCard(me.id, deckIds, open!.swipes) === null;
  const show = !!open && open.status === 'open' && !viewing && !touring
    && (asking ? closed !== key : open.id !== seen && !done);
  const people = open?.participantIds.map((id) => playerById.get(id)).filter((p) => !!p) ?? [];

  const close = () => {
    if (open) markSeen(open.id);
    setClosed(key);
  };

  return (
    <Sheet open={show} onClose={close} title={t('¡Ya se está eligiendo juego!')}>
      {open && (
        <>
          <div className="play-alert">
            <AvatarStack people={people} size={44} />
            <p>{tn(people.length, '{names} está decidiendo', '{names} están decidiendo', { names: namesList(people.map((p) => p.name)) })}</p>
          </div>
          {asking && <p className="play-alert-warn">{t('Si empezáis otra, esta se cancela.')}</p>}
          <Button
            size="lg"
            block
            onClick={() => {
              close();
              navigate(`/jugar/juntos/${open.id}`);
            }}
          >
            {mine || open.participantIds.length >= 4 ? t('Ir a ella') : t('Unirme')}
          </Button>
          <Button variant="line" block onClick={close}>{t('Ahora no')}</Button>
        </>
      )}
    </Sheet>
  );
}
