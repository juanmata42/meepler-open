// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Original inline SVG drawings for the landing page: the app's meeple, dice, game boxes and shelves.
import { MEEPLE_PATH } from '../src/ui/meeple.ts';

const INK = '#1b1530';
const C = { tomato: '#ff5a3c', grape: '#5b3bf0', sun: '#ffc93c', mint: '#2bd4a4', lilac: '#c9beff', white: '#ffffff' };
const svg = (vb, body, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const meeple = (fill = C.tomato, cls = '') => svg('-4 4 108 104', `<path d="${MEEPLE_PATH}" fill="${fill}" stroke-width="5"/>`, cls);

const PIPS = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] };
/** A die face showing n pips (1-6). */
export const die = (n, fill = C.white, cls = '') => svg('0 0 48 48', `<rect x="4" y="4" width="40" height="40" rx="10" fill="${fill}" stroke-width="3"/>${PIPS[n].map(([x, y]) => `<circle cx="${4 + x * 10}" cy="${4 + y * 10}" r="3.6" fill="${INK}" stroke="none"/>`).join('')}`, cls);

/** A board game box seen at an angle. */
export const box = (fill = C.grape, cls = '') => svg('0 0 64 52', `<path d="M6 18 30 8l28 10-24 10z" fill="#fff"/><path d="M6 18v20l28 10V28z" fill="${fill}"/><path d="M34 28v20l24-10V18z" fill="${fill}" opacity=".7"/><path d="M15 22l12 4" stroke-width="2"/>`, cls);

/** A small star/sparkle. */
export const spark = (fill = C.sun, cls = '') => svg('0 0 32 32', `<path d="M16 3c1.5 7 5 10.5 13 13-8 2.5-11.5 6-13 13-1.5-7-5-10.5-13-13 8-2.5 11.5-6 13-13z" fill="${fill}"/>`, cls);

const ICONS = {
  shelf: `<rect x="5" y="5" width="38" height="38" rx="3" fill="#fff"/><path d="M24 5v38M5 24h38"/><rect x="9" y="10" width="4.5" height="14" fill="${C.tomato}" stroke-width="2"/><rect x="13.5" y="12" width="4.5" height="12" fill="${C.sun}" stroke-width="2"/><rect x="27" y="17" width="13" height="7" fill="${C.grape}" stroke-width="2"/><rect x="8" y="34" width="13" height="9" fill="${C.mint}" stroke-width="2"/><rect x="27" y="29" width="5" height="14" fill="${C.lilac}" stroke-width="2"/><rect x="32" y="31" width="5" height="12" fill="${C.tomato}" stroke-width="2"/>`,
  camera: `<path d="M17 14l3-5h8l3 5" fill="#fff"/><rect x="5" y="14" width="38" height="26" rx="6" fill="${C.sun}"/><circle cx="24" cy="27" r="8" fill="#fff"/><circle cx="24" cy="27" r="3" fill="${INK}"/><rect x="34" y="18" width="5" height="3.5" rx="1" fill="#fff" stroke-width="2"/>`,
  decide: `<rect x="5" y="11" width="20" height="28" rx="4" fill="${C.mint}" transform="rotate(-12 15 25)"/><path d="M15 22c-2-3-6-1-4 2l4 4 4-4c2-3-2-5-4-2z" fill="${C.tomato}" stroke-width="2" transform="rotate(-12 15 25)"/><rect x="22" y="18" width="21" height="21" rx="5" fill="#fff"/><circle cx="28" cy="24" r="2" fill="${INK}" stroke="none"/><circle cx="32.5" cy="28.5" r="2" fill="${INK}" stroke="none"/><circle cx="37" cy="33" r="2" fill="${INK}" stroke="none"/>`,
  log: `<rect x="9" y="8" width="30" height="35" rx="4" fill="#fff"/><rect x="17" y="5" width="14" height="7" rx="2" fill="${C.grape}"/><path d="M14 21l2.5 2.5L21 19M14 31l2.5 2.5L21 29" stroke="${C.tomato}" stroke-width="3"/><path d="M25 22h9M25 32h9"/>`,
  move: `<rect x="5" y="27" width="15" height="15" rx="2" fill="${C.tomato}"/><rect x="28" y="27" width="15" height="15" rx="2" fill="${C.mint}"/><path d="M12.5 22C12.5 9 35.5 9 35.5 22" stroke-width="3"/><path d="M30.5 18l5 5 5-5" stroke-width="3"/>`,
  palette: `<path d="M24 6C13 6 5 14 5 23.5 5 33 12 40 20 40c3 0 4-2 3-4.5S23 30 26 30h6c6 0 11-4 11-10C43 12 34 6 24 6z" fill="#fff"/><circle cx="14" cy="22" r="3.4" fill="${C.tomato}"/><circle cx="21" cy="14" r="3.4" fill="${C.sun}"/><circle cx="31" cy="14" r="3.4" fill="${C.mint}"/><circle cx="36" cy="22" r="3.4" fill="${C.grape}"/>`,
  home: `<path d="M6 22 24 7l18 15v19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#fff"/><rect x="17" y="24" width="14" height="19" rx="2" fill="${C.sun}"/><circle cx="24" cy="31" r="2.4" fill="${INK}" stroke="none"/><path d="M24 33v4" stroke-width="3"/>`,
  update: `<path d="M38 20A15 15 0 0 0 11 15" stroke-width="3.5"/><path d="M10 8v8h8" stroke-width="3.5"/><path d="M10 28a15 15 0 0 0 27 5" stroke-width="3.5"/><path d="M38 40v-8h-8" stroke-width="3.5"/>`,
};
export const icon = (name, cls = 'icon') => svg('0 0 48 48', ICONS[name], cls);

/** A wide Kallax-like shelf full of boxes, with meeples on top. */
export function kallax(cls = '') {
  const cols = 5, cell = 44, pad = 6, w = cols * cell + pad * 2, h = 2 * cell + pad * 2 + 30;
  const palette = [C.tomato, C.sun, C.grape, C.mint, C.lilac, '#fff'];
  let body = `<rect x="2" y="30" width="${w - 4}" height="${h - 32}" rx="4" fill="#fff" stroke-width="3"/>`;
  for (let c = 1; c < cols; c++) body += `<path d="M${pad + c * cell} 34v${h - 40}"/>`;
  body += `<path d="M6 ${30 + pad + cell}h${w - 12}"/>`;
  let k = 0;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cell + 4, y = 30 + pad + r * cell, bottom = y + cell - 3;
      if ((r + c) % 2 === 0) {
        // Standing boxes.
        for (let i = 0; i < 3; i++) {
          const bw = 10, bh = 26 + ((i * 7 + c * 3) % 12);
          body += `<rect x="${x + i * (bw + 1)}" y="${bottom - bh}" width="${bw}" height="${bh}" rx="1.5" fill="${palette[k++ % palette.length]}" stroke-width="2"/>`;
        }
      } else {
        // Stacked boxes lying down.
        for (let i = 0; i < 3; i++) {
          const bw = 34 - i * 5, bh = 9;
          body += `<rect x="${x + i * 2}" y="${bottom - bh * (i + 1)}" width="${bw}" height="${bh}" rx="1.5" fill="${palette[k++ % palette.length]}" stroke-width="2"/>`;
        }
      }
    }
  }
  const mp = (x, fill, s = 0.26) => `<g transform="translate(${x} 2) scale(${s})"><path d="${MEEPLE_PATH}" fill="${fill}" stroke-width="${2.5 / s}"/></g>`;
  body += mp(18, C.tomato) + mp(48, C.grape, 0.22).replace('translate(48 2)', 'translate(48 6.5)') + mp(w - 50, C.mint);
  body += `<g transform="translate(${w / 2 - 14} 8)"><rect width="22" height="22" rx="5" fill="${C.sun}" transform="rotate(-10 11 11)"/><circle cx="7" cy="8" r="2" fill="${INK}" stroke="none"/><circle cx="14" cy="14" r="2" fill="${INK}" stroke="none"/></g>`;
  return svg(`0 0 ${w} ${h}`, body, cls);
}
