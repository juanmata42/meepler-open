// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Cámara de la pared: qué trozo de muro se ve (en cm) y a qué escala. Sin DOM, para poder probarla.

export interface Area { x: number; y: number; w: number; h: number }
export interface Size { w: number; h: number }
/** Centro en cm del muro y escala en píxeles por cm. */
export interface Camera { x: number; y: number; scale: number }

/** Lo más cerca que se puede mirar: un libro fino ya se lee de sobra. */
export const MAX_SCALE = 18;

/** Escala a la que se ve todo el muro. */
export const fitScale = (wall: Area, view: Size) => Math.min(view.w / wall.w, view.h / wall.h);
const maxScale = (wall: Area, view: Size) => Math.max(MAX_SCALE, fitScale(wall, view));

/** Escala permitida y sin salirse del muro; lo que cabe entero queda centrado. */
export function clampCamera(c: Camera, wall: Area, view: Size): Camera {
  const scale = Math.min(maxScale(wall, view), Math.max(fitScale(wall, view), c.scale));
  const axis = (at: number, from: number, length: number, seen: number) =>
    seen >= length ? from + length / 2 : Math.min(from + length - seen / 2, Math.max(from + seen / 2, at));
  return { scale, x: axis(c.x, wall.x, wall.w, view.w / scale), y: axis(c.y, wall.y, wall.h, view.h / scale) };
}

export const fitCamera = (wall: Area, view: Size): Camera =>
  ({ x: wall.x + wall.w / 2, y: wall.y + wall.h / 2, scale: fitScale(wall, view) });

/** Acerca o aleja dejando quieto el punto de la pantalla (px desde la esquina de la vista). */
export function zoomAt(c: Camera, factor: number, px: { x: number; y: number }, wall: Area, view: Size): Camera {
  const scale = Math.min(maxScale(wall, view), Math.max(fitScale(wall, view), c.scale * factor));
  const dx = px.x - view.w / 2;
  const dy = px.y - view.h / 2;
  return clampCamera({ scale, x: c.x + dx / c.scale - dx / scale, y: c.y + dy / c.scale - dy / scale }, wall, view);
}

/** Mueve el muro con el dedo: `dx`, `dy` en píxeles. */
export const panBy = (c: Camera, dx: number, dy: number, wall: Area, view: Size): Camera =>
  clampCamera({ ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale }, wall, view);

/** Encuadra una zona del muro. */
export const cameraOn = (a: Area, wall: Area, view: Size): Camera =>
  clampCamera({ x: a.x + a.w / 2, y: a.y + a.h / 2, scale: Math.min(view.w / a.w, view.h / a.h) }, wall, view);

/** El trozo de muro que se ve, como viewBox. */
export const viewBoxOf = (c: Camera, view: Size) =>
  `${c.x - view.w / c.scale / 2} ${c.y - view.h / c.scale / 2} ${view.w / c.scale} ${view.h / c.scale}`;
