// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Apuntar la partida del juego elegido, con los tiempos ya rellenos.
import { useState } from 'react';
import type { Game, Play } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { playSound } from '../../lib/sound';
import { useStore } from '../../lib/store';
import { Avatar, Button, cx, Sheet, Stepper, useToast } from '../../ui';
import { todayLocal } from './logic';
import { t } from '../../i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  game: Game;
  personIds: string[];
  sessionId?: string | null;
  onSaved: (play: Play) => void;
}

export function LogPlaySheet({ open, onClose, game, personIds, sessionId, onSaved }: Props) {
  const { data, refresh } = useStore();
  const toast = useToast();
  const [day, setDay] = useState(todayLocal);
  const [who, setWho] = useState(personIds);
  const [setup, setSetup] = useState(game.setupMin ?? 10);
  const [play, setPlay] = useState(game.playMin ?? 45);
  const [teardown, setTeardown] = useState(game.teardownMin ?? 5);
  const [winner, setWinner] = useState<string | null>(null);
  const [coopWon, setCoopWon] = useState<boolean | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) => {
    setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
    if (winner === id) setWinner(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api.plays.create({
        gameId: game.id,
        sessionId: sessionId ?? null,
        playedOn: day,
        setupMin: setup,
        playMin: play,
        teardownMin: teardown,
        personIds: who,
        winnerPersonId: game.cooperative ? null : winner,
        coopWon: game.cooperative ? coopWon : null,
        notes: notes.trim() || null,
      });
      playSound('log');
      toast(t('Partida apuntada'));
      onSaved(saved);
      void refresh();
      onClose();
    } catch (e) {
      toast(e instanceof ApiException && e.status === 0 ? t('Sin conexión: no se ha podido apuntar. Inténtalo en un rato.') : t('No se ha podido apuntar la partida'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const players = data.people.filter((p) => who.includes(p.id));
  return (
    <Sheet open={open} onClose={onClose} title={t('Apuntar partida · {name}', { name: game.name })}>
      <label className="field">
        {t('Fecha')}
        <input className="input" type="date" value={day} max={todayLocal()} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </label>
      <div className="field">
        {t('Jugasteis')}
        <div className="play-people">
          {data.people.map((p) => (
            <button key={p.id} type="button" className={cx('play-person', who.includes(p.id) && 'on')} aria-pressed={who.includes(p.id)} onClick={() => toggle(p.id)}>
              <Avatar person={p} size={32} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="play-log-times">
        <Stepper label={t('Montaje')} value={setup} min={0} max={600} step={5} onChange={setSetup} format={(v) => `${v}′`} />
        <Stepper label={t('Partida')} value={play} min={0} max={1000} step={5} onChange={setPlay} format={(v) => `${v}′`} />
        <Stepper label={t('Recogida')} value={teardown} min={0} max={600} step={5} onChange={setTeardown} format={(v) => `${v}′`} />
      </div>
      {game.cooperative ? (
        <div className="field">
          {t('¿Ganasteis?')}
          <div className="play-seg">
            {[[true, t('Sí')], [false, t('No')], [null, t('Sin acabar')]].map(([value, label]) => (
              <button key={String(label)} type="button" className={cx(coopWon === value && 'on')} aria-pressed={coopWon === value} onClick={() => setCoopWon(value as boolean | null)}>
                {label as string}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="field">
          {t('¿Quién ganó?')}
          <div className="play-seg">
            {players.map((p) => (
              <button key={p.id} type="button" className={cx(winner === p.id && 'on')} aria-pressed={winner === p.id} onClick={() => setWinner(p.id)}>
                {p.name}
              </button>
            ))}
            <button type="button" className={cx(winner === null && 'on')} aria-pressed={winner === null} onClick={() => setWinner(null)}>
              {t('Nadie / empate')}
            </button>
          </div>
        </div>
      )}
      <label className="field">
        {t('Notas')}
        <textarea className="input play-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('Opcional')} />
      </label>
      <Button size="lg" block onClick={save} disabled={saving || !who.length}>
        {saving ? t('Guardando…') : t('Guardar partida')}
      </Button>
    </Sheet>
  );
}
