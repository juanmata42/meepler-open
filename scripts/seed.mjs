// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Datos de demostración SOLO para la base D1 local (siempre --local).
//   npm run seed:demo    borra la demo anterior y la vuelve a cargar
//   npm run seed:clear   quita solo la demo (ids 'demo-*'); no toca vuestros datos
// Tiempos, medidas, colores, notas y partidas son aproximados o inventados.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2];
if (mode !== 'demo' && mode !== 'clear') throw new Error('Uso: node scripts/seed.mjs demo|clear');

// nombre | año | min | max | ideal | edad | complejidad | montaje | partida | recogida | coop | ancho | alto | fondo | color | color2 | género | temática | ánimo
const GAMES = `
Catan|1995|3|4|4|10|2.3|10|75|8|0|29.5|29.5|7|#c8322b|#ffc93c|Gestión|Colonización|Competitivo
Carcassonne|2000|2|5|2|7|1.9|3|40|5|0|27|19|7|#2f7d4f|#ffc93c|Colocación de losetas|Medieval|Relajado
Ticket to Ride Europa|2005|2|5|4|8|1.9|8|60|6|0|29.5|29.5|7.5|#1f5fa8|#e8b04b|Familiar|Trenes|Relajado
Azul|2017|2|4|2|8|1.8|3|40|3|0|26|26|7|#1d6fb8|#f4a261|Abstracto|Arte|Relajado
Wingspan|2019|1|5|3|10|2.5|8|70|8|0|29.5|29.5|7|#7fb7be|#f2c14e|Gestión|Naturaleza|Relajado
7 Wonders Duel|2015|2|2|2|10|2.2|5|30|4|0|20|20|5.5|#8c5a2b|#e9c46a|Cartas|Antigüedad|Competitivo
Pandemic|2008|2|4|4|8|2.4|8|45|5|1|30|22|4.5|#1d8a6e|#f4f1de|Cooperativo|Ciencia|Tensión
Dixit|2008|3|8|6|8|1.2|3|30|3|0|27|27|5.5|#6a4c93|#ffca3a|Fiesta|Imaginación|Risas
Codenames|2015|2|8|6|14|1.3|3|15|2|0|23|16|6.5|#b23a48|#fcb9b2|Fiesta|Espías|Risas
Splendor|2014|2|4|3|10|1.8|3|30|3|0|29.5|29.5|7|#2b4162|#d9a441|Gestión|Renacimiento|Competitivo
Terraforming Mars|2016|1|5|3|12|3.3|12|120|12|0|29.5|29.5|7|#b5482a|#264653|Estrategia|Espacio|Concentración
Scythe|2016|1|5|4|14|3.4|20|115|15|0|36|29.5|10|#7a2e2e|#cdb891|Estrategia|Guerra|Concentración
Gloomhaven|2017|1|4|3|14|3.9|30|120|20|1|41|30|19|#3b2f4a|#c9a227|Aventura|Fantasía|Épico
Root|2018|2|4|4|10|3.8|15|90|10|0|29.5|29.5|9|#e07a3f|#81b29a|Estrategia|Animales|Competitivo
Everdell|2018|1|4|3|10|2.8|12|80|10|0|29.5|29.5|7.5|#4f772d|#f4a259|Gestión|Animales|Relajado
Cascadia|2021|1|4|2|10|1.9|4|40|4|0|27|27|7|#2a9d8f|#e9c46a|Colocación de losetas|Naturaleza|Relajado
Patchwork|2014|2|2|2|8|1.6|3|25|3|0|20|20|4.5|#3a86ff|#ffbe0b|Abstracto|Costura|Relajado
Jaipur|2009|2|2|2|10|1.5|3|25|2|0|13|19|5|#d1495b|#edae49|Cartas|Comercio|Competitivo
Love Letter|2012|2|6|4|10|1.2|1|15|1|0|9.5|13|3.5|#9d0208|#ffba08|Cartas|Medieval|Risas
The Crew|2019|2|5|4|10|2|2|20|2|1|10|12.5|4|#14213d|#fca311|Cooperativo|Espacio|Concentración
The Mind|2018|2|4|3|8|1.1|1|15|1|1|10|12.5|4|#10002b|#c77dff|Cooperativo|Abstracta|Tensión
Hanabi|2010|2|5|4|8|1.7|1|25|1|1|10|12.5|4|#111111|#ff595e|Cooperativo|Fuegos artificiales|Concentración
Sushi Go Party!|2016|2|8|5|8|1.3|3|20|3|0|20|20|5|#e63946|#f1faee|Cartas|Comida|Risas
King of Tokyo|2011|2|6|5|8|1.5|4|30|4|0|29.5|29.5|7|#6a994e|#f2e8cf|Dados|Monstruos|Risas
Santorini|2016|2|4|2|8|1.7|4|20|4|0|27|27|7|#48cae4|#ffffff|Abstracto|Mitología|Competitivo
Hive|2001|2|2|2|9|2.3|1|20|1|0|16|16|7|#222222|#f4d35e|Abstracto|Insectos|Concentración
Azul: Vitrales de Sintra|2018|2|4|2|8|2.1|5|45|4|0|26|26|7|#5e60ce|#80ffdb|Abstracto|Arte|Relajado
Brass: Birmingham|2018|2|4|3|14|3.9|15|120|15|0|29.5|21.5|7|#4a3b2a|#c9a66b|Estrategia|Industria|Concentración
Ark Nova|2021|1|4|2|14|3.8|20|140|15|0|31|22|11|#386641|#a7c957|Gestión|Naturaleza|Concentración
Dune: Imperium|2020|1|4|3|14|3|12|100|10|0|29.5|29.5|7|#c36f09|#1b263b|Estrategia|Ciencia ficción|Competitivo
Spirit Island|2017|1|4|2|13|4|15|120|15|1|29.5|29.5|9.5|#1b4965|#62b6cb|Cooperativo|Mitología|Épico
Las ruinas perdidas de Arnak|2020|1|4|3|12|2.9|12|90|10|0|29.5|29.5|7.5|#bc6c25|#606c38|Estrategia|Aventuras|Concentración
El Camino a Eldorado|2017|2|4|3|10|1.9|6|50|5|0|29.5|29.5|7|#d4a017|#355070|Familiar|Aventuras|Competitivo
Skull King|2013|2|8|5|8|1.7|2|30|1|0|10|13|4|#0b132b|#f4d35e|Cartas|Piratas|Risas
Exploding Kittens|2015|2|5|4|7|1.1|1|15|1|0|11|16|4|#d00000|#ffd60a|Fiesta|Gatos|Risas
Just One|2018|3|7|5|8|1|2|20|2|1|27|19|5|#f77f00|#eae2b7|Fiesta|Palabras|Risas
Heat|2022|1|6|4|10|2.2|8|45|8|0|29.5|29.5|7.5|#d62828|#003049|Familiar|Carreras|Tensión
Harmonies|2024|1|4|2|10|2|4|35|4|0|27|27|6.5|#80b918|#ff7b00|Colocación de losetas|Naturaleza|Relajado
Sky Team|2023|2|2|2|12|2|4|20|3|1|20|20|5|#0077b6|#ffd166|Cooperativo|Aviación|Tensión
Lost Cities|1999|2|2|2|10|1.5|2|30|2|0|13|19|4|#e85d04|#370617|Cartas|Aventuras|Competitivo
Virus!|2015|2|6|4|8|1|1|20|1|0|9.5|13|3.5|#52b788|#d00000|Cartas|Ciencia|Risas
`
  .trim()
  .split('\n')
  .map((line, i) => {
    const f = line.split('|');
    const n = f.map(Number);
    return {
      id: `demo-g${String(i + 1).padStart(2, '0')}`, name: f[0], year: n[1], min: n[2], max: n[3], best: n[4], age: n[5],
      complexity: n[6], setup: n[7], play: n[8], teardown: n[9], coop: n[10], w: n[11], h: n[12], d: n[13],
      color: f[14], color2: f[15], tags: [['genre', f[16]], ['theme', f[17]], ['mood', f[18]]],
    };
  });

const CELL = 33.6;
const fixed = (n) => Array(n).fill(CELL);
const SHELVES = [
  { id: 'demo-shelf-salon', name: 'Salón', kind: 'kallax', room: 'Salón', x: 30, y: 0, widths: fixed(4), heights: fixed(4), depth: 39,
    blocked: [{ col: 0, row: 3, kind: 'drawer' }, { col: 3, row: 3, kind: 'door' }] },
  { id: 'demo-shelf-lateral', name: 'Salón lateral', kind: 'kallax', room: 'Salón', x: 220, y: 0, widths: fixed(4), heights: fixed(2), depth: 39,
    blocked: [{ col: 0, row: 1, kind: 'drawer' }] },
  { id: 'demo-shelf-despacho', name: 'Despacho', kind: 'custom', room: 'Despacho', x: 120, y: 80, widths: [60, 40], heights: [35, 35, 45], depth: 32,
    blocked: [] },
];

// [estantería, col, fila, lado, ancho, alto, objetos]
const DECOR = [
  ['salon', 1, 0, 'right', 14, null, [['bonsai', 'Bonsái', '#2f7d4f']]],
  ['salon', 3, 1, 'left', null, null, [['plush', 'Peluche', '#8d99ae'], ['frame', 'Foto del viaje', null]]],
  ['salon', 2, 2, 'left', 10, 18, [['figurine', 'Meeple gigante', '#ff5a3c']]],
  ['lateral', 2, 0, 'right', 12, 12, [['giant_die', 'Dado gigante', '#ffc93c']]],
  ['despacho', 1, 0, 'left', 18, null, [['lamp', 'Lámpara', '#ffc93c'], ['plant', 'Poto', '#52b788']]],
  ['despacho', 0, 2, 'right', 15, 25, [['book', 'Libros de rol', '#5b3bf0']]],
];

// Colocación: cada caja de canto (de pie) en el primer hueco con sitio; las pequeñas, apiladas en un hueco.
function place() {
  const cells = SHELVES.flatMap((s) =>
    s.heights.flatMap((height, row) =>
      s.widths.flatMap((width, col) => {
        if (s.blocked.some((b) => b.col === col && b.row === row)) return [];
        const zones = DECOR.filter((z) => `demo-shelf-${z[0]}` === s.id && z[1] === col && z[2] === row);
        const free = width - zones.reduce((sum, z) => sum + (z[4] ?? width), 0);
        return free > 0 ? [{ shelf: s.id, col, row, free, height, depth: s.depth, used: 0, count: 0 }] : [];
      }),
    ),
  );
  const isSmall = (g) => Math.max(g.w, g.h) <= 13;
  const stack = cells.find((c) => c.shelf === 'demo-shelf-salon' && c.col === 2 && c.row === 3);
  const out = [];
  const put = (g, cell, orientation) => out.push([g.id, cell.shelf, cell.col, cell.row, cell.count++, orientation]);
  // Repartidas, no por orden alfabético; una de cada siete queda sin colocar.
  const order = GAMES.map((g, i) => [(i * 17) % GAMES.length, g]).sort((a, b) => a[0] - b[0]).map(([, g]) => g);
  for (const [i, g] of order.entries()) {
    if (i % 13 === 12) continue;
    if (isSmall(g) && stack.used + g.d <= stack.height) {
      stack.used += g.d;
      put(g, stack, 'stacked');
      continue;
    }
    const long = Math.max(g.w, g.h);
    const short = Math.min(g.w, g.h);
    const start = (i % 4) * 3; // para que las cajas se repartan por varios huecos
    const cell = [...cells.slice(start), ...cells.slice(0, start)].find(
      (c) =>
        c !== stack && c.used + g.d <= c.free &&
        ((long <= c.height && short <= c.depth) || (short <= c.height && long <= c.depth)),
    );
    if (!cell) continue;
    cell.used += g.d;
    put(g, cell, 'upright');
  }
  return out;
}

const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
const insert = (table, columns, values, verb = 'INSERT') => `${verb} INTO ${table} (${columns}) VALUES (${values.map(q).join(', ')});`;
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const CLEAR = [
  `DELETE FROM sessions WHERE deck LIKE '%"demo-%';`,
  `DELETE FROM plays WHERE id LIKE 'demo-%';`,
  `DELETE FROM games WHERE id LIKE 'demo-%';`,
  `DELETE FROM shelves WHERE id LIKE 'demo-%';`,
  `DELETE FROM tags WHERE id LIKE 'demo-%' AND id NOT IN (SELECT tag_id FROM game_tags);`,
];

function demo() {
  const sql = [];
  const tags = new Map();
  for (const g of GAMES) {
    sql.push(insert(
      'games',
      'id, name, year, min_players, max_players, best_players, min_age, complexity, setup_min, play_min, teardown_min, cooperative, box_w_cm, box_h_cm, box_d_cm, color_primary, color_secondary, notes',
      [g.id, g.name, g.year, g.min, g.max, g.best, g.age, g.complexity, g.setup, g.play, g.teardown, g.coop, g.w, g.h, g.d, g.color, g.color2, '[demo] Datos de ejemplo'],
    ));
    for (const [kind, name] of g.tags) {
      const key = `${kind}:${name}`;
      if (!tags.has(key)) {
        tags.set(key, `demo-tag-${tags.size + 1}`);
        sql.push(insert('tags', 'id, kind, name', [tags.get(key), kind, name], 'INSERT OR IGNORE'));
      }
      sql.push(`INSERT OR IGNORE INTO game_tags (game_id, tag_id) SELECT ${q(g.id)}, id FROM tags WHERE kind = ${q(kind)} AND name = ${q(name)} COLLATE NOCASE AND person_id IS NULL;`);
    }
  }

  for (const [i, g] of GAMES.entries()) {
    for (const [person, value] of [['leo', 5 + ((i * 7) % 6)], ['eva', 4 + ((i * 5 + 2) % 7)]]) {
      if ((i + person.length) % 5 === 0) continue;
      sql.push(`INSERT INTO ratings (game_id, person_id, rating) SELECT ${q(g.id)}, id, ${value} FROM people WHERE id = ${q(person)};`);
    }
  }

  for (const s of SHELVES) {
    const custom = s.kind === 'custom';
    sql.push(insert(
      'shelves',
      'id, name, kind, room, cols, rows, pos_x, pos_y, col_widths, row_heights, depth_cm, blocked',
      [s.id, s.name, s.kind, s.room, s.widths.length, s.heights.length, s.x, s.y,
        custom ? JSON.stringify(s.widths) : null, custom ? JSON.stringify(s.heights) : null, custom ? s.depth : null,
        JSON.stringify(s.blocked)],
    ));
  }
  DECOR.forEach(([shelf, col, row, side, width, height, items], i) => {
    const json = items.map(([type, label, color], n) => ({ id: `demo-item-${i + 1}-${n + 1}`, type, label, color }));
    sql.push(insert('decor_zones', 'id, shelf_id, col, row, side, width_cm, height_cm, items',
      [`demo-decor-${i + 1}`, `demo-shelf-${shelf}`, col, row, side, width, height, JSON.stringify(json)]));
  });
  for (const values of place()) {
    sql.push(insert('placements', 'game_id, shelf_id, col, row, position, orientation', values));
  }

  for (let i = 0; i < 24; i++) {
    const g = GAMES[(i * 11) % GAMES.length];
    const id = `demo-play-${i + 1}`;
    sql.push(insert('plays', 'id, game_id, played_on, setup_min, play_min, teardown_min, coop_won, notes',
      [id, g.id, daysAgo(3 + i * 9), g.setup, g.play + ((i % 5) - 2) * 5, g.teardown, g.coop ? i % 2 : null, '[demo]']));
    for (const person of ['leo', 'eva']) {
      sql.push(`INSERT INTO play_people (play_id, person_id) SELECT ${q(id)}, id FROM people WHERE id = ${q(person)};`);
    }
    if (!g.coop) sql.push(`UPDATE plays SET winner_person_id = (SELECT id FROM people WHERE id = ${q(i % 3 ? 'eva' : 'leo')}) WHERE id = ${q(id)};`);
  }
  return sql;
}

const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(new URL('../.wrangler/tmp/', import.meta.url), { recursive: true });
writeFileSync(new URL('../.wrangler/tmp/seed.sql', import.meta.url), [...CLEAR, ...(mode === 'demo' ? demo() : [])].join('\n'));
execFileSync(
  process.execPath,
  ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'DB', '--local', '--file', '.wrangler/tmp/seed.sql'],
  { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
);
console.log(mode === 'demo' ? `Demo cargada: ${GAMES.length} juegos y ${SHELVES.length} estanterías (base local).` : 'Demo borrada.');
