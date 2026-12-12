// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Traducciones. El texto en español es la clave: t('Guardar') busca en locales/<idioma>.json y,
// si falta, devuelve el propio español. El diccionario se carga antes de importar la app (main.tsx),
// así que t() también vale en constantes de módulo. Cambiar de idioma recarga la página.
/// <reference lib="dom" />
/// <reference types="vite/client" />
import { BRAND } from '../../shared/brand';
import { LANGS } from './langs';
import { toPiqad } from './scripts/piqad';
import { toTengwar } from './scripts/tengwar';

export { LANGS };

export type Lang = (typeof LANGS)[number]['id'];
type Vars = Record<string, string | number>;

const LANG_KEY = 'meepler.lang';
const SCRIPT_KEY = 'meepler.script';

// En los tests y en Node no hay navegador: español sin diccionario.
const stored = (key: string) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key));
const isLang = (id: string | null | undefined): id is Lang => LANGS.some((l) => l.id === id);

function detect(): Lang {
  const saved = stored(LANG_KEY);
  if (isLang(saved)) return saved;
  if (typeof localStorage === 'undefined') return 'es';
  const browser = (globalThis.navigator?.languages ?? []).map((l) => l.slice(0, 2).toLowerCase()).find(isLang);
  return browser ?? 'en';
}

export const lang: Lang = detect();
export const locale: string = LANGS.find((l) => l.id === lang)!.locale;

/** Alfabeto propio del idioma, si tiene (Tengwar o pIqaD). */
export const nativeScript = lang === 'qya' || lang === 'sjn' ? 'tengwar' : lang === 'tlh' ? 'piqad' : null;
export const usesNativeScript = nativeScript !== null && stored(SCRIPT_KEY) !== 'latin';

const convert = (text: string) => {
  if (!usesNativeScript) return text;
  if (nativeScript === 'piqad') return toPiqad(text);
  return toTengwar(text, lang === 'sjn' ? 'sindarin' : 'quenya');
};

let dict: Record<string, string> = {};
const loaders = import.meta.glob<{ default: Record<string, string> }>('./locales/*.json');

export async function initI18n() {
  dict = (await loaders[`./locales/${lang}.json`]?.())?.default ?? {};
  document.documentElement.lang = lang;
}

export function setLang(id: Lang) {
  localStorage.setItem(LANG_KEY, id);
  location.reload();
}

export function setNativeScript(on: boolean) {
  localStorage.setItem(SCRIPT_KEY, on ? 'native' : 'latin');
  location.reload();
}

/** Traduce y sustituye {variables}. Solo se cambia de alfabeto el texto de la app, nunca los valores. */
export function t(key: string, vars?: Vars): string {
  return (dict[key] ?? key)
    .split(/(\{\w+\})/)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      // El nombre de la app es el de shared/brand.ts.
      if (name === undefined) return convert(part).replaceAll('Meepler', BRAND.name);
      return vars && name in vars ? String(vars[name]) : part;
    })
    .join('');
}

/** Singular o plural según n; {n} queda disponible en las dos formas. */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  return t(n === 1 ? one : other, { n, ...vars });
}
