// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Tipo de cada hueco: normal, cajón, caja de tela, vitrina, puerta o no usable. Se eligen uno, varios
// o todos los huecos y se aplica la configuración de golpe. También el editor de objetos (icono,
// nombre libre y cantidad) que usan cajones, cajas y decoración.
import { t, tn } from '../../i18n';
import { useState, type ReactNode } from 'react';
import { cellLabel, normalizeFront } from '../../../shared/arrange';
import type { BlockedCell, CellFrontKind, Shelf, StoredItem } from '../../../shared/types';
import { Button, Stepper } from '../../ui';
import { cx } from '../../ui/cx';
import { ItemIcon, ItemPicker, itemName } from './items';
import { BLOCKED_LABEL, type CellView } from './model';

type Kind = CellFrontKind | 'normal';
const KINDS: Array<{ id: Kind; name: string; text: string }> = [
  { id: 'normal', name: t('Normal'), text: t('Cajas de pie o apiladas') },
  { id: 'drawer', name: t('Cajón'), text: t('1 a 4 cajones') },
  { id: 'box', name: t('Caja'), text: t('Caja o inserto de tela') },
  { id: 'vitrine', name: t('Vitrina'), text: t('Puerta de cristal') },
  { id: 'door', name: t('Puerta'), text: t('Opaca') },
  { id: 'other', name: t('No usable'), text: t('Lo ocupa otra cosa') },
];

export const cellKeyOf = (c: { col: number; row: number }) => `${c.col}:${c.row}`;

/** Texto corto del hueco para el editor: "Cajón ×2", "Vitrina · luz", "3 cajas"… */
export function cellSummary(cell: CellView): string {
  const f = cell.cap.front;
  const n = cell.items.length;
  if (!f) return n ? tn(n, '{n} caja', '{n} cajas') : cell.cap.decor.length && !cell.cap.freeRects.length ? t('Decoración') : t('Libre');
  const bits: string[] = [BLOCKED_LABEL[f.kind]];
  if (f.kind === 'drawer' && (f.drawers ?? 1) > 1) bits[0] += ` ×${f.drawers}`;
  if (f.kind === 'vitrine' && f.shelves) bits.push(tn(f.shelves, '{n} balda', '{n} baldas'));
  if (f.kind === 'vitrine' && f.light) bits.push(t('luz'));
  if (f.holdsGames && n) bits.push(tn(n, '{n} juego', '{n} juegos'));
  return bits.join(' · ');
}

/** Configuración de los huecos elegidos. Parte de la del primero. */
export function FrontForm({ shelf, keys, busy, onApply, onClear }: {
  shelf: Shelf;
  keys: string[];
  busy: boolean;
  onApply: (blocked: BlockedCell[]) => void;
  onClear: () => void;
}) {
  const first = shelf.blocked.find((b) => keys.includes(cellKeyOf(b)));
  const start = first ? normalizeFront(first) : null;
  const [kind, setKind] = useState<Kind>(start?.kind ?? 'normal');
  const [drawers, setDrawers] = useState(start?.drawers ?? 2);
  const [drawerLayout, setDrawerLayout] = useState<'rows' | 'cols'>(start?.drawerLayout ?? 'rows');
  const [shelves, setShelves] = useState(start?.shelves ?? 1);
  const [light, setLight] = useState(start?.light ?? false);
  const [holdsGames, setHoldsGames] = useState(start?.holdsGames ?? false);
  const [contents, setContents] = useState<StoredItem[]>(start?.contents ?? []);

  const apply = () => {
    const others = shelf.blocked.filter((b) => !keys.includes(cellKeyOf(b)));
    if (kind === 'normal') return onApply(others);
    const cells = keys.map((k) => {
      const [col, row] = k.split(':').map(Number) as [number, number];
      const config: BlockedCell = { col, row, kind };
      if (kind === 'drawer') Object.assign(config, { drawers, drawerLayout, holdsGames, contents });
      if (kind === 'box') Object.assign(config, { holdsGames, contents });
      if (kind === 'vitrine') Object.assign(config, { shelves, light, holdsGames });
      return normalizeFront(config);
    });
    onApply([...others, ...cells]);
  };

  const applyLabel = keys.length === shelf.cols * shelf.rows
    ? t('Aplicar a toda la estantería')
    : keys.length === 1
      ? t('Aplicar al hueco {cell}', { cell: cellLabel(...(keys[0]!.split(':').map(Number) as [number, number])) })
      : t('Aplicar a {n} huecos', { n: keys.length });

  return (
    <div className="shelves-front-form">
      <div className="shelves-front-kinds" role="radiogroup" aria-label={t('Tipo de hueco')}>
        {KINDS.map((k) => (
          <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} className={cx('shelves-tool', kind === k.id && 'is-on')} onClick={() => setKind(k.id)}>
            <span className={`shelves-swatch is-${k.id === 'normal' ? 'games' : k.id}`} aria-hidden="true" />
            <span><b>{k.name}</b><small>{k.text}</small></span>
          </button>
        ))}
      </div>

      {kind === 'drawer' && (
        <>
          <Stepper label={t('Cajones')} value={drawers} min={1} max={4} onChange={setDrawers} />
          {drawers > 1 && (
            <div className="shelves-seg" role="radiogroup" aria-label={t('Cómo van los cajones')}>
              <button type="button" role="radio" aria-checked={drawerLayout === 'rows'} className={cx(drawerLayout === 'rows' && 'is-on')} onClick={() => setDrawerLayout('rows')}>{t('Uno encima de otro')}</button>
              <button type="button" role="radio" aria-checked={drawerLayout === 'cols'} className={cx(drawerLayout === 'cols' && 'is-on')} onClick={() => setDrawerLayout('cols')}>{t('Uno al lado de otro')}</button>
            </div>
          )}
        </>
      )}
      {kind === 'vitrine' && (
        <>
          <Stepper label={t('Baldas dentro')} value={shelves} min={0} max={3} onChange={setShelves} />
          <label className="shelves-check"><input type="checkbox" checked={light} onChange={(e) => setLight(e.target.checked)} /> {t('Con luz')}</label>
          <p className="muted shelves-small">{t('Lo que pongas dentro (juegos o decoración) se ve a través del cristal. La decoración se edita con «Decoración».')}</p>
        </>
      )}
      {(kind === 'drawer' || kind === 'box' || kind === 'vitrine') && (
        <label className="shelves-check">
          <input type="checkbox" checked={holdsGames} onChange={(e) => setHoldsGames(e.target.checked)} />
          {t('Guarda juegos (los que quepan; «Ordenar» solo los mete aquí si lo marcas)')}
        </label>
      )}
      {(kind === 'drawer' || kind === 'box') && (
        <ItemsEditor
          title={t('Qué hay guardado (solo se ve al abrir)')}
          items={contents}
          onChange={setContents}
          empty={t('Nada anotado: ropa, zapatos, dados, fundas…')}
        />
      )}

      <div className="shelves-form-actions is-left">
        <Button size="sm" onClick={apply} disabled={busy}>{applyLabel}</Button>
        <Button variant="ghost" size="sm" onClick={onClear}>{t('Quitar selección')}</Button>
      </div>
    </div>
  );
}

/** Lista de objetos con icono del catálogo, nombre libre y cantidad. */
export function ItemsEditor<T extends StoredItem>({ title, items, onChange, empty, extra, make }: {
  title: string;
  items: T[];
  onChange: (items: T[]) => void;
  empty?: string;
  /** Campos de más por objeto (p. ej. el color en la decoración). */
  extra?: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
  make?: (type: string) => T;
}) {
  const [picking, setPicking] = useState<number | 'new' | null>(null);
  const set = (i: number, patch: Partial<T>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="shelves-items-editor">
      <b className="shelves-small">{title}</b>
      {!items.length && empty && <p className="muted shelves-small">{empty}</p>}
      <ul className="shelves-items">
        {items.map((item, i) => (
          <li key={i}>
            <button type="button" className="shelves-item-pick" aria-label={t('Cambiar objeto: {name}', { name: itemName(item.type) })} onClick={() => setPicking(picking === i ? null : i)}>
              <ItemIcon id={item.type} size={36} color={item.color ?? undefined} />
            </button>
            <input className="input" aria-label={t('Nombre (opcional)')} placeholder={itemName(item.type)} value={item.label ?? ''} onChange={(e) => set(i, { label: e.target.value || null } as Partial<T>)} />
            <input className="input shelves-qty-input" aria-label={t('Cantidad')} inputMode="numeric" value={item.qty ?? 1} onChange={(e) => set(i, { qty: Math.max(1, Math.min(999, Number(e.target.value.replace(/\D/g, '')) || 1)) } as Partial<T>)} />
            {extra?.(item, (patch) => set(i, patch))}
            <button type="button" className="shelves-x" aria-label={t('Quitar objeto')} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
            {picking === i && (
              <div className="shelves-picker">
                <ItemPicker value={item.type} onPick={(id: string) => {
                  set(i, { type: id } as Partial<T>);
                  setPicking(null);
                }} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {picking === 'new' ? (
        <div className="shelves-picker">
          <ItemPicker onPick={(id: string) => {
            onChange([...items, make ? make(id) : ({ type: id, label: null, qty: 1 } as T)]);
            setPicking(null);
          }} />
          <Button variant="ghost" size="sm" onClick={() => setPicking(null)}>{t('Cancelar')}</Button>
        </div>
      ) : (
        <Button variant="line" size="sm" onClick={() => setPicking('new')}>{t('+ Objeto')}</Button>
      )}
    </div>
  );
}
