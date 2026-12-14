// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// La pared entera, a escala y con los nombres: se acerca (dos dedos, rueda, botones o teclado), se
// arrastra y se tocan las cajas como en la vista de una estantería. El zoom cambia el viewBox, así que
// las letras salen siempre nítidas y no hace falta volver a pintar las cajas.
import { t } from '../../i18n';
import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent,
} from 'react';
import { cellOriginCm } from '../../../shared/arrange';
import { boxOf } from '../../../shared/wall';
import type { Game } from '../../../shared/types';
import { cx } from '../../ui/cx';
import type { CellView, ShelfView } from './model';
import { ShelfSvg, shelfViewBox } from './ShelfSvg';
import { cameraOn, clampCamera, fitCamera, fitScale, MAX_SCALE, panBy, viewBoxOf, zoomAt, type Area, type Camera, type Size } from './wallZoom';

const INK = '#1b1530';
/** Aire alrededor de los muebles, en cm. */
const AIR = 5;
/** Lo que hay que mover el puntero para que cuente como arrastre y no como toque. */
const SLOP_PX = { mouse: 4, touch: 9 };
/** Con el dedo, por debajo de esta escala (px por cm) las cajas son demasiado finas: el toque acerca. */
const TAP_SCALE = 3.2;
/** Trozo de muro que se encuadra al acercar de un toque o al buscar, en cm: algo más que un hueco. */
const CLOSE_UP_CM = 52;
const STEP = 1.6;

export interface WallSpot { shelfId: string; col: number; row: number; gameId?: string }

interface Props {
  /** Para lectores de pantalla: "Salón · Pared 1". */
  label: string;
  views: ShelfView[];
  gameById: Map<string, Game>;
  onPick: (gameId: string, element: Element) => void;
  onFront: (cell: CellView, element: Element) => void;
  openCell?: WallSpot | null;
  ghostGameId?: string | null;
  landedGameId?: string | null;
  /** Lo buscado: se encuadra y se enciende. */
  lit?: WallSpot | null;
}

export function WallExplorer({ label, views, gameById, onPick, onFront, openCell, ghostGameId, landedGameId, lit }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const size = useRef<Size>({ w: 1, h: 1 });
  const camera = useRef<Camera | null>(null);
  const animation = useRef(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ x: 0, y: 0, moved: false, touch: false });
  const [zoom, setZoom] = useState({ in: false, max: false });

  const boxes = useMemo(() => new Map(views.map((v) => [v.shelf.id, boxOf(v.shelf)])), [views]);
  /** Los muebles en coordenadas del SVG (y hacia abajo, suelo en 0). */
  const wall = useMemo<Area>(() => {
    const all = [...boxes.values()];
    const x = Math.min(...all.map((b) => b.x)) - AIR;
    const top = Math.max(...all.map((b) => b.y + b.h)) + AIR;
    return { x, y: -top, w: Math.max(...all.map((b) => b.x + b.w)) + AIR - x, h: top + AIR };
  }, [boxes]);

  const show = useCallback((next: Camera) => {
    camera.current = next;
    svg.current?.setAttribute('viewBox', viewBoxOf(next, size.current));
    const now = { in: next.scale > fitScale(wall, size.current) * 1.01, max: next.scale >= MAX_SCALE * 0.99 };
    setZoom((old) => (old.in === now.in && old.max === now.max ? old : now));
  }, [wall]);

  const stop = () => cancelAnimationFrame(animation.current);
  const glide = useCallback((to: Camera) => {
    stop();
    const from = camera.current;
    if (!from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return show(to);
    const began = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - began) / 320));
      const k = 1 - (1 - p) ** 3;
      // La escala va en proporción, para que acercarse se note parejo.
      show({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, scale: from.scale * (to.scale / from.scale) ** k });
      if (p < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }, [show]);
  useEffect(() => stop, []);

  // Al cambiar de tamaño: si se veía todo, se sigue viendo todo; si no, se queda donde estaba.
  useLayoutEffect(() => {
    const el = frame.current!;
    const measure = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      const whole = !camera.current || camera.current.scale <= fitScale(wall, size.current) * 1.01;
      size.current = { w: el.clientWidth, h: el.clientHeight };
      show(whole ? fitCamera(wall, size.current) : clampCamera(camera.current!, wall, size.current));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [wall, show]);

  /** Encuadra algo más que un hueco alrededor de un punto del muro. */
  const closeUp = (x: number, y: number) =>
    glide(cameraOn({ x: x - CLOSE_UP_CM / 2, y: y - CLOSE_UP_CM / 2, w: CLOSE_UP_CM, h: CLOSE_UP_CM }, wall, size.current));

  // Lo buscado: se encuadra su caja (o su hueco).
  const litHere = lit && boxes.has(lit.shelfId) ? lit : null;
  useEffect(() => {
    if (!litHere) return;
    const view = views.find((v) => v.shelf.id === litHere.shelfId)!;
    const cell = view.cells.find((c) => c.col === litHere.col && c.row === litHere.row);
    if (!cell) return;
    const b = boxes.get(litHere.shelfId)!;
    const o = cellOriginCm(view.shelf, litHere.col, litHere.row);
    const found = cell.layout.boxes.find((box) => box.gameId === litHere.gameId && !box.overflow);
    closeUp(b.x + o.x + (found ? found.x + found.widthCm / 2 : cell.cap.widthCm / 2), -(b.y + b.h) + o.y + cell.cap.heightCm / 2);
    frame.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Solo al encender algo nuevo, no cada vez que cambian los datos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [litHere]);

  const pointIn = (e: { clientX: number; clientY: number }) => {
    const el = frame.current!;
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left - el.clientLeft, y: e.clientY - r.top - el.clientTop };
  };

  // Rueda (y pellizco del trackpad). Con todo a la vista, alejar deja pasar el scroll de la página.
  useEffect(() => {
    const el = frame.current!;
    const onWheel = (e: WheelEvent) => {
      const c = camera.current;
      if (!c || !e.deltaY) return;
      if (e.deltaY > 0 && c.scale <= fitScale(wall, size.current) * 1.01 && !e.ctrlKey) return;
      e.preventDefault();
      stop();
      const pixels = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
      show(zoomAt(c, Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.0022)), pointIn(e), wall, size.current));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [wall, show]);

  const down = (e: PointerEvent) => {
    if (e.button > 0) return;
    stop();
    if (!pointers.current.size) gesture.current = { x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType !== 'mouse' };
    pointers.current.set(e.pointerId, pointIn(e));
  };
  const move = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = pointIn(e);
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    const g = gesture.current;
    if (!other && !g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < SLOP_PX[g.touch ? 'touch' : 'mouse']) return;
    // Se captura al empezar a mover, no al tocar: si no, la caja no recibiría el toque.
    if (!frame.current!.hasPointerCapture(e.pointerId)) frame.current!.setPointerCapture(e.pointerId);
    g.moved = true;
    pointers.current.set(e.pointerId, now);
    if (!other) return show(panBy(camera.current!, now.x - before.x, now.y - before.y, wall, size.current));
    const spread = (p: { x: number; y: number }) => Math.max(10, Math.hypot(p.x - other.x, p.y - other.y));
    const panned = panBy(camera.current!, (now.x - before.x) / 2, (now.y - before.y) / 2, wall, size.current);
    show(zoomAt(panned, spread(now) / spread(before), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, wall, size.current));
  };
  const up = (e: PointerEvent) => void pointers.current.delete(e.pointerId);

  // Tras arrastrar no se saca ninguna caja; con el dedo y de lejos, el toque acerca ahí.
  const click = (e: MouseEvent) => {
    if (e.detail === 0) return; // teclado o lector de pantalla
    const g = gesture.current;
    if (g.moved) {
      g.moved = false;
      e.stopPropagation();
    } else if (g.touch && camera.current!.scale < TAP_SCALE) {
      e.stopPropagation();
      const p = pointIn(e);
      const c = camera.current!;
      closeUp(c.x + (p.x - size.current.w / 2) / c.scale, c.y + (p.y - size.current.h / 2) / c.scale);
    }
  };

  const step = (factor: number) => glide(zoomAt(camera.current!, factor, { x: size.current.w / 2, y: size.current.h / 2 }, wall, size.current));
  const whole = () => glide(fitCamera(wall, size.current));
  const key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pan: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const by = pan[e.key];
    if (e.key === '+' || e.key === '=') step(STEP);
    else if (e.key === '-') step(1 / STEP);
    else if (e.key === '0') whole();
    else if (by && zoom.in) glide(panBy(camera.current!, by[0] * size.current.w * 0.25, by[1] * size.current.h * 0.25, wall, size.current));
    else return;
    e.preventDefault();
  };
  // Con el tabulador, la caja enfocada se trae a la vista.
  const focus = (e: FocusEvent) => {
    if (!zoom.in || !e.target.matches('[role="button"]:focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    const p = pointIn({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    const { w, h } = size.current;
    if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) glide(panBy(camera.current!, w / 2 - p.x, h / 2 - p.y, wall, size.current));
  };

  return (
    <div className="shelves-explore" style={{ '--wall-ratio': `${wall.w} / ${wall.h}` } as CSSProperties}>
      <div
        ref={frame}
        className={cx('shelves-explore-view', zoom.in && 'is-zoomed')}
        role="group"
        tabIndex={0}
        aria-label={t('Muro: {name}', { name: label })}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={(e) => !gesture.current.moved && up(e)}
        onClickCapture={click}
        onKeyDown={key}
        onFocus={focus}
      >
        <svg ref={svg} className="shelves-explore-svg">
          <rect x={wall.x - 2000} y={0} width={wall.w + 4000} height={2.4} fill={INK} />
          {views.map((view) => {
            const b = boxes.get(view.shelf.id)!;
            const vb = shelfViewBox(view, false);
            const here = (spot?: WallSpot | null) => (spot?.shelfId === view.shelf.id ? spot : null);
            return (
              <ShelfSvg
                key={view.shelf.id}
                view={view}
                gameById={gameById}
                labels={false}
                onPick={onPick}
                onFront={onFront}
                openCell={here(openCell)}
                ghostGameId={ghostGameId}
                landedGameId={landedGameId}
                litCell={here(lit)}
                litGameId={here(lit)?.gameId}
                frame={{ x: b.x + vb.x, y: -(b.y + b.h) + vb.y, width: vb.w, height: vb.h }}
              />
            );
          })}
        </svg>
      </div>
      <div className="shelves-zoom">
        <button type="button" onClick={() => step(STEP)} disabled={zoom.max} aria-label={t('Acercar')} title={t('Acercar')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button type="button" onClick={() => step(1 / STEP)} disabled={!zoom.in} aria-label={t('Alejar')} title={t('Alejar')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <button type="button" onClick={whole} disabled={!zoom.in} aria-label={t('Ver toda la pared')} title={t('Ver toda la pared')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>
      </div>
    </div>
  );
}
