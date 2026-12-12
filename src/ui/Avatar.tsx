// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Person } from '../../shared/types';
import { textOn } from './color';

export function Avatar({ person, size = 36 }: { person: Person; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.45, background: person.color, color: textOn(person.color) }}
      role="img"
      aria-label={person.name}
      title={person.name}
    >
      {person.name.charAt(0).toUpperCase()}
    </span>
  );
}

export function AvatarStack({ people, size }: { people: Person[]; size?: number }) {
  return <span className="avatar-stack">{people.map((p) => <Avatar key={p.id} person={p} size={size} />)}</span>;
}
