// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Bloques de preguntas comunes a "Por lo que me apetece" y "Decidid juntos".
import { useMemo, useState, type ReactNode } from 'react';
import type { Game, Person, Tag } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Avatar, Chip, cx, Stepper } from '../../ui';
import {
  availableMinutes, formatMinutes, TIME_PRESETS, WEIGHTS, type Answers, type Coop, type TimeChoice,
} from './logic';
import { locale, t } from '../../i18n';
import { emph } from '../../ui/emph';

export function Question({
  title, hint, badge, tone = 'need', children, aside,
}: {
  title: string;
  hint?: ReactNode;
  badge?: string;
  tone?: 'need' | 'mood' | 'optional';
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="play-q">
      <div className="play-q-head">
        <h3>{title}</h3>
        {badge && <span className={cx('play-badge', `play-badge-${tone}`)}>{badge}</span>}
        {aside}
      </div>
      {hint && <p className="play-q-hint">{hint}</p>}
      {children}
    </section>
  );
}

export function PeopleQuestion({
  answers, onChange, guestsLabel = t('Invitados'), lockMe,
}: {
  answers: Answers;
  onChange: (a: Answers) => void;
  guestsLabel?: string;
  /** Quien usa el móvil no se puede quitar. */
  lockMe?: boolean;
}) {
  const { data, me } = useStore();
  const toggle = (person: Person) => {
    const on = answers.participantIds.includes(person.id);
    if (on && (answers.participantIds.length === 1 || (lockMe && person.id === me.id))) return;
    if (!on && answers.participantIds.length >= 4) return;
    const ids = on ? answers.participantIds.filter((id) => id !== person.id) : [...answers.participantIds, person.id];
    // Mismo orden que en la lista de personas.
    onChange({ ...answers, participantIds: data.people.map((p) => p.id).filter((id) => ids.includes(id)) });
  };
  const total = answers.participantIds.length + answers.guests;
  return (
    <Question title={t('¿Quiénes jugáis?')} badge={t('Imprescindible')} aside={<span className="play-count">{total}<small> {t('jug.')}</small></span>}>
      <div className="play-people">
        {data.people.map((person) => {
          const on = answers.participantIds.includes(person.id);
          return (
            <button
              key={person.id}
              type="button"
              className={cx('play-person', on && 'on')}
              aria-pressed={on}
              onClick={() => toggle(person)}
              disabled={!on && answers.participantIds.length >= 4}
            >
              <Avatar person={person} size={40} />
              <span>{person.id === me.id ? t('{name} (tú)', { name: person.name }) : person.name}</span>
            </button>
          );
        })}
      </div>
      <Stepper label={guestsLabel} value={answers.guests} min={0} max={6} onChange={(guests) => onChange({ ...answers, guests })} />
    </Question>
  );
}

export function TimeQuestion({ value, onChange, now }: { value: TimeChoice; onChange: (t: TimeChoice) => void; now: Date }) {
  const minutes = availableMinutes(value, now);
  const [at, setAt] = useState(() => {
    if (value.kind === 'until') return value.at;
    const later = new Date(now.getTime() + 90 * 60_000);
    return `${String(later.getHours()).padStart(2, '0')}:${String(Math.floor(later.getMinutes() / 15) * 15).padStart(2, '0')}`;
  });
  return (
    <Question
      title={t('¿Cuánto tiempo tenéis?')}
      badge={t('Imprescindible')}
      hint={t('Contamos montaje, partida y recogida.')}
      aside={<span className="play-count">{minutes === null ? '∞' : formatMinutes(minutes)}</span>}
    >
      <div className="play-seg" role="group" aria-label={t('Tiempo disponible')}>
        {TIME_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={cx(value.kind === 'preset' && value.min === p.min && 'on')}
            aria-pressed={value.kind === 'preset' && value.min === p.min}
            onClick={() => onChange({ kind: 'preset', min: p.min })}
          >
            {p.min === null ? p.label : t('≤ {time}', { time: p.label })}
          </button>
        ))}
      </div>
      <label className={cx('play-until', value.kind === 'until' && 'on')}>
        <input
          type="checkbox"
          checked={value.kind === 'until'}
          onChange={(e) => onChange(e.target.checked ? { kind: 'until', at } : { kind: 'preset', min: 90 })}
        />
        <span>{t('Nos vamos a las')}</span>
        <input
          className="input play-time-input"
          type="time"
          value={at}
          step={300}
          aria-label={t('Hora a la que os vais')}
          onChange={(e) => {
            setAt(e.target.value);
            if (e.target.value) onChange({ kind: 'until', at: e.target.value });
          }}
        />
      </label>
      {value.kind === 'until' && minutes !== null && (
        <p className="play-q-hint">{emph(t('Desde ahora: *{time}* para montar, jugar y recoger.', { time: formatMinutes(minutes) }))}</p>
      )}
    </Question>
  );
}

/** Etiquetas generales de un tipo, de las más usadas a las menos. */
export function useTagsByUse(kind: Tag['kind']) {
  const { data } = useStore();
  return useMemo(() => {
    const uses = new Map<string, number>();
    for (const g of data.games) if (!g.archived) for (const id of g.tagIds) uses.set(id, (uses.get(id) ?? 0) + 1);
    return data.tags
      .filter((t) => t.kind === kind && t.personId === null && (uses.get(t.id) ?? 0) > 0)
      .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, locale));
  }, [data.games, data.tags, kind]);
}

export function TagQuestion({
  title, badge, tone, tags, selected, onChange, limit = 8, hint,
}: {
  title: string;
  badge: string;
  tone: 'mood' | 'optional';
  tags: Tag[];
  selected: string[];
  onChange: (ids: string[]) => void;
  limit?: number;
  hint?: string;
}) {
  const [all, setAll] = useState(false);
  if (!tags.length) return null;
  const shown = all ? tags : tags.slice(0, limit);
  // Las elegidas siempre a la vista.
  for (const id of selected) if (!shown.some((t) => t.id === id)) shown.push(...tags.filter((t) => t.id === id));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <Question title={title} badge={badge} tone={tone} hint={hint}>
      <div className="play-chips">
        {shown.map((tag) => (
          <Chip key={tag.id} selected={selected.includes(tag.id)} onClick={() => toggle(tag.id)}>{tag.name}</Chip>
        ))}
        <Chip selected={!selected.length} onClick={() => onChange([])}>{t('Me da igual')}</Chip>
        {tags.length > limit && (
          <button type="button" className="play-link" onClick={() => setAll(!all)}>{all ? t('Ver menos') : t('Ver las {n}', { n: tags.length })}</button>
        )}
      </div>
    </Question>
  );
}

/** Etiquetas personales de los que juegan ("Ana · Favorito"). */
export function PersonalTagQuestion({ answers, onChange, games }: { answers: Answers; onChange: (a: Answers) => void; games: Game[] }) {
  const { data } = useStore();
  const tags = useMemo(() => {
    const used = new Set(games.flatMap((g) => g.tagIds));
    return data.tags.filter((t) => t.personId !== null && answers.participantIds.includes(t.personId) && used.has(t.id));
  }, [data.tags, games, answers.participantIds]);
  if (!tags.length) return null;
  const names = new Map(data.people.map((p) => [p.id, p.name]));
  const selected = answers.personalIds;
  const toggle = (id: string) =>
    onChange({ ...answers, personalIds: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });
  return (
    <Question title={t('¿Tirando a vuestras etiquetas?')} badge={t('Opcional')} tone="optional">
      <div className="play-chips">
        {tags.map((tag) => (
          <Chip key={tag.id} selected={selected.includes(tag.id)} onClick={() => toggle(tag.id)}>
            {names.get(tag.personId!)} · {tag.name}
          </Chip>
        ))}
      </div>
    </Question>
  );
}

export function MoreQuestion({ answers, onChange }: { answers: Answers; onChange: (a: Answers) => void }) {
  const changed = answers.weight !== 'any' || answers.coop !== 'any';
  const [open, setOpen] = useState(changed);
  const coops: Array<{ id: Coop; label: string }> = [
    { id: 'any', label: t('Da igual') },
    { id: 'coop', label: t('Cooperativo') },
    { id: 'versus', label: t('Uno contra otro') },
  ];
  if (!open) {
    return (
      <button type="button" className="play-more" onClick={() => setOpen(true)}>
        {t('+ Complejidad y cooperativo')}
      </button>
    );
  }
  return (
    <Question title={t('¿Algo más?')} badge={t('Opcional')} tone="optional">
      <div className="play-seg" role="group" aria-label={t('Complejidad')}>
        {WEIGHTS.map((w) => (
          <button key={w.id} type="button" className={cx(answers.weight === w.id && 'on')} aria-pressed={answers.weight === w.id} onClick={() => onChange({ ...answers, weight: w.id })}>
            {w.label}
          </button>
        ))}
      </div>
      <div className="play-seg" role="group" aria-label={t('Cooperativo o competitivo')}>
        {coops.map((c) => (
          <button key={c.id} type="button" className={cx(answers.coop === c.id && 'on')} aria-pressed={answers.coop === c.id} onClick={() => onChange({ ...answers, coop: c.id })}>
            {c.label}
          </button>
        ))}
      </div>
    </Question>
  );
}
