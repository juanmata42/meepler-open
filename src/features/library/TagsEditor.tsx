// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent } from 'react';
import type { Game, TagKind } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Chip } from '../../ui';
import { useAction } from './common';
import { KIND_LABEL } from './FilterSheet';
import { plain } from './format';
import { t } from '../../i18n';

export const KINDS = Object.keys(KIND_LABEL) as TagKind[];

/** Poner y quitar etiquetas de un juego, y crear nuevas generales o personales. Cada toque se guarda. */
export function TagsEditor({ game }: { game: Game }) {
  const { data } = useStore();
  const { run, busy } = useAction();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TagKind>('custom');
  const [owner, setOwner] = useState<string | null>(null);

  const toggle = (tagId: string) =>
    run(() =>
      api.games.setTags(
        game.id,
        game.tagIds.includes(tagId) ? game.tagIds.filter((id) => id !== tagId) : [...game.tagIds, tagId],
      ),
    );

  async function create(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const ok = await run(async () => {
      const existing = data.tags.find((x) => x.kind === kind && x.personId === owner && plain(x.name) === plain(clean));
      const tag = existing ?? (await api.tags.create({ kind, name: clean, personId: owner }));
      if (!game.tagIds.includes(tag.id)) await api.games.setTags(game.id, [...game.tagIds, tag.id]);
    }, t('Etiqueta puesta'));
    if (ok) setName('');
  }

  const groups = [
    ...KINDS.map((k) => ({ key: k as string, title: KIND_LABEL[k], tags: data.tags.filter((tag) => tag.kind === k && !tag.personId) })),
    ...data.people.map((p) => ({ key: p.id, title: t('Personales de {name}', { name: p.name }), tags: data.tags.filter((tag) => tag.personId === p.id) })),
  ];

  return (
    <>
      <form className="stack library-newtag" onSubmit={create}>
        <label className="field">
          {t('Nueva etiqueta')}
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Para días de lluvia')} />
        </label>
        <div className="library-fields library-fields-2">
          <select className="input" aria-label={t('Tipo de etiqueta')} value={kind} onChange={(e) => setKind(e.target.value as TagKind)}>
            {KINDS.map((k) => <option key={k} value={k}>{k === 'custom' ? t('Propia') : KIND_LABEL[k]}</option>)}
          </select>
          <select className="input" aria-label={t('De quién')} value={owner ?? ''} onChange={(e) => setOwner(e.target.value || null)}>
            <option value="">{t('General')}</option>
            {data.people.map((p) => <option key={p.id} value={p.id}>{t('De {name}', { name: p.name })}</option>)}
          </select>
        </div>
        <Button type="submit" variant="die" disabled={busy || !name.trim()}>{t('Crear y poner')}</Button>
      </form>
      {groups.map(
        (group) =>
          group.tags.length > 0 && (
            <div key={group.key} className="stack">
              <h3>{group.title}</h3>
              <div className="row">
                {group.tags.map((tag) => (
                  <Chip key={tag.id} selected={game.tagIds.includes(tag.id)} onClick={() => void toggle(tag.id)}>{tag.name}</Chip>
                ))}
              </div>
            </div>
          ),
      )}
    </>
  );
}
