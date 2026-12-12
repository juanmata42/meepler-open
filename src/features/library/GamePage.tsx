// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Game } from '../../../shared/types';
import { api } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, Button, Card, Chip, EmptyState, GameBox, PageHeader, Sheet, TimeBar } from '../../ui';
import { PlayList } from '../journal/PlayList';
import { PlaySheet, type PlayTarget } from '../journal/PlaySheet';
import { usePlays } from '../journal/usePlays';
import { PLAYED_OPTIONS } from '../../../shared/played';
import { Choice, ConfirmSheet, useAction } from './common';
import { lastPlayedText, playersText } from './format';
import { GameForm, SHAPES, type Section } from './GameForm';
import { TagsEditor } from './TagsEditor';
import { GameRecord } from './GameRecord';
import { euros, PRICE_TYPES } from './money';
import { gameRecord } from '../journal/stats';
import { placeName } from '../shelves/model';
import { locale, t } from '../../i18n';
import { ts } from '../../i18n/server';

const SECTION_TITLE: Record<Section, string> = {
  basic: t('Datos del juego'),
  times: t('Tiempos'),
  box: t('Forma, medidas, color y carátula'),
  extra: t('Notas'),
  price: t('Precio'),
};

export function GamePage() {
  const { id = '' } = useParams();
  const game = useStore().gameById.get(id);
  if (!game) {
    return (
      <>
        <PageHeader title={t('Juego')} back="/ludoteca" />
        <EmptyState title={t('Ese juego no existe')} />
      </>
    );
  }
  return <GameSheet key={game.id} game={game} />;
}

function Block({ title, onEdit, children }: { title: string; onEdit?: () => void; children: ReactNode }) {
  return (
    <Card className="stack">
      <div className="library-head">
        <h2>{title}</h2>
        {onEdit && <Button variant="line" size="sm" aria-label={t('Editar {title}', { title: title.toLocaleLowerCase(locale) })} onClick={onEdit}>{t('Editar')}</Button>}
      </div>
      {children}
    </Card>
  );
}

function GameSheet({ game }: { game: Game }) {
  const { data, limited } = useStore();
  const navigate = useNavigate();
  const { run, busy } = useAction();
  // Un invitado no ve partidas, precios, notas ni valoraciones, ni edita nada.
  const { plays, reload } = usePlays(game.id, !limited);
  const [editing, setEditing] = useState<Section | 'tags' | null>(null);
  const edit = (section: Section | 'tags') => (limited ? undefined : () => setEditing(section));
  const [play, setPlay] = useState<PlayTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tags = data.tags.filter((tag) => game.tagIds.includes(tag.id) && (!limited || tag.personId === null));
  const shelf = data.shelves.find((s) => s.id === game.placement?.shelfId);
  const players = playersText(game);
  const base = data.games.find((g) => g.id === game.baseGameId);
  const expansions = data.games.filter((g) => g.baseGameId === game.id);
  const saga = game.family
    ? data.games.filter((g) => g.family?.toLocaleLowerCase(locale) === game.family!.toLocaleLowerCase(locale) && g.id !== game.id)
    : [];
  const links = (games: Game[]) => (
    <ul className="stack">
      {games.map((g) => (
        <li key={g.id}>
          <Link to={`/ludoteca/${g.id}`}>{g.name}</Link>
          {g.archived && <span className="muted"> {t('(archivado)')}</span>}
        </li>
      ))}
    </ul>
  );
  const cm = (n: number | null) => (n === null ? '?' : n.toLocaleString(locale));

  async function remove() {
    setDeleting(false);
    // Se sale de la ficha antes de recargar, para no pasar por "ese juego no existe".
    await run(async () => {
      await api.games.remove(game.id, { force: game.playCount > 0 });
      playSound('no');
      navigate('/ludoteca', { replace: true });
    }, t('Juego borrado'));
  }

  return (
    <>
      <PageHeader title={game.name} subtitle={game.year ?? undefined} back="/ludoteca" />
      <div className="library-detail">
        <div className="stack">
          <div className="library-hero">
            <GameBox game={game} width={170} height={170} eager />
            <div className="row">
              {shelf && game.placement && (
                <Link
                  to={`/?juego=${encodeURIComponent(game.id)}`}
                  className="chip chip-btn library-where"
                  aria-label={t('Ver dónde está: {place}', { place: placeName(shelf, game.placement.col, game.placement.row) })}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
                  {placeName(shelf, game.placement.col, game.placement.row)}
                </Link>
              )}
              {players && <Chip>{players}</Chip>}
              {game.bestPlayers !== null && <Chip>{t('Ideal {n}', { n: game.bestPlayers })}</Chip>}
              {game.minAge !== null && <Chip>{t('{n}+ años', { n: game.minAge })}</Chip>}
              {game.complexity !== null && <Chip>{t('Dificultad {n}/5', { n: game.complexity.toLocaleString(locale) })}</Chip>}
              {game.kind === 'book' && <Chip color="var(--die)">{t('Libro')}</Chip>}
              {game.isExpansion && <Chip color="var(--lilac)">{t('Expansión')}</Chip>}
              {game.cooperative && <Chip color="var(--felt)">{t('Cooperativo')}</Chip>}
              {game.shape !== 'box' && <Chip color="var(--die)">{SHAPES.find(([key]) => key === game.shape)![1]}</Chip>}
              {game.homemade && <Chip color="var(--lilac)">{t('Casero')}</Chip>}
              {game.archived && <Chip color="var(--warn-bg)">{t('Archivado')}</Chip>}
            </div>
          </div>
          {!limited && (game.kind !== 'book' || game.playCount > 0) && <p className="library-since">{lastPlayedText(game)}</p>}
          {game.kind === 'book' && (
            <p className="muted">{t('Es un libro: ocupa su sitio en la estantería y se busca como un juego, pero no se propone para jugar. Si es un manual de rol, podéis apuntar las partidas.')}</p>
          )}
          {!limited && !game.isExpansion && game.kind !== 'book' && (
            <Card className="library-played">
              <h2>{t('¿Lo habéis jugado?')}</h2>
              <Choice
                label={t('¿Lo habéis jugado?')}
                value={game.playedStatus}
                options={PLAYED_OPTIONS.map(([key, label]) => [key, ts(label)] as const)}
                onChange={(status) =>
                  void run(() => api.games.update(game.id, { playedStatus: game.playedStatus === status ? null : status }), t('Guardado'))
                }
              />
              <p className="muted">
                {game.playCount
                  ? t('Tenéis partidas apuntadas: mandan ellas sobre esta respuesta.')
                  : game.playedStatus === null
                    ? t('Sin revisar: cuenta como sin estrenar.')
                    : t('Tocad la marcada para dejarlo sin revisar.')}
              </p>
            </Card>
          )}
          {!limited && <Button size="lg" block onClick={() => setPlay({ gameId: game.id })}>{t('+ Apuntar partida')}</Button>}

          {game.contents && (
            <Block title={t('Qué hay dentro')} onEdit={edit('box')}>
              <p className="library-lines">{game.contents}</p>
            </Block>
          )}
          {game.isExpansion && (
            <Block title={t('Juego base')} onEdit={edit('basic')}>
              {base ? links([base]) : <p className="muted">{t('No está en la ludoteca.')}</p>}
            </Block>
          )}
          {expansions.length > 0 && <Block title={t('Expansiones ({n})', { n: expansions.length })}>{links(expansions)}</Block>}
          {game.family && (
            <Block title={t('Saga {name}', { name: game.family })} onEdit={edit('basic')}>
              {saga.length ? links(saga) : <p className="muted">{t('De momento, solo este.')}</p>}
            </Block>
          )}
          <Block title={t('Tiempos')} onEdit={edit('times')}>
            <TimeBar times={game} />
          </Block>
          <Block title={t('Datos')} onEdit={edit('basic')}>
            <p>
              {[players ?? t('Jugadores sin registrar'), game.cooperative ? t('cooperativo') : t('competitivo')].join(', ')}
            </p>
          </Block>
          {limited ? game.description && <Card><p>{game.description}</p></Card> : <>
          <Block title={t('Precio')} onEdit={edit('price')}>
            {game.priceEur === null ? (
              <p className="muted">{t('Sin precio: no cuenta en «Lo invertido».')}</p>
            ) : (
              <p>
                <strong className="library-price">{euros(game.priceEur)}</strong>{' '}
                {game.priceType && <span className="muted">{PRICE_TYPES.find(([key]) => key === game.priceType)![1]}</span>}
              </p>
            )}
          </Block>
          <Block title={t('Notas')} onEdit={edit('extra')}>
            {game.description && <p>{game.description}</p>}
            {game.notes ? <p>{game.notes}</p> : !game.description && <p className="muted">{t('Nada apuntado.')}</p>}
          </Block>
          </>}
        </div>

        <div className="stack">
          {!limited && <Block title={t('Valoraciones')}>
            {data.people.map((person) => {
              const rating = game.ratings.find((r) => r.personId === person.id)?.rating ?? null;
              return (
                <div key={person.id} className="stack library-rating">
                  <div className="row">
                    <Avatar person={person} size={28} />
                    <strong>{person.name}</strong>
                    <span className="library-score">{rating ?? '–'}</span>
                  </div>
                  <div className="library-scale" role="group" aria-label={t('Valoración de {name}', { name: person.name })}>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={busy}
                        aria-pressed={rating === n}
                        style={rating !== null && n <= rating ? { background: person.color } : undefined}
                        aria-label={`${person.name}: ${n}`}
                        onClick={() => void run(() => api.games.setRating(game.id, person.id, rating === n ? null : n))}
                      >
                        <span>{n}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </Block>}

          <Block title={t('Etiquetas')} onEdit={edit('tags')}>
            <div className="row">
              {tags.map((tag) => {
                const owner = data.people.find((p) => p.id === tag.personId);
                return <Chip key={tag.id} color={owner ? 'var(--lilac)' : undefined}>{tag.name}{owner && ` · ${owner.name}`}</Chip>;
              })}
              {tags.length === 0 && <span className="muted">{t('Sin etiquetas.')}</span>}
            </div>
          </Block>

          <Block title={game.shape === 'box' ? t('Caja') : t('Medidas')} onEdit={edit('box')}>
            <p>
              {game.boxWCm === null && game.boxHCm === null && game.boxDCm === null
                ? <span className="muted">{t('Sin medir.')}</span>
                : <>{cm(game.boxWCm)} × {cm(game.boxHCm)} × {cm(game.boxDCm)} cm <span className="muted">{t('(ancho × alto × fondo)')}</span></>}
            </p>
            <div className="row">
              {[game.colorPrimary, game.colorSecondary].map(
                (hex, i) => hex && <span key={i} className="library-dot" style={{ background: hex }} title={hex} />,
              )}
              <span className="muted">
                {shelf && game.placement
                  ? `${shelf.name} · ${String.fromCharCode(65 + game.placement.col)}${game.placement.row + 1}`
                  : t('Sin sitio en las estanterías')}
              </span>
            </div>
            <p className="muted library-url">
              {game.imageUrl ? <>{t('Carátula:')} <a href={game.imageUrl} target="_blank" rel="noreferrer">{game.imageUrl}</a></> : t('Sin carátula: se ve la caja de color.')}
            </p>
          </Block>

          {!limited && <>
          {plays && gameRecord(plays) && (
            <Block title={t('Cómo os va')}>
              <GameRecord plays={plays} />
            </Block>
          )}

          <Block title={t('Partidas ({n})', { n: game.playCount })}>
            {!plays ? (
              <p className="muted">{t('Cargando…')}</p>
            ) : plays.length ? (
              <PlayList plays={plays} hideGame onEdit={(p) => setPlay({ play: p })} />
            ) : (
              <p className="muted">{t('Ninguna apuntada.')}</p>
            )}
          </Block>

          <div className="row">
            <Button
              variant="line"
              disabled={busy}
              onClick={() => void run(() => api.games.update(game.id, { archived: !game.archived }), game.archived ? t('De vuelta a la ludoteca') : t('Archivado'))}
            >
              {game.archived ? t('Desarchivar') : t('Archivar')}
            </Button>
            <Button variant="ghost" onClick={() => setDeleting(true)}>{t('Borrar juego')}</Button>
          </div>
          </>}
        </div>
      </div>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === null ? undefined : editing === 'tags' ? t('Etiquetas') : SECTION_TITLE[editing]}
      >
        {editing === 'tags' ? (
          <TagsEditor game={game} />
        ) : (
          editing && (
            <GameForm
              game={game}
              section={editing}
              submit={t('Guardar')}
              busy={busy}
              onSubmit={async (input) => {
                if (await run(() => api.games.update(game.id, input), t('Guardado'))) setEditing(null);
              }}
            />
          )
        )}
      </Sheet>

      <PlaySheet target={play} onClose={() => setPlay(null)} onSaved={reload} />

      <ConfirmSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        title={t('¿Borrar {name}?', { name: game.name })}
        text={
          game.playCount
            ? t('Se borran también sus partidas apuntadas ({n}). Si solo queréis quitarlo de en medio, archivadlo.', { n: game.playCount })
            : t('No se puede deshacer.')
        }
        confirm={t('Borrar para siempre')}
        onConfirm={() => void remove()}
      />
    </>
  );
}
