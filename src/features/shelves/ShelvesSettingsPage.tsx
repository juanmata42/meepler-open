// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Configurar estanterías: añadir (Kallax o a medida), tamaño, girar, huecos cerrados, decoración y pared.
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';
import { useEffect, useState } from 'react';
import { KALLAX, outerSizeCm, sortShelves } from '../../../shared/arrange';
import type { ShelfInput } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, PageHeader, Stepper, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { roomName, useShelfViews, type ShelfView } from './model';
import { MeasureInputs, parseCm, showCm } from './fields';
import { ShelfEditor } from './ShelfEditor';
import { boxOf, nextFreeX, nextWallName, roomOf, wallOf, wallsIn } from '../../../shared/wall';
import { WallPlacer } from './WallPlacer';

const PRESETS: Array<[number, number]> = [[1, 1], [1, 2], [2, 2], [1, 4], [2, 4], [4, 2], [3, 3], [4, 4], [5, 5]];

export function ShelvesSettingsPage() {
  const { data } = useStore();
  const views = useShelfViews();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const selected = views.find((v) => v.shelf.id === selectedId) ?? (adding ? undefined : views[0]);

  useEffect(() => {
    if (!views.length) setAdding(true);
  }, [views.length]);

  const placed = (v: ShelfView) => v.count + v.hidden;

  return (
    <>
      <PageHeader
        title={t('Configurar estanterías')}
        subtitle={t('{shelves} · los cambios se guardan al momento', { shelves: tn(data.shelves.length, '{n} estantería', '{n} estanterías') })}
        back="/ajustes"
      />
      <div className="shelves-settings">
        <aside className="shelves-list" aria-label={t('Vuestras estanterías')}>
          {views.map((v) => {
            const size = outerSizeCm(v.shelf);
            const scale = 34 / Math.max(size.widthCm, size.heightCm);
            return (
              <button
                key={v.shelf.id}
                type="button"
                className={cx('shelves-list-item', !adding && selected?.shelf.id === v.shelf.id && 'is-on')}
                aria-pressed={!adding && selected?.shelf.id === v.shelf.id}
                onClick={() => {
                  setSelectedId(v.shelf.id);
                  setAdding(false);
                }}
              >
                <span className="shelves-list-thumb">
                  <i style={{ width: size.widthCm * scale, height: size.heightCm * scale, background: v.palette.frame }} />
                </span>
                <span>
                  <b>{v.shelf.name}</b>
                  <small>
                    {v.shelf.cols} × {v.shelf.rows} · {roomName(roomOf(v.shelf))}{wallsIn(data.shelves, v.shelf.room).length > 1 ? ` · ${wallOf(v.shelf)}` : ''} · {tn(placed(v), '{n} caja', '{n} cajas')}
                  </small>
                </span>
              </button>
            );
          })}
          <button type="button" className={cx('shelves-add', adding && 'is-on')} onClick={() => setAdding(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            {t('Añadir estantería')}
          </button>
        </aside>
        <div className="shelves-settings-main">
          {adding || !selected ? (
            <AddShelf
              onCancel={views.length ? () => setAdding(false) : undefined}
              onCreated={(id) => {
                setSelectedId(id);
                setAdding(false);
              }}
            />
          ) : (
            <>
              <ShelfEditor key={selected.shelf.id} view={selected} onDeleted={() => setSelectedId(null)} />
              <WallPlacer shelf={selected.shelf} onSelect={(id) => {
                setSelectedId(id);
                setAdding(false);
              }} />
            </>
          )}
        </div>
      </div>
    </>
  );
}

function AddShelf({ onCancel, onCreated }: { onCancel?: () => void; onCreated: (id: string) => void }) {
  const { data, refresh } = useStore();
  const toast = useToast();
  const rooms = [...new Set(sortShelves(data.shelves).map((s) => s.room).filter((r): r is string => !!r))];
  const [name, setName] = useState(`Kallax ${data.shelves.length + 1}`);
  const [room, setRoom] = useState(rooms[0] ?? t('Salón'));
  const [kind, setKind] = useState<'kallax' | 'custom'>('kallax');
  const [wall, setWall] = useState<string | null>(null);
  const roomWalls = wallsIn(data.shelves, room.trim() || null);
  const wallName = wall ?? roomWalls[0] ?? 'Pared 1';
  const wallOptions = [...new Set([...roomWalls, wallName])];
  const [cols, setCols] = useState(2);
  const [rows, setRows] = useState(2);
  const [free, setFree] = useState(false);
  const [widths, setWidths] = useState<string[]>(['40', '40']);
  const [heights, setHeights] = useState<string[]>(['35', '35']);
  const [depth, setDepth] = useState('30');
  const [saving, setSaving] = useState(false);

  const resize = (list: string[], n: number) => (list.length >= n ? list.slice(0, n) : [...list, ...Array(n - list.length).fill(list.at(-1) ?? '35')]);
  const setColsBoth = (n: number) => {
    setCols(n);
    setWidths((w) => resize(w, n));
  };
  const setRowsBoth = (n: number) => {
    setRows(n);
    setHeights((h) => resize(h, n));
  };

  const widthsCm = widths.map(parseCm);
  const heightsCm = heights.map(parseCm);
  const depthCm = parseCm(depth);
  const valid = name.trim() && (kind === 'kallax' || (widthsCm.every((n) => n !== null) && heightsCm.every((n) => n !== null) && depthCm !== null));

  const create = async () => {
    if (!valid) return;
    // A la derecha de lo que ya haya en ese muro, apoyada en el suelo.
    const same = data.shelves.filter((s) => (s.room?.trim() ?? '') === room.trim() && wallOf(s) === wallName);
    const x = nextFreeX(same.map(boxOf));
    const input: ShelfInput = { name: name.trim(), room: room.trim() || null, wall: wallName, kind, cols, rows, x, y: 0 };
    if (kind === 'custom') Object.assign(input, { colWidthsCm: widthsCm, rowHeightsCm: heightsCm, depthCm });
    setSaving(true);
    try {
      const shelf = await api.shelves.create(input);
      await refresh();
      toast(t('{name} añadida', { name: shelf.name }));
      onCreated(shelf.id);
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo añadir'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="shelves-panel-card" aria-label={t('Nueva estantería')}>
      <h2>{t('Nueva estantería')}</h2>
      <div className="shelves-form-row">
        <label className="field">{t('Nombre')}<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field">
          {t('Habitación')}
          <input className="input" list="shelves-rooms" value={room} onChange={(e) => {
            setRoom(e.target.value);
            setWall(null);
          }} />
          <datalist id="shelves-rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
        </label>
      </div>
      {wallOptions.length > 1 ? (
        <div className="shelves-walls">
          <span className="shelves-small"><b>{t('Muro')}</b></span>
          <div className="shelves-seg is-wrap" role="radiogroup" aria-label={t('Muro')}>
            {wallOptions.map((w) => (
              <button key={w} type="button" role="radio" aria-checked={w === wallName} className={cx(w === wallName && 'is-on')} onClick={() => setWall(w)}>{w}</button>
            ))}
            <button type="button" onClick={() => setWall(nextWallName(wallOptions))}>{t('+ Muro nuevo')}</button>
          </div>
        </div>
      ) : roomWalls.length > 0 && (
        <div className="shelves-walls is-single">
          <Button variant="ghost" size="sm" onClick={() => setWall(nextWallName(wallOptions))}>{room.trim() ? t('+ En otro muro de {room}', { room: room.trim() }) : t('+ En otro muro de la habitación')}</Button>
        </div>
      )}
      <div className="shelves-seg" role="radiogroup" aria-label={t('Tipo')}>
        <button type="button" role="radio" aria-checked={kind === 'kallax'} className={cx(kind === 'kallax' && 'is-on')} onClick={() => setKind('kallax')}>Kallax</button>
        <button type="button" role="radio" aria-checked={kind === 'custom'} className={cx(kind === 'custom' && 'is-on')} onClick={() => setKind('custom')}>{t('No Kallax (a medida)')}</button>
      </div>
      {kind === 'kallax' ? (
        <>
          <p className="muted shelves-small">{t('Huecos de {width} × {height} cm y {depth} cm de fondo. Columnas × filas:', { width: showCm(KALLAX.cellCm), height: showCm(KALLAX.cellCm), depth: KALLAX.depthCm })}</p>
          <div className="shelves-presets">
            {PRESETS.map(([c, r]) => (
              <button
                key={`${c}x${r}`}
                type="button"
                className={cx('shelves-preset', !free && cols === c && rows === r && 'is-on')}
                onClick={() => {
                  setFree(false);
                  setColsBoth(c);
                  setRowsBoth(r);
                }}
              >
                <Mini cols={c} rows={r} />
                {c} × {r}
              </button>
            ))}
            <button type="button" className={cx('shelves-preset', free && 'is-on')} onClick={() => setFree(true)}>
              <Mini cols={3} rows={2} dashed />
              {t('Libre')}
            </button>
          </div>
          {free && (
            <div className="shelves-steppers">
              <Stepper label={t('Columnas')} value={cols} min={1} max={10} onChange={setColsBoth} />
              <Stepper label={t('Filas')} value={rows} min={1} max={10} onChange={setRowsBoth} />
            </div>
          )}
        </>
      ) : (
        <>
          <div className="shelves-steppers">
            <Stepper label={t('Columnas')} value={cols} min={1} max={10} onChange={setColsBoth} />
            <Stepper label={t('Filas')} value={rows} min={1} max={10} onChange={setRowsBoth} />
          </div>
          <MeasureInputs label={t('Ancho interior de cada columna (cm), de izquierda a derecha')} values={widths} onChange={setWidths} prefix={t('Col.')} letters />
          <MeasureInputs label={t('Alto interior de cada fila (cm), de arriba abajo')} values={heights} onChange={setHeights} prefix={t('Fila')} />
          <label className="field shelves-depth">{t('Fondo útil (cm)')}<input className="input" inputMode="decimal" value={depth} onChange={(e) => setDepth(e.target.value)} /></label>
        </>
      )}
      <div className="shelves-form-actions">
        {onCancel && <Button variant="line" onClick={onCancel}>{t('Cancelar')}</Button>}
        <Button onClick={() => void create()} disabled={!valid || saving}>{kind === 'kallax' ? t('Añadir Kallax {cols} × {rows}', { cols, rows }) : t('Añadir estantería')}</Button>
      </div>
    </section>
  );
}

function Mini({ cols, rows, dashed }: { cols: number; rows: number; dashed?: boolean }) {
  const s = 30 / Math.max(cols, rows);
  return (
    <svg width="34" height="34" viewBox="-2 -2 34 34" aria-hidden="true">
      <rect x={(30 - cols * s) / 2} y={30 - rows * s} width={cols * s} height={rows * s} fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" strokeDasharray={dashed ? '3 2' : undefined} rx="2" />
      {Array.from({ length: cols - 1 }, (_, i) => <line key={`c${i}`} x1={(30 - cols * s) / 2 + (i + 1) * s} x2={(30 - cols * s) / 2 + (i + 1) * s} y1={30 - rows * s} y2={30} stroke="var(--ink)" strokeWidth="1.2" />)}
      {Array.from({ length: rows - 1 }, (_, i) => <line key={`r${i}`} x1={(30 - cols * s) / 2} x2={(30 + cols * s) / 2} y1={30 - rows * s + (i + 1) * s} y2={30 - rows * s + (i + 1) * s} stroke="var(--ink)" strokeWidth="1.2" />)}
    </svg>
  );
}
