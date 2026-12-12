// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Chip, cx, EmptyState, GameBox, PageHeader, Sheet } from '../../ui';
import { reviewCounts } from './review';
import { useAction } from './common';
import { activeCount, applyFilters, COLORS, NO_FILTERS, SORTS, type Filters, type SortKey } from './filters';
import { FilterSheet } from './FilterSheet';
import { averageRating, lastPlayedShort, plain, playersText, totalMinutes } from './format';
import { GameForm } from './GameForm';
import { euros, moneyStats } from './money';
import { locale, t, tn } from '../../i18n';

// Los filtros se conservan al ir a una ficha y volver.
let remembered: Filters = NO_FILTERS;
/** Órdenes que enseñan lo privado (partidas, notas y precios): no para invitados. */
const PRIVATE_SORTS = new Set<SortKey>(['stale', 'rating', 'plays', 'price']);

export function LibraryPage() {
  const { data, limited } = useStore();
  // Un invitado empieza sin los filtros de la casa.
  const [filters, setState] = useState(limited ? NO_FILTERS : remembered);
  const [filtering, setFiltering] = useState(false);
  const [adding, setAdding] = useState(false);
  const set = (change: Partial<Filters>) => setState((f) => (remembered = { ...f, ...change }));

  // Con 200+ juegos, la lista se recalcula sin frenar lo que se escribe en el buscador.
  const shown = useDeferredValue(filters);
  const games = useMemo(() => applyFilters(data.games, data.tags, shown), [data.games, data.tags, shown]);
  const owned = data.games.filter((g) => !g.archived).length;
  const review = reviewCounts(data.games);
  const money = moneyStats(data.games);
  const count = activeCount(filters);
  const tagName = new Map(data.tags.map((tag) => [tag.id, tag.name]));

  // Filtros puestos: [clave, texto, cambio que lo quita].
  const applied: Array<[string, string, Partial<Filters>]> = [];
  if (filters.players !== null) applied.push(['players', t('{n} jug.', { n: filters.players }), { players: null }]);
  if (filters.maxTotalMin !== null) applied.push(['time', t('≤ {n} min', { n: filters.maxTotalMin }), { maxTotalMin: null }]);
  if (filters.cooperative !== null) {
    applied.push(['coop', filters.cooperative ? t('Cooperativos') : t('Competitivos'), { cooperative: null }]);
  }
  for (const c of filters.colors) {
    applied.push([c, COLORS.find(([k]) => k === c)![1], { colors: filters.colors.filter((x) => x !== c) }]);
  }
  for (const id of filters.tagIds) {
    applied.push([id, tagName.get(id) ?? '?', { tagIds: filters.tagIds.filter((x) => x !== id) }]);
  }
  if ((filters.books ?? 'show') !== 'show') {
    applied.push(['books', filters.books === 'hide' ? t('Sin libros') : t('Solo libros'), { books: 'show' }]);
  }
  if (filters.expansions !== 'show') {
    applied.push(['expansions', filters.expansions === 'hide' ? t('Sin expansiones') : t('Solo expansiones'), { expansions: 'show' }]);
  }
  if (filters.archived) applied.push(['archived', t('Archivados'), { archived: false }]);

  return (
    <>
      <PageHeader
        title={t('Ludoteca')}
        subtitle={games.length === owned ? tn(owned, '{n} juego', '{n} juegos') : tn(owned, '{shown} de {n} juego', '{shown} de {n} juegos', { shown: games.length })}
        actions={limited ? undefined : <Button size="sm" variant="die" onClick={() => setAdding(true)} data-tour="library-add">{t('+ Añadir a mano')}</Button>}
      />
      {!limited && review.total > 0 && (
        <Link to="/ludoteca/revisar" className={cx('library-review-cta', !review.pending && 'is-done')} data-tour="library-review">
          <span>
            <b>{t('Revisar catálogo')}</b>
            <small>
              {review.pending
                ? t('¿Habéis jugado? {pending} de {total} sin revisar', { pending: review.pending, total: review.total })
                : t('Todo revisado: «¿habéis jugado?» contestado en cada juego')}
            </small>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}
      {!limited && <Link to="/ludoteca/dinero" className="library-review-cta is-money" data-tour="library-money">
        <span>
          <b>{t('Lo invertido')}</b>
          <small>
            {money.priced
              ? [euros(money.total, 0), money.missing.length > 0 && tn(money.missing.length, '{n} sin precio', '{n} sin precio')].filter(Boolean).join(' · ')
              : t('Apuntad precios y sabréis cuánto os ha costado')}
          </small>
        </span>
        <span aria-hidden="true">→</span>
      </Link>}
      <div className="library-toolbar">
        <input
          className="input"
          type="search"
          placeholder={t('Buscar un juego')}
          aria-label={t('Buscar un juego')}
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        <Button variant={count ? 'ink' : 'line'} onClick={() => setFiltering(true)}>
          {t('Filtros')}{count > 0 && ` (${count})`}
        </Button>
        <select className="input library-sort" aria-label={t('Ordenar por')} value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
          {SORTS.filter(([key]) => !limited || !PRIVATE_SORTS.has(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      {applied.length > 0 && (
        <div className="row">
          {applied.map(([key, label, change]) => (
            <Chip key={key} onClick={() => set(change)}>{label} ✕</Chip>
          ))}
        </div>
      )}

      {games.length === 0 ? (
        owned === 0 && !filters.archived ? (
          <EmptyState title={t('Todavía no hay juegos')} action={limited ? undefined : <Button onClick={() => setAdding(true)}>{t('Añadir el primero')}</Button>} />
        ) : (
          <EmptyState
            title={t('Ninguno encaja')}
            text={t('Probad a quitar algún filtro.')}
            action={<Button variant="line" onClick={() => set(NO_FILTERS)}>{t('Quitar filtros')}</Button>}
          />
        )
      ) : (
        <ul className="library-grid">
          {games.map((game) => {
            const total = totalMinutes(game);
            const rating = averageRating(game);
            const detail =
              shown.sort === 'stale' ? lastPlayedShort(game)
              : shown.sort === 'rating' && rating !== null ? t('nota {rating}', { rating: rating.toLocaleString(locale, { maximumFractionDigits: 1 }) })
              : shown.sort === 'plays' ? tn(game.playCount, '{n} partida', '{n} partidas')
              : shown.sort === 'price' ? (game.priceEur === null ? t('Sin precio') : euros(game.priceEur))
              : [playersText(game), total !== null && `${total}′`].filter(Boolean).join(' · ');
            return (
              <li key={game.id}>
                <Link to={`/ludoteca/${game.id}`}>
                  <GameBox game={game} width="100%" height={130} />
                  <span className="library-meta">{[game.kind === 'book' && t('Libro'), game.isExpansion && t('Expansión'), detail].filter(Boolean).join(' · ') || t('Sin datos')}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <FilterSheet open={filtering} onClose={() => setFiltering(false)} filters={filters} onChange={set} results={games.length} />
      <Sheet open={adding} onClose={() => setAdding(false)} title={t('Añadir a mano')}>
        <AddGame />
      </Sheet>
    </>
  );
}

function AddGame() {
  const navigate = useNavigate();
  const { data } = useStore();
  const { run, busy } = useAction();
  return (
    <GameForm
      submit={t('Añadir a la ludoteca')}
      busy={busy}
      onSubmit={async (input, tags) => {
        let id = '';
        const ok = await run(async () => ({ id } = await api.games.create(input)), t('Juego añadido'));
        if (!ok) return;
        // El juego ya está creado: si fallan las etiquetas, se avisa y se ponen desde la ficha.
        if (tags.ids.length || tags.newName) {
          await run(async () => {
            const tagIds = [...tags.ids];
            if (tags.newName) {
              const existing = data.tags.find((tag) => tag.kind === 'custom' && !tag.personId && plain(tag.name) === plain(tags.newName));
              tagIds.push((existing ?? (await api.tags.create({ kind: 'custom', name: tags.newName }))).id);
            }
            await api.games.setTags(id, [...new Set(tagIds)]);
          });
        }
        navigate(`/ludoteca/${id}`);
      }}
    />
  );
}
