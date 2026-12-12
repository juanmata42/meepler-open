// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Latín → Tengwar (registro ConScript con las extensiones de Free Tengwar, que usa Alcarin Tengwar).
// Transcripción aproximada: modo clásico para quenya (la vocal va sobre la consonante anterior) y
// modo de uso general para sindarin (la vocal va sobre la consonante siguiente).
const c = (code: number) => String.fromCharCode(code);
type Mode = 'quenya' | 'sindarin';

const VOWEL: Record<string, number> = { a: 0xe040, e: 0xe046, i: 0xe044, o: 0xe04a, u: 0xe04c, y: 0xe042 };
const LONG_CARRIER = 0xe02c;
const SHORT_CARRIER = 0xe02e;
const DOUBLER = 0xe051;
const BELOW_DOTS = 0xe043;

const COMMON: Record<string, number> = {
  t: 0xe000, p: 0xe001, c: 0xe002, k: 0xe002, f: 0xe009, m: 0xe011, l: 0xe022, s: 0xe024, ss: 0xe026, z: 0xe026, h: 0xe028,
};

const CONSONANTS: Record<Mode, Record<string, number>> = {
  quenya: {
    ...COMMON,
    qu: 0xe003, q: 0xe003, nd: 0xe004, mb: 0xe005, ng: 0xe006, ngw: 0xe007, th: 0xe008, ch: 0xe00a, hw: 0xe00b,
    nt: 0xe00c, mp: 0xe00d, nc: 0xe00e, nqu: 0xe00f, n: 0xe010, ñ: 0xe012, nw: 0xe013, v: 0xe015, y: 0xe016,
    w: 0xe017, rd: 0xe021, ld: 0xe023, d: 0xe004, b: 0xe005, g: 0xe006,
  },
  sindarin: {
    ...COMMON,
    d: 0xe004, b: 0xe005, g: 0xe006, th: 0xe008, ch: 0xe00b, dh: 0xe00c, v: 0xe00d, n: 0xe010, ng: 0xe013,
    w: 0xe015, rh: 0xe021, lh: 0xe023, hw: 0xe029, ph: 0xe009, j: 0xe016,
  },
};

const DIPHTHONG: Record<Mode, Record<string, [carrier: number, vowel: string]>> = {
  quenya: { ai: [0xe02a, 'a'], oi: [0xe02a, 'o'], ui: [0xe02a, 'u'], au: [0xe02b, 'a'], eu: [0xe02b, 'e'], iu: [0xe02b, 'i'] },
  sindarin: { ai: [0xe016, 'a'], ei: [0xe016, 'e'], ui: [0xe016, 'u'], ae: [0xe02a, 'a'], oe: [0xe02a, 'o'], au: [0xe015, 'a'] },
};

const PUNCTUATION: Record<string, number> = { ',': 0xe060, ':': 0xe061, ';': 0xe061, '.': 0xe061, '!': 0xe065, '?': 0xe066, '(': 0xe067, ')': 0xe067 };

// Nombres propios y siglas que deben seguir leyéndose.
const KEEP = new Set(['Meepler', 'Zoometrics', 'MeowMetrics', 'Claude', 'JSON', 'Kallax', 'BoardGameGeek', 'GitHub', 'PWA', 'Safari', 'Chrome', 'Edge', 'Android', 'iPhone', 'iPad']);

const base = (ch: string) => ch.normalize('NFD')[0]!;
const isLong = (ch: string) => /[̂́]/.test(ch.normalize('NFD'));
const vowelOf = (ch: string | undefined) => (ch && base(ch) in VOWEL && ch !== 'ñ' ? base(ch) : null);

interface Unit { glyph: string; long: boolean; vowel: string | null }

/** Parte una palabra en consonantes y vocales, y luego las coloca según el modo. */
function transcribe(word: string, mode: Mode): string {
  const table = CONSONANTS[mode];
  const units: Array<{ consonant?: string; glyph: string } | Unit> = [];
  let i = 0;
  while (i < word.length) {
    const ch = word[i]!;
    const v = vowelOf(ch);
    // En quenya la y ante vocal es consonante.
    if (v && !(mode === 'quenya' && v === 'y')) {
      const pair = DIPHTHONG[mode][v + (vowelOf(word[i + 1]) ?? '')];
      if (pair && !isLong(ch)) {
        units.push({ glyph: c(pair[0]) + c(VOWEL[pair[1]]!), long: false, vowel: null });
        i += 2;
      } else {
        units.push({ glyph: '', long: isLong(ch), vowel: v });
        i += 1;
      }
      continue;
    }
    const three = word.slice(i, i + 3);
    const two = word.slice(i, i + 2);
    let key = three in table ? three : two in table ? two : ch;
    let glyph: string;
    let length = key.length;
    if (two.length === 2 && two[0] === two[1] && two !== 'ss' && two[0]! in table) {
      glyph = c(table[two[0]!]!) + c(DOUBLER);
      length = 2;
    } else if (ch === 'r') {
      if (two === 'rr') { glyph = c(0xe020) + c(DOUBLER); length = 2; }
      else if (key === 'rd' || key === 'rh') glyph = c(table[key]!);
      else { glyph = c(vowelOf(word[i + 1]) ? 0xe020 : 0xe014); length = 1; }
    } else if (mode === 'quenya' && word[i + 1] === 'y' && ch in table) {
      glyph = c(table[ch]!) + c(BELOW_DOTS);
      length = 2;
    } else if (key in table) {
      glyph = c(table[key]!);
    } else {
      glyph = ch;
      length = 1;
      key = ch;
    }
    units.push({ consonant: key, glyph });
    i += length;
  }

  const carrier = (u: Unit) => c(u.long ? LONG_CARRIER : SHORT_CARRIER) + c(VOWEL[u.vowel!]!);
  let out = '';
  for (let n = 0; n < units.length; n++) {
    const unit = units[n]!;
    if ('vowel' in unit) {
      if (!unit.vowel) { out += unit.glyph; continue; }
      const next = units[n + 1];
      if (mode === 'sindarin' && !unit.long && next && 'consonant' in next) {
        out += nuquerna(next.glyph) + c(VOWEL[unit.vowel]!);
        n += 1;
      } else out += carrier(unit);
      continue;
    }
    const next = units[n + 1];
    if (mode === 'quenya' && next && 'vowel' in next && next.vowel && !next.long) {
      out += nuquerna(unit.glyph) + c(VOWEL[next.vowel]!);
      n += 1;
    } else out += unit.glyph;
  }
  return out;
}

/** silme y esse se giran cuando llevan una vocal encima. */
const nuquerna = (glyph: string) => glyph.replace(c(0xe024), c(0xe025)).replace(c(0xe026), c(0xe027));

export function toTengwar(text: string, mode: Mode): string {
  return text.replace(/[\p{L}]+|[,:;.!?()]/gu, (token) => {
    const punctuation = PUNCTUATION[token];
    if (punctuation) return c(punctuation);
    if (KEEP.has(token)) return token;
    return transcribe(token.toLocaleLowerCase('es').normalize('NFC'), mode);
  });
}
