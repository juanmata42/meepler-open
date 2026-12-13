// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Visita guiada para la casa (nunca para invitados): se ofrece la primera vez en cada dispositivo,
// se puede saltar en cualquier momento y repetir desde Ajustes. Solo navega y resalta: no cambia datos.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useStore } from '../../lib/store';
import { Button } from '../../ui';
import { TOUR_STEPS } from './steps';
import { t } from '../../i18n';
import './tour.css';

const KEY = 'meepler.tour';
const PAD = 6;

const TourContext = createContext<() => void>(() => {});
/** Empieza la visita (desde Ajustes). */
export const useStartTour = () => useContext(TourContext);
const TouringContext = createContext(false);
/** Con la visita en marcha no se abren otros avisos encima. */
export const useTouring = () => useContext(TouringContext);

export function TourProvider({ children }: { children: ReactNode }) {
  const { limited } = useStore();
  const [step, setStep] = useState<number | null>(null);
  const [offer, setOffer] = useState(() => localStorage.getItem(KEY) === null);
  const start = useCallback(() => {
    setOffer(false);
    setStep(0);
  }, []);
  const finish = useCallback((how: 'done' | 'skipped') => {
    localStorage.setItem(KEY, how);
    setOffer(false);
    setStep(null);
  }, []);

  return (
    <TourContext.Provider value={start}>
    <TouringContext.Provider value={!limited && step !== null}>
      {children}
      {!limited && step === null && offer && (
        <div className="tour-offer card" role="dialog" aria-label={t('Visita guiada')}>
          <strong>{t('¿Os enseño dónde está cada cosa?')}</strong>
          <span className="muted">{t('Una visita de un minuto por las pantallas. No cambia nada.')}</span>
          <div className="row">
            <Button size="sm" onClick={start}>{t('Ver la visita')}</Button>
            <Button size="sm" variant="ghost" onClick={() => finish('skipped')}>{t('Ahora no')}</Button>
          </div>
        </div>
      )}
      {!limited && step !== null && (
        <TourStepView
          index={step}
          onBack={() => setStep(Math.max(0, step - 1))}
          onNext={() => (step + 1 < TOUR_STEPS.length ? setStep(step + 1) : finish('done'))}
          onSkip={() => finish('skipped')}
        />
      )}
    </TouringContext.Provider>
    </TourContext.Provider>
  );
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

function TourStepView({ index, onBack, onNext, onSkip }: { index: number; onBack: () => void; onNext: () => void; onSkip: () => void }) {
  const step = TOUR_STEPS[index]!;
  const location = useLocation();
  const navigate = useNavigate();
  const [box, setBox] = useState<Box | null>(null);
  const [searched, setSearched] = useState(false);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  const next = useRef<HTMLButtonElement>(null);
  const here = location.pathname === step.route;

  useEffect(() => {
    if (!here) navigate(step.route);
  }, [here, navigate, step.route]);

  // Busca el elemento unos instantes (la pantalla puede tardar en pintarse) y lo sigue al hacer scroll.
  useLayoutEffect(() => {
    setBox(null);
    setSearched(false);
    if (!here) return;
    let frame = 0;
    let tries = 0;
    let element: Element | null = null;
    const measure = () => {
      setView({ w: window.innerWidth, h: window.innerHeight });
      if (!element?.isConnected) return setBox(null);
      const r = element.getBoundingClientRect();
      setBox(r.width || r.height ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null);
    };
    const find = () => {
      element = document.querySelector(`[data-tour="${step.target}"]`);
      if (element) {
        const r = element.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) element.scrollIntoView({ block: 'center', inline: 'nearest' });
        measure();
        setSearched(true);
      } else if (++tries < 20) frame = requestAnimationFrame(find);
      else setSearched(true);
    };
    find();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [here, step.target]);

  useEffect(() => {
    if (searched) next.current?.focus({ preventScroll: true });
  }, [searched, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
      if (e.key === 'ArrowRight') onNext();
      if (e.key === 'ArrowLeft') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack, onNext, onSkip]);

  // La tarjeta, debajo del elemento si cabe; si no, encima; sin elemento, centrada.
  const width = Math.min(340, view.w - 24);
  const style: CSSProperties = { width };
  if (box) {
    style.left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), view.w - width - 12);
    const below = view.h - (box.top + box.height);
    if (below >= 190) style.top = Math.min(box.top + box.height + 10, view.h - 190);
    else style.bottom = Math.min(Math.max(12, view.h - box.top + 10), view.h - 190);
  } else {
    style.left = (view.w - width) / 2;
    style.top = Math.max(12, view.h / 2 - 100);
  }

  return (
    <div className="tour-root">
      {/* Tapa la app: durante la visita no se toca nada. */}
      <div className={box ? 'tour-scrim' : 'tour-scrim is-dark'} />
      {box && <div className="tour-spot" style={box} />}
      {searched && (
        <div className="tour-card card" role="dialog" aria-modal="true" aria-labelledby="tour-title" style={style}>
          <span className="tour-count">{t('{n} de {total}', { n: index + 1, total: TOUR_STEPS.length })}</span>
          <h2 id="tour-title">{step.title}</h2>
          <p>{step.text}</p>
          <div className="tour-actions">
            <Button size="sm" variant="ghost" onClick={onSkip}>{t('Saltar')}</Button>
            {index > 0 && <Button size="sm" variant="line" onClick={onBack}>{t('Atrás')}</Button>}
            <Button size="sm" ref={next} onClick={onNext}>{index + 1 < TOUR_STEPS.length ? t('Siguiente') : t('Terminar')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
