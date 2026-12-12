// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Carátula desde una URL externa, encima de la caja de color: aparece con un fundido al cargar y,
// si falla, desaparece y se queda la caja de color. Lo que va encima de la imagen (el nombre en un
// cartel, un degradado...) se enseña con `.cover.is-ready ~ ...` para que no estorbe sin imagen.
import { useState } from 'react';
import { cx } from './cx';

// Por sesión: una URL que ya falló no se vuelve a pedir; una que ya cargó sale sin fundido.
const failed = new Set<string>();
const loaded = new Set<string>();

interface Props {
  url: string | null | undefined;
  className?: string;
  /** Fuera de listas largas: que no espere a estar a la vista. */
  eager?: boolean;
}

function Img({ url, className, eager }: Props & { url: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(() =>
    failed.has(url) ? 'failed' : loaded.has(url) ? 'ready' : 'loading',
  );
  if (state === 'failed') return null;
  return (
    <img
      className={cx('cover', state === 'ready' && 'is-ready', className)}
      src={url}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={() => {
        loaded.add(url);
        setState('ready');
      }}
      onError={() => {
        failed.add(url);
        setState('failed');
      }}
    />
  );
}

export function CoverImage({ url, ...rest }: Props) {
  const clean = url?.trim();
  // key: si cambia la URL, se empieza de cero.
  return clean ? <Img key={clean} url={clean} {...rest} /> : null;
}
