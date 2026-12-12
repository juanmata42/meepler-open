// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { useState, type FormEvent, type ReactNode } from 'react';
import { PLAYED_OPTIONS } from '../../../shared/played';
import type { Game, GameInput, GameShape, ItemKind, PlayedStatus, PriceType } from '../../../shared/types';
import { useStore } from '../../lib/store';
import { Button, Chip, GameBox } from '../../ui';
import { locale, t } from '../../i18n';
import { ts } from '../../i18n/server';
import { PRICE_TYPES } from './money';

const collator = new Intl.Collator(locale);

export type Section = 'basic' | 'times' | 'box' | 'extra' | 'price';

type NumberKey =
  | 'minPlayers' | 'maxPlayers' | 'bestPlayers' | 'minAge' | 'complexity' | 'year' | 'bggId'
  | 'setupMin' | 'playMin' | 'teardownMin' | 'boxWCm' | 'boxHCm' | 'boxDCm' | 'priceEur';
type TextKey = 'name' | 'family' | 'imageUrl' | 'description' | 'contents' | 'notes' | 'colorPrimary' | 'colorSecondary';

const NUMBERS: NumberKey[] = [
  'minPlayers', 'maxPlayers', 'bestPlayers', 'minAge', 'complexity', 'year', 'bggId',
  'setupMin', 'playMin', 'teardownMin', 'boxWCm', 'boxHCm', 'boxDCm', 'priceEur',
];
const TEXTS: TextKey[] = ['name', 'family', 'imageUrl', 'description', 'contents', 'notes', 'colorPrimary', 'colorSecondary'];

export const SHAPES: ReadonlyArray<readonly [GameShape, string]> = [
  ['box', t('Caja')],
  ['chest', t('Baúl')],
  ['tower', t('Torre')],
  ['bag', t('Bolsa')],
  ['loose', t('Suelto')],
];

const HOW_TO_MEASURE: Record<GameShape, string> = {
  box: t('Mirando la portada: ancho de lado a lado, alto de abajo arriba y fondo es el grosor de la caja.'),
  chest: t('De frente y con la tapa cerrada, contando asas y cierres: ancho de lado a lado, alto desde la base y fondo de delante atrás.'),
  tower: t('Tal como se guarda: ancho y fondo de la base, y alto de la torre ya recogida.'),
  bag: t('Llena y apoyada como quedará en la estantería: lo más ancho, lo más alto y lo más grueso.'),
  loose: t('Juntad las piezas como las vais a guardar y medid el espacio que ocupan: ancho, alto y fondo.'),
};

export interface NewTags {
  ids: string[];
  newName: string;
}

interface Props {
  game?: Game;
  /** Solo esa parte; sin ella, el formulario completo (lo básico a la vista y el resto plegado). */
  section?: Section;
  submit: string;
  busy: boolean;
  /** `tags` solo trae algo al añadir un juego. */
  onSubmit: (input: GameInput, tags: NewTags) => void;
}

export function GameForm({ game, section, submit, busy, onSubmit }: Props) {
  const [values, setValues] = useState(() =>
    Object.fromEntries([...NUMBERS, ...TEXTS].map((key) => [key, String(game?.[key] ?? '')])) as Record<NumberKey | TextKey, string>,
  );
  const [cooperative, setCooperative] = useState(game?.cooperative ?? false);
  const [kind, setKind] = useState<ItemKind>(game?.kind ?? 'game');
  const book = kind === 'book';
  const [shape, setShape] = useState<GameShape>(game?.shape ?? 'box');
  const [homemade, setHomemade] = useState(game?.homemade ?? false);
  const [isExpansion, setExpansion] = useState(game?.isExpansion ?? false);
  const [baseGameId, setBaseGameId] = useState(game?.baseGameId ?? '');
  const [playedStatus, setPlayedStatus] = useState<PlayedStatus | null>(game?.playedStatus ?? null);
  const [priceType, setPriceType] = useState<PriceType>(game?.priceType ?? 'current');
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const { data } = useStore();
  const set = (key: NumberKey | TextKey, value: string) => setValues((v) => ({ ...v, [key]: value }));

  function send(event: FormEvent) {
    event.preventDefault();
    const input: Record<string, unknown> = {
      cooperative, shape: book ? 'box' : shape, homemade, isExpansion: book ? false : isExpansion,
      baseGameId: !book && isExpansion ? baseGameId || null : null, playedStatus, kind,
    };
    for (const key of NUMBERS) input[key] = values[key].trim() === '' ? null : Number(values[key]);
    for (const key of TEXTS) input[key] = values[key].trim() || null;
    // Sin precio no hay tipo de precio.
    input.priceType = input.priceEur === null ? null : priceType;
    // Al editar solo se envía lo que cambia, para no pisar lo que se haya tocado desde otro móvil.
    const changed = Object.entries(input).filter(([key, value]) =>
      // Datos guardados en el móvil de antes de las expansiones no traen esos campos.
      game
        ? value !== (game[key as keyof Game] ?? (key === 'isExpansion' ? false : key === 'kind' ? 'game' : null))
        : value !== null && value !== false && value !== 'box' && value !== 'game',
    );
    onSubmit(Object.fromEntries(changed) as GameInput, { ids: tagIds, newName: newTag.trim() });
  }

  const number = (key: NumberKey, label: string, { min = 0, max, step = '1' }: { min?: number; max?: number; step?: string } = {}) => (
    <label className="field">
      {label}
      <input
        className="input"
        type="number"
        inputMode={step === '1' ? 'numeric' : 'decimal'}
        step={step}
        min={min}
        max={max}
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );

  const color = (key: 'colorPrimary' | 'colorSecondary', label: string) => (
    <div className="field">
      {label}
      <div className="row">
        <input type="color" className="library-color" aria-label={label} value={values[key] || '#cccccc'} onChange={(e) => set(key, e.target.value)} />
        {values[key] ? (
          <Button variant="ghost" size="sm" onClick={() => set(key, '')}>{t('Quitar')}</Button>
        ) : (
          <span className="muted">{t('Sin color')}</span>
        )}
      </div>
    </div>
  );

  const nameField = (
    <label className="field">
      {t('Nombre')}
      <input className="input" required value={values.name} onChange={(e) => set('name', e.target.value)} />
    </label>
  );

  const players = (
    <>
      <div className="library-fields">
        {number('minPlayers', t('Mín. jug.'), { min: 1, max: 100 })}
        {number('maxPlayers', t('Máx. jug.'), { min: 1, max: 100 })}
        {number('bestPlayers', t('Ideal'), { min: 1, max: 100 })}
      </div>
      <div className="row">
        <Chip selected={cooperative} onClick={() => setCooperative(!cooperative)}>{t('Cooperativo')}</Chip>
      </div>
    </>
  );

  // Un juego con expansiones no puede ser a su vez expansión.
  const hasExpansions = !!game && data.games.some((g) => g.baseGameId === game.id);
  const bases = data.games
    .filter((g) => !g.isExpansion && g.id !== game?.id)
    .sort((a, b) => collator.compare(a.name, b.name));
  const families = [...new Set(data.games.flatMap((g) => g.family ?? []))].sort(collator.compare);
  const relatives = (
    <>
      <label className="field">
        {t('Saga o familia')}
        <input
          className="input"
          list="game-families"
          value={values.family}
          onChange={(e) => set('family', e.target.value)}
          placeholder={t('Los que van juntos en la estantería')}
        />
        <datalist id="game-families">
          {families.map((f) => <option key={f} value={f} />)}
        </datalist>
      </label>
      {!hasExpansions && !book && (
        <div className="row">
          <Chip selected={isExpansion} onClick={() => setExpansion(!isExpansion)}>{t('Es una expansión')}</Chip>
        </div>
      )}
      {!hasExpansions && !book && isExpansion && (
        <label className="field">
          {t('Juego base')}
          <select className="input" value={baseGameId} onChange={(e) => setBaseGameId(e.target.value)}>
            <option value="">{t('No está en la ludoteca')}</option>
            {bases.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
    </>
  );

  const form = (
    <>
      <div className="row" role="group" aria-label={t('Qué es')}>
        <Chip selected={!book} onClick={() => setKind('game')}>{t('Juego')}</Chip>
        <Chip selected={book} onClick={() => setKind('book')}>{t('Libro')}</Chip>
      </div>
      {book && <p className="muted">{t('Manual de rol, libro de arte...: ocupa sitio en la estantería y se busca, pero no se propone para jugar ni cuenta en las estadísticas.')}</p>}
      {!book && (
        <>
          <div className="row" role="group" aria-label={t('Forma')}>
            {SHAPES.map(([key, label]) => (
              <Chip key={key} selected={shape === key} onClick={() => setShape(key)}>{label}</Chip>
            ))}
          </div>
          <div className="row">
            <Chip selected={homemade} onClick={() => setHomemade(!homemade)}>{t('Casero o hecho por fans')}</Chip>
          </div>
        </>
      )}
      <label className="field">
        {t('Qué hay dentro')}
        <textarea
          className="input"
          rows={3}
          value={values.contents}
          onChange={(e) => set('contents', e.target.value)}
          placeholder={t('Barajas, piezas, expansiones…')}
        />
      </label>
    </>
  );

  const measures = (
    <>
      <p className="muted">{book ? t('Alto y ancho de la tapa y, de fondo, el grosor del lomo.') : HOW_TO_MEASURE[shape]} {t('En centímetros.')}</p>
      <div className="library-fields">
        {number('boxWCm', t('Ancho (cm)'), { min: 0.1, max: 500, step: 'any' })}
        {number('boxHCm', t('Alto (cm)'), { min: 0.1, max: 500, step: 'any' })}
        {number('boxDCm', t('Fondo (cm)'), { min: 0.1, max: 500, step: 'any' })}
      </div>
      <div className="library-fields library-fields-2">
        {color('colorPrimary', t('Color principal'))}
        {color('colorSecondary', t('Segundo color'))}
      </div>
      <div className="library-cover-preview">
        <GameBox
          game={{
            name: values.name || t('Sin nombre'),
            imageUrl: values.imageUrl.trim() || null,
            colorPrimary: values.colorPrimary || null,
            colorSecondary: values.colorSecondary || null,
          }}
          width={72}
          height={72}
          plate={false}
          eager
        />
        <label className="field" style={{ flex: 1 }}>
          {t('Carátula (URL de la imagen)')}
          <input
            className="input"
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={values.imageUrl}
            onChange={(e) => set('imageUrl', e.target.value)}
          />
        </label>
      </div>
      <p className="muted">{t('Si la imagen no carga, se ve la caja con su color.')}</p>
    </>
  );

  const played = (
    <div className="field">
      {t('¿Lo habéis jugado?')}
      <div className="row" role="group" aria-label={t('¿Lo habéis jugado?')}>
        {PLAYED_OPTIONS.map(([key, label]) => (
          <Chip key={key} selected={playedStatus === key} onClick={() => setPlayedStatus(playedStatus === key ? null : key)}>{ts(label)}</Chip>
        ))}
      </div>
    </div>
  );

  const times = (
    <div className="library-fields">
      {number('setupMin', t('Montaje'), { max: 10000 })}
      {number('playMin', t('Partida'), { max: 10000 })}
      {number('teardownMin', t('Recogida'), { max: 10000 })}
    </div>
  );

  const description = (
    <label className="field">
      {t('Material o descripción')}
      <textarea
        className="input"
        rows={2}
        value={values.description}
        onChange={(e) => set('description', e.target.value)}
        placeholder={t('Baúl de madera con barajas impresas en casa')}
      />
    </label>
  );

  const price = (
    <>
      <div className="library-fields library-fields-2">
        {number('priceEur', t('Precio (€)'), { max: 1_000_000, step: 'any' })}
      </div>
      <div className="row" role="group" aria-label={t('Tipo de precio')}>
        {PRICE_TYPES.map(([key, label]) => (
          <Chip key={key} selected={priceType === key} onClick={() => setPriceType(key)}>{label}</Chip>
        ))}
      </div>
      <p className="muted">{t('Lo que cuesta ahora, el precio de salida o uno a ojo. Sale en «Lo invertido».')}</p>
    </>
  );

  const parts: Record<Section, ReactNode> = {
    price,
    basic: (
      <>
        {nameField}
        {relatives}
        {players}
        <div className="library-fields">
          {number('minAge', t('Edad'), { max: 99 })}
          {number('complexity', t('Dificultad 1-5'), { min: 1, max: 5, step: 'any' })}
          {number('year', t('Año'), { min: -5000, max: 3000 })}
        </div>
      </>
    ),
    times,
    box: (
      <>
        {form}
        {measures}
      </>
    ),
    extra: (
      <>
        {description}
        <label className="field">
          {t('Notas vuestras')}
          <textarea className="input" rows={2} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>
        {number('bggId', t('Id en BoardGameGeek (opcional)'), { min: 1 })}
      </>
    ),
  };

  const manual = (
    <>
      <p className="muted">{t('Solo el nombre es obligatorio. Lo demás se puede completar luego.')}</p>
      {nameField}
      {relatives}
      {form}
      <h3>{t('Medidas, color y carátula')}</h3>
      {measures}
      {description}
      {!isExpansion && !book && played}
      <h3>{t('Precio')}</h3>
      {price}
      <h3>{t('Jugadores')}</h3>
      {players}
      <h3>{t('Tiempos (minutos)')}</h3>
      {times}
      <h3>{t('Etiquetas')}</h3>
      <div className="row">
        {data.tags.filter((tag) => !tag.personId).map((tag) => (
          <Chip
            key={tag.id}
            selected={tagIds.includes(tag.id)}
            onClick={() => setTagIds((ids) => (ids.includes(tag.id) ? ids.filter((x) => x !== tag.id) : [...ids, tag.id]))}
          >
            {tag.name}
          </Chip>
        ))}
      </div>
      <label className="field">
        {t('Otra etiqueta nueva')}
        <input className="input" value={newTag} onChange={(e) => setNewTag(e.target.value)} />
      </label>
    </>
  );

  return (
    <form className="stack" onSubmit={send}>
      {section ? parts[section] : manual}
      <Button type="submit" block disabled={busy || (!game && !values.name.trim())}>{submit}</Button>
    </form>
  );
}
