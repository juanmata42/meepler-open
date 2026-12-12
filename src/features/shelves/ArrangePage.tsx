// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Ordenar: varias propuestas comparables, vista previa "ahora / así quedaría", pasos y aplicar.
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { cellKey, proposeArrangements, toPlacementsRequest, type ArrangeProposal, type UnplacedGame } from '../../../shared/arrange';
import { withBookSizes } from '../../../shared/books';
import { behindDecor } from '../../../shared/cells';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Button, EmptyState, PageHeader, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { buildViews, ORIENTATION_LABEL, placeName, withPlacements, type ShelfView } from './model';
import { ShelfSvg } from './ShelfSvg';

const REASON: Record<UnplacedGame['reason'], string> = {
  'no-dimensions': t('Sin medidas'),
  'too-big': t('No cabe en ningún hueco'),
  'no-space': t('No queda sitio'),
  apart: t('No cabe junto a los suyos'),
};

export function ArrangePage() {
  const { data, gameById, refresh } = useStore();
  const toast = useToast();
  const [keepPlaced, setKeepPlaced] = useState(false);
  const [criterion, setCriterion] = useState<ArrangeProposal['criterion']>('fit');
  const [shelfId, setShelfId] = useState<string | null>(null);
  const [side, setSide] = useState<'now' | 'after'>('after');
  const [applying, setApplying] = useState(false);

  const proposals = useMemo(
    () => proposeArrangements({ games: withBookSizes(data.games), shelves: data.shelves, decor: behindDecor(data.decor), tags: data.tags }, { keepPlaced }),
    [data.games, data.shelves, data.decor, data.tags, keepPlaced],
  );
  const proposal = proposals.find((p) => p.criterion === criterion) ?? proposals[0];
  const nowViews = useMemo(() => buildViews(data.shelves, data.decor, data.games), [data]);
  const afterViews = useMemo(
    () => (proposal ? buildViews(data.shelves, data.decor, withPlacements(data.games, proposal.placements)) : []),
    [data, proposal],
  );

  if (!data.shelves.length || !proposal) {
    return (
      <>
        <PageHeader title={t('Ordenar')} back="/" />
        <EmptyState title={t('No hay estanterías')} text={t('Añadidlas primero con sus medidas.')} action={<Link to="/ajustes/estanterias" className="btn btn-ink btn-md">{t('Configurar estanterías')}</Link>} />
      </>
    );
  }

  const moved = new Set(proposal.movedGameIds);
  const shelfOf = new Map(data.shelves.map((s) => [s.id, s]));
  const current = nowViews.find((v) => v.shelf.id === shelfId) ?? nowViews[0]!;
  const after = afterViews.find((v) => v.shelf.id === current.shelf.id)!;
  const movedIn = (v: ShelfView) => v.cells.reduce((n, c) => n + c.items.filter((i) => moved.has(i.game.id)).length, 0);

  // Pasos agrupados por hueco de destino.
  const groups: Array<{ key: string; title: string; steps: ArrangeProposal['steps'] }> = [];
  for (const step of proposal.steps) {
    const key = step.to ? cellKey(step.to) : 'fuera';
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, title: step.to ? placeName(shelfOf.get(step.to.shelfId), step.to.col, step.to.row) : t('Fuera de las estanterías'), steps: [] };
      groups.push(group);
    }
    group.steps.push(step);
  }

  const apply = async () => {
    setApplying(true);
    try {
      await api.placements.update(toPlacementsRequest(proposal));
      await refresh();
      playSound('match');
      toast(tn(proposal.movedGameIds.length, 'Listo: {n} caja movida', 'Listo: {n} cajas movidas'));
      setSide('now');
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo aplicar'), 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <PageHeader title={t('Ordenar estanterías')} subtitle={t('Propuestas según las medidas reales de cada caja')} back="/" />

      <label className="shelves-toggle">
        <input type="checkbox" checked={keepPlaced} onChange={(e) => setKeepPlaced(e.target.checked)} />
        <span>{t('Mover lo mínimo: dejar donde están las cajas que ya caben')}</span>
      </label>

      <div className="shelves-proposals" role="radiogroup" aria-label={t('Propuestas')}>
        {proposals.map((p) => (
          <button
            key={p.criterion}
            type="button"
            role="radio"
            aria-checked={p.criterion === proposal.criterion}
            className={cx('shelves-proposal', p.criterion === proposal.criterion && 'is-on')}
            onClick={() => {
              setCriterion(p.criterion);
              setSide('after');
            }}
          >
            <b>{ts(p.title)}</b>
            <small>{ts(p.description)}</small>
            <span className="shelves-proposal-stats">
              <span className={cx(!p.movedGameIds.length && 'is-zero')}>{tn(p.movedGameIds.length, '{n} se mueve', '{n} se mueven')}</span>
              <span className={cx(p.unplaced.length ? 'is-warn' : 'is-zero')}>{t('{n} sin sitio', { n: p.unplaced.length })}</span>
              <span>{t('{n} huecos', { n: p.cellsUsed })}</span>
            </span>
          </button>
        ))}
      </div>

      <section className="shelves-preview" aria-label={t('Vista previa')}>
        <div className="shelves-chips" role="tablist" aria-label={t('Estantería')}>
          {nowViews.map((v) => {
            const n = movedIn(afterViews.find((a) => a.shelf.id === v.shelf.id)!);
            return (
              <button key={v.shelf.id} type="button" role="tab" aria-selected={v.shelf.id === current.shelf.id} className={cx('shelves-chip', v.shelf.id === current.shelf.id && 'is-on')} onClick={() => setShelfId(v.shelf.id)}>
                <i style={{ background: v.palette.frame }} />
                <span><b>{v.shelf.name}</b><small>{n ? tn(n, '{n} cambia', '{n} cambian') : t('sin cambios')}</small></span>
              </button>
            );
          })}
        </div>
        <div className="shelves-seg shelves-preview-seg" role="tablist" aria-label={t('Antes y después')}>
          <button type="button" role="tab" aria-selected={side === 'now'} className={cx(side === 'now' && 'is-on')} onClick={() => setSide('now')}>{t('Ahora')}</button>
          <button type="button" role="tab" aria-selected={side === 'after'} className={cx(side === 'after' && 'is-on')} onClick={() => setSide('after')}>{t('Así quedaría')}</button>
        </div>
        <div className="shelves-compare">
          <figure className={cx(side !== 'now' && 'is-hidden-mobile')}>
            <figcaption>{t('Ahora')}</figcaption>
            <ShelfSvg view={current} gameById={gameById} title={t('{name}, ahora', { name: current.shelf.name })} />
          </figure>
          <figure className={cx(side !== 'after' && 'is-hidden-mobile')}>
            <figcaption>{t('Así quedaría')} <small>· <i className="shelves-dot" /> {t('se mueve')}</small></figcaption>
            <ShelfSvg view={after} gameById={gameById} marked={moved} title={t('{name}, así quedaría', { name: current.shelf.name })} />
          </figure>
        </div>
      </section>

      {proposal.unplaced.length > 0 && (
        <section className="shelves-box-list">
          <h2>{t('Sin sitio')} <small className="muted">({proposal.unplaced.length})</small></h2>
          <p className="muted">{t('Se quedan fuera de las estanterías si aplicáis esta propuesta.')}</p>
          <ul>
            {proposal.unplaced.map((u) => {
              const g = gameById.get(u.gameId)!;
              return (
                <li key={u.gameId}>
                  <i style={{ background: g.colorPrimary ?? 'var(--grape)' }} />
                  <span>{g.name}</span>
                  {u.reason === 'no-dimensions' ? (
                    <Link to={`/ludoteca/${encodeURIComponent(g.id)}`} className="shelves-reason is-link">{t('Añadir medidas')}</Link>
                  ) : (
                    <span className={cx('shelves-reason', u.reason === 'too-big' && 'is-warn')}>{REASON[u.reason]}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="shelves-box-list">
        <h2>{t('Pasos')} <small className="muted">({proposal.steps.length})</small></h2>
        {proposal.steps.length === 0 ? (
          <p className="muted">{t('Todo está ya así. No hay que mover nada.')}</p>
        ) : (
          <>
            <p className="muted">{t('Sacad primero las cajas que cambian de sitio; luego colocadlas hueco a hueco, de izquierda a derecha y las pilas de abajo arriba.')}</p>
            <ol className="shelves-steps">
              {groups.map((group) => (
                <li key={group.key}>
                  <h3>{group.title}</h3>
                  <ul>
                    {group.steps.map((s) => {
                      const g = gameById.get(s.gameId)!;
                      return (
                        <li key={s.gameId}>
                          <i style={{ background: g.colorPrimary ?? 'var(--grape)' }} />
                          <span>
                            <b>{g.name}</b>
                            <small className="muted">
                              {s.to ? ORIENTATION_LABEL[s.to.orientation] : t('Sacar')}
                              {' · '}
                              {s.from ? t('venía de {place}', { place: placeName(shelfOf.get(s.from.shelfId), s.from.col, s.from.row) }) : t('no tenía sitio')}
                            </small>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      <div className="shelves-apply">
        <Button size="lg" block onClick={() => void apply()} disabled={applying || !proposal.steps.length}>
          {proposal.steps.length
            ? tn(proposal.movedGameIds.length, 'Aplicar «{title}» · {n} caja', 'Aplicar «{title}» · {n} cajas', { title: ts(proposal.title) })
            : t('Nada que aplicar')}
        </Button>
      </div>
    </>
  );
}

