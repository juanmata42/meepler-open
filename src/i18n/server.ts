// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Textos que genera la API o shared/ en español (motivos de recomendación, errores...). Se traducen
// en el cliente reconociendo la plantilla, para no tener que pasar el idioma al servidor.
import { t } from './index';
import { SERVER_TEMPLATES } from './serverKeys';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Las plantillas con más texto fijo van primero, para que ganen a las más generales.
const patterns = [...SERVER_TEMPLATES]
  .sort((a, b) => b.replace(/\{\w+\}/g, '').length - a.replace(/\{\w+\}/g, '').length)
  .map((template) => {
    const parts = template.split(/\{(\w+)\}/);
    const names = parts.filter((_, i) => i % 2 === 1);
    const source = parts.map((p, i) => (i % 2 === 1 ? '(.+?)' : escape(p))).join('');
    return { template, names, re: new RegExp(`^${source}$`, 's') };
  });

export function ts(message: string): string {
  for (const { template, names, re } of patterns) {
    const found = re.exec(message);
    if (found) return t(template, Object.fromEntries(names.map((n, i) => [n, found[i + 1]!])));
  }
  return message;
}
