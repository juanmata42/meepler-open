// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Propuestas de ordenación (las prepara Claude): verlas, valorarlas y elegir una.
import { Link } from 'react-router';
import type { ProposalSummary } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Avatar, EmptyState, PageHeader, Spinner } from '../../ui';
import { cx } from '../../ui/cx';
import { STATUS_LABEL, useProposalList, when } from './data';
import { t, tn } from '../../i18n';

const ORDER: Record<ProposalSummary['status'], number> = { chosen: 0, new: 1, applied: 2, discarded: 3 };

export function ProposalsPage() {
  const { data } = useStore();
  const { value, error } = useProposalList();

  return (
    <>
      <PageHeader title={t('Propuestas')} subtitle={t('Formas de ordenar las estanterías: miradlas, valoradlas y elegid')} back="/" />
      <div data-tour="proposals">
      {!value ? (
        error ? <EmptyState title={t('No se pudieron cargar')} text={error} /> : <div className="proposals-loading"><Spinner /></div>
      ) : !value.length ? (
        <EmptyState title={t('Todavía no hay propuestas')} text={t('Cuando Claude prepare formas de ordenar las estanterías, aparecerán aquí para que las valoréis.')} />
      ) : (
        <ul className="proposals-list">
          {[...value].sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.createdAt.localeCompare(a.createdAt)).map((p) => (
            <li key={p.id}>
              <Link to={`/propuestas/${encodeURIComponent(p.id)}`} className={cx('proposals-card', `is-${p.status}`)}>
                <span className="proposals-card-head">
                  <b>{p.name}</b>
                  <span className={cx('proposals-status', `is-${p.status}`)}>{STATUS_LABEL[p.status]}</span>
                </span>
                {p.description && <span className="proposals-card-text">{p.description}</span>}
                <span className="proposals-card-foot">
                  <small className="muted">{when(p.createdAt)} · {tn(p.gameCount, '{n} juego', '{n} juegos')}</small>
                  <span className="proposals-votes">
                    {data.people.map((person) => {
                      const r = p.reviews.find((x) => x.personId === person.id);
                      const mark = r?.liked === true ? t('Sí') : r?.liked === false ? t('No') : '·';
                      return (
                        <span key={person.id} className={cx('proposals-vote', r?.liked === true && 'is-yes', r?.liked === false && 'is-no')} title={r?.liked === true ? t('{name}: le gusta', { name: person.name }) : r?.liked === false ? t('{name}: no le convence', { name: person.name }) : t('{name}: sin valorar', { name: person.name })}>
                          <Avatar person={person} size={24} />
                          <i>{mark}</i>
                        </span>
                      );
                    })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      </div>
    </>
  );
}
