// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Plano de un muro: cómo están colocadas las estanterías entre sí, a escala. En modo edición se
// arrastran (ratón o dedo) con gravedad, imán y líneas guía, y se mueven con las flechas del teclado.
import { t } from '../../i18n';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { outerSizeCm } from '../../../shared/arrange';
import { boxOf, place, placeLabels, stackOf, type Box, type Direction, type PlaceMode, type Spot } from '../../../shared/wall';
import type { Game, Shelf } from '../../../shared/types';
import { cx } from '../../ui/cx';
import type { ShelfView } from './model';
import { shelfViewBox, ShelfSvg } from './ShelfSvg';

const INK = '#1b1530';
/** Distancia a la que imanta, en píxeles de pantalla: más con el dedo. */
const SNAP_PX = { mouse: 10, touch: 24 } as const;
/** En pantallas pequeñas el imán no pasa de esto (si no, no se puede dejar nada cerca de otra). */
const MAX_SNAP_CM = 16;
/** Lo que hay que mover el puntero para que cuente como arrastre y no como toque. */
const SLOP_PX = { mouse: 4, touch: 9 } as const;

export { roomOf } from '../../../shared/wall';

export interface WallEdit {
  mode: PlaceMode;
  /** Al soltar: posiciones nuevas de la pila arrastrada (la primera es la que se arrastró). */
  onMove: (moves: Array<{ id: string; x: number; y: number }>) => void;
  /** Flechas del teclado sobre una estantería (con Mayúsculas, paso fino). */
  onNudge: (shelfId: string, dir: Direction, fine: boolean) => void;
  /** Al soltar en un sitio no válido (se solaparía). */
  onReject: (message: string) => void;
}

interface Props {
  /** Para lectores de pantalla: "Salón · Pared 1". */
  label: string;
  views: ShelfView[];
  gameById: Map<string, Game>;
  selectedId?: string | null;
  onSelect?: (shelfId: string) => void;
  edit?: WallEdit;
  /** Ancho mínimo de muro que se dibuja, en cm. */
  minWidthCm?: number;
}

interface Drag {
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  members: Box[];
  others: Box[];
  moved: boolean;
  spot: Spot | null;
}

const KEYS: Record<string, Direction> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

export function WallView({ label, views, gameById, selectedId, onSelect, edit, minWidthCm = 300 }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pxPerCm, setPxPerCm] = useState(1.2);

  const boxes = useMemo(() => views.map((v) => boxOf(v.shelf)), [views]);
  const frozen = useRef<{ w: number; h: number } | null>(null);
  const natural = {
    w: Math.max(minWidthCm, ...boxes.map((b) => b.x + b.w + 50)),
    h: Math.max(170, ...boxes.map((b) => b.y + b.h + 30)),
  };
  // Mientras se arrastra, el muro no cambia de tamaño (si no, cambiaría la escala bajo el dedo).
  const size = drag && frozen.current ? frozen.current : natural;
  const wallW = size.w;
  const floor = size.h;

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => setPxPerCm(el.getBoundingClientRect().width / (wallW + 24) || 1.2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [wallW]);

  // Dónde se dibuja cada estantería ahora (la pila arrastrada, en su sitio provisional).
  const at = useMemo(() => {
    const map = new Map(boxes.map((b) => [b.id, b]));
    if (drag?.spot && drag.moved) {
      const p = drag.members[0]!;
      for (const m of drag.members) map.set(m.id, { ...m, x: m.x - p.x + drag.spot.x, y: m.y - p.y + drag.spot.y });
    }
    return map;
  }, [boxes, drag]);

  // Nombres: unos 11 px en pantalla, sin bajar de 6 cm ni pasar de 16.
  const font = Math.min(16, Math.max(6, 11 / pxPerCm));
  const labels = useMemo(
    () =>
      placeLabels(
        views.map((v) => ({ ...at.get(v.shelf.id)!, name: v.shelf.name })),
        { charW: font * 0.6, pad: font * 0.5, h: font * 1.6, gap: Math.max(1.5, font * 0.25) },
      ),
    [views, at, font],
  );

  const toCm = (e: { clientX: number; clientY: number }) => {
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return { x: e.clientX, y: e.clientY };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const start = (e: ReactPointerEvent, shelf: Shelf) => {
    if (!edit || e.button > 0) return;
    e.preventDefault();
    svg.current?.setPointerCapture?.(e.pointerId);
    frozen.current = natural;
    const ids = stackOf(shelf.id, boxes);
    const p = toCm(e);
    setDrag({
      pointerId: e.pointerId,
      touch: e.pointerType === 'touch' || e.pointerType === 'pen',
      startX: p.x,
      startY: p.y,
      members: ids.map((id) => boxes.find((b) => b.id === id)!),
      others: boxes.filter((b) => !ids.includes(b.id)),
      moved: false,
      spot: null,
    });
  };

  const move = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId || !edit) return;
    const p = toCm(e);
    const dx = p.x - drag.startX;
    const dy = p.y - drag.startY;
    const kind = drag.touch ? 'touch' : 'mouse';
    const moved = drag.moved || Math.hypot(dx, dy) * pxPerCm > SLOP_PX[kind];
    if (!moved) return;
    const first = drag.members[0]!;
    const spot = place(drag.members, { x: first.x + dx, y: first.y - dy }, drag.others, { mode: edit.mode, thresholdCm: Math.min(MAX_SNAP_CM, SNAP_PX[kind] / pxPerCm) });
    setDrag({ ...drag, moved, spot });
  };

  const end = (e: ReactPointerEvent, cancelled = false) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    setDrag(null);
    const first = drag.members[0]!;
    if (cancelled) return;
    if (!drag.moved || !drag.spot) {
      onSelect?.(first.id);
      return;
    }
    const spot = drag.spot;
    if (spot.overlaps) {
      edit?.onReject(t('Ahí se solaparía con otra estantería'));
      return;
    }
    if (Math.abs(spot.x - first.x) < 0.05 && Math.abs(spot.y - first.y) < 0.05) {
      onSelect?.(first.id);
      return;
    }
    edit?.onMove(drag.members.map((m) => ({ id: m.id, x: Math.round((m.x - first.x + spot.x) * 10) / 10, y: Math.round((m.y - first.y + spot.y) * 10) / 10 })));
  };

  // Funciones estables para no volver a pintar todas las estanterías en cada movimiento.
  const live = useRef({ start, onSelect, onNudge: edit?.onNudge });
  live.current = { start, onSelect, onNudge: edit?.onNudge };
  const onDown = useCallback((e: ReactPointerEvent, shelf: Shelf) => live.current.start(e, shelf), []);
  const select = useCallback((id: string) => live.current.onSelect?.(id), []);
  const nudgeKey = useCallback((id: string, dir: Direction, fine: boolean) => live.current.onNudge?.(id, dir, fine), []);

  const dragging = new Set(drag?.moved ? drag.members.map((m) => m.id) : []);
  const order = [...views].sort((a, b) => Number(dragging.has(a.shelf.id)) - Number(dragging.has(b.shelf.id)));
  const metres = Math.floor(wallW / 100);
  const top = (b: Box) => floor - b.y - b.h;

  return (
    <svg
      ref={svg}
      className={cx('shelves-wall', edit && 'is-editable', drag?.moved && 'is-dragging')}
      viewBox={`-12 -18 ${wallW + 24} ${floor + 40}`}
      role="group"
      aria-label={t('Muro: {name}', { name: label })}
      onPointerMove={move}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
    >
      <rect x={-12} y={-18} width={wallW + 24} height={floor + 18} fill="#f7f6f5" />
      {order.map((view) => {
        const b = at.get(view.shelf.id)!;
        return (
          <WallShelf
            key={view.shelf.id}
            view={view}
            gameById={gameById}
            x={b.x}
            y={top(b)}
            selected={view.shelf.id === selectedId}
            lifted={dragging.has(view.shelf.id)}
            bad={dragging.has(view.shelf.id) && !!drag?.spot?.overlaps}
            editable={!!edit}
            onPointerDown={onDown}
            onSelect={select}
            onNudge={edit ? nudgeKey : undefined}
          />
        );
      })}

      {/* Nombres encima de todo: nunca quedan escondidos detrás de otra estantería. */}
      <g className="shelves-wall-labels">
        {labels.map((l) => {
          const view = views.find((v) => v.shelf.id === l.id)!;
          return (
            <g
              key={l.id}
              className={cx('shelves-wall-label', l.id === selectedId && 'is-selected', l.inside && 'is-inside')}
              transform={`translate(${l.x} ${floor - l.y - l.h})`}
              onPointerDown={(e) => start(e, view.shelf)}
              onClick={() => !edit && onSelect?.(l.id)}
              aria-hidden="true"
            >
              <rect className="shelves-wall-tag" width={l.w} height={l.h} rx={l.h / 2} />
              <text className="shelves-wall-name" x={font * 0.5} y={l.h / 2} dominantBaseline="central" style={{ fontSize: font }}>
                {l.text}
              </text>
            </g>
          );
        })}
      </g>

      {drag?.moved &&
        drag.spot?.guides.map((g, i) =>
          g.axis === 'x' ? (
            <line key={i} className={`shelves-guide is-${g.kind}`} x1={g.at} x2={g.at} y1={floor - g.to - 8} y2={floor - g.from + (g.from <= 0 ? 0 : 8)} />
          ) : (
            <line key={i} className={`shelves-guide is-${g.kind}`} x1={g.from - 8} x2={g.to + 8} y1={floor - g.at} y2={floor - g.at} />
          ),
        )}

      <rect x={-12} y={floor} width={wallW + 24} height={2.4} fill={INK} />
      {Array.from({ length: metres + 1 }, (_, m) => (
        <g key={m}>
          <line x1={m * 100} x2={m * 100} y1={floor} y2={floor + 6} stroke={INK} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <text className="shelves-ruler" x={m * 100 + 1.5} y={floor + 17}>{m} m</text>
        </g>
      ))}
    </svg>
  );
}

interface ShelfProps {
  view: ShelfView;
  gameById: Map<string, Game>;
  x: number;
  y: number;
  selected: boolean;
  lifted: boolean;
  bad: boolean;
  editable: boolean;
  onPointerDown: (e: ReactPointerEvent, shelf: Shelf) => void;
  onSelect?: (id: string) => void;
  onNudge?: (id: string, dir: Direction, fine: boolean) => void;
}

/** Una estantería en el muro. Memorizada: al arrastrar solo se vuelve a pintar la que se mueve. */
const WallShelf = memo(function WallShelf({ view, gameById, x, y, selected, lifted, bad, editable, onPointerDown, onSelect, onNudge }: ShelfProps) {
  const { shelf } = view;
  const vb = shelfViewBox(view, false);
  const { widthCm: w, heightCm: h } = outerSizeCm(shelf);
  return (
    <g
      className={cx('shelves-wall-shelf', selected && 'is-selected', editable && 'is-draggable', lifted && 'is-lifted')}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${shelf.name}: ${shelf.cols} × ${shelf.rows}${editable ? `. ${t('Flechas para moverla')}` : ''}`}
      onPointerDown={(e) => onPointerDown(e, shelf)}
      onClick={() => !editable && onSelect?.(shelf.id)}
      onKeyDown={(e) => {
        const dir = KEYS[e.key];
        if (dir && onNudge) {
          e.preventDefault();
          onNudge(shelf.id, dir, e.shiftKey);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(shelf.id);
        }
      }}
    >
      {(selected || bad) && (
        <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={3} fill="none" stroke={bad ? 'var(--tomato)' : 'var(--grape)'} strokeWidth={3} strokeDasharray={bad ? '6 4' : undefined} vectorEffect="non-scaling-stroke" />
      )}
      <ShelfSvg view={view} gameById={gameById} labels={false} names="plate" frame={{ x: x + vb.x, y: y + vb.y, width: vb.w, height: vb.h }} />
    </g>
  );
});
