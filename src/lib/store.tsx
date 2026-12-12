// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Estado global: los datos de /bootstrap y "quién soy" en este dispositivo.
// Las páginas solo se montan con los datos cargados y con una persona elegida.
// Modo invitado: 'guest' en el móvil de un amigo (entró con un enlace; el servidor limita lo que ve y
// hace) y 'viewer' en un móvil de la casa con "Solo estoy mirando" (los mismos límites, en la interfaz).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, Game, Person } from '../../shared/types';
import { AccessGate } from '../shell/AccessGate';
import { GuestEntry, GuestExpired } from '../shell/GuestEntry';
import { Splash } from '../shell/Splash';
import { WhoPicker } from '../shell/WhoPicker';
import { api, ApiException, getGuestPass, onUnauthorized, setGuestPass } from './api';
import { t } from '../i18n';

export type Mode = 'host' | 'viewer' | 'guest';

export interface Store {
  data: Bootstrap;
  gameById: Map<string, Game>;
  /** Personas e invitados, para mostrar quién jugó cada partida. */
  playerById: Map<string, Person>;
  /** Recarga /bootstrap. Llamar tras cualquier cambio en el servidor. */
  refresh: () => Promise<void>;
  /** Cambio local inmediato (optimista); el siguiente refresh manda. */
  setData: (change: (data: Bootstrap) => Bootstrap) => void;
  /** Quién usa este dispositivo (en modo invitado, un invitado). */
  me: Person;
  setMe: (personId: string) => void;
  /** Abre el selector de persona (en modo invitado, el de nombre). */
  pickMe: () => void;
  mode: Mode;
  /** Invitado (con enlace o "Solo estoy mirando"): solo mirar la ludoteca y las estanterías, y votar. */
  limited: boolean;
  /** Sale del modo invitado. */
  leaveGuest: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore fuera de StoreProvider');
  return store;
}

const ME_KEY = 'meepler.me';
const VIEWER_KEY = 'meepler.viewer';

/** /invitado#<invitación>: se guarda y se quita de la barra de direcciones. */
function inviteFromUrl(): string | null {
  if (location.pathname !== '/invitado') return null;
  const token = decodeURIComponent(location.hash.slice(1));
  history.replaceState(null, '', '/');
  return token || null;
}
// Una vez al cargar (en StrictMode los inicializadores de estado se llaman dos veces).
const linkInvite = typeof location === 'undefined' ? null : inviteFromUrl();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setState] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<ApiException | null>(null);
  const [meId, setMeId] = useState(() => localStorage.getItem(ME_KEY));
  const [viewerId, setViewerId] = useState(() => localStorage.getItem(VIEWER_KEY));
  const [invite, setInvite] = useState(linkInvite);
  const [pass, setPass] = useState(() => (invite ? null : getGuestPass()));
  const [picking, setPicking] = useState(false);
  /** "Solo estoy mirando": pidiendo el nombre. */
  const [watching, setWatching] = useState(false);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    try {
      const next = await api.bootstrap();
      // Si hay una petición posterior en marcha, esta ya está vieja.
      if (current !== request.current) return;
      setState(next);
      setError(null);
    } catch (e) {
      if (current !== request.current) return;
      setError(e instanceof ApiException ? e : new ApiException(0, t('Error inesperado')));
    }
  }, []);

  useEffect(() => {
    // Con una invitación nueva, primero el nombre.
    if (invite) return;
    void refresh();
    // Al volver a la app, traer lo que se haya cambiado desde otro móvil.
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    const off = onUnauthorized(() => setError(new ApiException(401, t('Código de acceso incorrecto'))));
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      off();
    };
  }, [refresh, invite]);

  const setMe = useCallback((personId: string) => {
    localStorage.setItem(ME_KEY, personId);
    setMeId(personId);
    setPicking(false);
  }, []);

  /** Entra (o cambia de invitado) con ese nombre. */
  const enterGuest = useCallback(async (name: string) => {
    const link = invite ?? getGuestPass()?.invite;
    if (link) {
      const res = await api.enterAsGuest(link, name);
      const next = { token: res.token, personId: res.person.id, expiresAt: res.expiresAt, invite: link };
      setGuestPass(next);
      setPass(next);
      setInvite(null);
    } else {
      // En un móvil de la casa: un invitado de los de siempre, reutilizado por nombre.
      const person = await api.guests.create({ name });
      localStorage.setItem(VIEWER_KEY, person.id);
      setViewerId(person.id);
    }
    setWatching(false);
    setPicking(false);
    await refresh();
  }, [invite, refresh]);

  const leaveGuest = useCallback(() => {
    setPicking(false);
    if (getGuestPass()) {
      setGuestPass(null);
      location.replace('/');
      return;
    }
    // De vuelta a "¿Quién eres?".
    localStorage.removeItem(VIEWER_KEY);
    localStorage.removeItem(ME_KEY);
    setViewerId(null);
    setMeId(null);
  }, []);

  const mode: Mode = pass ? 'guest' : viewerId ? 'viewer' : 'host';
  const me = mode === 'guest'
    ? data?.guests.find((p) => p.id === pass!.personId)
    : mode === 'viewer'
      ? data?.guests.find((p) => p.id === viewerId)
      : data?.people.find((p) => p.id === meId);
  const gameById = useMemo(() => new Map(data?.games.map((g) => [g.id, g])), [data?.games]);
  const playerById = useMemo(
    // Datos guardados de antes de los invitados no traen guests.
    () => new Map([...(data?.people ?? []), ...(data?.guests ?? [])].map((p) => [p.id, p])),
    [data?.people, data?.guests],
  );
  const store = useMemo<Store | null>(
    () =>
      data && me
        ? {
            data,
            gameById,
            playerById,
            refresh,
            setData: (change) => setState((d) => d && change(d)),
            me,
            setMe,
            pickMe: () => setPicking(true),
            mode,
            limited: mode !== 'host',
            leaveGuest,
          }
        : null,
    [data, me, gameById, playerById, refresh, setMe, mode, leaveGuest],
  );

  const guestName = (overlay: boolean) => (
    <GuestEntry
      overlay={overlay}
      title={overlay ? t('¿Quién tiene el móvil?') : t('¡Te han invitado!')}
      text={t('Escribe tu nombre para mirar la ludoteca y las estanterías y votar en «Decidid juntos».')}
      onEnter={enterGuest}
      onCancel={overlay ? () => setPicking(false) : undefined}
      onLeave={overlay ? leaveGuest : undefined}
    />
  );

  if (invite) return guestName(false);
  if (pass && Date.parse(pass.expiresAt) <= Date.now()) return <GuestExpired onLeave={leaveGuest} />;
  if (error?.status === 401) return pass ? <GuestExpired onLeave={leaveGuest} /> : <AccessGate onSubmit={refresh} />;
  if (!data) return <Splash error={error?.message} onRetry={refresh} />;
  if (watching) {
    return (
      <GuestEntry
        title={t('Solo estoy mirando')}
        text={t('Escribe tu nombre: podrás mirar y votar en «Decidid juntos», sin cambiar nada.')}
        onEnter={enterGuest}
        onCancel={() => setWatching(false)}
      />
    );
  }
  if (!store) {
    // El invitado se ha borrado mientras tanto: otra vez el nombre.
    if (mode === 'guest') return guestName(false);
    if (mode === 'viewer') {
      return <GuestEntry title={t('Solo estoy mirando')} text={t('Escribe tu nombre: podrás mirar y votar en «Decidid juntos», sin cambiar nada.')} onEnter={enterGuest} onLeave={leaveGuest} />;
    }
    return <WhoPicker people={data.people} onPick={setMe} onWatch={() => setWatching(true)} />;
  }
  return (
    <StoreContext.Provider value={store}>
      {children}
      {picking && (store.limited
        ? guestName(true)
        : <WhoPicker people={data.people} current={store.me.id} onPick={setMe} onClose={() => setPicking(false)} onWatch={() => { setPicking(false); setWatching(true); }} />)}
    </StoreContext.Provider>
  );
}
