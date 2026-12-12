// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Copia al repo los SVG de OpenMoji que usa catalog.ts, los revisa y calcula su encuadre.
// Uso: node src/ui/itemIcons/tools/build.mjs <carpeta del paquete npm «openmoji» descomprimido>
// (npm pack openmoji en una carpeta vacía y descomprimir).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Falta la carpeta del paquete openmoji');
const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'svg');
const codes = [...new Set(readFileSync(join(root, 'catalog.ts'), 'utf8').match(/(?<=^\s*\['[a-z0-9_]+', t\('[^'\n]*'\), ')[0-9A-F]{4,5}(?=')/gm))];

const TAGS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
/** Colores que no se tiñen: blancos, grises y negros. */
const neutral = (hex) => {
  const n = hex.length === 4 ? [...hex.slice(1)].map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...n) - Math.min(...n) < 30;
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const meta = {};
for (const code of codes) {
  let svg = readFileSync(join(source, 'color', 'svg', `${code}.svg`), 'utf8');
  // OpenMoji no tiene lámpara suelta: se deja la de «sofá y lámpara», sin el sofá.
  if (code === '1F6CB') {
    svg = svg.replace(/<(path|rect|polyline)\b[^>]*\/>/g, (el) => (/#FCEA2B|d="m(34\.53|47\.09|58\.92)/.test(el) ? el.replace('m58.92 59.61', 'm58.92 57.5') : ''));
  }
  // Los archivos vienen de fuera: solo formas, sin scripts, manejadores ni referencias.
  for (const [, tag] of svg.matchAll(/<\/?\s*([^\s/>]+)/g)) if (!TAGS.has(tag) && !tag.startsWith('?xml')) throw new Error(`${code}: etiqueta <${tag}>`);
  const bad = /<!|\son\w+\s*=|href|url\(|javascript:|data:|@import|&/i.exec(svg);
  if (bad) throw new Error(`${code}: contenido no permitido (${bad[0]})`);
  // Única modificación: fuera ids y espacios, para que pese menos y no se repitan ids.
  const min = svg.replace(/\s(id|data-name)="[^"]*"/g, '').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();
  writeFileSync(join(out, `${code}.svg`), min);

  // Caja del dibujo (lienzo de 72) para apoyarlo en la balda.
  const px = 288;
  const { data } = await sharp(Buffer.from(svg), { density: 72 * (px / 72) }).resize(px, px).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = px, y0 = px, x1 = 0, y1 = 0;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    if (data[(y * px + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  }
  const k = 72 / px;
  const box = [x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k].map((v) => Math.round(v * 10) / 10);

  // Color principal: el relleno con color que más trazado ocupa; es el que sustituye la prop `color`.
  const weight = {};
  for (const [el] of svg.matchAll(/<(path|circle|ellipse|rect|polygon|polyline)\b[^>]*>/g)) {
    const fill = /\sfill="(#[0-9a-fA-F]{3,6})"/.exec(el)?.[1];
    if (fill && !neutral(fill)) weight[fill] = (weight[fill] ?? 0) + el.length;
  }
  const main = Object.entries(weight).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  meta[code] = [box.join(' '), main];
}
writeFileSync(join(root, 'art.gen.ts'), `// Generado por tools/build.mjs: código -> [viewBox ajustado, color principal].\nexport const ART_META: Record<string, [string, string | null]> = ${JSON.stringify(meta).replace(/\],/g, '],\n')};\n`);
console.log(codes.length, 'svg');
