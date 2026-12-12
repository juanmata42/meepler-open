// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { CSSProperties } from 'react';
import type { Game } from '../../shared/types';
import { textOn } from './color';
import { CoverImage } from './Cover';
import { cx } from './cx';

interface Props {
  game: Pick<Game, 'name' | 'imageUrl' | 'colorPrimary' | 'colorSecondary'>;
  /** cover: portada (carátula si la hay). spine: lomo de canto, texto vertical. flat: tumbada. */
  variant?: 'cover' | 'spine' | 'flat';
  width: number | string;
  height: number | string;
  /** Con carátula, el nombre en un cartel encima (en las miniaturas no hace falta). */
  plate?: boolean;
  /** Fuera de listas largas: la carátula sin esperar a estar a la vista. */
  eager?: boolean;
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
}

export function GameBox({ game, variant = 'cover', width, height, plate = true, eager, onClick, className, style }: Props) {
  const color = game.colorPrimary ?? '#5b3bf0';
  const image = variant === 'cover' ? game.imageUrl : null;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : { role: 'img' })}
      className={cx('gamebox', `gamebox-${variant}`, onClick && 'gamebox-btn', className)}
      style={{ width, height, backgroundColor: color, color: textOn(color), ...style }}
      aria-label={game.name}
      title={game.name}
    >
      {/* La caja de color siempre debajo: es lo que queda si la carátula no carga. */}
      {variant === 'cover' && game.colorSecondary && <i style={{ background: game.colorSecondary }} />}
      <span>{game.name}</span>
      {image && <CoverImage url={image} eager={eager} />}
      {image && plate && <b className="gamebox-plate"><small>{game.name}</small></b>}
    </Tag>
  );
}
