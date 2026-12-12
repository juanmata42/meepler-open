// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Sonidos sintetizados con WebAudio: sin ficheros. El silencio se recuerda por dispositivo.
import { useSyncExternalStore } from 'react';

export type SoundName = 'take' | 'return' | 'yes' | 'no' | 'match' | 'log';

interface Note {
  /** Hz inicial y final. */
  from: number;
  to?: number;
  at?: number;
  len: number;
  type?: OscillatorType;
  gain?: number;
}

const SOUNDS: Record<SoundName, Note[]> = {
  take: [{ from: 320, to: 660, len: 0.14, type: 'triangle' }, { from: 990, at: 0.1, len: 0.08 }],
  return: [{ from: 520, to: 220, len: 0.14, type: 'triangle' }, { from: 140, to: 90, at: 0.12, len: 0.09, gain: 0.35 }],
  yes: [{ from: 523, len: 0.09 }, { from: 784, at: 0.08, len: 0.14 }],
  no: [{ from: 260, to: 170, len: 0.18, type: 'square', gain: 0.07 }],
  match: [523, 659, 784, 1047].map((from, i) => ({ from, at: i * 0.09, len: i === 3 ? 0.4 : 0.14, type: 'triangle' as const })),
  log: [{ from: 180, to: 120, len: 0.07, gain: 0.35 }, { from: 880, at: 0.07, len: 0.12, type: 'triangle' }],
};

const MUTE_KEY = 'meepler.muted';
const listeners = new Set<() => void>();
export const isMuted = () => localStorage.getItem(MUTE_KEY) === '1';
export function setMuted(muted: boolean) {
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  listeners.forEach((l) => l());
}
export const useMuted = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, isMuted);

let context: AudioContext | undefined;

/** Llamar desde un gesto del usuario (toque o clic), o el navegador no dejará sonar. */
export function playSound(name: SoundName) {
  if (isMuted() || typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  void context.resume();
  for (const { from, to, at = 0, len, type = 'sine', gain = 0.18 } of SOUNDS[name]) {
    const start = context.currentTime + at;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + len);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + len);
    osc.connect(amp).connect(context.destination);
    osc.start(start);
    osc.stop(start + len + 0.02);
  }
}
