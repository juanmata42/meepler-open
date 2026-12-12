// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Plano del muro en Ajustes: arrastrar, flechas, gravedad o libre, deshacer y muros de la habitación.
import { t } from '../../i18n';
import { ts } from '../../i18n/server';
import { useEffect, useState } from 'react';
import { outerSizeCm } from '../../../shared/arrange';
import type { Shelf } from '../../../shared/types';
import {
  boxOf, isResting, moveToWall, nextWallName, nudge, place, roomOf, sameWall, stackOf, wallOf, wallsIn,
  type Direction, type PlaceMode,
} from '../../../shared/wall';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { relation } from './editing';
import { showCm } from './fields';
import { roomName, useShelfViews } from './model';
import { WallView } from './WallView';
import { useWallMoves } from './wallMoves';

const round = (n: number) => Math.round(n * 10) / 10;

export function WallPlacer({ shelf, onSelect }: { shelf: Shelf; onSelect: (id: string) => void }) {
  const { data, gameById, setData } = useStore();
  const toast = useToast();
  const views = useShelfViews();
  const { apply, undo, last, busy } = useWallMoves();
  const [mode, setMode] = useState<PlaceMode>('gravity');
  const [step, setStep] = useState(10);

  const wallViews = views.filter((v) => sameWall(v.shelf, shelf));
  const wallShelves = wallViews.map((v) => v.shelf);
  const boxes = wallShelves.map(boxOf);
  const walls = wallsIn(data.shelves, shelf.room);
  const multi = walls.length > 1;
  const room = roomName(roomOf(shelf));
  const wall = wallOf(shelf);
  const nameOf = (id: string) => data.shelves.find((s) => s.id === id)?.name ?? '';

  // Una estantería colgada se edita en modo libre (con gravedad caería al tocarla).
  const hanging = !isResting(boxOf(shelf), boxes);
  useEffect(() => {
    if (hanging) setMode('free');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelf.id]);

  const stack = (id: string) => {
    const ids = stackOf(id, boxes);
    return { members: ids.map((i) => boxes.find((b) => b.id === i)!), others: boxes.filter((b) => !ids.includes(b.id)) };
  };
  const moveStack = (id: string, to: { x: number; y: number }) => {
    const { members } = stack(id);
    const p = members[0]!;
    void apply(members.map((m) => ({ id: m.id, x: round(m.x - p.x + to.x), y: round(m.y - p.y + to.y) })), t('mover {name}', { name: nameOf(id) }));
  };
  const nudgeShelf = (id: string, dir: Direction, fine = false) => {
    const { members, others } = stack(id);
    const to = nudge(members, dir, fine ? 1 : step, others, mode);
    if (id !== shelf.id) onSelect(id);
    if (to) moveStack(id, to);
  };
  const can = (dir: Direction) => {
    const { members, others } = stack(shelf.id);
    return nudge(members, dir, step, others, mode) !== null;
  };
  /** A una posición escrita a mano (sin imán). */
  const typeTo = (x: number, y: number) => {
    const { members, others } = stack(shelf.id);
    const spot = place(members, { x, y }, others, { mode, thresholdCm: 0 });
    if (spot.overlaps) toast(t('Ahí se solaparía con otra estantería'), 'error');
    else if (spot.x !== shelf.x || spot.y !== shelf.y) moveStack(shelf.id, spot);
  };
  const toWall = (target: string) => {
    const moves = moveToWall(data.shelves, shelf.id, shelf.room, target);
    const riders = moves.filter((m) => m.wall === target).length - 1;
    const names = { name: shelf.name, wall: target };
    void apply(moves, t('pasar {name} a {wall}', names), riders ? t('{name} (y lo que tiene encima) ahora está en {wall}', names) : t('{name} ahora está en {wall}', names));
  };

  const riders = stackOf(shelf.id, boxes).slice(1).map(nameOf);
  const rel = relation(shelf, wallShelves);
  const size = outerSizeCm(shelf);
  const [x, setX] = useState(showCm(shelf.x));
  const [y, setY] = useState(showCm(shelf.y));
  useEffect(() => {
    setX(showCm(shelf.x));
    setY(showCm(shelf.y));
  }, [shelf.x, shelf.y]);
  const num = (s: string) => {
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const gravity = mode === 'gravity';

  return (
    <section className="shelves-panel-card" aria-label={t('Plano de la pared')}>
      <div className="shelves-wall-head">
        <h3>{t('Plano de la pared')} · {room}{multi ? ` · ${wall}` : ''}</h3>
        <Button variant="line" size="sm" onClick={() => void undo()} disabled={!last || busy} title={last ? t('Deshacer: {label}', { label: last.label }) : t('Nada que deshacer')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
          {t('Deshacer')}
        </Button>
      </div>

      <div className="shelves-seg" role="radiogroup" aria-label={t('Cómo se coloca')}>
        <button type="button" role="radio" aria-checked={gravity} className={cx(gravity && 'is-on')} onClick={() => setMode('gravity')}>{t('Con gravedad')}</button>
        <button type="button" role="radio" aria-checked={!gravity} className={cx(!gravity && 'is-on')} onClick={() => setMode('free')}>{t('Libre (colgada)')}</button>
      </div>
      <p className="muted shelves-small">
        {gravity
          ? t('Arrástrala: se apoya en el suelo o encima de otra, se pega a los lados de sus vecinas y se alinea con sus bordes y centros.')
          : t('Arrástrala donde quieras, también colgada en la pared. Se alinea con las vecinas, pero no puede solaparse.')}
        {riders.length > 0 && ` ${t('Lo que tiene encima ({names}) se mueve con ella.', { names: riders.join(', ') })}`}
      </p>

      <WallView
        label={`${room} · ${wall}`}
        views={wallViews}
        gameById={gameById}
        selectedId={shelf.id}
        onSelect={onSelect}
        edit={{
          mode,
          onMove: (moves) => {
            onSelect(moves[0]!.id);
            void apply(moves, t('mover {name}', { name: nameOf(moves[0]!.id) }));
          },
          onNudge: nudgeShelf,
          onReject: (message) => toast(message, 'error'),
        }}
      />

      <div className="shelves-mover">
        <div className="shelves-arrows" role="group" aria-label={t('Mover en la pared')}>
          <button type="button" className="shelves-arrow is-up" aria-label={gravity ? t('Subir al siguiente apoyo') : t('Subir {step} cm', { step })} disabled={!can('up')} onClick={() => nudgeShelf(shelf.id, 'up')}>↑</button>
          <button type="button" className="shelves-arrow is-left" aria-label={t('Mover {step} cm a la izquierda', { step })} disabled={!can('left')} onClick={() => nudgeShelf(shelf.id, 'left')}>←</button>
          <button type="button" className="shelves-step" onClick={() => setStep(step === 10 ? 1 : 10)} aria-label={t('Cambiar el paso')}>{step} cm</button>
          <button type="button" className="shelves-arrow is-right" aria-label={t('Mover {step} cm a la derecha', { step })} disabled={!can('right')} onClick={() => nudgeShelf(shelf.id, 'right')}>→</button>
          <button type="button" className="shelves-arrow is-down" aria-label={gravity ? t('Bajar al apoyo de debajo') : t('Bajar {step} cm', { step })} disabled={!can('down')} onClick={() => nudgeShelf(shelf.id, 'down')}>↓</button>
        </div>
        <div className="shelves-mover-info">
          <div className="shelves-form-row">
            <label className="field is-inline">
              {t('Desde la esquina izq. (cm)')}
              <input className="input" inputMode="decimal" value={x} onChange={(e) => setX(e.target.value)} onBlur={() => num(x) !== null && typeTo(num(x)!, shelf.y)} />
            </label>
            {!gravity && (
              <label className="field is-inline">
                {t('Desde el suelo (cm)')}
                <input className="input" inputMode="decimal" value={y} onChange={(e) => setY(e.target.value)} onBlur={() => num(y) !== null && typeTo(shelf.x, num(y)!)} />
              </label>
            )}
          </div>
          <p className="shelves-small"><b>{shelf.y === 0 ? t('Apoyada en el suelo') : hanging ? t('Colgada a {height} cm del suelo', { height: showCm(shelf.y) }) : t('A {height} cm del suelo', { height: showCm(shelf.y) })}</b> · {t('mide {width} × {height} cm', { width: Math.round(size.widthCm), height: Math.round(size.heightCm) })}</p>
          {hanging && (
            <Button variant="line" size="sm" disabled={busy} onClick={() => {
              const { members, others } = stack(shelf.id);
              moveStack(shelf.id, place(members, { x: shelf.x, y: 0 }, others, { mode: 'gravity', thresholdCm: 0 }));
            }}>
              {t('Dejarla caer')}
            </Button>
          )}
          <p className={cx('shelves-relation', rel.warn && 'is-warn')}>{rel.text}</p>
          <p className="muted shelves-small">{t('Teclado: toca una estantería del plano y usa las flechas (Mayús + flecha: 1 cm).')}</p>
        </div>
      </div>

      <WallControls
        shelf={shelf}
        walls={walls}
        busy={busy}
        onMove={toWall}
        onRename={async (to) => {
          try {
            const shelves = await api.walls.rename({ room: shelf.room?.trim() || null, from: wall, to });
            setData((d) => ({ ...d, shelves }));
            toast(t('Muro renombrado: {name}', { name: to }));
            return true;
          } catch (e) {
            toast(e instanceof ApiException ? ts(e.message) : t('No se pudo renombrar'), 'error');
            return false;
          }
        }}
      />
    </section>
  );
}

/** Muros de la habitación. Con uno solo, apenas un botón para crear otro. */
function WallControls({ shelf, walls, busy, onMove, onRename }: {
  shelf: Shelf;
  walls: string[];
  busy: boolean;
  onMove: (wall: string) => void;
  onRename: (to: string) => Promise<boolean>;
}) {
  const wall = wallOf(shelf);
  const [renaming, setRenaming] = useState<string | null>(null);
  useEffect(() => setRenaming(null), [wall]);
  const next = nextWallName(walls);

  if (walls.length <= 1) {
    return (
      <div className="shelves-walls is-single">
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => onMove(next)}>
          {t('+ Pasarla a otro muro de {room}', { room: roomName(roomOf(shelf)) })}
        </Button>
      </div>
    );
  }
  return (
    <div className="shelves-walls">
      <span className="shelves-small"><b>{t('Muro de {name}', { name: shelf.name })}</b> {t('(tocar otro la cambia de muro)')}</span>
      <div className="shelves-seg is-wrap" role="radiogroup" aria-label={t('Muro')}>
        {walls.map((w) => (
          <button key={w} type="button" role="radio" aria-checked={w === wall} className={cx(w === wall && 'is-on')} disabled={busy} onClick={() => w !== wall && onMove(w)}>{w}</button>
        ))}
        <button type="button" disabled={busy} onClick={() => onMove(next)} aria-label={t('Muro nuevo ({name})', { name: next })}>{t('+ Muro nuevo')}</button>
      </div>
      {renaming === null ? (
        <Button variant="ghost" size="sm" onClick={() => setRenaming(wall)}>{t('Renombrar «{name}»', { name: wall })}</Button>
      ) : (
        <form
          className="shelves-form-actions is-left"
          onSubmit={async (e) => {
            e.preventDefault();
            const to = renaming.trim();
            if (!to || to === wall) return setRenaming(null);
            if (await onRename(to)) setRenaming(null);
          }}
        >
          <label className="field is-inline">
            {t('Nombre del muro')}
            <input className="input" autoFocus maxLength={40} value={renaming} onChange={(e) => setRenaming(e.target.value)} />
          </label>
          <Button size="sm" type="submit" disabled={busy}>{t('Guardar')}</Button>
          <Button variant="line" size="sm" type="button" onClick={() => setRenaming(null)}>{t('Cancelar')}</Button>
        </form>
      )}
    </div>
  );
}
