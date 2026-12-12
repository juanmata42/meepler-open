// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Texto del cartel de un lomo: el nombre entero si cabe; si no, abreviado con criterio.
// Sin DOM: se mide con una tabla aproximada de anchos (letra gruesa de palo seco, en em).

const NARROW = new Set([...'iljtfrI!.,:;\'|()[]-’¡']);
const WIDE = new Set([...'mwMWÑ@%&']);

/** Ancho aproximado de un texto, en em. */
export function textWidthEm(text: string): number {
  let w = 0;
  for (const ch of text) {
    if (ch === ' ') w += 0.27;
    else if (NARROW.has(ch)) w += 0.31;
    else if (WIDE.has(ch)) w += 0.88;
    else if (/[0-9]/.test(ch)) w += 0.58;
    else if (ch !== ch.toLowerCase()) w += 0.68;
    else w += 0.56;
  }
  return w;
}

/** Palabras de relleno que sobran en un lomo estrecho. */
const FILLER = /\b((?:expansi[oó]n|expansion) pack|pack de conversi[oó]n|expansi[oó]n|expansion|edici[oó]n|edition|juego de mesa|the board game|el juego de cartas|el juego)\b/gi;
/** Palabras que no dan inicial ("Las ruinas perdidas de Arnak" -> RPA). */
const SMALL = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'of', 'the', 'and', 'a', 'en', 'un', 'una']);

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s:,\-–—]+|[\s:,\-–—]+$/g, '').trim();

function initials(main: string): string | null {
  const words = main.split(' ').filter((w) => /\p{L}/u.test(w) && !SMALL.has(w.toLowerCase()));
  if (words.length < 2 || words.length > 4) return null;
  return words.map((w) => [...w.replace(/[^\p{L}\p{N}]/gu, '')][0]!.toUpperCase()).join('');
}

const ARTICLE = /^(el|la|los|las|lo|the|un|una|a|an)\s+/i;
const withoutArticle = (s: string) => s.replace(ARTICLE, '');

/** "Scientific Fascinations" -> "S. Fascinations": iniciales salvo la última palabra (2 o 3 palabras). */
function shortened(text: string): string | null {
  const words = text.split(' ');
  if (words.length < 2 || words.length > 4 || words.slice(0, -1).some((w) => !/^\p{L}/u.test(w))) return null;
  // Las palabras pequeñas se quedan como están: "League of Dungeoneers" -> "L. of Dungeoneers".
  return [...words.slice(0, -1).map((w) => (SMALL.has(w.toLowerCase()) ? w : `${[...w][0]!.toUpperCase()}.`)), words[words.length - 1]].join(' ');
}

/** Corta por palabras (o por letras si ni la primera cabe, o si solo cabría un artículo) y añade "…". */
function cut(text: string, fits: (s: string) => boolean): string {
  const words = text.split(' ');
  let out = '';
  for (const word of words) {
    const next = out ? `${out} ${word}` : word;
    if (!fits(`${next}…`)) break;
    out = next;
  }
  if (out && !SMALL.has(out.toLowerCase())) return `${tidy(out)}…`;
  let chars = [...text];
  while (chars.length > 2 && !fits(`${chars.join('')}…`)) chars = chars.slice(0, -1);
  return chars.length > 2 ? `${chars.join('').trimEnd()}…` : '';
}

/**
 * Lo que cabe en `maxEm` (ancho disponible dividido por el tamaño de letra). Orden de preferencia:
 * el nombre; sin paréntesis; "Saga: subtítulo"; "SG: subtítulo"; y lo que distingue al juego
 * (el subtítulo en una expansión, el título en un juego base); al final, cortado con "…".
 */
export function spineText(name: string, maxEm: number, expansion = false): string {
  const fits = (s: string) => textWidthEm(s) <= maxEm;
  const clean = tidy(name);
  if (fits(clean)) return clean;
  const bare = tidy(clean.replace(/\s*\([^)]*\)/g, ''));
  if (bare && fits(bare)) return bare;

  const parts = (bare || clean).split(/\s*:\s+|\s+[-–—]\s+/).map(tidy).filter(Boolean);
  let distinct = bare || clean;
  const candidates: string[] = [];
  if (parts.length >= 2) {
    const main = parts[0]!;
    const last = tidy(parts[parts.length - 1]!.replace(FILLER, '')) || parts[parts.length - 1]!;
    const short = initials(main);
    distinct = expansion ? last : main;
    candidates.push(`${main}: ${last}`);
    if (short) candidates.push(`${short}: ${last}`);
    candidates.push(distinct);
  }
  // Sin el artículo del principio ("El Reino de..." -> "Reino de...") y con iniciales delante.
  const lean = withoutArticle(distinct);
  candidates.push(lean);
  // Expansión: la última palabra del subtítulo suele ser el nombre propio ("... de Cthulhu", "005 Strannos").
  const words = lean.split(' ');
  const tail = words[words.length - 1]!;
  const joined = words.length > 1 && /^(&|y|and|e)$/i.test(words[words.length - 2]!);
  if (expansion && parts.length >= 2 && words.length > 1 && !joined && /^[\p{Lu}\p{N}]/u.test(tail)) candidates.push(`${parts[0]}: ${tail}`, tail);
  const initialed = shortened(lean);
  if (initialed) candidates.push(initialed);
  // Variantes numeradas ("Arkham Noir (Caso #2)"): el número distingue, se conserva si cabe.
  const number = /\(([^)]*?#\s?\d+)[^)]*\)/.exec(clean)?.[1]?.match(/#\s?\d+/)?.[0];
  const options = number ? candidates.flatMap((c) => [`${c} ${number}`, c]) : candidates;
  return options.find(fits) ?? cut(lean, fits);
}
