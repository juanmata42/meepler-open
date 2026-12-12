// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Genera los PNG de la PWA a partir de tu logo (shared/brand.ts) o, si no hay, de public/icon.svg.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { BRAND } from '../shared/brand.ts';

const file = (name) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
if (BRAND.logo) {
  for (const [name, size, margin] of [['pwa-192.png', 192, 0.08], ['pwa-512.png', 512, 0.08], ['apple-touch-icon.png', 180, 0.1], ['pwa-maskable-512.png', 512, 0.2]]) {
    const inner = Math.round(size * (1 - 2 * margin));
    const logo = await sharp(decodeURIComponent(file(BRAND.logo))).resize(inner, inner, { fit: 'contain', background: '#0000' }).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: '#EFEEEC' } }).composite([{ input: logo }]).png().toFile(decodeURIComponent(file(name)));
  }
  process.exit(0);
}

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
