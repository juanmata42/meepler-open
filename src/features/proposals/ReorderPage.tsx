// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Vamos a reordenar": guía hueco a hueco para mover las cajas de verdad. Cada paso hecho se
// apunta en la app al momento, así que se puede dejar a medias y seguir desde otro móvil.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { cellKey } from '../../../shared/arrange';
import type { ReorderStep } from '../../../shared/proposals';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Button, EmptyState, PageHeader, Spinner, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { ConfirmSheet } from '../library/common';
import { itemText } from '../shelves/items';
import { ORIENTATION_LABEL, placeName, whereInCell, type CellView, type ShelfView } from '../shelves/model';
import { ShelfSvg } from '../shelves/ShelfSvg';
import { useProposal, useProposalViews } from './data';
import { IssuesNote } from './parts';
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';

/** Cada cuánto se miran los cambios hechos desde otro móvil. */
const POLL_MS = 15_000;

export function ReorderPage() {
  const id = useParams().id!;
  const { value: proposal, error, set } = useProposal(id);
  const views = useProposalViews(proposal);
  const { data, gameById, refresh } = useStore();
  const toast = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  // Si otro móvil va marcando pasos, se ve aquí.
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === 'visible' && void refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const laterCells = useMemo(() => {
    const map = new Map<string, CellView>();
    for (const v of views?.later ?? []) for (const c of v.cells) map.set(cellKey(c.cap), c);
    return map;
  }, [views]);

  if (!proposal || !views) {
    return (
      <>
        <PageHeader title={t('Vamos a reordenar')} back={`/propuestas/${encodeURIComponent(id)}`} />
        {error ? <EmptyState title={t('No se pudo abrir')} text={error} /> : <div className="proposals-loading"><Spinner /></div>}
      </>
    );
  }

  const { plan } = views;
  const shelfOf = new Map(data.shelves.map((s) => [s.id, s]));
  const pending = plan.steps.filter((s) => !s.done);
  const step = plan.steps.find((s) => s.key === selected && !s.done) ?? pending[0] ?? null;
  const nextAfter = (key: string) => {
    const i = plan.steps.findIndex((s) => s.key === key);
    return [...plan.steps.slice(i + 1), ...plan.steps.slice(0, i)].find((s) => !s.done)?.key ?? null;
  };
  const name = (gameId: string) => gameById.get(gameId)?.name ?? gameId;
  const color = (gameId: string) => gameById.get(gameId)?.colorPrimary ?? 'var(--grape)';
  const where = (p: { shelfId: string; col: number; row: number }) => placeName(shelfOf.get(p.shelfId), p.col, p.row);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      toast(done);
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo guardar'), 'error');
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const markDone = (s: ReorderStep) =>
    run(async () => {
      const res = await api.proposals.step(proposal.id, s.key);
      set({ ...proposal, ...res.proposal });
      playSound(res.proposal.status === 'applied' ? 'match' : 'take');
      setSelected(nextAfter(s.key));
      // Como al elegir un hueco de la lista: el paso siguiente, a la vista.
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, t('{place} hecho', { place: where(s) }));

  const finished = pending.length === 0;
  const percent = plan.total ? Math.round((plan.done / plan.total) * 100) : 100;

  return (
    <>
      <PageHeader title={t('Vamos a reordenar')} subtitle={proposal.name} back={`/propuestas/${encodeURIComponent(proposal.id)}`} />

      <section className="proposals-progress" aria-label={t('Progreso')}>
        <div className="proposals-progress-head">
          <b>{t('{done} de {total} huecos', { done: plan.done, total: plan.total })}</b>
          <small className="muted">{t('Se guarda en cada paso: podéis seguir desde otro móvil.')}</small>
        </div>
        <div className="proposals-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <i style={{ width: `${percent}%` }} />
        </div>
      </section>

      <IssuesNote issues={plan.issues} />

      {finished ? (
        <section className="proposals-done">
          <h2>{t('¡Listo!')}</h2>
          <p>{t('Las estanterías están como «{name}».', { name: proposal.name })}</p>
          <Link to="/" className="btn btn-ink btn-lg btn-block">{t('Ver las estanterías')}</Link>
        </section>
      ) : (
        step && (
          <StepCard
            key={step.key}
            step={step}
            title={where(step)}
            cell={laterCells.get(step.key)}
            shelfView={views.later.find((v) => v.shelf.id === step.shelfId)}
            name={name}
            color={color}
            where={where}
            busy={busy}
            onDone={() => void markDone(step)}
            onSkip={pending.length > 1 ? () => setSelected(nextAfter(step.key)) : undefined}
          />
        )
      )}

      <section className="proposals-steps" aria-label={t('Todos los huecos')}>
        <h2>{t('Hueco a hueco')}</h2>
        <p className="muted">{t('Lo que saquéis y vaya a un hueco que aún no habéis hecho, dejadlo a un lado: lo meteréis en su paso.')}</p>
        <ol>
          {plan.steps.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                className={cx('proposals-step-row', s.done && 'is-done', step?.key === s.key && 'is-on')}
                aria-current={step?.key === s.key ? 'step' : undefined}
                disabled={s.done}
                onClick={() => {
                  setSelected(s.key);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <i aria-hidden="true">{s.done ? '✓' : ''}</i>
                <span>
                  <b>{where(s)}</b>
                  <small className="muted">{s.done ? t('Hecho') : summary(s)}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {!finished && (
        <div className="proposals-all">
          <Button variant="line" block disabled={busy} onClick={() => setConfirmAll(true)}>{t('Ya está todo así')}</Button>
        </div>
      )}

      <ConfirmSheet
        open={confirmAll}
        title={t('¿Ya está todo así?')}
        text={tn(
          pending.length,
          'Se apunta de golpe el {n} hueco que falta, como en «{name}». Usadlo si ya lo habéis colocado así de verdad.',
          'Se apuntan de golpe los {n} huecos que faltan, como en «{name}». Usadlo si ya los habéis colocado así de verdad.',
          { name: proposal.name },
        )}
        confirm={t('Sí, ya está así')}
        onClose={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          void run(async () => {
            const res = await api.proposals.apply(proposal.id);
            set({ ...proposal, ...res.proposal });
            playSound('match');
          }, t('Hecho: todo como en la propuesta'));
        }}
      />
    </>
  );
}

function summary(s: ReorderStep): string {
  const parts: string[] = [];
  if (s.out.length) parts.push(t('saca {n}', { n: s.out.length }));
  if (s.in.length) parts.push(t('mete {n}', { n: s.in.length }));
  if (s.reorder) parts.push(t('reordena'));
  if (s.decorOut.length || s.decorIn.length) parts.push(t('decoración'));
  return parts.length ? parts.join(' · ') : t('revisar');
}

function StepCard({ step, title, cell, shelfView, name, color, where, busy, onDone, onSkip }: {
  step: ReorderStep;
  title: string;
  cell: CellView | undefined;
  shelfView: ShelfView | undefined;
  name: (id: string) => string;
  color: (id: string) => string;
  where: (p: { shelfId: string; col: number; row: number }) => string;
  busy: boolean;
  onDone: () => void;
  onSkip?: () => void;
}) {
  const { gameById } = useStore();
  // Mismo contenido, pero cambia dónde va (delante o detrás de los juegos, lado o tamaño).
  const decorOnly = !step.out.length && !step.in.length && !step.reorder && !step.decorIn.length && !step.decorOut.length && step.kind === 'cell';
  const layerOf = (item: { type: string; label?: string | null }) => {
    const zone = step.targetDecor.find((z) => z.items.some((i) => i.type === item.type && (i.label ?? '') === (item.label ?? '')));
    if (!zone) return '';
    if (zone.side === 'left') return zone.inFront ? t('Delante de los juegos, a la izquierda') : t('En el hueco, a la izquierda');
    return zone.inFront ? t('Delante de los juegos, a la derecha') : t('En el hueco, a la derecha');
  };
  return (
    <section className="proposals-step" aria-label={t('Paso: {title}', { title })}>
      <header>
        <small>{t('Ahora')}</small>
        <h2>{title}</h2>
      </header>

      {shelfView && (
        <figure className="proposals-step-shelf">
          <ShelfSvg view={shelfView} gameById={gameById} litCell={{ col: step.col, row: step.row }} title={t('Así queda {title}', { title })} />
          <figcaption className="muted">{t('Así queda, con el hueco marcado.')}</figcaption>
        </figure>
      )}

      {step.out.length > 0 && (
        <div className="proposals-move is-out">
          <h3>{tn(step.out.length, 'Saca {n} caja', 'Saca {n} cajas')}</h3>
          <ul>
            {step.out.map((o) => (
              <li key={o.gameId}>
                <i style={{ background: color(o.gameId) }} />
                <span><b>{name(o.gameId)}</b><small>{o.to ? t('Va a {place}', { place: where(o.to) }) : t('No está en la propuesta: buscadle sitio aparte')}</small></span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step.decorOut.length > 0 && (
        <div className="proposals-move is-out">
          <h3>{t('Quita')}</h3>
          <ul>{step.decorOut.map((d) => <li key={d.id}><i className="is-decor" /><span><b>{itemText(d)}</b></span></li>)}</ul>
        </div>
      )}

      {step.in.length > 0 && (
        <div className="proposals-move is-in">
          <h3>{tn(step.in.length, 'Mete {n} caja', 'Mete {n} cajas')}</h3>
          <ol>
            {step.in.map((g) => (
              <li key={g.gameId}>
                <i style={{ background: color(g.gameId) }} />
                <span>
                  <b>{name(g.gameId)}</b>
                  <small>{whereInCell(cell, g.gameId) || ORIENTATION_LABEL[g.orientation]} · {g.from ? t('está en {place}', { place: where(g.from) }) : t('está fuera de las estanterías')}</small>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {(step.decorIn.length > 0 || decorOnly) && (
        <div className="proposals-move is-in">
          <h3>{decorOnly ? t('Recolocad la decoración') : t('Pon')}</h3>
          <ul>
            {(decorOnly ? step.targetDecor.flatMap((z) => z.items) : step.decorIn).map((d, i) => (
              <li key={i}><i className="is-decor" /><span><b>{itemText(d)}</b><small>{layerOf(d)}</small></span></li>
            ))}
          </ul>
        </div>
      )}

      {step.keep.length > 0 && (
        <p className="proposals-keep">
          <b>{t('Se quedan:')}</b> {step.keep.map(name).join(', ')}.{step.reorder && ` ${t('Colocadlas en el orden del dibujo.')}`}
        </p>
      )}
      {step.kind === 'clear' && <p className="muted">{t('Este hueco queda libre en la propuesta: solo hay que sacar.')}</p>}

      <div className="proposals-step-actions">
        <Button size="lg" block disabled={busy} onClick={onDone}>{t('Hecho')}</Button>
        {onSkip && <Button variant="line" disabled={busy} onClick={onSkip}>{t('Luego')}</Button>}
      </div>
    </section>
  );
}

