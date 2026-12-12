// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Editor de una estantería: nombre, tamaño, giro, medidas, huecos cerrados, decoración y sitio en la pared.
import { locale, t, tn } from '../../i18n';
import { ts } from '../../i18n/server';
import { useEffect, useState } from 'react';
import { cellLabel, KALLAX, outerSizeCm } from '../../../shared/arrange';
import type { DecorItemInput, DecorSide, DecorZone, Shelf } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Stepper, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { DECOR_DEFAULT_COLOR } from './Decor';
import { cellKeyOf, cellSummary, FrontForm, ItemsEditor } from './CellFronts';
import { itemText } from './items';
import { useShelfEditing, type Conflict } from './editing';
import { BLOCKED_LABEL, type CellView, type ShelfView } from './model';
import { ShelfSvg } from './ShelfSvg';
import { MeasureInputs, parseCm, showCm } from './fields';
import { boxOf, moveToWall, sameWall, settleAfterRemoval, wallsIn } from '../../../shared/wall';
import { useWallMoves } from './wallMoves';


export function ShelfEditor({ view, onDeleted }: { view: ShelfView; onDeleted: () => void }) {
  const { data, gameById, refresh } = useStore();
  const toast = useToast();
  const { save, rotate, busy, conflict, dismiss } = useShelfEditing();
  const { apply } = useWallMoves();
  const shelf = view.shelf;
  const size = outerSizeCm(shelf);
  const [tool, setTool] = useState<'type' | 'decor'>('type');
  const [picked, setPicked] = useState<string[]>([]);
  const [decorCell, setDecorCell] = useState<{ col: number; row: number } | null>(null);
  const [name, setName] = useState(shelf.name);
  const [room, setRoom] = useState(shelf.room ?? '');
  useEffect(() => {
    setName(shelf.name);
    setRoom(shelf.room ?? '');
  }, [shelf.name, shelf.room]);

  const placed = view.count + view.hidden;
  const rooms = [...new Set(data.shelves.map((s) => s.room).filter((r): r is string => !!r))];

  const setSize = (cols: number, rows: number) => {
    const resize = (list: number[], n: number) => (list.length >= n ? list.slice(0, n) : [...list, ...Array(n - list.length).fill(list.at(-1) ?? KALLAX.cellCm)]);
    void save(
      shelf,
      shelf.kind === 'custom'
        ? { cols, rows, colWidthsCm: resize(shelf.colWidthsCm, cols), rowHeightsCm: resize(shelf.rowHeightsCm, rows), depthCm: shelf.depthCm }
        : { cols, rows },
      '',
    );
  };

  const paint = (cell: CellView) => {
    if (tool === 'decor') {
      if (cell.cap.blocked && cell.cap.blocked !== 'vitrine') {
        toast(t('Ese hueco es {kind}: la decoración va en huecos normales o en vitrinas', { kind: BLOCKED_LABEL[cell.cap.blocked].toLocaleLowerCase(locale) }), 'error');
        return;
      }
      setDecorCell({ col: cell.col, row: cell.row });
      return;
    }
    const key = cellKeyOf(cell);
    setPicked((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  };
  const all = view.cells.map(cellKeyOf);
  const validPicked = picked.filter((k) => all.includes(k));

  const remove = async () => {
    const question = placed
      ? tn(placed, '¿Borrar «{name}»? Su juego quedará sin sitio y su decoración se borrará.', '¿Borrar «{name}»? Sus {n} juegos quedarán sin sitio y su decoración se borrará.', { name: shelf.name })
      : t('¿Borrar «{name}»? su decoración se borrará.', { name: shelf.name });
    if (!window.confirm(question)) return;
    try {
      // Lo que se apoyaba solo en ella cae.
      const fall = settleAfterRemoval([shelf.id], data.shelves.filter((s) => sameWall(s, shelf)).map(boxOf));
      await api.shelves.remove(shelf.id);
      await refresh();
      if (fall.length) await apply(fall);
      toast(t('{name} borrada', { name: shelf.name }));
      onDeleted();
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo borrar'), 'error');
    }
  };

  return (
    <div className="shelves-editor">
      <section className="shelves-panel-card">
        <div className="shelves-editor-head">
          <div>
            <h2>{shelf.name}</h2>
            <p className="muted shelves-small">
              {t('{cols} columnas × {rows} filas · {cells} huecos · {width} × {height} cm · fondo {depth} · {boxes}', {
                cols: shelf.cols,
                rows: shelf.rows,
                cells: shelf.cols * shelf.rows,
                width: Math.round(size.widthCm),
                height: Math.round(size.heightCm),
                depth: showCm(shelf.depthCm),
                boxes: tn(placed, '{n} caja', '{n} cajas'),
              })}
            </p>
          </div>
          <Button variant="line" size="sm" onClick={() => void remove()} disabled={busy}>{t('Borrar')}</Button>
        </div>
        <div className="shelves-form-row">
          <label className="field">
            {t('Nombre')}
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== shelf.name && void save(shelf, { name: name.trim() })} />
          </label>
          <label className="field">
            {t('Habitación')}
            <input
              className="input"
              list="shelves-rooms-edit"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              onBlur={() => {
                const next = room.trim() || null;
                if ((next ?? '') === (shelf.room?.trim() ?? '')) return;
                // A otra habitación: a su primer muro, en el suelo, con lo que tenga encima.
                const wall = wallsIn(data.shelves, next)[0] ?? 'Pared 1';
                void apply(moveToWall(data.shelves, shelf.id, next, wall), t('cambiar de habitación {name}', { name: shelf.name }), t('{name} ahora está en {room}', { name: shelf.name, room: next ?? t('Sin habitación') }));
              }}
            />
            <datalist id="shelves-rooms-edit">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
          </label>
        </div>
        {conflict && <ConflictNotice conflict={conflict} busy={busy} onCancel={dismiss} />}
      </section>

      <section className="shelves-panel-card">
        <h3>{t('Tamaño y forma')}</h3>
        <div className="shelves-steppers">
          <Stepper label={t('Columnas')} value={shelf.cols} min={1} max={10} onChange={(c) => setSize(c, shelf.rows)} />
          <Stepper label={t('Filas')} value={shelf.rows} min={1} max={10} onChange={(r) => setSize(shelf.cols, r)} />
        </div>
        <div className="shelves-form-actions is-left">
          <Button variant="line" size="sm" onClick={() => void rotate(shelf)} disabled={busy || shelf.cols === shelf.rows} title={shelf.cols === shelf.rows ? t('Es cuadrada: girarla no cambia nada') : undefined}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-3-6.2" /><path d="M20 4v5h-5" /></svg>
            {t('Girar 90° ({rows} × {cols})', { rows: shelf.rows, cols: shelf.cols })}
          </Button>
          {shelf.kind === 'kallax' ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void save(shelf, { kind: 'custom', colWidthsCm: shelf.colWidthsCm, rowHeightsCm: shelf.rowHeightsCm, depthCm: shelf.depthCm }, t('Ahora tiene medidas propias'))}>
              {t('Cambiar medidas (no es Kallax)')}
            </Button>
          ) : (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void save(shelf, { kind: 'kallax' }, t('Ahora es una Kallax'))}>
              {t('Es una Kallax')}
            </Button>
          )}
        </div>
        {shelf.kind === 'custom' && <CustomMeasures key={`${shelf.cols}x${shelf.rows}`} shelf={shelf} busy={busy} onSave={(patch) => void save(shelf, patch, t('Medidas guardadas'))} />}
      </section>

      <section className="shelves-panel-card">
        <h3>{t('Huecos')}</h3>
        <div className="shelves-seg" role="radiogroup" aria-label={t('Qué editar')}>
          <button type="button" role="radio" aria-checked={tool === 'type'} className={cx(tool === 'type' && 'is-on')} onClick={() => setTool('type')}>{t('Tipo de hueco')}</button>
          <button type="button" role="radio" aria-checked={tool === 'decor'} className={cx(tool === 'decor' && 'is-on')} onClick={() => setTool('decor')}>{t('Decoración')}</button>
        </div>
        <p className="muted shelves-small">
          {tool === 'type'
            ? t('Toca uno o varios huecos (o elige toda la estantería) y di qué son: cajón, caja, vitrina…')
            : t('Toca un hueco normal o una vitrina para editar lo que tiene expuesto.')}
        </p>
        {tool === 'type' && (
          <div className="shelves-form-actions is-left">
            <Button variant="line" size="sm" onClick={() => setPicked(all)}>{t('Toda la estantería')}</Button>
            {validPicked.length > 0 && <span className="shelves-small"><b>{validPicked.length}</b> {tn(validPicked.length, 'hueco elegido', 'huecos elegidos')}</span>}
          </div>
        )}
        <div className="shelves-editor-grid">
          <ShelfSvg
            view={view}
            gameById={gameById}
            names={false}
            className="shelves-editor-svg"
            onCell={paint}
            selected={(c) => (tool === 'decor' ? !!decorCell && c.col === decorCell.col && c.row === decorCell.row : validPicked.includes(cellKeyOf(c)))}
            overlay={(cell, box) => <CellBadge cell={cell} {...box} />}
            title={t('Huecos de {name}', { name: shelf.name })}
          />
          {tool === 'type' && validPicked.length > 0 && (
            <FrontForm
              key={validPicked.join(',')}
              shelf={shelf}
              keys={validPicked}
              busy={busy}
              onClear={() => setPicked([])}
              onApply={(blocked) => void save(shelf, { blocked }, tn(validPicked.length, 'Hueco guardado', '{n} huecos guardados'))}
            />
          )}
        </div>
        {tool === 'decor' && decorCell && decorCell.col < shelf.cols && decorCell.row < shelf.rows && (
          <DecorEditor key={`${decorCell.col}-${decorCell.row}`} shelf={shelf} col={decorCell.col} row={decorCell.row} />
        )}
      </section>

    </div>
  );
}

function ConflictNotice({ conflict, busy, onCancel }: { conflict: Conflict; busy: boolean; onCancel: () => void }) {
  const games = tn(conflict.games.length, '{n} juego', '{n} juegos');
  const zones = tn(conflict.zones.length, '{n} zona', '{n} zonas');
  const confirmLabel = conflict.games.length && conflict.zones.length
    ? t('Sí, sacar {games} de la estantería y quitar {zones} de decoración y guardar', { games, zones })
    : conflict.games.length
      ? t('Sí, sacar {games} de la estantería y guardar', { games })
      : conflict.zones.length
        ? t('Sí, quitar {zones} de decoración y guardar', { zones })
        : null;
  return (
    <div className="shelves-conflict" role="alert">
      <b>{ts(conflict.message)}</b>
      {conflict.games.length > 0 && <p>{t('Juegos: {list}.', { list: conflict.games.map((g) => g.name).join(', ') })}</p>}
      {conflict.zones.length > 0 && <p>{t('Decoración: {list}.', { list: conflict.zones.map((z) => `${cellLabel(z.col, z.row)} (${z.items.map(itemText).join(', ') || t('vacía')})`).join('; ') })}</p>}
      <div className="shelves-form-actions is-left">
        {confirmLabel && <Button size="sm" onClick={() => void conflict.resolve()} disabled={busy}>{confirmLabel}</Button>}
        <Button variant="line" size="sm" onClick={onCancel} disabled={busy}>{t('Dejarlo como estaba')}</Button>
      </div>
    </div>
  );
}

function CustomMeasures({ shelf, busy, onSave }: { shelf: Shelf; busy: boolean; onSave: (patch: { colWidthsCm: number[]; rowHeightsCm: number[]; depthCm: number }) => void }) {
  const [widths, setWidths] = useState(shelf.colWidthsCm.map(showCm));
  const [heights, setHeights] = useState(shelf.rowHeightsCm.map(showCm));
  const [depth, setDepth] = useState(showCm(shelf.depthCm));
  const w = widths.map(parseCm);
  const h = heights.map(parseCm);
  const d = parseCm(depth);
  const valid = w.every((x) => x !== null) && h.every((x) => x !== null) && d !== null;
  return (
    <div className="shelves-custom">
      <MeasureInputs label={t('Ancho interior de cada columna (cm)')} values={widths} onChange={setWidths} prefix={t('Col.')} letters />
      <MeasureInputs label={t('Alto interior de cada fila (cm), de arriba abajo')} values={heights} onChange={setHeights} prefix={t('Fila')} />
      <div className="shelves-form-actions is-left">
        <label className="field shelves-depth">{t('Fondo útil (cm)')}<input className="input" inputMode="decimal" value={depth} onChange={(e) => setDepth(e.target.value)} /></label>
        <Button size="sm" disabled={!valid || busy} onClick={() => onSave({ colWidthsCm: w as number[], rowHeightsCm: h as number[], depthCm: d! })}>{t('Guardar medidas')}</Button>
      </div>
    </div>
  );
}

function CellBadge({ cell, w, h }: { cell: CellView; w: number; h: number }) {
  const label = cellSummary(cell);
  const fs = Math.min(4.2, w / 7, (w - 3) / (label.length * 0.62));
  return (
    <g className="shelves-badge" pointerEvents="none">
      <text x={1.4} y={fs + 0.8} style={{ fontSize: fs * 0.85 }} className="shelves-badge-key">{cellLabel(cell.col, cell.row)}</text>
      <rect x={w / 2 - (label.length * fs * 0.31 + 1.6)} y={h / 2 - fs * 0.75} width={label.length * fs * 0.62 + 3.2} height={fs * 1.5} rx={fs * 0.5} className="shelves-badge-pill" />
      <text x={w / 2} y={h / 2 + fs * 0.36} textAnchor="middle" style={{ fontSize: fs }} className="shelves-badge-text">{label}</text>
    </g>
  );
}

// ---------------------------------------------------------------------------------------------
// Decoración de un hueco

function DecorEditor({ shelf, col, row }: { shelf: Shelf; col: number; row: number }) {
  const { data } = useStore();
  const zones = data.decor.filter((z) => z.shelfId === shelf.id && z.col === col && z.row === row);
  const whole = zones.find((z) => z.widthCm === null);
  return (
    <div className="shelves-decor-editor">
      <h3>{t('Decoración de {cell}', { cell: cellLabel(col, row) })}</h3>
      <p className="muted shelves-small">
        {t('Hueco de {width} × {height} cm. Una zona por lado: el hueco entero o una franja (p. ej. 30 cm de ancho hasta arriba). Lo que quede encima de una zona baja se usa para cajas.', { width: showCm(shelf.colWidthsCm[col]!), height: showCm(shelf.rowHeightsCm[row]!) })}
      </p>
      <div className="shelves-zones">
        {(['left', 'right'] as const).map((side) => {
          const zone = zones.find((z) => z.side === side);
          // Una zona detrás de hueco entero no deja sitio al otro lado (salvo que vaya delante).
          if (!zone && whole && !whole.inFront) return null;
          return <ZoneForm key={zone?.id ?? side} shelf={shelf} col={col} row={row} side={side} zone={zone} />;
        })}
      </div>
    </div>
  );
}

function ZoneForm({ shelf, col, row, side, zone }: { shelf: Shelf; col: number; row: number; side: DecorSide; zone?: DecorZone }) {
  const { refresh } = useStore();
  const toast = useToast();
  const cellW = shelf.colWidthsCm[col]!;
  const cellH = shelf.rowHeightsCm[row]!;
  const [open, setOpen] = useState(!!zone);
  const [whole, setWhole] = useState(zone ? zone.widthCm === null : false);
  const [width, setWidth] = useState(showCm(zone?.widthCm ?? Math.min(15, cellW)));
  const [toTop, setToTop] = useState(zone ? zone.heightCm === null : true);
  const [height, setHeight] = useState(showCm(zone?.heightCm ?? Math.min(15, cellH)));
  const [items, setItems] = useState<DecorItemInput[]>(zone?.items ?? [{ type: 'plant', label: null, color: null }]);
  // Delante de un cajón o una caja solo cabe decoración por fuera.
  const closedFront = shelf.blocked.some((b) => b.col === col && b.row === row && (b.kind === 'drawer' || b.kind === 'box'));
  const [inFront, setInFront] = useState(zone?.inFront ?? closedFront);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const left = side === 'left';

  if (!open) {
    return (
      <button type="button" className="shelves-add" onClick={() => setOpen(true)}>
        {left ? t('+ Zona a la izquierda') : t('+ Zona a la derecha')}
      </button>
    );
  }

  const w = whole ? null : parseCm(width);
  const h = toTop ? null : parseCm(height);
  const valid = (whole || (w !== null && w <= cellW)) && (toTop || (h !== null && h <= cellH));

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { widthCm: w, heightCm: h, inFront, items };
      if (zone) await api.decor.update(zone.id, body);
      else await api.decor.create({ shelfId: shelf.id, col, row, side, ...body });
      await refresh();
      toast(t('Decoración guardada'));
    } catch (e) {
      const message = e instanceof ApiException ? ts(e.message) : t('No se pudo guardar');
      setError(e instanceof ApiException && e.status === 409 ? t('{message}. Cambia el ancho de esta zona o de la del otro lado.', { message }) : message);
    } finally {
      setBusy(false);
    }
  };

  const removeZone = async () => {
    if (!zone) {
      setOpen(false);
      return;
    }
    setBusy(true);
    try {
      await api.decor.remove(zone.id);
      await refresh();
      toast(t('Zona quitada'));
    } catch (e) {
      setError(e instanceof ApiException ? ts(e.message) : t('No se pudo quitar'));
      setBusy(false);
    }
  };

  return (
    <fieldset className="shelves-zone">
      <legend>{left ? t('Zona a la izquierda') : t('Zona a la derecha')}</legend>
      <div className="shelves-zone-dims">
        <div className="shelves-seg" role="radiogroup" aria-label={t('Ancho')}>
          <button type="button" role="radio" aria-checked={whole} className={cx(whole && 'is-on')} onClick={() => setWhole(true)}>{t('Hueco entero')}</button>
          <button type="button" role="radio" aria-checked={!whole} className={cx(!whole && 'is-on')} onClick={() => setWhole(false)}>{t('Franja')}</button>
        </div>
        {!whole && (
          <label className="field is-inline">
            {t('Ancho (cm)')}
            <input className="input" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} />
          </label>
        )}
        <div className="shelves-seg" role="radiogroup" aria-label={t('Alto')}>
          <button type="button" role="radio" aria-checked={toTop} className={cx(toTop && 'is-on')} onClick={() => setToTop(true)}>{t('Hasta arriba')}</button>
          <button type="button" role="radio" aria-checked={!toTop} className={cx(!toTop && 'is-on')} onClick={() => setToTop(false)}>{t('Baja')}</button>
        </div>
        {!toTop && (
          <label className="field is-inline">
            {t('Alto (cm)')}
            <input className="input" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
          </label>
        )}
      </div>
      <label className="shelves-toggle">
        <input type="checkbox" checked={inFront} onChange={(e) => setInFront(e.target.checked)} />
        <span>{t('Delante de los juegos: no les quita sitio y se ve por encima de los lomos (p. ej. un peluche en el borde de la balda)')}</span>
      </label>
      <ItemsEditor
        title={t('Lo que hay expuesto')}
        items={items}
        onChange={setItems}
        make={(type) => ({ type, label: null, color: null, qty: 1 })}
        extra={(item, set) => (
          <input type="color" aria-label={t('Color')} value={item.color ?? (DECOR_DEFAULT_COLOR as Record<string, string>)[item.type] ?? '#c9beff'} onChange={(e) => set({ color: e.target.value })} />
        )}
      />
      {error && <p className="shelves-fit is-bad" role="alert">{error}</p>}
      {!valid && <p className="shelves-fit is-bad">{t('El ancho debe ser como mucho {width} cm y el alto {height} cm.', { width: showCm(cellW), height: showCm(cellH) })}</p>}
      <div className="shelves-form-actions is-left">
        <Button size="sm" onClick={() => void submit()} disabled={!valid || busy}>{zone ? t('Guardar zona') : t('Añadir zona')}</Button>
        <Button variant="ghost" size="sm" onClick={() => void removeZone()} disabled={busy}>{zone ? t('Quitar zona') : t('Cancelar')}</Button>
      </div>
    </fieldset>
  );
}
