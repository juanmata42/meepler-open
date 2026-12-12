// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Genera los PNG de la PWA a partir de public/icon.svg. Ejecutar solo si cambia el SVG.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8');
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
// Sin esquinas redondeadas: el sistema recorta el icono.
const square = svg.replace(' rx="26"', '');
// Maskable: el dibujo dentro de la zona segura (80 %).
const maskable = square.replace('viewBox="0 0 120 120"', 'viewBox="-15 -15 150 150"').replace('<rect ', '<rect x="-15" y="-15" ').replace('width="120" height="120" fill', 'width="150" height="150" fill');

for (const [name, source, size] of [
  ['pwa-192.png', svg, 192],
  ['pwa-512.png', svg, 512],
  ['apple-touch-icon.png', square, 180],
  ['pwa-maskable-512.png', maskable, 512],
]) {
  await sharp(Buffer.from(source), { density: 600 }).resize(size, size).png().toFile(out(name));
}
