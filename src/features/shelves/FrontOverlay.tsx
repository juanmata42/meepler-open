// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Cajón, caja o vitrina abiertos: los cajones salen uno a uno y la puerta de cristal se abre,
// enseñando los juegos (que se pueden sacar) y los objetos guardados o expuestos.
import { t } from '../../i18n';
import { useEffect, useRef } from 'react';
import { cellLabel, frontRegions } from '../../../shared/arrange';
import type { Game, StoredItem } from '../../../shared/types';
import { cx } from '../../ui/cx';
import { useStore } from '../../lib/store';
import { ItemIcon, itemText } from './items';
import { BLOCKED_LABEL, type CellView } from './model';

interface Props {
  cell: CellView;
  gameById: Map<string, Game>;
  /** Sacar un juego (la animación de la caja la hace la portada). */
  onPick: (gameId: string, element: Element) => void;
  onClose: () => void;
}

export function FrontOverlay({ cell, gameById, onPick, onClose }: Props) {
  const f = cell.cap.front!;
  const { limited } = useStore();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const regions = frontRegions(f, cell.cap.widthCm, cell.cap.heightCm);
  // Cada juego, en su cajón o nivel (por su altura dentro del hueco).
  const regionOf = (y: number, x: number) => {
    const i = regions.findIndex((r) => y >= r.y - 0.5 && y < r.y + r.heightCm && x >= r.x - 0.5 && x < r.x + r.widthCm);
    return i < 0 ? 0 : i;
  };
  const games = cell.layout.boxes.map((b) => ({ box: b, game: gameById.get(b.gameId) })).filter((g): g is { box: typeof g.box; game: Game } => !!g.game);
  const inRegion = (i: number) => games.filter(({ box }) => regionOf(box.y, box.x) === i);
  const title = `${BLOCKED_LABEL[f.kind]} ${cellLabel(cell.col, cell.row)} · ${cell.shelf.name}`;

  const gameList = (list: typeof games) =>
    list.length > 0 && (
      <ul className="shelves-open-games">
        {list.map(({ game }) => (
          <li key={game.id}>
            <button type="button" onClick={(e) => onPick(game.id, e.currentTarget)}>
              <i style={{ background: game.colorPrimary ?? 'var(--grape)' }} />
              {game.name}
            </button>
          </li>
        ))}
      </ul>
    );
  const itemList = (items: StoredItem[]) =>
    items.length > 0 && (
      <ul className="shelves-open-items">
        {items.map((item, i) => (
          <li key={i}>
            <ItemIcon id={item.type} size={30} color={item.color ?? undefined} />
            <span>{itemText(item)}</span>
          </li>
        ))}
      </ul>
    );

  // Lo guardado en cajones y cajas no se enseña a los invitados.
  const contents = limited ? [] : f.contents ?? [];
  const decor = cell.cap.decor.flatMap((z) => z.items);

  return (
    <div className="shelves-overlay shelves-open" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="shelves-scrim" aria-label={t('Cerrar')} onClick={onClose} />
      <div className={cx('shelves-open-card', `is-${f.kind}`)}>
        <header>
          <h2>{title}</h2>
          <button ref={close} type="button" className="shelves-x" aria-label={t('Cerrar')} onClick={onClose}>×</button>
        </header>

        {f.kind === 'vitrine' ? (
          <div className={cx('shelves-open-vitrine', f.light && 'is-lit')}>
            <div className="shelves-open-levels">
              {[...regions.keys()].reverse().map((i) => (
                <div key={i} className="shelves-open-level">
                  {gameList(inRegion(i))}
                  {i === 0 && itemList(decor)}
                  {!inRegion(i).length && !(i === 0 && decor.length) && <small className="muted">{t('Vacío')}</small>}
                </div>
              ))}
            </div>
            <div className="shelves-open-door" aria-hidden="true" />
          </div>
        ) : (
          <div className={cx('shelves-open-drawers', f.drawerLayout === 'cols' && 'is-cols')}>
            {/* De arriba abajo (o de izquierda a derecha), saliendo uno detrás de otro. */}
            {(f.drawerLayout === 'cols' ? [...regions.keys()] : [...regions.keys()].reverse()).map((i, n) => (
              <div key={i} className="shelves-open-drawer" style={{ animationDelay: `${120 + n * 110}ms` }}>
                <div className="shelves-open-drawer-inside">
                  {gameList(inRegion(i))}
                  {regions.length === 1 && itemList(contents)}
                  {!inRegion(i).length && !(regions.length === 1 && contents.length) && <small className="muted">{t('Vacío')}</small>}
                </div>
                <div className="shelves-open-drawer-front"><span /></div>
              </div>
            ))}
            {regions.length > 1 && contents.length > 0 && (
              <div className="shelves-open-also">
                <b>{t('Guardado en los cajones')}</b>
                {itemList(contents)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
