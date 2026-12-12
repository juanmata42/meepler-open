// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Datos de las propuestas: no van en /bootstrap, se piden al entrar.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { proposalAfter } from '../../../shared/proposals';
import type { Proposal, ProposalStatus, ProposalSummary } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { buildViews } from '../shelves/model';
import { locale, t } from '../../i18n';
import { ts } from '../../i18n/server';

export const STATUS_LABEL: Record<ProposalStatus, string> = {
  new: t('Por valorar'),
  chosen: t('Reordenando'),
  applied: t('Así están'),
  discarded: t('Descartada'),
};

interface Loaded<T> {
  value: T | null;
  error: string | null;
  reload: () => Promise<void>;
  set: (value: T) => void;
}

function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try {
      setValue(await load());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiException ? ts(e.message) : t('No se pudo cargar'));
    }
  }, deps);
  useEffect(() => {
    void reload();
    const onVisible = () => document.visibilityState === 'visible' && void reload();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);
  return { value, error, reload, set: setValue };
}

export const useProposalList = () => useLoad<ProposalSummary[]>(() => api.proposals.list(), []);
export const useProposal = (id: string) => useLoad<Proposal>(() => api.proposals.get(id), [id]);

/** Plan de pasos y vistas "ahora" y "así quedaría" de una propuesta frente a lo que hay hoy. */
export function useProposalViews(proposal: Proposal | null) {
  const { data } = useStore();
  return useMemo(() => {
    if (!proposal) return null;
    const state = { games: data.games, shelves: data.shelves, decor: data.decor };
    const { plan, after } = proposalAfter(proposal, state);
    return {
      plan,
      after,
      now: buildViews(data.shelves, data.decor, data.games),
      later: buildViews(after.shelves, after.decor, after.games),
    };
  }, [proposal, data.games, data.shelves, data.decor]);
}

const DATE = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const when = (iso: string) => DATE.format(new Date(iso));
