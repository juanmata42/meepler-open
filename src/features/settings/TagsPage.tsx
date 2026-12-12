// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent } from 'react';
import type { Tag, TagKind } from '../../../shared/types';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Card, Chip, EmptyState, PageHeader, Sheet } from '../../ui';
import { useAction } from '../library/common';
import { KIND_LABEL } from '../library/FilterSheet';
import { KINDS } from '../library/TagsEditor';
import { t } from '../../i18n';

export function TagsPage() {
  const { data } = useStore();
  const [editing, setEditing] = useState<Tag | 'new' | null>(null);
  const uses = (id: string) => data.games.filter((g) => g.tagIds.includes(id)).length;
  return (
    <>
      <PageHeader title={t('Etiquetas')} subtitle={t('Toca una para cambiarla')} back="/ajustes" />
      <Button variant="die" onClick={() => setEditing('new')}>{t('+ Nueva etiqueta')}</Button>
      {data.tags.length === 0 && <EmptyState title={t('Todavía no hay etiquetas')} />}
      <div className="settings-columns">
        {KINDS.map((kind) => {
          const tags = data.tags.filter((t) => t.kind === kind);
          if (!tags.length) return null;
          return (
            <Card key={kind} className="stack">
              <h2>{KIND_LABEL[kind]}</h2>
              <div className="row">
                {tags.map((tag) => {
                  const owner = data.people.find((p) => p.id === tag.personId);
                  return (
                    <Chip key={tag.id} color={owner ? 'var(--lilac)' : undefined} onClick={() => setEditing(tag)}>
                      {tag.name}{owner && ` · ${owner.name}`} <span className="muted">{uses(tag.id)}</span>
                    </Chip>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('Nueva etiqueta') : t('Editar etiqueta')}>
        {editing && (
          <TagForm tag={editing === 'new' ? null : editing} uses={editing === 'new' ? 0 : uses(editing.id)} onDone={() => setEditing(null)} />
        )}
      </Sheet>
    </>
  );
}

function TagForm({ tag, uses, onDone }: { tag: Tag | null; uses: number; onDone: () => void }) {
  const { data } = useStore();
  const { run, busy } = useAction();
  const [name, setName] = useState(tag?.name ?? '');
  const [kind, setKind] = useState<TagKind>(tag?.kind ?? 'custom');
  const [personId, setPersonId] = useState(tag?.personId ?? null);
  const [confirming, setConfirming] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const input = { name: name.trim(), kind, personId };
    if (await run(() => (tag ? api.tags.update(tag.id, input) : api.tags.create(input)), t('Guardado'))) onDone();
  }

  return (
    <form className="stack" onSubmit={save}>
      <label className="field">
        {t('Nombre')}
        <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        {t('Tipo')}
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as TagKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{k === 'custom' ? t('Propia') : KIND_LABEL[k]}</option>)}
        </select>
      </label>
      <label className="field">
        {t('De quién')}
        <select className="input" value={personId ?? ''} onChange={(e) => setPersonId(e.target.value || null)}>
          <option value="">{t('General')}</option>
          {data.people.map((p) => <option key={p.id} value={p.id}>{t('Personal de {name}', { name: p.name })}</option>)}
        </select>
      </label>
      <Button type="submit" block disabled={busy || !name.trim()}>{t('Guardar')}</Button>
      {tag && (
        <Button
          variant={confirming ? 'tomato' : 'ghost'}
          disabled={busy}
          onClick={async () => {
            if (!confirming) return setConfirming(true);
            if (await run(() => api.tags.remove(tag.id), t('Etiqueta borrada'))) onDone();
          }}
        >
          {confirming ? t('Sí, borrar (juegos que la tienen: {n})', { n: uses }) : t('Borrar etiqueta')}
        </Button>
      )}
    </form>
  );
}
