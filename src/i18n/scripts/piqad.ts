// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Latín → pIqaD (registro ConScript, U+F8D0..). Distingue mayúsculas: q y Q son letras distintas.
// Las palabras que no se pueden escribir en klingon (Meepler, JSON...) se quedan en latín.
const LETTERS = ['a', 'b', 'ch', 'D', 'e', 'gh', 'H', 'I', 'j', 'l', 'm', 'n', 'ng', 'o', 'p', 'q', 'Q', 'r', 'S', 't', 'tlh', 'u', 'v', 'w', 'y', "'"];
const CODE = new Map(LETTERS.map((l, i) => [l, String.fromCharCode(0xf8d0 + i)]));
const TOKEN = /tlh|ch|gh|ng|[abDeHIjlmnopqQrStuvwy'’]/gy;

function word(text: string): string {
  if (/^[0-9]+$/.test(text)) return [...text].map((d) => String.fromCharCode(0xf8f0 + Number(d))).join('');
  const found = text.match(TOKEN);
  if (!found || found.join('') !== text) return text;
  return found.map((l) => CODE.get(l === '’' ? "'" : l)!).join('');
}

export const toPiqad = (text: string) => text.replace(/[\p{L}\p{N}'’]+/gu, word);
