// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState } from 'react';
import { Chip } from '../Chip';
import { ITEM_CATEGORIES, ITEMS } from './catalog';
import { ItemIcon } from './ItemIcon';
import './itemIcons.css';
import { t } from '../../i18n';

/** Sin tildes ni mayúsculas, para buscar. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const INDEX = ITEMS.map((item) => ({
  item,
  text: plain([item.label, item.id, ...item.keywords, ITEM_CATEGORIES.find((c) => c.id === item.category)?.label].join(' ')),
}));

/** Buscador y categorías. Al buscar se mira en todo el catálogo. */
export function ItemPicker({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(() => ITEMS.find((i) => i.id === value)?.category ?? ITEM_CATEGORIES[0]!.id);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const shown = INDEX
    .filter(({ item, text }) => (words.length ? words.every((w) => text.includes(w)) : item.category === category))
    .map(({ item }) => item);

  return (
    <div className="item-picker">
      <input
        type="search" className="input" value={query} placeholder={t('Buscar un objeto')}
        aria-label={t('Buscar un objeto')} onChange={(e) => setQuery(e.target.value)}
      />
      <div className="item-cats" role="group" aria-label={t('Categorías')}>
        {ITEM_CATEGORIES.map((c) => (
          <Chip key={c.id} selected={!words.length && c.id === category} onClick={() => { setQuery(''); setCategory(c.id); }}>
            {c.label}
          </Chip>
        ))}
      </div>
      {shown.length ? (
        <div className="item-grid">
          {shown.map((item) => (
            <button
              key={item.id} type="button" className="item-cell" aria-pressed={item.id === value}
              onClick={() => onPick(item.id)}
            >
              <ItemIcon id={item.id} size={48} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="item-none">{t('No hay nada con ese nombre.')}</p>
      )}
    </div>
  );
}
