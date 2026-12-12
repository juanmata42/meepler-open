// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Una estantería de frente, a escala real (unidades del SVG = cm), con sus cajas, decoración y huecos cerrados.
import { t, tn } from '../../i18n';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { cellLabel, cellOriginCm, frontRegions, outerSizeCm, shapeOf, type LaidBox } from '../../../shared/arrange';
import type { DecorZone, Game } from '../../../shared/types';
import { spineText, textWidthEm } from './spine';
import { cx } from '../../ui/cx';
import { ItemArt, itemAspect, itemText } from './items';
import type { CellView, ShelfView } from './model';

const INK = '#1b1530';

interface Props {
  view: ShelfView;
  gameById: Map<string, Game>;
  /** Letras de columna y números de fila. */
  labels?: boolean;
  /** Nombres en los lomos ('plate': solo el cartel, para escalas pequeñas). */
  names?: boolean | 'plate';
  /** Al tocar una caja. */
  onPick?: (gameId: string, element: Element) => void;
  /** Al tocar un cajón o una vitrina (portada): se abre. */
  onFront?: (cell: CellView, element: Element) => void;
  /** Hueco abierto ahora (su cajón o su puerta se ven abiertos). */
  openCell?: { col: number; row: number } | null;
  /** Al tocar un hueco (para mover cajas o editar). */
  onCell?: (cell: CellView) => void;
  /** Hueco iluminado (búsqueda). */
  litCell?: { col: number; row: number } | null;
  litGameId?: string | null;
  /** Caja que está fuera: se ve su hueco vacío. */
  ghostGameId?: string | null;
  /** Caja que acaba de volver: rebota. */
  landedGameId?: string | null;
  /** Cajas marcadas (las que se mueven en una propuesta). */
  marked?: Set<string>;
  /** Huecos seleccionados (editor, mover). */
  selected?: (cell: CellView) => boolean;
  /** Lo que se pinta encima de cada hueco (editor). */
  overlay?: (cell: CellView, size: { w: number; h: number }) => ReactNode;
  className?: string;
  title?: string;
  /** Para meterla dentro de otro SVG (la pared). */
  frame?: { x: number; y: number; width: number; height: number };
}

const MARGIN = { left: 6, top: 6, right: 2.4, bottom: 3.2 };

export function shelfViewBox(view: ShelfView, labels = true) {
  const { widthCm, heightCm } = outerSizeCm(view.shelf);
  const left = labels ? MARGIN.left : 1;
  const top = labels ? MARGIN.top : 1;
  return { x: -left, y: -top, w: widthCm + left + MARGIN.right, h: heightCm + top + MARGIN.bottom };
}

export function ShelfSvg(props: Props) {
  const { view, labels = true, className, title } = props;
  const { shelf, palette } = view;
  const { widthCm, heightCm } = outerSizeCm(shelf);
  const vb = shelfViewBox(view, labels);
  const lit = props.litCell;

  return (
    <svg
      className={cx('shelves-svg', className)}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      {...props.frame}
      overflow="visible"
      role="group"
      aria-label={title ?? t('Estantería {name}', { name: shelf.name })}
    >
      <defs>
        <pattern id={`hatch-${shelf.id}`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.1" height="2.4" fill={INK} opacity="0.18" />
        </pattern>
      </defs>
      {/* sombra dura y marco */}
      <rect x={1.4} y={1.4} width={widthCm} height={heightCm} rx={1.6} fill={INK} />
      <rect x={0} y={0} width={widthCm} height={heightCm} rx={1.6} fill={palette.frame} stroke={INK} strokeWidth={3} vectorEffect="non-scaling-stroke" />

      {labels &&
        Array.from({ length: shelf.cols }, (_, col) => {
          const o = cellOriginCm(shelf, col, 0);
          return (
            <text key={`c${col}`} className="shelves-axis" x={o.x + shelf.colWidthsCm[col]! / 2} y={-1.8} textAnchor="middle">
              {String.fromCharCode(65 + col)}
            </text>
          );
        })}
      {labels &&
        Array.from({ length: shelf.rows }, (_, row) => {
          const o = cellOriginCm(shelf, 0, row);
          return (
            <text key={`r${row}`} className="shelves-axis" x={-2.6} y={o.y + shelf.rowHeightsCm[row]! / 2 + 1} textAnchor="middle">
              {row + 1}
            </text>
          );
        })}

      {view.cells.map((cell) => (
        <Cell key={`${cell.col}-${cell.row}`} cell={cell} {...props} />
      ))}

      {lit && (() => {
        const o = cellOriginCm(shelf, lit.col, lit.row);
        return (
          <rect
            className="shelves-lit"
            x={o.x - 0.9} y={o.y - 0.9}
            width={shelf.colWidthsCm[lit.col]! + 1.8} height={shelf.rowHeightsCm[lit.row]! + 1.8}
            rx={1.4} fill="none" stroke="var(--tomato)" strokeWidth={5} vectorEffect="non-scaling-stroke"
          />
        );
      })()}
    </svg>
  );
}

function Cell({ cell, gameById, names = true, onPick, onCell, onFront, openCell, ghostGameId, landedGameId, litGameId, marked, selected, overlay, view }: Props & { cell: CellView }) {
  const { shelf, col, row, cap, layout } = cell;
  const o = cellOriginCm(shelf, col, row);
  const w = cap.widthCm;
  const h = cap.heightCm;
  const blocked = cap.blocked;
  const bottom = o.y + h;
  const clipId = `clip-${shelf.id}-${col}-${row}`;
  const isSelected = selected?.(cell);
  const vitrine = blocked === 'vitrine';
  /** Cajón o caja: se abre y lo de dentro solo se ve abierto. */
  const drawer = blocked === 'drawer' || blocked === 'box';
  const isOpen = !!openCell && openCell.col === col && openCell.row === row;
  const front = cap.front;
  /** En la vitrina se ve lo de dentro; tras cajón, puerta o lo no usable, no. */
  const seeInside = !blocked || vitrine;

  return (
    <g className={cx('shelves-cell', isSelected && 'is-selected')}>
      <clipPath id={clipId}>
        <rect x={o.x} y={o.y - 6} width={w} height={h + 6} />
      </clipPath>
      <rect
        x={o.x} y={o.y} width={w} height={h} rx={0.9}
        fill={drawer || blocked === 'door' ? '#ffffff' : view.palette.inner}
      />
      {seeInside && <rect x={o.x} y={o.y} width={w} height={Math.min(1.3, h)} fill={INK} opacity={0.16} />}
      {blocked === 'other' && <rect x={o.x} y={o.y} width={w} height={h} fill={`url(#hatch-${shelf.id})`} />}

      {/* decoración */}
      {seeInside && cap.decor.map((zone) => <DecorArt key={zone.id} zone={zone} x={o.x} w={w} h={h} bottom={bottom} />)}

      {/* cajas */}
      <g clipPath={`url(#${clipId})`}>
        {layout.boxes.map((box) => {
          const game = gameById.get(box.gameId);
          if (!game) return null;
          return (
            <Box
              key={box.gameId}
              box={box}
              game={game}
              x={o.x + box.x}
              y={bottom - box.y - box.heightCm}
              names={names}
              ghost={ghostGameId === box.gameId}
              landed={landedGameId === box.gameId}
              lit={litGameId === box.gameId}
              marked={marked?.has(box.gameId)}
              hidden={!seeInside}
              onPick={onPick}
            />
          );
        })}
      </g>

      {front && <Front cell={cell} x={o.x} y={o.y} w={w} h={h} open={isOpen} />}

      {/* decoración delante: encima de los lomos, sin taparlos del todo y sin quitar el toque a lo de detrás */}
      {cell.front.map((zone) => <DecorArt key={zone.id} zone={zone} x={o.x} w={w} h={h} bottom={bottom} inFront />)}

      {layout.overflow.length > 0 && cap.holdsGames && (
        <g className="shelves-warn">
          <circle cx={o.x + w - 2.6} cy={o.y + 2.8} r={2} fill="var(--tomato)" stroke={INK} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <text x={o.x + w - 2.6} y={o.y + 3.9} textAnchor="middle" className="shelves-warn-text">!</text>
          <title>{tn(layout.overflow.length, '{n} no cabe según sus medidas', '{n} no caben según sus medidas')}</title>
        </g>
      )}

      <rect
        className="shelves-cell-frame"
        x={o.x} y={o.y} width={w} height={h} rx={0.9}
        fill="none" stroke={INK} strokeWidth={2.5} vectorEffect="non-scaling-stroke"
      />
      {onFront && (drawer || vitrine) && (
        <rect
          className="shelves-front-hit"
          x={o.x} y={o.y} width={w} height={h} rx={0.9}
          role="button"
          tabIndex={0}
          aria-label={`${
            blocked === 'box'
              ? t('Abrir la caja {cell}', { cell: cellLabel(col, row) })
              : drawer
                ? t('Abrir el cajón {cell}', { cell: cellLabel(col, row) })
                : t('Abrir la vitrina {cell}', { cell: cellLabel(col, row) })
          }${cell.items.length ? `: ${tn(cell.items.length, '{n} juego', '{n} juegos')}` : ''}`}
          onClick={(e) => onFront(cell, e.currentTarget)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onFront(cell, e.currentTarget))}
        />
      )}
      {overlay && <g transform={`translate(${o.x} ${o.y})`}>{overlay(cell, { w, h })}</g>}
      {onCell && (
        <rect
          className="shelves-cell-hit"
          x={o.x} y={o.y} width={w} height={h} rx={0.9}
          role="button"
          tabIndex={0}
          aria-label={t('Hueco {cell}', { cell: cellLabel(col, row) })}
          aria-pressed={isSelected}
          onClick={() => onCell(cell)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onCell(cell))}
        />
      )}
    </g>
  );
}

/** Frente del hueco: cajones con tirador, vitrina (cristal, baldas y luz), puerta o tramado. */
/** Los objetos de una zona de decoración, todos a la misma altura (pueden solaparse un poco a lo ancho). */
function DecorArt({ zone, x: cellX, w, h, bottom, inFront }: { zone: DecorZone; x: number; w: number; h: number; bottom: number; inFront?: boolean }) {
  const zw = Math.min(zone.widthCm ?? w, w);
  const zh = Math.min(zone.heightCm ?? h, h);
  const zx = zone.side === 'left' ? cellX : cellX + w - zw;
  const total = zone.items.reduce((sum, i) => sum + itemAspect(i.type), 0) || 1;
  // Delante, como mucho algo más de media altura: los lomos se siguen viendo por encima.
  const ih = Math.min(zh * 0.82, h - 1, ((zw - 1) * 1.3) / total, inFront ? h * 0.58 : Infinity);
  const span = Math.min(zw - 1, ih * total);
  const squeeze = span / (ih * total);
  let x = zx + (zw - span) / 2;
  return (
    <g className={cx('shelves-decor', inFront && 'is-front')} aria-label={inFront ? t('{items} (delante)', { items: zone.items.map(itemText).join(', ') }) : zone.items.map(itemText).join(', ')}>
      {zone.items.map((item) => {
        const slot = ih * itemAspect(item.type) * squeeze;
        const iw = ih * itemAspect(item.type);
        const ix = x + (slot - iw) / 2 - ih * (1 - itemAspect(item.type)) / 2;
        const node = (
          <g key={item.id}>
            <ItemArt type={item.type} color={item.color} x={ix} y={bottom - ih + (inFront ? 0.6 : 0)} size={ih} title={itemText(item)} />
            {(item.qty ?? 1) > 1 && ih > 6 && (
              <text className="shelves-qty" x={ix + ih * 0.85} y={bottom - ih * 0.8} textAnchor="middle" style={{ fontSize: Math.min(3, ih * 0.3) }}>×{item.qty}</text>
            )}
          </g>
        );
        x += slot;
        return node;
      })}
    </g>
  );
}

function Front({ cell, x, y, w, h, open }: { cell: CellView; x: number; y: number; w: number; h: number; open: boolean }) {
  const f = cell.cap.front!;
  const bottom = y + h;
  const thin = { stroke: INK, strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' as const };
  const full = cell.items.length + (f.contents?.length ?? 0) > 0;
  const dot = full && (
    <circle cx={x + w - 2.4} cy={y + h - 2.4} r={1.3} fill="var(--die)" {...thin}>
      <title>{t('Con cosas dentro')}</title>
    </circle>
  );
  if (f.kind === 'box') {
    // Caja de tela: un solo frente con costuras y un asa recortada.
    const hole = Math.min(w * 0.36, 11);
    return (
      <g className={cx('shelves-front', 'is-box', open && 'is-open')} pointerEvents="none">
        <g className="shelves-drawer">
          <rect x={x + 0.5} y={y + 0.9} width={w - 1} height={h - 1.4} rx={1.8} fill="#d8c8ae" {...thin} />
          <rect x={x + 1.8} y={y + 2.2} width={w - 3.6} height={h - 4} rx={1.2} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 1.6" vectorEffect="non-scaling-stroke" />
          <rect x={x + w / 2 - hole / 2} y={y + Math.min(h * 0.14, 4)} width={hole} height={Math.min(3, h * 0.12)} rx={1.5} fill={INK} opacity={0.85} />
        </g>
        {dot}
      </g>
    );
  }
  if (f.kind === 'drawer') {
    const gap = 0.6;
    const n = f.drawers ?? 1;
    const cols = f.drawerLayout === 'cols';
    const size = ((cols ? w : h) - (n + 1) * gap) / n;
    return (
      <g className={cx('shelves-front', 'is-drawer', open && 'is-open')} pointerEvents="none">
        {Array.from({ length: n }, (_, i) => {
          const fx = cols ? x + gap + i * (size + gap) : x + gap;
          const fy = cols ? y + gap : y + gap + i * (size + gap);
          const fw = cols ? size : w - 2 * gap;
          const fh = cols ? h - 2 * gap : size;
          const handle = Math.min(fw * 0.4, 9);
          return (
            <g key={i} className="shelves-drawer" style={{ animationDelay: `${i * 60}ms` }}>
              <rect x={fx} y={fy} width={fw} height={fh} rx={0.7} fill="#ffffff" {...thin} />
              <rect x={fx + fw / 2 - handle / 2} y={fy + Math.min(fh * 0.22, 3)} width={handle} height={Math.min(1.6, fh * 0.12)} rx={0.8} fill={INK} />
            </g>
          );
        })}
        {dot}
      </g>
    );
  }
  if (f.kind === 'vitrine') {
    const levels = frontRegions(f, w, h);
    const id = `glass-${cell.shelf.id}-${cell.col}-${cell.row}`;
    return (
      <g className={cx('shelves-front', 'is-vitrine', open && 'is-open')} pointerEvents="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#dff4ff" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="1" stopColor="#bfe6ff" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        {f.light && <rect className="shelves-vitrine-light" x={x + 0.6} y={y + 0.6} width={w - 1.2} height={Math.min(3, h * 0.12)} rx={0.6} fill="#fff6c2" />}
        {levels.slice(1).map((l, i) => (
          <rect key={i} x={x} y={bottom - l.y - FRONT_SHELF} width={w} height={FRONT_SHELF} fill="#ffffff" {...thin} />
        ))}
        <g className="shelves-vitrine-door">
          <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={0.7} fill={`url(#${id})`} stroke={INK} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <line x1={x + w * 0.18} y1={y + h * 0.15} x2={x + w * 0.42} y2={y + h * 0.04} stroke="#ffffff" strokeWidth={1.4} strokeOpacity={0.8} vectorEffect="non-scaling-stroke" />
          <circle cx={x + w - 2.6} cy={y + h / 2} r={Math.min(1, w * 0.04)} fill={INK} />
        </g>
      </g>
    );
  }
  if (f.kind === 'door') {
    return (
      <g pointerEvents="none">
        <rect x={x + 1.4} y={y + 1.4} width={w - 2.8} height={h - 2.8} rx={0.8} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <circle cx={x + w - 3.4} cy={y + h / 2} r={Math.min(1.3, w * 0.05)} fill={INK} />
      </g>
    );
  }
  return null;
}
const FRONT_SHELF = 1.2;

interface BoxProps {
  box: LaidBox;
  game: Game;
  x: number;
  y: number;
  names: boolean | 'plate';
  ghost?: boolean;
  landed?: boolean;
  lit?: boolean;
  marked?: boolean;
  /** Tras cajón o puerta: no se ve. */
  hidden: boolean;
  onPick?: (gameId: string, element: Element) => void;
}

function Box({ box, game, x, y, names, ghost, landed, lit, marked, hidden, onPick }: BoxProps) {
  if (hidden) return null;
  const w = box.widthCm;
  const h = box.heightCm;
  const shape = shapeOf(game);
  const color = game.colorPrimary ?? (shape === 'chest' ? '#9c6b3e' : shape === 'tower' ? '#e9c38f' : '#5b3bf0');
  const pick = onPick && !ghost ? (e: MouseEvent<SVGGElement> | KeyboardEvent<SVGGElement>) => onPick(game.id, e.currentTarget) : undefined;
  const vertical = box.orientation === 'upright' && shape === 'box';
  return (
    <g
      className={cx('shelves-box', game.kind === 'book' && 'is-book', ghost && 'is-ghost', landed && 'is-landed', lit && 'is-lit', box.overflow && 'is-overflow', box.estimated && 'is-estimated', pick && 'is-button')}
      data-game={game.id}
      {...(pick
        ? {
            role: 'button',
            tabIndex: 0,
            'aria-label': t('Sacar {name}', { name: game.name }),
            onClick: pick,
            onKeyDown: (e: KeyboardEvent<SVGGElement>) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(e)),
          }
        : { 'aria-label': game.name })}
    >
      <title>{game.name}</title>
      {ghost ? (
        <rect x={x + 0.15} y={y + 0.15} width={w - 0.3} height={h - 0.3} rx={0.4} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
      ) : (
        <ShapeArt shape={shape} x={x} y={y} w={w} h={h} color={color} secondary={game.colorSecondary} dashed={box.estimated} />
      )}
      {!ghost && game.kind === 'book' && <BookBands x={x} y={y} w={w} h={h} vertical={box.orientation === 'upright'} />}
      {!ghost && names && shape === 'box' && (
        <BoxLabel name={game.name} expansion={game.isExpansion} x={x} y={y} w={w} h={h} vertical={vertical} plateOnly={names === 'plate'} />
      )}
      {/* La caja buscada, marcada ella misma (no solo su hueco). */}
      {lit && !ghost && (
        <rect className="shelves-lit" x={x - 0.5} y={y - 0.5} width={w + 1} height={h + 1} rx={0.6} fill="none" stroke="var(--tomato)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
      )}
      {marked && !ghost && <circle cx={x + w / 2} cy={y + Math.min(2.4, h / 2)} r={1.3} fill="var(--tomato)" stroke={INK} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />}
    </g>
  );
}

/** Lomo de libro: dos filetes dorados cerca de los extremos (de cabeza y de pie). */
function BookBands({ x, y, w, h, vertical }: { x: number; y: number; w: number; h: number; vertical: boolean }) {
  const long = vertical ? h : w;
  const at = [Math.min(2.2, long * 0.08), long - Math.min(2.2, long * 0.08)];
  const band = { fill: '#f3d27a', stroke: INK, strokeWidth: 0.8, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <g className="shelves-book-bands" aria-hidden="true">
      {at.map((d) =>
        vertical ? (
          <rect key={d} x={x + 0.25} y={y + d - 0.35} width={Math.max(0, w - 0.5)} height={0.7} {...band} />
        ) : (
          <rect key={d} x={x + d - 0.35} y={y + 0.25} width={0.7} height={Math.max(0, h - 0.5)} {...band} />
        ),
      )}
    </g>
  );
}

const spineCache = new Map<string, string>();
/** spineText con caché: la portada repinta a menudo y los lomos casi nunca cambian. */
function cachedSpine(name: string, maxEm: number, expansion: boolean): string {
  const key = `${name}\u0000${maxEm.toFixed(1)}\u0000${expansion}`;
  let text = spineCache.get(key);
  if (text === undefined) {
    text = spineText(name, maxEm, expansion);
    spineCache.set(key, text);
  }
  return text;
}

/** Cartel blanco semitransparente con el nombre en negro, centrado en el lomo. De pie se lee de abajo arriba. */
function BoxLabel({ name, expansion, x, y, w, h, vertical, plateOnly }: { name: string; expansion: boolean; x: number; y: number; w: number; h: number; vertical: boolean; plateOnly: boolean }) {
  const across = vertical ? w : h;
  const along = vertical ? h : w;
  if (across < 1.6 || along < 5) return null;
  const room = along - 1.2;
  const padOf = (s: number) => Math.max(0.45, s * 0.28);
  const spineAt = (s: number) => cachedSpine(name, (room - 2 * padOf(s)) / s, expansion);
  // Letra lo más grande que quepa; si así hay que abreviar, se prueba un poco más pequeña con el nombre entero.
  const biggest = Math.min(across * 0.62, 3.4);
  let size = biggest;
  let text = plateOnly ? '' : spineAt(size);
  const full = plateOnly ? '' : cachedSpine(name, Infinity, expansion);
  for (let s = biggest - 0.2; text !== full && s >= Math.max(2.5, biggest * 0.72); s -= 0.2) {
    if (spineAt(s) === full) {
      size = s;
      text = full;
    }
  }
  const pad = padOf(size);
  if (!plateOnly && !text) return null;
  const plateAlong = plateOnly ? Math.min(room, along * 0.62) : Math.min(room, textWidthEm(text) * size + 2 * pad);
  const plateAcross = Math.min(across - 0.5, size * 1.45);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pw = vertical ? plateAcross : plateAlong;
  const ph = vertical ? plateAlong : plateAcross;
  return (
    <g className="shelves-spine" pointerEvents="none">
      <rect x={cx - pw / 2} y={cy - ph / 2} width={pw} height={ph} rx={Math.min(0.5, plateAcross * 0.22)} fill="#ffffff" fillOpacity={0.8} />
      {text && (
        <text
          x={cx}
          y={cy + size * 0.35}
          textAnchor="middle"
          transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
          style={{ fontSize: size }}
        >
          {text}
        </text>
      )}
    </g>
  );
}

const stroke = { stroke: INK, strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const };

function ShapeArt({ shape, x, y, w, h, color, secondary, dashed }: { shape: string; x: number; y: number; w: number; h: number; color: string; secondary: string | null; dashed?: boolean }) {
  const dash = dashed ? { strokeDasharray: '3 2' } : {};
  switch (shape) {
    case 'chest': {
      // Baúl de madera: tapa, tablas, esquinas de metal y cerradura.
      const lid = h * 0.34;
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={Math.min(1.2, h * 0.2)} fill={color} {...stroke} {...dash} />
          <rect x={x} y={y} width={w} height={lid} rx={Math.min(1.2, h * 0.2)} fill={INK} opacity={0.18} />
          <line x1={x} x2={x + w} y1={y + lid} y2={y + lid} {...stroke} />
          {[0.62, 0.82].map((f) => (
            <line key={f} x1={x + 0.4} x2={x + w - 0.4} y1={y + h * f} y2={y + h * f} stroke={INK} strokeOpacity={0.3} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          <rect x={x + w / 2 - Math.min(1.2, w * 0.06)} y={y + lid - 1} width={Math.min(2.4, w * 0.12)} height={2.4} rx={0.4} fill="#ffc93c" {...stroke} />
          {[x, x + w - Math.min(2, w * 0.12)].map((cx) => (
            <rect key={cx} x={cx} y={y + h - Math.min(2, h * 0.2)} width={Math.min(2, w * 0.12)} height={Math.min(2, h * 0.2)} fill="#c9a227" {...stroke} />
          ))}
        </g>
      );
    }
    case 'tower': {
      // Torre de bloques: capas alternas, como una torre de equilibrio.
      const layer = Math.max(1.2, Math.min(1.6, h / 12));
      const layers = Math.floor(h / layer);
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={0.3} fill={color} {...stroke} {...dash} />
          {Array.from({ length: layers - 1 }, (_, i) => {
            const ly = y + h - (i + 1) * layer;
            return (
              <g key={i}>
                <line x1={x} x2={x + w} y1={ly} y2={ly} stroke={INK} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                {i % 2 === 0 &&
                  [1, 2].map((k) => (
                    <line key={k} x1={x + (w * k) / 3} x2={x + (w * k) / 3} y1={ly} y2={ly + layer} stroke={INK} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                  ))}
              </g>
            );
          })}
        </g>
      );
    }
    case 'bag': {
      // Bolsa de tela atada arriba.
      const neck = y + h * 0.24;
      return (
        <g>
          <path
            d={`M${x + w * 0.3} ${neck} Q${x - w * 0.02} ${y + h * 0.55} ${x + w * 0.08} ${y + h} H${x + w * 0.92} Q${x + w * 1.02} ${y + h * 0.55} ${x + w * 0.7} ${neck} Z`}
            fill={color} {...stroke} {...dash}
          />
          <path d={`M${x + w * 0.3} ${neck} L${x + w * 0.2} ${y} H${x + w * 0.8} L${x + w * 0.7} ${neck} Z`} fill={color} {...stroke} />
          <line x1={x + w * 0.26} x2={x + w * 0.74} y1={neck} y2={neck} stroke={secondary ?? '#ffc93c'} strokeWidth={3} vectorEffect="non-scaling-stroke" />
        </g>
      );
    }
    case 'loose': {
      // Piezas sueltas: unas barajas y fichas sin caja.
      const cards = Math.max(1, Math.min(4, Math.round(w / 4)));
      const cw = w / cards;
      return (
        <g>
          {Array.from({ length: cards }, (_, i) => (
            <rect
              key={i}
              x={x + i * cw + 0.15} y={y + h * (i % 2 ? 0.12 : 0)} width={cw - 0.3} height={h * (i % 2 ? 0.88 : 1)} rx={0.5}
              fill={i % 2 ? (secondary ?? '#ffffff') : color} {...stroke} {...dash}
              transform={`rotate(${i % 2 ? 4 : -3} ${x + i * cw + cw / 2} ${y + h})`}
            />
          ))}
        </g>
      );
    }
    default:
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={0.35} fill={color} {...stroke} {...dash} />
          {secondary && h > 4 && w > 4 && <rect x={x + w - Math.min(2, w * 0.2) - 0.4} y={y + 0.6} width={Math.min(2, w * 0.2)} height={Math.min(2, h * 0.08)} fill={secondary} />}
        </g>
      );
  }
}
