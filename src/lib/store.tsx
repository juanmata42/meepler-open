// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Estado global: los datos de /bootstrap y "quién soy" en este dispositivo.
// Las páginas solo se montan con los datos cargados y con una persona elegida.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, Game, Person } from '../../shared/types';
import { AccessGate } from '../shell/AccessGate';
import { Splash } from '../shell/Splash';
import { WhoPicker } from '../shell/WhoPicker';
import { api, ApiException, onUnauthorized } from './api';
import { t } from '../i18n';

export interface Store {
  data: Bootstrap;
  gameById: Map<string, Game>;
  /** Personas e invitados, para mostrar quién jugó cada partida. */
  playerById: Map<string, Person>;
  /** Recarga /bootstrap. Llamar tras cualquier cambio en el servidor. */
  refresh: () => Promise<void>;
  /** Cambio local inmediato (optimista); el siguiente refresh manda. */
  setData: (change: (data: Bootstrap) => Bootstrap) => void;
  /** Quién usa este dispositivo. */
  me: Person;
  setMe: (personId: string) => void;
  /** Abre el selector de persona. */
  pickMe: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore fuera de StoreProvider');
  return store;
}

const ME_KEY = 'meepler.me';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setState] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<ApiException | null>(null);
  const [meId, setMeId] = useState(() => localStorage.getItem(ME_KEY));
  const [picking, setPicking] = useState(false);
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
    void refresh();
    // Al volver a la app, traer lo que se haya cambiado desde otro móvil.
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    const off = onUnauthorized(() => setError(new ApiException(401, t('Código de acceso incorrecto'))));
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      off();
    };
  }, [refresh]);

  const setMe = useCallback((personId: string) => {
    localStorage.setItem(ME_KEY, personId);
    setMeId(personId);
    setPicking(false);
  }, []);

  const me = data?.people.find((p) => p.id === meId);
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
          }
        : null,
    [data, me, gameById, playerById, refresh, setMe],
  );

  if (error?.status === 401) return <AccessGate onSubmit={refresh} />;
  if (!data) return <Splash error={error?.message} onRetry={refresh} />;
  if (!store) return <WhoPicker people={data.people} onPick={setMe} />;
  return (
    <StoreContext.Provider value={store}>
      {children}
      {picking && <WhoPicker people={data.people} current={store.me.id} onPick={setMe} onClose={() => setPicking(false)} />}
    </StoreContext.Provider>
  );
}
