// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Quién empieza: cada uno pone un dedo en la pantalla y, cuando nadie entra ni sale, se sortea.
import { useEffect, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { playSound } from '../../lib/sound';
import { Button } from '../../ui';
import { t } from '../../i18n';

/** Tiempo con los mismos dedos puestos antes de sortear. */
const WAIT_MS = 2500;
const COLORS = ['#ff5a3c', '#5b3bf0', '#2bd4a4', '#ffc93c', '#ff6fb5', '#38b6ff', '#8bd436', '#ff9a1f', '#c9beff', '#ffffff'];

interface Finger {
  id: number;
  x: number;
  y: number;
  color: string;
}

export function FirstPlayer({ onClose }: { onClose: () => void }) {
  const [fingers, setFingers] = useState<Finger[]>([]);
  const [winner, setWinner] = useState<Finger | null>(null);
  const ids = fingers.map((f) => f.id).join();

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // La cuenta empieza de cero cada vez que entra o sale un dedo.
  useEffect(() => {
    if (winner || fingers.length < 2) return;
    const timer = window.setTimeout(() => {
      setWinner(fingers[Math.floor(Math.random() * fingers.length)]!);
      playSound('match');
      navigator.vibrate?.([80, 40, 160]);
    }, WAIT_MS);
    return () => window.clearTimeout(timer);
    // Solo importa quién está puesto, no dónde.
  }, [ids, winner]);

  const down = (e: PointerEvent) => {
    if (winner) return;
    const { pointerId, clientX: x, clientY: y } = e;
    setFingers((all) => {
      const color = COLORS.find((c) => !all.some((f) => f.color === c)) ?? COLORS[0]!;
      return [...all.filter((f) => f.id !== pointerId), { id: pointerId, x, y, color }];
    });
    playSound('take');
  };
  const move = (e: PointerEvent) => {
    const { pointerId, clientX: x, clientY: y } = e;
    setFingers((all) => (all.some((f) => f.id === pointerId) ? all.map((f) => (f.id === pointerId ? { ...f, x, y } : f)) : all));
  };
  const up = (e: PointerEvent) => {
    const { pointerId } = e;
    setFingers((all) => all.filter((f) => f.id !== pointerId));
  };

  const shown = winner ? [winner] : fingers;
  return createPortal(
    <div
      className="first-player"
      role="dialog"
      aria-modal="true"
      aria-label={t('Seleccionar jugador inicial')}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="first-player-text" role="status">
        <h2>{winner ? t('¡Empieza este dedo!') : fingers.length < 2 ? t('Poned cada uno un dedo') : t('Quietos…')}</h2>
        {!winner && fingers.length < 2 && <p>{t('En una pantalla táctil, a partir de dos dedos.')}</p>}
      </div>
      {shown.map((f) => (
        <span
          key={f.id}
          className={winner ? 'first-finger is-winner' : fingers.length > 1 ? 'first-finger is-waiting' : 'first-finger'}
          style={{ left: f.x, top: f.y, background: f.color, color: f.color }}
          aria-hidden="true"
        />
      ))}
      <div className="first-player-actions" onPointerDown={(e) => e.stopPropagation()}>
        {winner && <Button variant="die" onClick={() => { setWinner(null); setFingers([]); }}>{t('Otra vez')}</Button>}
        <Button variant="line" onClick={onClose}>{t('Cerrar')}</Button>
      </div>
    </div>,
    document.body,
  );
}
