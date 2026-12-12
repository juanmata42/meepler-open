// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Mover una caja a mano: otro hueco, de pie o apilada, y en qué orden.
import { t } from '../../i18n';
import { ts } from '../../i18n/server';
import { useMemo, useState } from 'react';
import { allowedOrientations, cellLabel, gameDims, layoutCell, shapeOf } from '../../../shared/arrange';
import type { Game, Orientation, PlacementsRequest } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Button, Stepper, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { ORIENTATION_LABEL, useShelfViews, type CellView } from './model';
import { ShelfSvg } from './ShelfSvg';

interface Props {
  game: Game;
  onCancel: () => void;
  onMoved: () => void;
}

export function MovePanel({ game, onCancel, onMoved }: Props) {
  const { gameById, refresh } = useStore();
  const toast = useToast();
  const views = useShelfViews();
  const current = game.placement;
  const shape = shapeOf(game);
  const orientations = allowedOrientations(shape);
  const [shelfId, setShelfId] = useState(current?.shelfId ?? views[0]?.shelf.id ?? '');
  const [target, setTarget] = useState<{ col: number; row: number } | null>(current ? { col: current.col, row: current.row } : null);
  const [orientation, setOrientation] = useState<Orientation>(
    current && orientations.includes(current.orientation) ? current.orientation : orientations[0]!,
  );
  const view = views.find((v) => v.shelf.id === shelfId) ?? views[0];
  const cell = view && target ? view.cells.find((c) => c.col === target.col && c.row === target.row) : undefined;
  const others = cell ? cell.items.filter((i) => i.game.id !== game.id) : [];
  const [position, setPosition] = useState<number | null>(null);
  const index = Math.min(position ?? others.length, others.length);
  const [saving, setSaving] = useState(false);

  const fit = useMemo(() => {
    if (!cell) return null;
    if (!cell.cap.holdsGames) return { ok: false, text: cell.cap.blocked === 'drawer' || cell.cap.blocked === 'vitrine' ? t('Ese hueco no está marcado para guardar juegos.') : t('Ese hueco está cerrado.') };
    if (!gameDims(game)) return { ok: true, text: t('Sin medidas: no se puede comprobar si cabe.') };
    const items = [...others];
    items.splice(index, 0, { game, orientation });
    const layout = layoutCell(cell.cap, items);
    if (!layout.overflow.length) return { ok: true, text: t('Cabe.') };
    if (layout.overflow.includes(game.id)) return { ok: false, text: t('No cabe así. Prueba la otra orientación u otro hueco.') };
    return { ok: false, text: t('Así no caben todas las del hueco. Prueba otra posición u orientación.') };
  }, [cell, others, index, game, orientation]);

  const pick = (c: CellView) => {
    if (!c.cap.holdsGames) return;
    setTarget({ col: c.col, row: c.row });
    setPosition(null);
  };

  const save = async (remove = false) => {
    if (saving) return;
    const body: PlacementsRequest = { placements: [] };
    if (remove) body.placements.push({ gameId: game.id, shelfId: null });
    else if (cell && view) {
      const items = [...others];
      items.splice(index, 0, { game, orientation });
      items.forEach((item, i) =>
        body.placements.push({ gameId: item.game.id, shelfId: view.shelf.id, col: cell.col, row: cell.row, position: i, orientation: item.game.id === game.id ? orientation : item.orientation }),
      );
    }
    // El hueco de origen se queda sin la caja: renumerar el resto.
    if (current && (remove || current.shelfId !== view?.shelf.id || current.col !== cell?.col || current.row !== cell?.row)) {
      const source = views.find((v) => v.shelf.id === current.shelfId)?.cells.find((c) => c.col === current.col && c.row === current.row);
      source?.items
        .filter((i) => i.game.id !== game.id)
        .forEach((item, i) =>
          body.placements.push({ gameId: item.game.id, shelfId: current.shelfId, col: current.col, row: current.row, position: i, orientation: item.orientation }),
        );
    }
    setSaving(true);
    try {
      await api.placements.update(body);
      await refresh();
      playSound('return');
      toast(remove ? t('{name} ya no está en ninguna estantería', { name: game.name }) : `${game.name}: ${view!.shelf.name} · ${cellLabel(cell!.col, cell!.row)}`);
      onMoved();
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo mover'), 'error');
      setSaving(false);
    }
  };

  return (
    <div className="shelves-move">
      <h2>{t('Mover {name}', { name: game.name })}</h2>
      <div className="shelves-chips" role="group" aria-label={t('Estantería')}>
        {views.map((v) => (
          <button
            key={v.shelf.id}
            type="button"
            className={cx('shelves-chip', 'is-small', v.shelf.id === view?.shelf.id && 'is-on')}
            onClick={() => {
              setShelfId(v.shelf.id);
              setTarget(null);
            }}
          >
            <i style={{ background: v.palette.frame }} />
            {v.shelf.name}
          </button>
        ))}
      </div>
      {view && (
        <ShelfSvg
          view={view}
          gameById={gameById}
          names={false}
          className="shelves-move-svg"
          onCell={pick}
          selected={(c) => !!target && c.col === target.col && c.row === target.row}
          ghostGameId={game.id}
          title={t('Elige hueco en {name}', { name: view.shelf.name })}
        />
      )}
      <p className="muted shelves-move-hint">{cell ? t('Hueco {cell} de {name}', { cell: cellLabel(cell.col, cell.row), name: view!.shelf.name }) : t('Toca el hueco de destino.')}</p>
      {orientations.length > 1 && (
        <div className="shelves-seg" role="radiogroup" aria-label={t('Orientación')}>
          {orientations.map((o) => (
            <button key={o} type="button" role="radio" aria-checked={orientation === o} className={cx(orientation === o && 'is-on')} onClick={() => setOrientation(o)}>
              {ORIENTATION_LABEL[o]}
            </button>
          ))}
        </div>
      )}
      {cell && others.length > 0 && (
        <Stepper
          label={orientation === 'stacked' ? t('Orden en el hueco (pilas de abajo arriba)') : t('Orden en el hueco (desde la izquierda)')}
          value={index + 1}
          min={1}
          max={others.length + 1}
          onChange={(v) => setPosition(v - 1)}
        />
      )}
      {fit && <p className={cx('shelves-fit', fit.ok ? 'is-ok' : 'is-bad')} role="status">{fit.text}</p>}
      <div className="shelves-ficha-actions">
        <Button variant="line" onClick={onCancel}>{t('Cancelar')}</Button>
        <Button onClick={() => void save()} disabled={!cell || !fit?.ok || saving}>{t('Moverla aquí')}</Button>
      </div>
      {current && (
        <Button variant="ghost" size="sm" onClick={() => void save(true)} disabled={saving}>
          {t('Sacarla de la estantería')}
        </Button>
      )}
    </div>
  );
}
