// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useCallback, useEffect, useState } from 'react';
import type { Play } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useToast } from '../../ui';
import { t } from '../../i18n';

/** Las partidas no vienen en /bootstrap. Se vuelven a pedir al recargar los datos. enabled false: no se piden (invitados). */
export function usePlays(gameId?: string, enabled = true) {
  const { data } = useStore();
  const toast = useToast();
  const [plays, setPlays] = useState<Play[] | null>(null);
  const reload = useCallback(
    () => api.plays.list(gameId).then(setPlays, () => toast(t('No se pudo cargar el historial'), 'error')),
    [gameId, toast],
  );
  useEffect(() => {
    if (enabled) void reload();
  }, [reload, data, enabled]);
  return { plays, reload };
}
