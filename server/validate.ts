// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { HTTPException } from 'hono/http-exception';

export function fail(status: 400 | 401 | 403 | 404 | 409 | 422, message: string): never {
  throw new HTTPException(status, { message });
}

/** Valida y normaliza un valor; `at` es el nombre del campo para el mensaje de error. */
export type Check<T> = (value: unknown, at: string) => T;
type Shape = Record<string, Check<unknown>>;
export type Parsed<S extends Shape> = { [K in keyof S]?: ReturnType<S[K]> };

export const str: Check<string> = (v, at) => {
  if (typeof v !== 'string' || v.trim() === '') fail(400, `${at}: texto obligatorio`);
  return v.trim();
};

export const num =
  (min = -Infinity, max = Infinity): Check<number> =>
  (v, at) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(400, `${at}: número no válido`);
    return v;
  };

export const int =
  (min = -Infinity, max = Infinity): Check<number> =>
  (v, at) => {
    const n = num(min, max)(v, at);
    if (!Number.isInteger(n)) fail(400, `${at}: debe ser un entero`);
    return n;
  };

export const bool: Check<boolean> = (v, at) => {
  if (typeof v !== 'boolean') fail(400, `${at}: debe ser true o false`);
  return v;
};

export const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (v, at) =>
    v === null ? null : check(v, at);

export const oneOf =
  <T extends string>(...values: T[]): Check<T> =>
  (v, at) => {
    if (!values.includes(v as T)) fail(400, `${at}: debe ser uno de ${values.join(', ')}`);
    return v as T;
  };

export const list =
  <T>(check: Check<T>): Check<T[]> =>
  (v, at) => {
    if (!Array.isArray(v)) fail(400, `${at}: debe ser una lista`);
    return v.map((item, i) => check(item, `${at}[${i}]`));
  };

export const day: Check<string> = (v, at) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(400, `${at}: fecha YYYY-MM-DD`);
  const time = Date.parse(v);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== v) fail(400, `${at}: fecha inexistente`);
  return v;
};

/** Objeto con los campos de `shape`; solo devuelve los enviados y exige los de `required`. */
export function object<S extends Shape>(shape: S, required: Array<keyof S & string> = []): Check<Parsed<S>> {
  return (v, at) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(400, `${at}: debe ser un objeto`);
    const source = v as Record<string, unknown>;
    const prefix = at === 'body' ? '' : `${at}.`;
    const out: Record<string, unknown> = {};
    for (const [key, check] of Object.entries(shape)) {
      if (source[key] !== undefined) out[key] = check(source[key], prefix + key);
      else if (required.includes(key)) fail(400, `${prefix}${key}: obligatorio`);
    }
    return out as Parsed<S>;
  };
}
