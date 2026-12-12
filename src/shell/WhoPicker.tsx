// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Person } from '../../shared/types';
import { Avatar, Button, Logo } from '../ui';
import { t } from '../i18n';

interface Props {
  people: Person[];
  onPick: (personId: string) => void;
  current?: string;
  onClose?: () => void;
  /** "Solo estoy mirando": modo invitado en este móvil. */
  onWatch?: () => void;
}

export function WhoPicker({ people, onPick, current, onClose, onWatch }: Props) {
  return (
    <div className="fullscreen who" role="dialog" aria-modal="true" aria-label={t('¿Quién eres?')}>
      <Logo />
      <h1>{t('¿Quién eres?')}</h1>
      <div className="stack who-list">
        {people.map((person) => (
          <Button key={person.id} variant={person.id === current ? 'ink' : 'line'} size="lg" block onClick={() => onPick(person.id)}>
            <Avatar person={person} size={32} /> {person.name}
          </Button>
        ))}
        {onWatch && <Button variant="ghost" block onClick={onWatch}>{t('Solo estoy mirando')}</Button>}
      </div>
      {onClose && <Button variant="ghost" onClick={onClose}>{t('Cancelar')}</Button>}
    </div>
  );
}
