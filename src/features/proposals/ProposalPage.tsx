// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Una propuesta: cómo quedaría en la pared, qué opina cada uno y, si os convence, a reordenar.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Person, ProposalReview } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, Button, EmptyState, PageHeader, Spinner, useToast } from '../../ui';
import { cx } from '../../ui/cx';
import { ConfirmSheet } from '../library/common';
import { STATUS_LABEL, useProposal, useProposalViews, when } from './data';
import { Compare, ExtraFacts, IssuesNote } from './parts';
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';

export function ProposalPage() {
  const id = useParams().id!;
  const { value: proposal, error, set } = useProposal(id);
  const views = useProposalViews(proposal);
  const { data, me, refresh } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<'apply' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  if (!proposal || !views) {
    return (
      <>
        <PageHeader title={t('Propuesta')} back="/propuestas" />
        {error ? <EmptyState title={t('No se pudo abrir')} text={error} /> : <div className="proposals-loading"><Spinner /></div>}
      </>
    );
  }

  const act = async (action: () => Promise<void>, done?: string) => {
    setBusy(true);
    try {
      await action();
      if (done) toast(done);
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo'), 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };
  const { plan } = views;
  const pending = plan.total - plan.done;
  const people = [me, ...data.people.filter((p) => p.id !== me.id)];

  return (
    <>
      <PageHeader title={proposal.name} subtitle={`${STATUS_LABEL[proposal.status]} · ${when(proposal.createdAt)}`} back="/propuestas" />

      {proposal.description && <p className="proposals-lead">{proposal.description}</p>}
      <ExtraFacts proposal={proposal} />
      <IssuesNote issues={plan.issues} />

      <Compare now={views.now} later={views.later} moved={plan.moved} />

      <section className="proposals-reviews" aria-label={t('Valoraciones')}>
        <h2>{t('¿Qué os parece?')}</h2>
        {people.map((person) => (
          <ReviewRow
            key={person.id}
            person={person}
            isMe={person.id === me.id}
            review={proposal.reviews.find((r) => r.personId === person.id)}
            onSave={(body) =>
              act(async () => {
                const summary = await api.proposals.review(proposal.id, person.id, body);
                set({ ...proposal, ...summary });
              })
            }
          />
        ))}
      </section>

      <section className="proposals-actions" aria-label={t('Decidir')}>
        <p className="muted">
          {pending === 0
            ? t('Las estanterías ya están exactamente así.')
            : tn(pending, 'Para dejarlo así hay que tocar {n} hueco y cambian de sitio {games}.', 'Para dejarlo así hay que tocar {n} huecos y cambian de sitio {games}.', {
                games: tn(plan.moved.size, '{n} juego', '{n} juegos'),
              })}
        </p>
        <Link to={`/propuestas/${encodeURIComponent(proposal.id)}/reordenar`} className={cx('btn', 'btn-ink', 'btn-lg', 'btn-block', !pending && 'is-quiet')}>
          {proposal.status === 'chosen' ? t('Seguir reordenando') : t('Vamos a reordenar')}
        </Link>
        <div className="proposals-actions-row">
          <Button variant="line" disabled={busy || !pending} onClick={() => setConfirm('apply')}>{t('Ya está así')}</Button>
          <Button
            variant="line"
            disabled={busy}
            onClick={() =>
              act(async () => {
                set(await api.proposals.update(proposal.id, { status: proposal.status === 'discarded' ? 'new' : 'discarded' }));
              }, proposal.status === 'discarded' ? t('Recuperada') : t('Descartada'))
            }
          >
            {proposal.status === 'discarded' ? t('Recuperar') : t('Descartar')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirm('delete')}>{t('Borrar')}</Button>
        </div>
      </section>

      <ConfirmSheet
        open={confirm === 'apply'}
        title={t('¿Ya está así?')}
        text={tn(
          plan.moved.size,
          'Se apuntan de golpe todas las colocaciones de «{name}»: {n} juego cambia de sitio en la app. Usadlo si ya las habéis colocado así de verdad.',
          'Se apuntan de golpe todas las colocaciones de «{name}»: {n} juegos cambian de sitio en la app. Usadlo si ya las habéis colocado así de verdad.',
          { name: proposal.name },
        )}
        confirm={t('Sí, ya está así')}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          void act(async () => {
            const res = await api.proposals.apply(proposal.id);
            set({ ...proposal, ...res.proposal });
            await refresh();
            playSound('match');
          }, t('Hecho: las estanterías están como la propuesta'))
        }
      />
      <ConfirmSheet
        open={confirm === 'delete'}
        title={t('¿Borrar la propuesta?')}
        text={t('Se borran también sus valoraciones. Las estanterías no cambian.')}
        confirm={t('Borrar')}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          void act(async () => {
            await api.proposals.remove(proposal.id);
            navigate('/propuestas');
          }, t('Propuesta borrada'))
        }
      />
    </>
  );
}

function ReviewRow({ person, isMe, review, onSave }: {
  person: Person;
  isMe: boolean;
  review: ProposalReview | undefined;
  onSave: (body: { liked?: boolean | null; comment?: string | null }) => Promise<void>;
}) {
  const [comment, setComment] = useState(review?.comment ?? '');
  useEffect(() => setComment(review?.comment ?? ''), [review?.comment]);
  const liked = review?.liked ?? null;
  const dirty = comment.trim() !== (review?.comment ?? '');
  const vote = (value: boolean) => void onSave({ liked: liked === value ? null : value });

  return (
    <div className={cx('proposals-review', liked === true && 'is-yes', liked === false && 'is-no')}>
      <div className="proposals-review-head">
        <Avatar person={person} size={32} />
        <b>{person.name}{isMe && <small className="muted"> · {t('tú')}</small>}</b>
        <div className="proposals-review-votes" role="group" aria-label={t('Valoración de {name}', { name: person.name })}>
          <button type="button" aria-pressed={liked === true} className={cx('proposals-like', liked === true && 'is-on')} onClick={() => vote(true)}>{t('Me gusta')}</button>
          <button type="button" aria-pressed={liked === false} className={cx('proposals-dislike', liked === false && 'is-on')} onClick={() => vote(false)}>{t('No me convence')}</button>
        </div>
      </div>
      <form
        className="proposals-comment"
        onSubmit={(e) => {
          e.preventDefault();
          // Al salir del campo se guarda.
          (e.currentTarget.elements[0] as HTMLInputElement).blur();
        }}
      >
        <input
          className="input"
          maxLength={280}
          placeholder={isMe ? t('Un comentario corto (opcional)') : t('Comentario de {name}', { name: person.name })}
          aria-label={t('Comentario de {name}', { name: person.name })}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onBlur={() => dirty && void onSave({ comment: comment.trim() || null })}
        />
        {dirty && <Button size="sm" type="submit" onMouseDown={(e) => e.preventDefault()}>{t('Guardar')}</Button>}
      </form>
    </div>
  );
}

