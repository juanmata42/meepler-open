// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent } from 'react';
import type { Person } from '../../../shared/types';
import { api, ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Avatar, Button, Card, Sheet, useToast } from '../../ui';
import { useAction } from '../library/common';
import { t } from '../../i18n';

const MAX_PEOPLE = 4;
const NEW_COLORS = ['#ff5a3c', '#5b3bf0', '#2bd4a4', '#ffc93c'];

export function People() {
  const { data } = useStore();
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const guests = data.guests ?? [];
  const isGuest = editing !== null && editing !== 'new' && guests.includes(editing);
  return (
    <Card className="stack">
      <h2>{t('Personas')}</h2>
      {data.people.map((person) => (
        <div key={person.id} className="row settings-row">
          <span className="row"><Avatar person={person} /> <strong>{person.name}</strong></span>
          <Button variant="line" size="sm" aria-label={t('Editar a {name}', { name: person.name })} onClick={() => setEditing(person)}>{t('Editar')}</Button>
        </div>
      ))}
      {data.people.length < MAX_PEOPLE ? (
        <Button variant="die" onClick={() => setEditing('new')}>{t('+ Añadir persona')}</Button>
      ) : (
        <p className="muted">{t('Caben hasta {n}.', { n: MAX_PEOPLE })}</p>
      )}
      {guests.length > 0 && (
        <>
          <h3>{t('Invitados')}</h3>
          <p className="muted">{t('Se añaden al apuntar una partida. Salen en las estadísticas, pero no usan la app.')}</p>
          {guests.map((guest) => (
            <div key={guest.id} className="row settings-row">
              <span className="row"><Avatar person={guest} size={28} /> {guest.name}</span>
              <Button variant="line" size="sm" aria-label={t('Editar a {name}', { name: guest.name })} onClick={() => setEditing(guest)}>{t('Editar')}</Button>
            </div>
          ))}
        </>
      )}
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? t('Nueva persona') : isGuest ? t('Editar invitado') : t('Editar persona')}
      >
        {editing && <PersonForm person={editing === 'new' ? null : editing} guest={isGuest} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}

function PersonForm({ person, guest, onDone }: { person: Person | null; guest: boolean; onDone: () => void }) {
  const target = guest ? api.guests : api.people;
  const { data, refresh } = useStore();
  const toast = useToast();
  const { run, busy } = useAction();
  const [name, setName] = useState(person?.name ?? '');
  const [color, setColor] = useState(
    person?.color ?? NEW_COLORS.find((c) => !data.people.some((p) => p.color === c)) ?? NEW_COLORS[0]!,
  );
  // 1: confirmar borrado. 2: además tiene historial.
  const [step, setStep] = useState(0);

  async function save(event: FormEvent) {
    event.preventDefault();
    const input = { name: name.trim(), color };
    if (await run(() => (person ? target.update(person.id, input) : target.create(input)), t('Guardado'))) onDone();
  }

  async function remove() {
    if (step === 0) return setStep(1);
    try {
      await target.remove(person!.id, { force: step === 2 });
      onDone();
      await refresh();
      toast(t('Persona borrada'));
    } catch (e) {
      if (e instanceof ApiException && e.status === 409) setStep(2);
      else toast(e instanceof ApiException ? e.message : t('No se pudo'), 'error');
    }
  }

  return (
    <form className="stack" onSubmit={save}>
      <label className="field">
        {t('Nombre')}
        <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        {t('Color')}
        <input type="color" className="library-color" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
      <Button type="submit" block disabled={busy || !name.trim()}>{t('Guardar')}</Button>
      {person && (guest || data.people.length > 1) && (
        <>
          {step === 2 && (
            <p role="alert">
              {guest ? t('{name} sale en partidas apuntadas: al borrarlo desaparece de ellas y de las estadísticas.', { name: person.name }) : t('{name} sale en partidas o elecciones. Al borrar a esta persona se pierden sus valoraciones, etiquetas personales y su parte del historial.', { name: person.name })}
            </p>
          )}
          <Button variant={step ? 'tomato' : 'ghost'} onClick={() => void remove()}>
            {step === 0 ? (guest ? t('Borrar invitado') : t('Borrar persona')) : step === 1 ? t('Sí, borrar a {name}', { name: person.name }) : t('Borrar con todo su historial')}
          </Button>
        </>
      )}
    </form>
  );
}
