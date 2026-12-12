// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Piezas comunes de Propuestas: comparar en la pared, avisos y cifras.
import { useState } from 'react';
import type { ProposalIssues } from '../../../shared/proposals';
import type { Proposal } from '../../../shared/types';
import { groupByWall } from '../../../shared/wall';
import { useStore } from '../../lib/store';
import { cx } from '../../ui/cx';
import { placeName, type ShelfView } from '../shelves/model';
import { ShelfSvg } from '../shelves/ShelfSvg';
import { WallView } from '../shelves/WallView';
import { t, tn } from '../../i18n';

/** Ahora / así quedaría, por estantería o la pared entera. */
export function Compare({ now, later, moved, initialSide = 'after' }: { now: ShelfView[]; later: ShelfView[]; moved: Set<string>; initialSide?: 'now' | 'after' }) {
  const { gameById } = useStore();
  const [shelfId, setShelfId] = useState<string | 'wall'>('wall');
  const [side, setSide] = useState<'now' | 'after'>(initialSide);
  if (!now.length) return null;
  const changesIn = (v: ShelfView) => v.cells.reduce((n, c) => n + c.items.filter((i) => moved.has(i.game.id)).length, 0);
  const current = now.find((v) => v.shelf.id === shelfId);
  const after = current && later.find((v) => v.shelf.id === current.shelf.id);
  const views = side === 'now' ? now : later;

  return (
    <section className="shelves-preview proposals-compare" aria-label={t('Comparar')}>
      <div className="shelves-chips" role="tablist" aria-label={t('Estantería')}>
        <button type="button" role="tab" aria-selected={shelfId === 'wall'} className={cx('shelves-chip', 'shelves-chip-wall', shelfId === 'wall' && 'is-on')} onClick={() => setShelfId('wall')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><rect x="3" y="9" width="7" height="11" rx="1" /><rect x="13" y="13" width="8" height="7" rx="1" /><path d="M2 21h20" /></svg>
          <span><b>{t('Pared')}</b><small>{t('todo junto')}</small></span>
        </button>
        {later.map((v) => {
          const n = changesIn(v);
          return (
            <button key={v.shelf.id} type="button" role="tab" aria-selected={v.shelf.id === shelfId} className={cx('shelves-chip', v.shelf.id === shelfId && 'is-on')} onClick={() => setShelfId(v.shelf.id)}>
              <i style={{ background: v.palette.frame }} />
              <span><b>{v.shelf.name}</b><small>{n ? tn(n, '{n} cambia', '{n} cambian') : t('sin cambios')}</small></span>
            </button>
          );
        })}
      </div>
      <div className={cx('shelves-seg', current && 'shelves-preview-seg')} role="tablist" aria-label={t('Antes y después')}>
        <button type="button" role="tab" aria-selected={side === 'now'} className={cx(side === 'now' && 'is-on')} onClick={() => setSide('now')}>{t('Ahora')}</button>
        <button type="button" role="tab" aria-selected={side === 'after'} className={cx(side === 'after' && 'is-on')} onClick={() => setSide('after')}>{t('Con la propuesta')}</button>
      </div>
      {current && after ? (
        <div className="shelves-compare">
          <figure className={cx(side !== 'now' && 'is-hidden-mobile')}>
            <figcaption>{t('Ahora')}</figcaption>
            <ShelfSvg view={current} gameById={gameById} title={t('{name}, ahora', { name: current.shelf.name })} />
          </figure>
          <figure className={cx(side !== 'after' && 'is-hidden-mobile')}>
            <figcaption>{t('Con la propuesta')} <small>· <i className="shelves-dot" /> {t('cambia de sitio')}</small></figcaption>
            <ShelfSvg view={after} gameById={gameById} marked={moved} title={t('{name}, con la propuesta', { name: current.shelf.name })} />
          </figure>
        </div>
      ) : (
        <div className="proposals-wall">
          {groupByWall(views, (v) => v.shelf).map(({ room, walls }) =>
            walls.map(({ wall, items }) => (
              <figure key={`${room}/${wall}`}>
                <figcaption>{walls.length > 1 ? `${room} · ${wall}` : room} · {side === 'now' ? t('ahora') : t('con la propuesta')}</figcaption>
                <WallView label={`${room} · ${wall}, ${side === 'now' ? t('ahora') : t('con la propuesta')}`} views={items} gameById={gameById} onSelect={(id) => setShelfId(id)} />
              </figure>
            )),
          )}
          <p className="muted proposals-hint">{t('Toca una estantería para verla de cerca y con los nombres.')}</p>
        </div>
      )}
    </section>
  );
}

/** Lo que ha cambiado desde que se hizo la propuesta. Nada se rompe: solo se avisa. */
export function IssuesNote({ issues }: { issues: ProposalIssues }) {
  const { data, gameById } = useStore();
  const shelfOf = new Map(data.shelves.map((s) => [s.id, s]));
  const lines: string[] = [];
  if (issues.newGames.length) {
    const names = issues.newGames.map((id) => gameById.get(id)?.name ?? id);
    lines.push(tn(
      names.length,
      '{n} juego nuevo no está en la propuesta y se queda donde esté: {names}.',
      '{n} juegos nuevos no están en la propuesta y se quedan donde estén: {names}.',
      { names: list(names) },
    ));
  }
  if (issues.missingGames.length) {
    lines.push(tn(
      issues.missingGames.length,
      '{n} juego de la propuesta ya no está en la ludoteca: se ignoran.',
      '{n} juegos de la propuesta ya no están en la ludoteca: se ignoran.',
    ));
  }
  for (const c of issues.closedCells) {
    const where = shelfOf.has(c.shelfId) ? placeName(shelfOf.get(c.shelfId), c.col, c.row) : t('una estantería que ya no existe');
    lines.push(c.reason === 'closed'
      ? tn(
          c.games,
          '{place} ya no admite juegos (ahora tiene cajón, caja o puerta): {n} juego se queda donde está.',
          '{place} ya no admite juegos (ahora tiene cajón, caja o puerta): {n} juegos se quedan donde están.',
          { place: where },
        )
      : tn(c.games, '{place} ya no existe: {n} juego se queda donde está.', '{place} ya no existe: {n} juegos se quedan donde están.', { place: where }));
  }
  if (issues.decorSkipped.length) {
    lines.push(tn(
      issues.decorSkipped.length,
      '{n} zona de decoración ya no cabe donde decía la propuesta: no se ponen.',
      '{n} zonas de decoración ya no caben donde decía la propuesta: no se ponen.',
    ));
  }
  if (!lines.length) return null;
  return (
    <div className="proposals-issues" role="note">
      <b>{t('Desde que se hizo esta propuesta han cambiado cosas')}</b>
      <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </div>
  );
}

const list = (names: string[]) => (names.length > 6 ? t('{names} y {n} más', { names: names.slice(0, 6).join(', '), n: names.length - 6 }) : names.join(', '));

const asNumber = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const asStrings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Cifras y notas que trae la propuesta (las del generador, si están). */
export function ExtraFacts({ proposal }: { proposal: Proposal }) {
  const extra = proposal.extra ?? {};
  const cifras = (extra.cifras ?? {}) as Record<string, unknown>;
  const chips: string[] = [];
  const n = (key: string) => asNumber(cifras[key]);
  if (n('placed') !== null) chips.push(tn(n('placed')!, '{n} colocado', '{n} colocados'));
  if (n('cellsUsed') !== null) chips.push(tn(n('cellsUsed')!, '{n} hueco con juegos', '{n} huecos con juegos'));
  if (n('cellsFree')) chips.push(tn(n('cellsFree')!, '{n} hueco libre', '{n} huecos libres'));
  if (n('books')) chips.push(tn(n('books')!, '{n} libro', '{n} libros'));
  if (n('peluches')) chips.push(tn(n('peluches')!, '{n} peluche', '{n} peluches'));
  if (n('stacked') !== null) chips.push(tn(n('stacked')!, '{n} apilada', '{n} apiladas'));
  if (n('fill') !== null) chips.push(t('{n} % lleno', { n: Math.round(n('fill')! * 100) }));
  if (n('sagasInSeveralCells')) chips.push(tn(n('sagasInSeveralCells')!, '{n} saga repartida en varios huecos', '{n} sagas repartidas en varios huecos'));

  const notes: string[] = [];
  const free = asStrings(cifras.freeLabels);
  if (free.length) notes.push(t('Libres: {list}.', { list: free.join(', ') }));
  const covered = Array.isArray(extra.tapados) ? (extra.tapados as Array<Record<string, unknown>>) : [];
  for (const c of covered) {
    if (typeof c.by !== 'string') continue;
    notes.push(typeof c.storage === 'string'
      ? t('{object} va delante de {target}.', { object: c.by, target: c.storage })
      : t('{object} va delante de un hueco con juegos.', { object: c.by }));
  }
  const ahead = Array.isArray(extra.delanteDeJuegos) ? (extra.delanteDeJuegos as Array<Record<string, unknown>>) : [];
  for (const d of ahead) {
    const covers = Array.isArray(d.tapa) ? (d.tapa as Array<Record<string, unknown>>).map((x) => x.nombre).filter((x): x is string => typeof x === 'string') : [];
    if (typeof d.objeto === 'string' && covers.length) {
      const vars = { object: d.objeto, target: covers.join(', ') };
      notes.push(typeof d.hueco === 'string'
        ? t('{object} va delante de {target} ({place}).', { ...vars, place: d.hueco })
        : t('{object} va delante de {target}.', vars));
    }
  }
  const margin = (extra.margen ?? {}) as Record<string, unknown>;
  const failing = asStrings(margin.failing);
  if (failing.length) {
    const pct = asNumber(margin.factor) ? Math.round((asNumber(margin.factor)! - 1) * 100) : null;
    const names = failing.join(', ');
    notes.push(pct
      ? t('Van justos (con un {pct} % más de margen no cabrían): {names}.', { pct, names })
      : t('Van justos: {names}.', { names }));
  }
  if (asNumber(margin.estimated)) notes.push(tn(asNumber(margin.estimated)!, '{n} caja tiene las medidas estimadas.', '{n} cajas tienen las medidas estimadas.'));
  const noFit = Array.isArray(extra.noCaben) ? extra.noCaben.length : 0;
  if (noFit) notes.push(tn(noFit, '{n} juego no cabe en esta propuesta.', '{n} juegos no caben en esta propuesta.'));

  if (!chips.length && !notes.length) return null;
  return (
    <div className="proposals-facts">
      {chips.length > 0 && <div className="proposals-chips">{chips.map((c) => <span key={c}>{c}</span>)}</div>}
      {notes.length > 0 && (
        <details className="proposals-notes">
          <summary>{t('Detalles de la propuesta ({n})', { n: notes.length })}</summary>
          <ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
