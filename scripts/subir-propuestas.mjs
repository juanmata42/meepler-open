#!/usr/bin/env node
// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Sube a la app las propuestas de ordenación que deje tu generador (o tu IA) en
// local/propuestas/*.json, para verlas y valorarlas en la página "Propuestas".
//
//   MEEPLER_CODE=... node scripts/subir-propuestas.mjs --url https://tu-app.example
//   MEEPLER_CODE=... node scripts/subir-propuestas.mjs --url https://tu-app.example local/propuestas/arcoiris.json --de-verdad
//
// Por defecto solo ensaya: lee lo que hay en la app y cuenta qué subiría, sin escribir nada.
// Las zonas de decoración con inFront, o con solo objetos que no ocupan sitio (objetos[].ocupaSitio
// false, p. ej. peluches), se suben como "delante de los juegos".
// Subir una propuesta no cambia las estanterías: eso se hace desde la app ("Vamos a reordenar").
//
// Opciones:
//   --url <base>     dirección de la app. Obligatoria (no hay valor por defecto).
//   --de-verdad      sube las propuestas nuevas.
//   --actualizar     las que ya existan (mismo id) se actualizan, conservando sus valoraciones.
//                    Sin esto se saltan.
//   [ficheros...]    por defecto, todos los local/propuestas/*.json.
//
// El código de acceso se lee de la variable de entorno MEEPLER_CODE y nunca se escribe en disco.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'local', 'propuestas');

function parseArgs(argv) {
  const args = { url: null, real: false, update: false, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.url = argv[++i] ?? null;
    else if (a === '--de-verdad') args.real = true;
    else if (a === '--actualizar') args.update = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else if (a.startsWith('--')) throw new Error(`Opción desconocida: ${a}`);
    else args.files.push(resolve(a));
  }
  if (args.help) return args;
  if (!args.url) throw new Error('Falta la dirección de la app: --url <base> (p. ej. --url http://127.0.0.1:8787).');
  args.url = args.url.replace(/\/+$/, '').replace(/\/api$/, '');
  if (!/^https?:\/\//.test(args.url)) throw new Error(`--url debe empezar por http:// o https:// (${args.url})`);
  if (!args.files.length) {
    args.files = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => join(DIR, f));
    if (!args.files.length) throw new Error(`No hay propuestas en ${DIR}`);
  }
  return args;
}

function client(base, code) {
  return async function api(method, path, body) {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: { ...(code ? { 'x-access-code': code } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) {
      let msg = text;
      try { msg = JSON.parse(text).error ?? text; } catch { /* texto plano */ }
      throw new Error(`${method} /api${path} → ${res.status}: ${msg}`);
    }
    return text ? JSON.parse(text) : null;
  };
}

/** Un JSON de generar.mjs → cuerpo de POST /api/proposals. */
export function toProposalInput(file) {
  const p = JSON.parse(readFileSync(file, 'utf8'));
  if (!p.id || !p.nombre || !Array.isArray(p.placements)) throw new Error(`${file}: no parece una propuesta (faltan id, nombre o placements)`);
  const { id, nombre, resumen, export: from, placements, decor, ...rest } = p;
  // Lo que no ocupa sitio (objetos[].ocupaSitio === false) va delante de los juegos. Una zona va
  // delante si lo dice (inFront) o si todo lo que tiene es de eso.
  const free = new Set((p.objetos ?? []).filter((o) => o.ocupaSitio === false).map((o) => String(o.nombre).toLowerCase()));
  const ahead = (z) => z.inFront ?? ((z.items ?? []).length > 0 && z.items.every((i) => free.has(String(i.label ?? '').toLowerCase())));
  return {
    id: String(id),
    name: String(nombre),
    description: resumen ?? null,
    basedOn: from?.exportedAt ?? null,
    placements: placements
      .filter((x) => x.shelfId)
      .map(({ gameId, shelfId, col, row, position, orientation }) => ({ gameId, shelfId, col, row, position: position ?? 0, orientation })),
    decor: (decor ?? []).map((z) => [z, ahead(z)]).map(([{ shelfId, col, row, side, widthCm, heightCm, items }, inFront]) => ({
      shelfId, col, row, side, widthCm: widthCm ?? null, heightCm: heightCm ?? null,
      items: (items ?? []).map(({ type, label, color, qty }) => ({ type, label: label ?? null, color: color ?? null, ...(qty > 1 ? { qty } : {}) })),
      ...(inFront ? { inFront: true } : {}),
    })),
    // Cifras, avisos (tapados, margen, noCaben...): la app enseña lo que reconoce.
    extra: rest,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
    return;
  }
  const api = client(args.url, process.env.MEEPLER_CODE ?? '');
  const [boot, existing] = await Promise.all([api('GET', '/bootstrap'), api('GET', '/proposals')]);
  const games = new Set(boot.games.map((g) => g.id));
  const shelves = new Set(boot.shelves.map((s) => s.id));
  const known = new Set(existing.map((p) => p.id));

  console.log(`${args.url}: ${boot.games.length} juegos, ${boot.shelves.length} estanterías, ${existing.length} propuestas ya subidas.`);
  console.log(args.real ? 'Subiendo de verdad.\n' : 'Ensayo: no se escribe nada (añade --de-verdad para subir).\n');

  let uploaded = 0;
  for (const file of args.files) {
    const body = toProposalInput(file);
    const missing = body.placements.filter((p) => !games.has(p.gameId)).length;
    const newGames = boot.games.filter((g) => !g.archived && !body.placements.some((p) => p.gameId === g.id)).length;
    const noShelf = new Set([...body.placements, ...body.decor].filter((p) => !shelves.has(p.shelfId)).map((p) => p.shelfId)).size;
    const notes = [
      `${body.placements.length} juegos, ${body.decor.length} zonas de decoración (${body.decor.filter((z) => z.inFront).length} delante)`,
      missing && `${missing} juegos que ya no están`,
      newGames && `${newGames} juegos que no coloca`,
      noShelf && `${noShelf} estanterías que no existen`,
    ].filter(Boolean).join('; ');
    const exists = known.has(body.id);
    const action = exists ? (args.update ? 'actualizar' : 'ya existe, se salta (usa --actualizar)') : 'nueva';
    console.log(`· ${body.id} «${body.name}»: ${action}. ${notes}.`);
    if (!args.real || (exists && !args.update)) continue;
    if (exists) {
      const { id: _, ...changes } = body;
      await api('PATCH', `/proposals/${encodeURIComponent(body.id)}`, changes);
    } else {
      await api('POST', '/proposals', body);
    }
    uploaded++;
  }
  console.log(args.real ? `\nHecho: ${uploaded} ${uploaded === 1 ? 'propuesta subida' : 'propuestas subidas'}.` : '\nEnsayo terminado.');
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
