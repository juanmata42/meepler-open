// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent } from 'react';
import type { Play } from '../../../shared/types';
import { api } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, Button, Chip, GameBox, Sheet } from '../../ui';
import { Choice, useAction } from '../library/common';
import { localDay, plain } from '../library/format';
import { locale, t } from '../../i18n';

/** Partida a editar, o nueva (con o sin juego ya elegido). */
export interface PlayTarget {
  play?: Play;
  gameId?: string;
}

interface Props {
  target: PlayTarget | null;
  onClose: () => void;
  onSaved?: () => void;
}

export function PlaySheet({ target, onClose, onSaved }: Props) {
  return (
    <Sheet open={target !== null} onClose={onClose} title={target?.play ? t('Editar partida') : t('Apuntar partida')}>
      {target && <PlayForm {...target} onDone={() => { onSaved?.(); onClose(); }} />}
    </Sheet>
  );
}

// Quién jugó la última vez en este móvil.
const WHO_KEY = 'meepler.lastPlayers';

/** 'none': sin apuntar (o empate). Un id de persona, o 'won' / 'lost' en cooperativos. */
type Result = string;

function PlayForm({ play, gameId: initialGame, onDone }: PlayTarget & { onDone: () => void }) {
  const { data, gameById } = useStore();
  const { run, busy } = useAction();
  const [gameId, setGameId] = useState(play?.gameId ?? initialGame ?? null);
  const [personIds, setPersonIds] = useState<string[]>(() => {
    if (play) return play.personIds;
    const last = (localStorage.getItem(WHO_KEY)?.split(',') ?? []).filter((id) => data.people.some((p) => p.id === id));
    return last.length ? last : data.people.slice(0, 2).map((p) => p.id);
  });
  const [result, setResult] = useState<Result>(
    play?.winnerPersonId ?? (play?.coopWon === true ? 'won' : play?.coopWon === false ? 'lost' : 'none'),
  );
  const [playedOn, setPlayedOn] = useState(play?.playedOn ?? localDay());
  const [times, setTimes] = useState({
    setupMin: String(play?.setupMin ?? ''),
    playMin: String(play?.playMin ?? ''),
    teardownMin: String(play?.teardownMin ?? ''),
  });
  const [notes, setNotes] = useState(play?.notes ?? '');
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);

  const game = gameId ? gameById.get(gameId) : undefined;

  if (!game) {
    // Primero los jugados hace menos: son los que más se repiten.
    const games = data.games
      .filter((g) => !g.archived && plain(g.name).includes(plain(query.trim())))
      .sort((a, b) => (b.lastPlayedOn ?? '').localeCompare(a.lastPlayedOn ?? '') || a.name.localeCompare(b.name, locale));
    return (
      <>
        <input className="input" type="search" placeholder={t('¿A qué habéis jugado?')} aria-label={t('Buscar juego')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="journal-picker">
          {games.map((g) => (
            <li key={g.id}>
              <GameBox game={g} width="100%" height={92} onClick={() => setGameId(g.id)} />
            </li>
          ))}
        </ul>
        {games.length === 0 && <p className="muted">{t('No hay ninguno con ese nombre.')}</p>}
      </>
    );
  }

  function togglePerson(id: string) {
    const next = personIds.includes(id) ? personIds.filter((x) => x !== id) : [...personIds, id];
    setPersonIds(next);
    if (result === id && !next.includes(id)) setResult('none');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const coop = game!.cooperative;
    const minutes = (v: string) => (v.trim() === '' ? null : Math.round(Number(v)));
    const input = {
      gameId: game!.id,
      personIds,
      playedOn,
      winnerPersonId: !coop && personIds.includes(result) ? result : null,
      coopWon: coop && (result === 'won' || result === 'lost') ? result === 'won' : null,
      setupMin: minutes(times.setupMin),
      playMin: minutes(times.playMin),
      teardownMin: minutes(times.teardownMin),
      notes: notes.trim() || null,
    };
    const ok = await run(
      () => (play ? api.plays.update(play.id, input) : api.plays.create(input)),
      play ? t('Partida guardada') : t('Partida apuntada'),
    );
    if (!ok) return;
    if (!play) {
      localStorage.setItem(WHO_KEY, personIds.join(','));
      playSound('log');
    }
    onDone();
  }

  const players = data.people.filter((p) => personIds.includes(p.id));
  const days: Array<readonly [string, string]> = [[localDay(), t('Hoy')], [localDay(1), t('Ayer')]];

  return (
    <form className="stack" onSubmit={save}>
      <div className="journal-chosen">
        <GameBox game={game} width={48} height={48} plate={false} className="journal-thumb" />
        <strong>{game.name}</strong>
        <Button variant="line" size="sm" onClick={() => setGameId(null)}>{t('Cambiar')}</Button>
      </div>

      <h3>{t('Quién juega')}</h3>
      <div className="row">
        {data.people.map((p) => (
          <Chip key={p.id} selected={personIds.includes(p.id)} onClick={() => togglePerson(p.id)}>
            <Avatar person={p} size={22} /> {p.name}
          </Chip>
        ))}
      </div>

      <h3>{game.cooperative ? t('¿Cómo ha ido?') : t('¿Quién ha ganado?')}</h3>
      <Choice
        label={t('Resultado')}
        value={result}
        onChange={(r) => setResult(r === result ? 'none' : r)}
        options={
          game.cooperative
            ? [['won', t('Ganamos')], ['lost', t('Ganó el juego')]]
            : [...players.map((p) => [p.id, p.name] as const), ['none', t('Empate o nadie')]]
        }
      />

      <h3>{t('Cuándo')}</h3>
      <div className="row">
        <Choice label={t('Cuándo')} value={playedOn} options={days} onChange={setPlayedOn} />
        <input className="input journal-date" type="date" aria-label={t('Fecha')} required max={localDay()} value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} />
      </div>

      <details className="library-details" open={play ? true : undefined}>
        <summary>{t('Tiempos reales y notas (opcional)')}</summary>
        <div className="stack">
          <div className="library-fields">
            {([['setupMin', t('Montaje')], ['playMin', t('Partida')], ['teardownMin', t('Recogida')]] as const).map(([key, label]) => (
              <label key={key} className="field">
                {label}
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000}
                  placeholder={String(game[key] ?? '–')}
                  value={times[key]}
                  onChange={(e) => setTimes({ ...times, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label className="field">
            {t('Notas')}
            <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
      </details>

      <div className="journal-save">
        <Button type="submit" size="lg" block disabled={busy || personIds.length === 0}>
          {play ? t('Guardar cambios') : t('Guardar partida')}
        </Button>
      </div>
      {play && (
        <Button
          variant={confirming ? 'tomato' : 'ghost'}
          disabled={busy}
          onClick={async () => {
            if (!confirming) return setConfirming(true);
            if (await run(() => api.plays.remove(play.id), t('Partida borrada'))) onDone();
          }}
        >
          {confirming ? t('Sí, borrar esta partida') : t('Borrar partida')}
        </Button>
      )}
    </form>
  );
}
