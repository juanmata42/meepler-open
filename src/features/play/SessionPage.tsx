// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Decidid juntos": deslizar a ciegas hasta que coincidís. Cada uno en su móvil (polling) o pasando uno.
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { nearMatches, nextCard, progress, type Vote } from '../../../shared/match';
import type { Game, Person, Session } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound, setMuted, useMuted } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, AvatarStack, Button, Chip, cx, EmptyState, PageHeader, Sheet, Spinner, useToast } from '../../ui';
import { usePolling } from './hooks';
import { namesList } from './logic';
import { MatchView } from './Match';
import { OfflineBanner } from './parts';
import { SwipeCard, type SwipeCardHandle } from './SwipeCard';
import { t, tn } from '../../i18n';

/** Pasando el móvil: tarjetas seguidas de cada persona antes de pasarlo. */
const TURN = 5;
const POLL_MS = 2000;

export type DeviceMode = 'own' | 'shared';
const deviceKey = (id: string) => `meepler.play.device.${id}`;
export const setDeviceMode = (id: string, mode: DeviceMode) => localStorage.setItem(deviceKey(id), mode);
const getDeviceMode = (id: string): DeviceMode => (localStorage.getItem(deviceKey(id)) === 'shared' ? 'shared' : 'own');

// Votos aún sin enviar (sin conexión): se guardan en el dispositivo y se mandan al volver.
const pendingKey = (id: string) => `meepler.play.pending.${id}`;
function loadPending(id: string): Vote[] {
  try {
    return JSON.parse(localStorage.getItem(pendingKey(id)) ?? '[]') as Vote[];
  } catch {
    return [];
  }
}
const sameVote = (a: Vote, b: Vote) => a.personId === b.personId && a.gameId === b.gameId;

interface Turn {
  personId: string;
  done: number;
  /** false: pantalla de "pásale el móvil a…". */
  ready: boolean;
}

/** Con key: al pasar de una sesión a otra (otra ronda) el estado empieza de cero. */
export function SessionRoute() {
  const { id = '' } = useParams();
  return <SessionPage key={id} id={id} />;
}

function SessionPage({ id }: { id: string }) {
  const { me, gameById, playerById, limited } = useStore();
  const toast = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [missing, setMissing] = useState(false);
  const [failing, setFailing] = useState(false);
  const [pending, setPendingState] = useState<Vote[]>(() => loadPending(id));
  const pendingRef = useRef(pending);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [last, setLast] = useState<Vote | null>(null);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const status = useRef<Session['status'] | null>(null);
  const device = getDeviceMode(id);

  const setPending = useCallback((next: Vote[]) => {
    pendingRef.current = next;
    setPendingState(next);
    if (next.length) localStorage.setItem(pendingKey(id), JSON.stringify(next));
    else localStorage.removeItem(pendingKey(id));
  }, [id]);

  const receive = useCallback((next: Session) => {
    // Al cerrarse mientras se miraba: match en directo, con sonido.
    if ((status.current === 'open' || status.current === 'exhausted') && next.status === 'matched') {
      setCelebrate(true);
      playSound('match');
      navigator.vibrate?.([80, 40, 120]);
    }
    status.current = next.status;
    setSession(next);
  }, []);

  const load = useCallback(async () => {
    try {
      receive(await api.sessions.get(id));
      setFailing(false);
    } catch (e) {
      if (e instanceof ApiException && e.status === 404) setMissing(true);
      else setFailing(true);
      throw e;
    }
  }, [id, receive]);

  const flushing = useRef(false);
  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      while (pendingRef.current.length) {
        const vote = pendingRef.current[0]!;
        try {
          receive(await api.sessions.swipe(id, vote));
          setFailing(false);
          setPending(pendingRef.current.filter((v) => v !== vote));
        } catch (e) {
          if (e instanceof ApiException && e.status === 0) {
            setFailing(true);
            break;
          }
          setPending(pendingRef.current.filter((v) => v !== vote));
          if (e instanceof ApiException && e.status === 409) await load().catch(() => {});
          else toast(e instanceof Error ? e.message : t('No se ha podido guardar el voto'), 'error');
        }
      }
    } finally {
      flushing.current = false;
    }
  }, [id, load, receive, setPending, toast]);

  usePolling(
    async () => {
      if (pendingRef.current.length) await flush();
      await load();
    },
    POLL_MS,
    // Agotado también: si otro elige a mano o tira el dado, aquí se ve.
    !missing && (session === null || session.status === 'open' || session.status === 'exhausted'),
  );

  const deckIds = useMemo(() => (session?.deck ?? []).map((c) => c.gameId).filter((g) => gameById.has(g)), [session?.deck, gameById]);
  const votes = useMemo<Vote[]>(
    () => [...(session?.swipes ?? []).filter((s) => !pending.some((p) => sameVote(p, s))), ...pending],
    [session?.swipes, pending],
  );
  const participants = useMemo(
    () => (session ? session.participantIds.map((pid) => playerById.get(pid)).filter((p): p is Person => !!p) : []),
    [session, playerById],
  );

  // Pasando el móvil: empieza quien menos ha votado.
  useEffect(() => {
    if (!session || session.status !== 'open' || device !== 'shared' || turn) return;
    const counts = progress(session.participantIds, deckIds, votes);
    const left = session.participantIds.filter((p) => nextCard(p, deckIds, votes) !== null);
    if (!left.length) return;
    const first = [...left].sort((a, b) => counts[a]! - counts[b]!)[0]!;
    setTurn({ personId: first, done: 0, ready: false });
  }, [session, device, turn, deckIds, votes]);

  if (missing) {
    return (
      <>
        <PageHeader title={t('Decidid juntos')} back="/jugar" />
        <EmptyState title={t('Esta sesión no existe')} text={t('Puede que se haya borrado.')} action={<Link to="/jugar" className="play-linkbtn btn btn-ink btn-md">{t('Volver a Jugar')}</Link>} />
      </>
    );
  }
  if (!session) {
    return (
      <>
        <PageHeader title={t('Decidid juntos')} back="/jugar" />
        <OfflineBanner failing={failing} />
        <div className="play-center"><Spinner /></div>
      </>
    );
  }

  if (session.status === 'cancelled') return <CancelledView />;
  if (session.status === 'matched') {
    const game = session.chosenGameId ? gameById.get(session.chosenGameId) : undefined;
    if (game) return <MatchView session={session} game={game} celebrate={celebrate} />;
    return (
      <>
        <PageHeader title={t('Decidid juntos')} back="/jugar" />
        <EmptyState title={t('El juego elegido ya no está')} text={t('Lo habéis borrado de la ludoteca después de elegirlo.')} action={<Link to="/jugar" className="play-linkbtn btn btn-ink btn-md">{t('Volver a Jugar')}</Link>} />
      </>
    );
  }
  if (session.status === 'exhausted') return <ExhaustedView session={session} deckIds={deckIds} onChange={receive} />;

  const swiperId = device === 'shared' ? turn?.personId : me.id;
  const swiper = participants.find((p) => p.id === swiperId);
  // Un invitado se une aunque se esté pasando el móvil: así su voto cuenta.
  if ((device === 'own' || limited) && !session.participantIds.includes(me.id)) return <JoinView session={session} people={participants} onJoined={receive} />;
  if (!swiper) return <div className="play-center"><Spinner /></div>;

  if (device === 'shared' && turn && !turn.ready) {
    return (
      <PassView
        person={swiper}
        first={votes.length === 0}
        onReady={() => {
          playSound('take');
          setTurn({ ...turn, ready: true });
        }}
      />
    );
  }

  const gameId = reviewing ?? nextCard(swiper.id, deckIds, votes);
  const counts = progress(session.participantIds, deckIds, votes);
  const myVotes = votes.filter((v) => v.personId === swiper.id && deckIds.includes(v.gameId));

  const vote = (liked: boolean) => {
    if (!gameId) return;
    const v: Vote = { personId: swiper.id, gameId, liked };
    setPending([...pendingRef.current.filter((p) => !sameVote(p, v)), v]);
    setLast(v);
    setReviewing(null);
    void flush();
    if (device === 'shared' && turn) {
      const after = [...votes.filter((p) => !sameVote(p, v)), v];
      const done = turn.done + 1;
      const stillHas = nextCard(swiper.id, deckIds, after) !== null;
      if (done < TURN && stillHas) {
        setTurn({ ...turn, done });
        return;
      }
      // Siguiente persona con cartas por votar (si es la misma, sigue sin pasar el móvil).
      const order = session.participantIds;
      const start = order.indexOf(swiper.id);
      const rotated = [...order.slice(start + 1), ...order.slice(0, start + 1)];
      const nextPerson = rotated.find((p) => nextCard(p, deckIds, after) !== null);
      if (nextPerson) setTurn({ personId: nextPerson, done: 0, ready: nextPerson === swiper.id });
    }
  };

  const undo = last && last.personId === swiper.id && !reviewing && (device === 'own' || (turn?.done ?? 0) > 0)
    ? () => {
        setReviewing(last.gameId);
        setLast(null);
        if (device === 'shared' && turn) setTurn({ ...turn, done: Math.max(0, turn.done - 1) });
      }
    : undefined;

  return (
    <SwipeView
      session={session}
      swiper={swiper}
      device={device}
      participants={participants}
      gameId={gameId}
      deckIds={deckIds}
      counts={counts}
      myVotes={myVotes}
      pendingCount={pending.length}
      failing={failing}
      onVote={vote}
      onUndo={undo}
      onCancelled={receive}
    />
  );
}

function SwipeView({
  session, swiper, device, participants, gameId, deckIds, counts, myVotes, pendingCount, failing, onVote, onUndo, onCancelled,
}: {
  session: Session;
  swiper: Person;
  device: DeviceMode;
  participants: Person[];
  gameId: string | null;
  deckIds: string[];
  counts: Record<string, number>;
  myVotes: Vote[];
  pendingCount: number;
  failing: boolean;
  onVote: (liked: boolean) => void;
  onUndo?: () => void;
  onCancelled: (s: Session) => void;
}) {
  const { data, gameById, limited } = useStore();
  const card = useRef<SwipeCardHandle>(null);
  const [cancelling, setCancelling] = useState(false);
  const muted = useMuted();
  const game = gameId ? gameById.get(gameId) : undefined;
  const deckCard = session.deck.find((c) => c.gameId === gameId);
  const position = gameId ? deckIds.indexOf(gameId) + 1 : deckIds.length;
  const behind = gameId ? deckIds.slice(deckIds.indexOf(gameId) + 1, deckIds.indexOf(gameId) + 3).map((g) => gameById.get(g)!) : [];
  const others = participants.filter((p) => p.id !== swiper.id);
  const tagNames = new Map(data.tags.map((t) => [t.id, t.name]));
  const f = session.filters;
  const chips = [
    f.players ? t('{n} jug.', { n: f.players }) : null,
    f.maxTotalMin ? t('≤ {n} min', { n: f.maxTotalMin }) : t('Sin prisa'),
    ...(f.tagIds ?? []).map((t) => tagNames.get(t)).filter(Boolean),
  ] as string[];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"]')) return;
      if (e.key === 'ArrowRight') card.current?.fling(true);
      if (e.key === 'ArrowLeft') card.current?.fling(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="play-swipe">
      <header className="play-swipe-head">
        <Avatar person={swiper} size={40} />
        <div className="play-swipe-title">
          <h1>{device === 'shared' ? t('Turno de {name}', { name: swiper.name }) : t('Tu turno, {name}', { name: swiper.name })}</h1>
          <p className="muted">
            {game ? t('Tarjeta {position} de {total} · votos a ciegas', { position, total: deckIds.length }) : t('{done} de {total} votadas · votos a ciegas', { done: deckIds.length, total: deckIds.length })}
          </p>
        </div>
        <button type="button" className="play-icon-btn" onClick={() => setMuted(!muted)} aria-label={muted ? t('Activar sonido') : t('Silenciar')} aria-pressed={!muted}>
          {muted ? <SoundOff /> : <SoundOn />}
        </button>
        {!limited && (
          <button type="button" className="play-icon-btn" onClick={() => setCancelling(true)} aria-label={t('Cancelar la sesión')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </header>
      <div className="play-swipe-chips">
        {chips.map((c) => <Chip key={c}>{c}</Chip>)}
      </div>
      {(failing || pendingCount > 0) && (
        <OfflineBanner failing text={pendingCount ? tn(pendingCount, 'Sin conexión: tu voto se enviará al volver.', 'Sin conexión: {n} votos se enviarán al volver.') : undefined} />
      )}
      {others.length > 0 && (
        <div className="play-others" aria-label={t('Cómo van los demás')}>
          {others.map((p) => (
            <span key={p.id} className="play-other">
              <Avatar person={p} size={22} />
              {device === 'own' ? t('{name} va por {done}/{total}', { name: p.name, done: Math.min(counts[p.id] ?? 0, deckIds.length), total: deckIds.length }) : `${p.name}: ${counts[p.id] ?? 0}/${deckIds.length}`}
            </span>
          ))}
          <svg className="play-lock" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        </div>
      )}

      {game && deckCard ? (
        <>
          <div className="play-deck">
            {behind.map((g, i) => (
              <div key={g.id} className={cx('play-deck-ghost', `play-deck-ghost-${i}`)} style={{ background: g.colorPrimary ?? 'var(--grape)' }} />
            ))}
            <SwipeCard key={`${swiper.id}:${game.id}`} ref={card} game={game} card={deckCard} person={swiper} available={f.maxTotalMin ?? null} onVote={onVote} />
          </div>
          <div className="play-swipe-actions">
            <div className="play-vote">
              <button type="button" className="play-vote-btn play-vote-no" onClick={() => card.current?.fling(false)} aria-label={t('No me apetece')}>
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
              <span>{t('Hoy no')}</span>
            </div>
            {onUndo ? (
              <button type="button" className="play-undo" onClick={onUndo} aria-label={t('Cambiar el último voto')}>{t('↶ Deshacer')}</button>
            ) : <span className="play-undo-space" />}
            <div className="play-vote">
              <button type="button" className="play-vote-btn play-vote-yes" onClick={() => card.current?.fling(true)} aria-label={t('¡Sí, me apetece!')}>
                <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21z" /></svg>
              </button>
              <span>{t('¡Sí!')}</span>
            </div>
          </div>
        </>
      ) : (
        <WaitingView swiper={swiper} others={others} counts={counts} total={deckIds.length} onUndo={onUndo} />
      )}

      {myVotes.length > 0 && (
        <div className="play-myvotes">
          <span>{device === 'shared' ? t('Votos de {name}:', { name: swiper.name }) : t('Tus votos:')}</span>
          {myVotes.slice(-3).reverse().map((v) => (
            <span key={v.gameId} className={cx('play-myvote', v.liked ? 'yes' : 'no')}>{v.liked ? '✓' : '✕'} {gameById.get(v.gameId)?.name}</span>
          ))}
        </div>
      )}

      <Sheet open={cancelling} onClose={() => setCancelling(false)} title={t('¿Cancelar la sesión?')}>
        <p>
          {participants.length > 1
            ? tn(
                others.length,
                'Se acaba para todos: {names} verá que se ha cancelado. Los votos ya dados se guardan.',
                'Se acaba para todos: {names} verán que se ha cancelado. Los votos ya dados se guardan.',
                { names: namesList(others.map((p) => p.name)) },
              )
            : t('Se acaba para ti: podrás empezar otra cuando quieras. Los votos ya dados se guardan.')}
        </p>
        <CancelButton sessionId={session.id} onCancelled={(s) => { setCancelling(false); onCancelled(s); }} />
        <Button variant="line" block onClick={() => setCancelling(false)}>{t('Seguir deslizando')}</Button>
      </Sheet>
    </div>
  );
}

function CancelButton({ sessionId, onCancelled }: { sessionId: string; onCancelled: (s: Session) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="tomato"
      size="lg"
      block
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          onCancelled(await api.sessions.update(sessionId, { status: 'cancelled' }));
        } catch (e) {
          toast(e instanceof ApiException && e.status === 0 ? t('Sin conexión: no se ha podido cancelar') : t('No se ha podido cancelar'), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      {t('Sí, cancelar')}
    </Button>
  );
}

function WaitingView({ swiper, others, counts, total, onUndo }: { swiper: Person; others: Person[]; counts: Record<string, number>; total: number; onUndo?: () => void }) {
  const waiting = namesList(others.filter((p) => (counts[p.id] ?? 0) < total).map((p) => p.name));
  return (
    <div className="card play-waiting">
      <motion.div className="play-waiting-dots" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.i key={i} animate={{ y: [0, -10, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </motion.div>
      <h2>{total === 1 ? t('{name}, ya has votado la única carta', { name: swiper.name }) : t('{name}, ya has votado las {total}', { name: swiper.name, total })}</h2>
      <p className="muted">
        {!others.length
          ? t('Comprobando…')
          : waiting
            ? t('Esperando a {names}. En cuanto coincidáis, sonará.', { names: waiting })
            : t('Esperando a los demás. En cuanto coincidáis, sonará.')}
      </p>
      {others.map((p) => (
        <div key={p.id} className="play-progress">
          <Avatar person={p} size={24} />
          <span>{p.name}</span>
          <span className="play-rating-bar"><i style={{ width: `${((counts[p.id] ?? 0) / Math.max(total, 1)) * 100}%`, background: p.color }} /></span>
          <strong>{counts[p.id] ?? 0}/{total}</strong>
        </div>
      ))}
      {onUndo && <Button variant="line" onClick={onUndo}>{t('↶ Cambiar mi último voto')}</Button>}
    </div>
  );
}

function PassView({ person, first, onReady }: { person: Person; first: boolean; onReady: () => void }) {
  return (
    <div className="play-pass" style={{ background: person.color }}>
      <motion.div className="play-pass-inner" initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
        <Avatar person={person} size={96} />
        <h1>{first ? t('Empieza {name}', { name: person.name }) : t('Pásale el móvil a {name}', { name: person.name })}</h1>
        <p>{first ? t('Los demás, sin mirar: los votos son a ciegas.') : t('Sin mirar la pantalla: los votos de los demás no se ven.')}</p>
        <Button size="lg" onClick={onReady}>{t('Soy {name}, ¡a deslizar!', { name: person.name })}</Button>
      </motion.div>
    </div>
  );
}

function JoinView({ session, people, onJoined }: { session: Session; people: Person[]; onJoined: (s: Session) => void }) {
  const { me, pickMe } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const full = session.participantIds.length >= 4;
  return (
    <>
      <PageHeader title={t('Decidid juntos')} back="/jugar" />
      <div className="card play-join">
        <AvatarStack people={people} size={44} />
        <h2>{tn(people.length, '{names} está decidiendo', '{names} están decidiendo', { names: namesList(people.map((p) => p.name)) })}</h2>
        <p className="muted">{full ? t('Ya son 4: no cabe nadie más en esta sesión.') : t('¿Te unes, {name}? Al unirte se baraja el mazo para {n} jugadores y deslizáis a ciegas.', { name: me.name, n: (session.filters.players ?? session.participantIds.length) + 1 })}</p>
        {!full && (
          <Button
            size="lg"
            block
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                onJoined(await api.sessions.join(session.id, { personId: me.id }));
              } catch (e) {
                toast(e instanceof Error ? e.message : t('No se ha podido unir'), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('Unirme como {name}', { name: me.name })}
          </Button>
        )}
        <Button variant="line" block onClick={pickMe}>{t('No soy {name}', { name: me.name })}</Button>
      </div>
    </>
  );
}

function CancelledView() {
  const navigate = useNavigate();
  const [other, setOther] = useState<Session | null>(null);
  usePolling(async () => setOther((await api.sessions.open()).session), 4000);
  return (
    <>
      <PageHeader title={t('Decidid juntos')} back="/jugar" />
      <EmptyState
        title={t('Sesión cancelada')}
        text={other ? t('Se ha cancelado esta, pero hay otra abierta ahora mismo.') : t('Alguien la ha cancelado o ha empezado otra. Los votos que disteis se guardan.')}
        action={
          <div className="stack">
            {other && <Button onClick={() => navigate(`/jugar/juntos/${other.id}`)}>{t('Ir a la sesión abierta')}</Button>}
            <Link to="/jugar/juntos" className="play-linkbtn btn btn-line btn-md">{t('Empezar otra')}</Link>
            <Link to="/jugar" className="play-linkbtn btn btn-ghost btn-md">{t('Volver a Jugar')}</Link>
          </div>
        }
      />
    </>
  );
}

function ExhaustedView({ session, deckIds, onChange }: { session: Session; deckIds: string[]; onChange: (s: Session) => void }) {
  const { gameById, playerById, limited } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [rolling, setRolling] = useState<Game | null>(null);
  const [busy, setBusy] = useState(false);
  const [noMore, setNoMore] = useState(false);
  const near = nearMatches(session.participantIds, deckIds, session.swipes).slice(0, 5);
  const names = playerById;

  const choose = async (gameId: string) => {
    setBusy(true);
    try {
      onChange(await api.sessions.update(session.id, { chosenGameId: gameId }));
    } catch (e) {
      toast(e instanceof ApiException && e.status === 0 ? t('Sin conexión: inténtalo en un momento') : t('No se ha podido elegir'), 'error');
      setBusy(false);
    }
  };

  const dice = () => {
    const best = near.length ? near.filter((n) => n.yes.length === near[0]!.yes.length).map((n) => n.gameId) : deckIds;
    const pick = best[Math.floor(Math.random() * best.length)];
    if (!pick) return;
    playSound('take');
    // Unas vueltas por el mazo antes de parar.
    let i = 0;
    const spins = 9;
    const tick = () => {
      i += 1;
      const g = i >= spins ? pick : deckIds[(i * 7) % deckIds.length]!;
      setRolling(gameById.get(g) ?? null);
      if (i < spins) window.setTimeout(tick, 70 + i * 22);
      else window.setTimeout(() => void choose(pick), 650);
    };
    tick();
  };

  const again = async () => {
    setBusy(true);
    try {
      const filters = { ...session.filters, excludeGameIds: [...new Set([...(session.filters.excludeGameIds ?? []), ...session.deck.map((c) => c.gameId)])] };
      const next = await api.sessions.create({ participantIds: session.participantIds, filters });
      setDeviceMode(next.id, getDeviceMode(session.id));
      navigate(`/jugar/juntos/${next.id}`);
    } catch (e) {
      if (e instanceof ApiException && e.status === 422) setNoMore(true);
      else toast(e instanceof ApiException && e.status === 0 ? t('Sin conexión: inténtalo en un momento') : t('No se ha podido empezar otra ronda'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t('Se acabó el mazo')} subtitle={t('Sin coincidir esta vez')} back="/jugar" />
      {rolling ? (
        <div className="card play-dice">
          <motion.div className="play-die" animate={{ rotate: [0, 90, 180, 270, 360] }} transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }} aria-hidden="true">
            <i /><i /><i /><i /><i />
          </motion.div>
          <h2>{rolling.name}</h2>
        </div>
      ) : (
        <>
          {near.length > 0 ? (
            <section className="card play-near">
              <h2>{t('Los que casi')}</h2>
              <p className="muted">{t('Ya habéis votado todos, así que ahora sí se ven los síes.')}</p>
              {near.map((n) => {
                const game = gameById.get(n.gameId)!;
                return (
                  <div key={n.gameId} className="play-near-row">
                    <span className="play-near-color" style={{ background: game.colorPrimary ?? 'var(--grape)' }} />
                    <div className="play-near-name">
                      <strong>{game.name}</strong>
                      <span className="muted">{t('Sí: {names}', { names: namesList(n.yes.map((p) => names.get(p)?.name ?? '?')) })}</span>
                    </div>
                    {!limited && <Button size="sm" variant="line" disabled={busy} onClick={() => void choose(n.gameId)}>{t('Este')}</Button>}
                  </div>
                );
              })}
            </section>
          ) : (
            <EmptyState title={t('Nadie ha dicho que sí a nada')} text={t('Puede que hoy no sea noche de estos juegos. Probad otra ronda o cambiad las preguntas.')} />
          )}
          {limited ? <p className="play-note">{t('Los de casa deciden ahora: el dado, otra ronda o uno de los que casi.')}</p> : <div className="play-exhausted-actions">
            <Button variant="die" size="lg" block disabled={busy || !deckIds.length} onClick={dice}>{t('Que decida el dado')}</Button>
            {noMore ? (
              <p className="play-note">{t('No quedan más juegos con estas preguntas. Cambiadlas para ver otros.')}</p>
            ) : (
              <Button size="lg" block disabled={busy} onClick={() => void again()}>{t('Otra ronda con otros juegos')}</Button>
            )}
            <Link to="/jugar/juntos" className="play-linkbtn btn btn-line btn-md btn-block">{t('Cambiar las preguntas')}</Link>
          </div>}
        </>
      )}
    </>
  );
}

const SoundOn = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
);
const SoundOff = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l5 6M22 9l-5 6" /></svg>
);
