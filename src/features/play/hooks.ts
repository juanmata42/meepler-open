// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** Lo que dice el navegador. Un fallo de red (ApiException 0) también cuenta como sin conexión. */
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);

/**
 * Llama a `task` cada `ms` mientras `enabled`. Se pausa con la app en segundo plano y vuelve a
 * llamar en cuanto se vuelve a ella o recupera la conexión.
 */
export function usePolling(task: () => Promise<unknown>, ms: number, enabled = true) {
  const current = useRef(task);
  current.current = task;

  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    let stopped = false;
    let running = false;
    const tick = async () => {
      window.clearTimeout(timer);
      if (stopped) return;
      if (document.visibilityState === 'visible' && !running) {
        running = true;
        try {
          await current.current();
        } catch {
          // Quien llama decide qué enseñar; aquí solo se sigue intentando.
        } finally {
          running = false;
        }
      }
      if (!stopped) timer = window.setTimeout(tick, ms);
    };
    const now = () => void tick();
    void tick();
    document.addEventListener('visibilitychange', now);
    window.addEventListener('online', now);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', now);
      window.removeEventListener('online', now);
    };
  }, [ms, enabled]);
}

/** Valor que cambia cada `ms` (para textos con la hora). */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
