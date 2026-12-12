// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// "Por lo que me apetece": unas preguntas y 3 ideas con su tiempo y sus razones.
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { recommend } from '../../../shared/recommend';
import type { DeckCard, Game, SessionFilters } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Button, Chip, EmptyState, PageHeader, Spinner, useToast } from '../../ui';
import { useNow } from './hooks';
import {
  activeGames, availableMinutes, complexityText, countMatching, loadAnswers, locate, playersText, relaxations, saveAnswers,
  toFilters, type Answers,
} from './logic';
import { GameFace, OfflineBanner, PlayTimeBar } from './parts';
import { MoreQuestion, PeopleQuestion, PersonalTagQuestion, TagQuestion, TimeQuestion, useTagsByUse } from './Questions';
import { t, tn } from '../../i18n';
import { ts } from '../../i18n/server';

const PAGE = 3;

type Results =
  | { state: 'loading' }
  | { state: 'ready'; cards: DeckCard[]; offline: boolean }
  | { state: 'error'; message: string };

export function MoodPage() {
  const store = useStore();
  const { data, me } = store;
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow();
  const games = useMemo(() => activeGames(data.games), [data.games]);
  const [answers, setAnswers] = useState<Answers>(() => loadAnswers('mood', me, data.people, data.tags));
  const [search, setSearch] = useState<{ filters: SessionFilters; available: number | null; relaxed?: string } | null>(null);
  const [results, setResults] = useState<Results>({ state: 'loading' });
  const [page, setPage] = useState(0);
  const moods = useTagsByUse('mood');
  const themes = useTagsByUse('theme');

  const filters = toFilters(answers, now);
  const count = countMatching(games, filters);
  const update = (next: Answers) => setAnswers(next);

  const run = async (next: SessionFilters, available: number | null, relaxed?: string) => {
    setSearch({ filters: next, available, relaxed });
    setResults({ state: 'loading' });
    setPage(0);
    window.scrollTo({ top: 0 });
    try {
      const { cards } = await api.sessions.suggest({ participantIds: answers.participantIds, filters: next });
      setResults({ state: 'ready', cards, offline: false });
    } catch (e) {
      if (e instanceof ApiException && e.status === 0) {
        // Sin conexión: el mismo recomendador con lo que hay en el móvil (sin el historial de swipes).
        const cards = recommend({
          games: data.games,
          tags: data.tags,
          participants: data.people.filter((p) => answers.participantIds.includes(p.id)),
          filters: next,
          swipes: [],
          weights: { ...data.settings, deckSize: 30 },
          now: new Date(),
        });
        setResults({ state: 'ready', cards, offline: true });
      } else {
        setResults({ state: 'error', message: e instanceof Error ? e.message : t('Error inesperado') });
      }
    }
  };

  const start = () => {
    saveAnswers('mood', me.id, answers);
    const at = new Date();
    void run(toFilters(answers, at), availableMinutes(answers.time, at));
  };

  if (!games.length) {
    return (
      <>
        <PageHeader title={t('Por lo que me apetece')} back="/jugar" />
        <EmptyState title={t('Aún no hay juegos')} text={t('Añadid vuestros juegos a la ludoteca y aquí os propondré a cuál jugar.')} action={<Link to="/ludoteca" className="play-linkbtn btn btn-ink btn-md">{t('Ir a la ludoteca')}</Link>} />
      </>
    );
  }

  if (search) {
    return (
      <>
        <PageHeader title={t('Tres ideas')} subtitle={summary(answers, search.available, data.tags)} back="/jugar" actions={<Button variant="line" size="sm" onClick={() => setSearch(null)}>{t('Cambiar')}</Button>} />
        {results.state === 'loading' && <div className="play-center"><Spinner /></div>}
        {results.state === 'error' && (
          <EmptyState title={t('No he podido pensar')} text={results.message} action={<Button onClick={() => void run(search.filters, search.available)}>{t('Reintentar')}</Button>} />
        )}
        {results.state === 'ready' && (
          <ResultsView
            cards={results.cards}
            offline={results.offline}
            page={page}
            setPage={setPage}
            search={search}
            games={games}
            onRelax={(f, label) => void run(f, f.maxTotalMin ?? null, label)}
            onChange={() => setSearch(null)}
            onPick={async (game, shown) => {
              playSound('yes');
              const con = answers.participantIds.join(',') + (answers.guests ? `&invitados=${answers.guests}` : '');
              try {
                const session = await api.sessions.pick({
                  participantIds: answers.participantIds,
                  filters: search.filters,
                  personId: me.id,
                  shownGameIds: shown,
                  chosenGameId: game.id,
                });
                navigate(`/jugar/elegido/${game.id}?sesion=${session.id}&con=${con}`);
              } catch {
                toast(t('Sin conexión: la elección no se ha guardado, pero ¡a jugar!'), 'error');
                navigate(`/jugar/elegido/${game.id}?con=${con}`);
              }
            }}
          />
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('Por lo que me apetece')} subtitle={t('Unas preguntas y os propongo tres')} back="/jugar" />
      <OfflineBanner text={t('Sin conexión: propondré igual, con lo que hay en este móvil.')} />
      <div className="play-questions">
        <PeopleQuestion answers={answers} onChange={update} />
        <TimeQuestion value={answers.time} onChange={(time) => update({ ...answers, time })} now={now} />
        <TagQuestion title={t('¿Qué os pide el cuerpo?')} badge={t('Ánimo')} tone="mood" tags={moods} selected={answers.moodIds} onChange={(moodIds) => update({ ...answers, moodIds })} />
        <TagQuestion title={t('¿Alguna temática?')} badge={t('Opcional')} tone="optional" tags={themes} selected={answers.themeIds} onChange={(themeIds) => update({ ...answers, themeIds })} />
        <PersonalTagQuestion answers={answers} onChange={update} games={games} />
        <MoreQuestion answers={answers} onChange={update} />
      </div>
      <div className="play-cta">
        <p>{count === 0 ? t('Ningún juego encaja todavía') : tn(count, 'Encaja 1 juego', 'Encajan {n} juegos')}</p>
        <Button size="lg" block onClick={start}>{count === 0 ? t('Ver qué falla') : t('Ver 3 ideas →')}</Button>
      </div>
    </>
  );
}

function summary(answers: Answers, available: number | null, tags: Array<{ id: string; name: string }>) {
  const names = new Map(tags.map((t) => [t.id, t.name]));
  const parts = [
    t('{n} jug.', { n: answers.participantIds.length + answers.guests }),
    available === null ? t('sin prisa') : t('≤ {n} min', { n: available }),
    ...[...answers.moodIds, ...answers.themeIds].map((id) => names.get(id)).filter(Boolean),
  ];
  return parts.join(' · ');
}

function ResultsView({
  cards, offline, page, setPage, search, games, onRelax, onChange, onPick,
}: {
  cards: DeckCard[];
  offline: boolean;
  page: number;
  setPage: (n: number) => void;
  search: { filters: SessionFilters; available: number | null; relaxed?: string };
  games: Game[];
  onRelax: (filters: SessionFilters, label: string) => void;
  onChange: () => void;
  onPick: (game: Game, shownGameIds: string[]) => Promise<void>;
}) {
  const { gameById } = useStore();
  const [picking, setPicking] = useState<string | null>(null);
  const valid = cards.filter((c) => gameById.has(c.gameId));

  if (!valid.length) {
    const options = relaxations(games, search.filters);
    return (
      <div className="play-nothing">
        <EmptyState
          title={t('Ningún juego encaja')}
          text={options.length ? t('Con lo que habéis pedido no sale nada. Aflojando un poco:') : t('Ni aflojando los filtros sale nada. Probad con otras respuestas.')}
          action={
            <div className="stack">
              {options.map((o) => (
                <Button key={o.label} variant="die" onClick={() => onRelax(o.filters, o.label)}>
                  {o.label}: {tn(o.count, '{n} juego', '{n} juegos')}
                </Button>
              ))}
              <Button variant="line" onClick={onChange}>{t('Cambiar respuestas')}</Button>
            </div>
          }
        />
      </div>
    );
  }

  const pages = Math.ceil(valid.length / PAGE);
  const current = valid.slice(page * PAGE, page * PAGE + PAGE);
  const shown = valid.slice(0, page * PAGE + PAGE).map((c) => c.gameId);
  return (
    <>
      {offline && <div className="play-offline" role="status"><span className="play-offline-dot" />{t('Sin conexión: ideas sin tener en cuenta vuestros últimos swipes.')}</div>}
      {search.relaxed && <p className="play-note">{t('Ajustado:')} <strong>{search.relaxed}</strong>.</p>}
      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          className="play-results"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22 }}
        >
          {current.map((card, i) => (
            <ResultCard
              key={card.gameId}
              rank={page * PAGE + i + 1}
              card={card}
              game={gameById.get(card.gameId)!}
              available={search.available}
              busy={picking === card.gameId}
              onPick={async () => {
                setPicking(card.gameId);
                await onPick(gameById.get(card.gameId)!, shown);
              }}
            />
          ))}
        </motion.div>
      </AnimatePresence>
      <div className="play-results-foot">
        {page + 1 < pages ? (
          <Button variant="line" onClick={() => setPage(page + 1)}>{t('Otras {n} ideas', { n: Math.min(PAGE, valid.length - (page + 1) * PAGE) })}</Button>
        ) : (
          <p className="muted">{valid.length > PAGE ? t('No hay más ideas con estas respuestas.') : valid.length === 1 ? t('Solo encaja este.') : t('Solo encajan estos {n}.', { n: valid.length })}</p>
        )}
        {page > 0 && <Button variant="ghost" onClick={() => setPage(0)}>{t('Volver a las primeras')}</Button>}
        <Button variant="ghost" onClick={onChange}>{t('Cambiar respuestas')}</Button>
      </div>
    </>
  );
}

function ResultCard({
  rank, card, game, available, busy, onPick,
}: {
  rank: number;
  card: DeckCard;
  game: Game;
  available: number | null;
  busy: boolean;
  onPick: () => void;
}) {
  const { data } = useStore();
  const spot = locate(game, data.shelves);
  const meta = [playersText(game), complexityText(game.complexity), game.cooperative ? t('Cooperativo') : null].filter(Boolean);
  // El tiempo ya se ve en la barra.
  const reasons = card.reasons.filter((r) => !r.startsWith('Cabe en vuestro tiempo')).slice(0, 4);
  return (
    <article className="card play-result">
      <span className="play-rank">{rank}</span>
      <GameFace game={game} className="play-face-sm">
        {spot && <span className="play-face-spot">{spot.shelf.name} · {spot.cell}</span>}
      </GameFace>
      <div className="row">{meta.map((m) => <Chip key={m}>{m}</Chip>)}</div>
      <PlayTimeBar game={game} available={available} />
      {reasons.length > 0 && (
        <ul className="play-reasons">
          {reasons.map((r) => <li key={r}>{ts(r)}</li>)}
        </ul>
      )}
      <Button variant={rank === 1 ? 'ink' : 'line'} block onClick={onPick} disabled={busy}>
        {busy ? t('Un momento…') : t('¡Jugamos a este!')}
      </Button>
    </article>
  );
}
