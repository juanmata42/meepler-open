// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { TagKind } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Button, Chip, Sheet } from '../../ui';
import { Choice } from './common';
import { COLORS, NO_FILTERS, tagGroup, type Filters } from './filters';
import { t, tn } from '../../i18n';

export const KIND_LABEL: Record<TagKind, string> = {
  genre: t('Género'),
  theme: t('Temática'),
  mechanic: t('Mecánica'),
  mood: t('Ánimo'),
  custom: t('Etiquetas propias'),
};

interface Props {
  open: boolean;
  onClose: () => void;
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  results: number;
}

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export function FilterSheet({ open, onClose, filters, onChange, results }: Props) {
  const { data } = useStore();
  const names = new Map(data.people.map((p) => [p.id, p.name]));
  const groups = (['genre', 'theme', 'mechanic', 'mood', 'own'] as const).map((key) => ({
    key,
    title: KIND_LABEL[key === 'own' ? 'custom' : key],
    tags: data.tags.filter((tag) => tagGroup(tag) === key),
  }));

  return (
    <Sheet open={open} onClose={onClose} title={t('Filtros')}>
      <h3>{t('Jugadores')}</h3>
      <Choice
        label={t('Jugadores')}
        value={filters.players}
        options={[1, 2, 3, 4, 5, 6, 8].map((n) => [n, n] as const)}
        onChange={(players) => onChange({ players: players === filters.players ? null : players })}
      />
      <h3>{t('Tiempo total, como mucho')}</h3>
      <Choice
        label={t('Tiempo total')}
        value={filters.maxTotalMin}
        options={[30, 45, 60, 90, 120, 180].map((n) => [n, t('{n} min', { n })] as const)}
        onChange={(n) => onChange({ maxTotalMin: n === filters.maxTotalMin ? null : n })}
      />
      <h3>{t('Modo')}</h3>
      <Choice
        label={t('Modo')}
        value={filters.cooperative}
        options={[[true, t('Cooperativos')], [false, t('Competitivos')]]}
        onChange={(c) => onChange({ cooperative: c === filters.cooperative ? null : c })}
      />
      <h3>{t('Expansiones')}</h3>
      <Choice
        label={t('Expansiones')}
        value={filters.expansions}
        options={[['show', t('Mostrar')], ['hide', t('Ocultar')], ['only', t('Solo expansiones')]]}
        onChange={(expansions) => onChange({ expansions })}
      />
      <h3>{t('Libros')}</h3>
      <Choice
        label={t('Libros')}
        value={filters.books ?? 'show'}
        options={[['show', t('Mostrar')], ['hide', t('Ocultar')], ['only', t('Solo libros')]]}
        onChange={(books) => onChange({ books })}
      />
      <h3>{t('Color de la caja')}</h3>
      <div className="row">
        {COLORS.map(([key, label, hex]) => (
          <button
            key={key}
            type="button"
            className="library-swatch"
            style={{ background: hex }}
            aria-label={label}
            title={label}
            aria-pressed={filters.colors.includes(key)}
            onClick={() => onChange({ colors: toggle(filters.colors, key) })}
          />
        ))}
      </div>
      {groups.map(
        (group) =>
          group.tags.length > 0 && (
            <div key={group.key} className="stack">
              <h3>{group.title}</h3>
              <div className="row">
                {group.tags.map((tag) => (
                  <Chip
                    key={tag.id}
                    selected={filters.tagIds.includes(tag.id)}
                    onClick={() => onChange({ tagIds: toggle(filters.tagIds, tag.id) })}
                  >
                    {tag.name}
                    {tag.personId && ` · ${names.get(tag.personId)}`}
                  </Chip>
                ))}
              </div>
            </div>
          ),
      )}
      <h3>{t('Archivo')}</h3>
      <div className="row">
        <Chip selected={filters.archived} onClick={() => onChange({ archived: !filters.archived })}>{t('Ver los archivados')}</Chip>
      </div>
      <div className="library-sheet-foot">
        <Button variant="line" onClick={() => onChange({ ...NO_FILTERS, query: filters.query, sort: filters.sort })}>{t('Quitar')}</Button>
        <Button onClick={onClose}>{tn(results, 'Ver {n} juego', 'Ver {n} juegos')}</Button>
      </div>
    </Sheet>
  );
}
