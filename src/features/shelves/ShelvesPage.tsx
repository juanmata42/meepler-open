// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Portada: vuestras estanterías de frente. Toca una caja y sale de su hueco.
import { locale, t, tn } from '../../i18n';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router';
import { cellKey } from '../../../shared/arrange';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { EmptyState, PageHeader, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { BoxOverlay, type Pulled } from './BoxOverlay';
import { FrontOverlay } from './FrontOverlay';
import { itemText, itemWords } from './items';
import { fold, placeName, roomName, useShelfViews, type CellView } from './model';
import { ShelfSvg, shelfViewBox } from './ShelfSvg';
import { groupByWall, roomOf, wallOf, wallsIn } from '../../../shared/wall';
import { WallView } from './WallView';
import { useProposalList } from '../proposals/data';
import { loadRemembered, pickShelf, remember } from './remember';

/** Escala mínima de una estantería muy ancha: píxeles por centímetro. */
const MIN_PX_PER_CM = 3;

export function ShelvesPage() {
  const { data, gameById, limited } = useStore();
  const toast = useToast();
  const views = useShelfViews();
  const [saved, setSaved] = useState(loadRemembered);
  const [wall, setWall] = useState(false);
  const [pulled, setPulled] = useState<Pulled | null>(null);
  const [landed, setLanded] = useState<string | null>(null);
  const [lit, setLit] = useState<{ shelfId: string; col: number; row: number; gameId: string } | null>(null);
  const [opened, setOpened] = useState<{ shelfId: string; col: number; row: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  // La última vista en la última habitación; si no, la que más cajas tiene.
  const active = pickShelf(views, saved);
  const choose = (id: string) => {
    const view = views.find((v) => v.shelf.id === id);
    if (view) setSaved((current) => remember(current, view.shelf));
  };

  useEffect(() => {
    if (!landed) return;
    const timer = window.setTimeout(() => setLanded(null), 600);
    return () => window.clearTimeout(timer);
  }, [landed]);

  const cellOf = useMemo(() => {
    const map = new Map<string, CellView>();
    for (const v of views) for (const c of v.cells) map.set(cellKey(c.cap), c);
    return map;
  }, [views]);

  /** Lleva la vista a la caja encendida (o a la estantería), también en horizontal si hay scroll. */
  const showLit = (gameId: string) =>
    window.setTimeout(() => {
      const box = gameId ? stage.current?.querySelector(`[data-game="${CSS.escape(gameId)}"]`) : null;
      (box ?? stage.current)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }, 50);

  // Desde la ficha de un juego (?juego=id): su estantería, con la caja marcada.
  const [params, setParams] = useSearchParams();
  const wanted = params.get('juego');
  useEffect(() => {
    if (!wanted || !views.length) return;
    const p = gameById.get(wanted)?.placement;
    const view = p && views.find((v) => v.shelf.id === p.shelfId);
    if (p && view) {
      setSaved((current) => remember(current, view.shelf));
      setWall(false);
      setLit({ shelfId: p.shelfId, col: p.col, row: p.row, gameId: wanted });
      showLit(wanted);
    }
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, views, gameById, setParams]);

  const unplaced = data.games.filter((g) => !g.archived && !g.placement).length;

  if (!views.length) {
    return (
      <>
        <PageHeader title={t('Vuestras estanterías')} subtitle={tn(data.games.length, '{n} juego', '{n} juegos')} />
        <EmptyState
          title={t('Aún no hay estanterías')}
          text={t('Añadid vuestras Kallax (o lo que tengáis) con sus medidas y aquí las veréis con todas las cajas.')}
          action={limited ? undefined : <Link to="/ajustes/estanterias" className="btn btn-ink btn-md">{t('Configurar estanterías')}</Link>}
        />
      </>
    );
  }

  const pick = (gameId: string, element: Element) => {
    if (pulled) return;
    const r = element.getBoundingClientRect();
    playSound('take');
    setLit(null);
    setPulled({ gameId, from: { x: r.left, y: r.top, width: r.width, height: r.height } });
  };

  const pulledGame = pulled ? gameById.get(pulled.gameId) : undefined;
  const pulledCell = pulledGame?.placement ? cellOf.get(cellKey(pulledGame.placement)) : undefined;
  const shelf = active!.shelf;
  const openedCell = opened ? cellOf.get(cellKey(opened)) : undefined;
  // Muy ancha y baja (p. ej. una balda de 3 m): escala mínima y scroll horizontal, para poder leer los lomos.
  const box = shelfViewBox(active!);
  const wide = box.w / box.h > 3 ? Math.round(box.w * MIN_PX_PER_CM) : 0;
  /** "Pared 2" si su habitación tiene más de un muro. */
  const wallTag = (s: typeof shelf) => (wallsIn(data.shelves, s.room).length > 1 ? wallOf(s) : null);

  return (
    <>
      <PageHeader
        title={t('Vuestras estanterías')}
        subtitle={`${shelf.name} · ${shelf.cols} × ${shelf.rows}${roomOf(shelf) !== shelf.name ? ` · ${roomName(roomOf(shelf))}` : ''}${wallTag(shelf) ? ` · ${wallTag(shelf)}` : ''}`}
        actions={limited ? undefined : (
          <Link to="/ajustes/estanterias" className="shelves-icon-btn" aria-label={t('Configurar estanterías')} title={t('Configurar estanterías')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></svg>
          </Link>
        )}
      />

      <Search
        onFoundCell={(shelfId, col, row) => {
          choose(shelfId);
          setWall(false);
          setLit({ shelfId, col, row, gameId: '' });
          showLit('');
        }}
        onFound={(gameId) => {
          const game = gameById.get(gameId)!;
          const p = game.placement;
          if (!p) {
            toast(t('{name} no está en ninguna estantería', { name: game.name }), 'error');
            return;
          }
          choose(p.shelfId);
          setWall(false);
          setLit({ shelfId: p.shelfId, col: p.col, row: p.row, gameId });
          showLit(gameId);
        }}
      />

      <div className="shelves-chips" role="tablist" aria-label={t('Estanterías')}>
        {views.map((v) => (
          <button
            key={v.shelf.id}
            type="button"
            role="tab"
            aria-selected={!wall && v.shelf.id === shelf.id}
            className={cx('shelves-chip', !wall && v.shelf.id === shelf.id && 'is-on')}
            onClick={() => {
              choose(v.shelf.id);
              setWall(false);
            }}
          >
            <i style={{ background: v.palette.frame }} />
            <span>
              <b>{v.shelf.name}</b>
              <small>{v.shelf.cols} × {v.shelf.rows}{wallTag(v.shelf) ? ` · ${wallTag(v.shelf)}` : ''}</small>
            </span>
          </button>
        ))}
        <button type="button" role="tab" aria-selected={wall} className={cx('shelves-chip', 'shelves-chip-wall', wall && 'is-on')} onClick={() => setWall(!wall)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><rect x="3" y="9" width="7" height="11" rx="1" /><rect x="13" y="13" width="8" height="7" rx="1" /><path d="M2 21h20" /></svg>
          <span><b>{t('Pared')}</b><small>{t('cómo están')}</small></span>
        </button>
      </div>

      <div className="shelves-layout">
        <section className={cx('shelves-stage', wall && 'is-hidden-mobile')} ref={stage} data-tour="shelves-stage" aria-label={t('Estantería {name}', { name: shelf.name })}>
          <div className={cx('shelves-scroll', wide > 0 && 'is-wide')} style={wide ? ({ '--shelf-min': `${wide}px` } as CSSProperties) : undefined}>
          <ShelfSvg
            view={active!}
            gameById={gameById}
            onPick={pick}
            ghostGameId={pulled?.gameId}
            landedGameId={landed}
            litCell={lit && lit.shelfId === shelf.id ? lit : null}
            litGameId={lit?.gameId}
            onFront={(cell) => {
              setLit(null);
              playSound('take');
              setOpened({ shelfId: cell.shelf.id, col: cell.col, row: cell.row });
            }}
            openCell={opened && opened.shelfId === shelf.id ? opened : null}
          />
          </div>
          <div className="shelves-floor" />
          <p className="shelves-hint">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11" /><path d="M12.6 10V8.6a1.8 1.8 0 0 1 3.6 0V11" /><path d="M16.2 10.4a1.8 1.8 0 0 1 3.6 0V15a6 6 0 0 1-6 6h-1.6a6 6 0 0 1-4.8-2.4L4.6 15.4a1.8 1.8 0 0 1 2.8-2.2L9 15" /></svg>
            {active!.count ? t('Toca una caja y saldrá de su hueco.') : limited ? t('Vacía.') : t('Vacía: colocad cajas desde «Ordenar» o moviéndolas desde otra estantería.')}
          </p>
          <div className="shelves-stats">
            <span className="shelves-stat is-die">{tn(active!.count, '{n} caja', '{n} cajas')}</span>
            <span className="shelves-stat">{tn(active!.free, '{n} hueco libre', '{n} huecos libres')}</span>
            {active!.hidden > 0 && <span className="shelves-stat">{t('{n} tras cajón o puerta', { n: active!.hidden })}</span>}
          </div>
        </section>

        <section className={cx('shelves-side', !wall && 'is-hidden-mobile')} aria-label={t('Pared')}>
          {groupByWall(views, (v) => v.shelf).map(({ room, walls }) => (
            <div key={room} className="shelves-room">
              <h3>{walls.length > 1 ? roomName(room) : t('Pared · {room}', { room: roomName(room) })}</h3>
              {walls.map(({ wall: name, items }) => (
                <div key={name} className="shelves-room-wall">
                  {walls.length > 1 && <h4>{name}</h4>}
                  <WallView
                    label={`${roomName(room)} · ${name}`}
                    views={items}
                    gameById={gameById}
                    selectedId={shelf.id}
                    onSelect={(id) => {
                      choose(id);
                      setWall(false);
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
          {!limited && <Link to="/estanterias/ordenar" className="shelves-arrange-cta">
            <span>
              <b>{t('Ordenar las estanterías')}</b>
              <small>{unplaced ? `${tn(unplaced, '{n} juego sin sitio', '{n} juegos sin sitio')} · ` : ''}{t('por color, tamaño, uso…')}</small>
            </span>
            <span aria-hidden="true">→</span>
          </Link>}
          {!limited && <ProposalsLink />}
        </section>
      </div>

      {openedCell?.cap.front && !pulled && (
        <FrontOverlay
          cell={openedCell}
          gameById={gameById}
          onClose={() => setOpened(null)}
          onPick={(gameId, element) => {
            setOpened(null);
            pick(gameId, element);
          }}
        />
      )}

      {pulled && (
        <BoxOverlay
          key={pulled.gameId}
          pulled={pulled}
          cell={pulledCell}
          onClosed={(id) => {
            setPulled(null);
            setLanded(id);
          }}
        />
      )}
    </>
  );
}

/** Propuestas de ordenación: la que se está aplicando, o cuántas hay por valorar. */
function ProposalsLink() {
  const { value } = useProposalList();
  if (!value?.length) return null;
  const going = value.find((p) => p.status === 'chosen');
  const fresh = value.filter((p) => p.status === 'new').length;
  return (
    <Link to={going ? `/propuestas/${encodeURIComponent(going.id)}/reordenar` : '/propuestas'} className="shelves-arrange-cta is-proposals">
      <span>
        <b>{going ? t('Seguir reordenando') : t('Propuestas de ordenación')}</b>
        <small>{going ? t('«{name}», a medias', { name: going.name }) : fresh ? t('{n} por valorar', { n: fresh }) : tn(value.length, '{n} guardada', '{n} guardadas')}</small>
      </span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}

/** Un objeto guardado o expuesto y dónde está. */
interface Thing {
  key: string;
  text: string;
  words: string[];
  shelfId: string;
  col: number;
  row: number;
  where: string;
}

function Search({ onFound, onFoundCell }: { onFound: (gameId: string) => void; onFoundCell: (shelfId: string, col: number, row: number) => void }) {
  const { data, gameById, limited } = useStore();
  // Objetos en cajones y cajas (no para invitados), y decoración expuesta.
  const things = useMemo(() => {
    const list: Thing[] = [];
    const byId = new Map(data.shelves.map((s) => [s.id, s]));
    for (const s of limited ? [] : data.shelves) {
      for (const f of s.blocked) {
        (f.contents ?? []).forEach((item, i) => list.push({
          key: `c:${s.id}:${f.col}:${f.row}:${i}`, text: itemText(item), words: itemWords(item).map(fold),
          shelfId: s.id, col: f.col, row: f.row, where: f.kind === 'box' ? t('{place} · en la caja', { place: placeName(s, f.col, f.row) }) : t('{place} · en el cajón', { place: placeName(s, f.col, f.row) }),
        }));
      }
    }
    for (const z of data.decor) {
      const s = byId.get(z.shelfId);
      if (!s) continue;
      z.items.forEach((item) => list.push({
        key: `d:${item.id}`, text: itemText(item), words: itemWords(item).map(fold),
        shelfId: s.id, col: z.col, row: z.row, where: t('{place} · a la vista', { place: placeName(s, z.col, z.row) }),
      }));
    }
    return list;
  }, [data.shelves, data.decor, limited]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const shelfById = useMemo(() => new Map(data.shelves.map((s) => [s.id, s])), [data.shelves]);
  const results = useMemo(() => {
    const needle = fold(q.trim());
    if (!needle) return [];
    return data.games
      .filter((g) => !g.archived && fold(g.name).includes(needle))
      .sort((a, b) => Number(!fold(a.name).startsWith(needle)) - Number(!fold(b.name).startsWith(needle)) || a.name.localeCompare(b.name, locale))
      .slice(0, 7);
  }, [q, data.games]);
  const found = useMemo(() => {
    const needle = fold(q.trim());
    if (needle.length < 2) return [];
    return things.filter((thing) => thing.words.some((w) => w.includes(needle))).slice(0, 5);
  }, [q, things]);

  const choose = (id: string) => {
    onFound(id);
    setQ(gameById.get(id)?.name ?? '');
    setOpen(false);
  };

  return (
    <div className="shelves-search" role="search" data-tour="shelves-search">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      <input
        className="input"
        type="search"
        placeholder={t('¿Dónde está…? Busca un juego o un objeto')}
        aria-label={t('Buscar un juego u objeto en las estanterías')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) choose(results[0].id);
          else if (e.key === 'Enter' && found[0]) {
            onFoundCell(found[0].shelfId, found[0].col, found[0].row);
            setOpen(false);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && results.length + found.length > 0 && (
        <ul className="shelves-results" role="listbox">
          {found.map((thing) => (
            <li key={thing.key}>
              <button type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => {
                onFoundCell(thing.shelfId, thing.col, thing.row);
                setQ(thing.text);
                setOpen(false);
              }}>
                <i className="is-thing" />
                <span>{thing.text}</span>
                <small>{thing.where}</small>
              </button>
            </li>
          ))}
          {results.map((g) => (
            <li key={g.id}>
              <button type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(g.id)}>
                <i style={{ background: g.colorPrimary ?? 'var(--grape)' }} />
                <span>{g.name}</span>
                <small>{g.placement ? placeName(shelfById.get(g.placement.shelfId), g.placement.col, g.placement.row) : t('Sin sitio')}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
