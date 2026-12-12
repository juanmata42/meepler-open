// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Avisos breves: const toast = useToast(); toast('Guardado'); toast('No se pudo', 'error').
import { AnimatePresence, motion } from 'motion/react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { cx } from './cx';

type Toast = (message: string, tone?: 'ok' | 'error') => void;
const ToastContext = createContext<Toast>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ message: string; tone: string; key: number } | null>(null);
  const timer = useRef<number>(undefined);
  const show = useCallback<Toast>((message, tone = 'ok') => {
    window.clearTimeout(timer.current);
    setCurrent({ message, tone, key: Date.now() });
    timer.current = window.setTimeout(() => setCurrent(null), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-root" aria-live="polite">
        <AnimatePresence>
          {current && (
            <motion.div
              key={current.key}
              className={cx('toast', current.tone === 'error' && 'toast-error')}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {current.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
