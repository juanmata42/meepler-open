// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Propuestas de ordenación: qué cambia hueco a hueco para dejar las estanterías como dice una
// propuesta ("Vamos a reordenar"), qué ha cambiado desde que se hizo y cómo quedaría.
// Lo usan la app (pasos y vista "así quedaría") y el servidor (aplicar un hueco o todos).
import { cellKey, sortShelves } from './arrange';
import { holdsGames, zoneFits, zonesFitTogether } from './cells';
import type { DecorItem, DecorItemInput, DecorZone, Game, Orientation, Placement, ProposalDecor, Shelf } from './types';

export interface ProposalState {
  games: Game[];
  shelves: Shelf[];
  decor: DecorZone[];
}

export interface ProposalContent {
  placements: Placement[];
  decor: ProposalDecor[];
}

export interface CellPlace {
  shelfId: string;
  col: number;
  row: number;
}

export interface StepGame {
  gameId: string;
  orientation: Orientation;
  /** De dónde viene (null: ahora no está en ninguna estantería). */
  from: CellPlace | null;
}
export interface StepOut {
  gameId: string;
  /** Adónde va según la propuesta (null: la propuesta no lo coloca). */
  to: CellPlace | null;
}

export interface ReorderStep extends CellPlace {
  key: string;
  /**
   * 'cell': un hueco que usa la propuesta (queda exactamente como dice).
   * 'clear': un hueco que la propuesta deja libre pero tiene cosas que van a otro sitio.
   */
  kind: 'cell' | 'clear';
  /** Ya está como en la propuesta. */
  done: boolean;
  /** Lo que hay que sacar. */
  out: StepOut[];
  /** Lo que hay que meter, en orden (de izquierda a derecha y las pilas de abajo arriba). */
  in: StepGame[];
  /** Lo que ya está y se queda. */
  keep: string[];
  /** Están los que tienen que estar, pero en otro orden o de otra forma (de pie / apiladas). */
  reorder: boolean;
  /** Cómo queda el hueco: todas sus cajas en orden. */
  target: Placement[];
  /** Decoración que sale y que entra (peluches...). */
  decorOut: DecorItem[];
  decorIn: DecorItemInput[];
  /** Zonas de decoración propuestas para el hueco (solo 'cell'). */
  targetDecor: ProposalDecor[];
}

export interface ClosedCell extends CellPlace {
  key: string;
  /** Juegos que la propuesta ponía ahí. */
  games: number;
  /** 'missing': la estantería o el hueco ya no existe; 'closed': ahora no admite juegos (cajón, puerta...). */
  reason: 'missing' | 'closed';
}

export interface ProposalIssues {
  /** Juegos de la propuesta que ya no están en la ludoteca. */
  missingGames: string[];
  /** Juegos (no archivados) que la propuesta no coloca: se quedan donde estén. */
  newGames: string[];
  /** Huecos de la propuesta que ya no existen o ya no admiten juegos: esos juegos no se mueven. */
  closedCells: ClosedCell[];
  /** Decoración propuesta que ya no cabe: no se pone. */
  decorSkipped: ProposalDecor[];
  /** Juegos repetidos en la propuesta (cuenta solo la primera vez). */
  repeated: string[];
}

export interface ReorderPlan {
  steps: ReorderStep[];
  issues: ProposalIssues;
  /** Juegos que acaban en otro sitio del que están ahora. */
  moved: Set<string>;
  done: number;
  total: number;
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

/** Identidad de un objeto de decoración para seguirlo de un hueco a otro (solo si tiene nombre). */
export const decorIdentity = (item: Pick<DecorItemInput, 'type' | 'label'>) =>
  item.label?.trim() ? `${item.type}|${fold(item.label)}` : null;

const itemSignature = (i: Pick<DecorItemInput, 'type' | 'label' | 'qty'>) => `${i.type}|${fold(i.label ?? '')}|${i.qty ?? 1}`;
const zoneSignature = (z: Pick<ProposalDecor, 'side' | 'widthCm' | 'heightCm' | 'items' | 'inFront'>) =>
  `${z.side}|${z.inFront ? 'delante' : 'detras'}|${z.widthCm ?? '-'}|${z.heightCm ?? '-'}|${z.items.map(itemSignature).sort().join(',')}`;
const sameDecor = (now: DecorZone[], next: ProposalDecor[]) =>
  now.map(zoneSignature).sort().join(';') === next.map(zoneSignature).sort().join(';');

/** Resta multiconjuntos de objetos por firma: los de `a` que no están en `b`. */
function minusItems<T extends Pick<DecorItemInput, 'type' | 'label' | 'qty'>>(a: T[], b: Array<Pick<DecorItemInput, 'type' | 'label' | 'qty'>>): T[] {
  const left = new Map<string, number>();
  for (const i of b) left.set(itemSignature(i), (left.get(itemSignature(i)) ?? 0) + 1);
  return a.filter((i) => {
    const n = left.get(itemSignature(i)) ?? 0;
    if (n > 0) left.set(itemSignature(i), n - 1);
    return n === 0;
  });
}

const place = (p: CellPlace): CellPlace => ({ shelfId: p.shelfId, col: p.col, row: p.row });

/** Pasos para pasar del estado actual a la propuesta, hueco a hueco, en orden de lectura. */
export function reorderPlan(proposal: ProposalContent, state: ProposalState): ReorderPlan {
  const games = new Map(state.games.map((g) => [g.id, g]));
  const shelves = new Map(state.shelves.map((s) => [s.id, s]));
  const issues: ProposalIssues = { missingGames: [], newGames: [], closedCells: [], decorSkipped: [], repeated: [] };

  // Colocaciones que se pueden hacer hoy.
  const seen = new Set<string>();
  const valid: Placement[] = [];
  const closed = new Map<string, ClosedCell>();
  for (const p of proposal.placements) {
    if (seen.has(p.gameId)) {
      issues.repeated.push(p.gameId);
      continue;
    }
    seen.add(p.gameId);
    if (!games.has(p.gameId)) {
      issues.missingGames.push(p.gameId);
      continue;
    }
    const shelf = shelves.get(p.shelfId);
    if (!shelf || !holdsGames(shelf, p.col, p.row)) {
      const key = cellKey(p);
      const reason = !shelf || p.col >= shelf.cols || p.row >= shelf.rows ? 'missing' : 'closed';
      const entry = closed.get(key) ?? { key, ...place(p), games: 0, reason };
      entry.games++;
      closed.set(key, entry);
      continue;
    }
    valid.push(p);
  }
  issues.closedCells = [...closed.values()];
  issues.newGames = state.games.filter((g) => !g.archived && !seen.has(g.id)).map((g) => g.id);

  // Decoración que cabe hoy (por hueco: todas sus zonas juntas o ninguna).
  const decorByCell = new Map<string, ProposalDecor[]>();
  for (const z of proposal.decor) {
    const key = cellKey(z);
    if (!decorByCell.has(key)) decorByCell.set(key, []);
    decorByCell.get(key)!.push(z);
  }
  for (const [key, zones] of decorByCell) {
    const shelf = shelves.get(zones[0]!.shelfId);
    if (!shelf || !zones.every((z) => zoneFits(shelf, z)) || !zonesFitTogether(shelf, zones)) {
      issues.decorSkipped.push(...zones);
      decorByCell.delete(key);
    }
  }
  const movedDecor = new Set([...decorByCell.values()].flat().flatMap((z) => z.items.map(decorIdentity)).filter((x): x is string => !!x));

  // Destino de cada juego y huecos que usa la propuesta.
  const targetOf = new Map(valid.map((p) => [p.gameId, p]));
  const targets = new Map<string, Placement[]>();
  for (const p of valid) {
    const key = cellKey(p);
    if (!targets.has(key)) targets.set(key, []);
    targets.get(key)!.push(p);
  }
  for (const list of targets.values()) list.sort((a, b) => a.position - b.position);
  for (const key of decorByCell.keys()) if (!targets.has(key)) targets.set(key, []);

  // Lo que hay ahora en cada hueco.
  const nowGames = new Map<string, Placement[]>();
  for (const g of state.games) {
    if (!g.placement) continue;
    const key = cellKey(g.placement);
    if (!nowGames.has(key)) nowGames.set(key, []);
    nowGames.get(key)!.push(g.placement);
  }
  for (const list of nowGames.values()) list.sort((a, b) => a.position - b.position);
  const nowDecor = new Map<string, DecorZone[]>();
  for (const z of state.decor) {
    const key = cellKey(z);
    if (!nowDecor.has(key)) nowDecor.set(key, []);
    nowDecor.get(key)!.push(z);
  }

  const moved = new Set<string>();
  for (const p of valid) {
    const now = games.get(p.gameId)!.placement;
    if (!now || cellKey(now) !== cellKey(p) || now.orientation !== p.orientation) moved.add(p.gameId);
  }

  const steps: ReorderStep[] = [];
  const parse = (key: string): CellPlace => {
    const [shelfId, col, row] = key.split(':');
    return { shelfId: shelfId!, col: Number(col), row: Number(row) };
  };
  const cells = new Set([...targets.keys(), ...nowGames.keys(), ...nowDecor.keys()]);
  for (const key of cells) {
    const now = nowGames.get(key) ?? [];
    const zones = nowDecor.get(key) ?? [];
    const nowItems = zones.flatMap((z) => z.items);
    const target = targets.get(key);
    if (target) {
      const wanted = new Set(target.map((p) => p.gameId));
      const here = new Set(now.map((p) => p.gameId));
      const targetDecor = decorByCell.get(key) ?? [];
      const out = now
        .filter((p) => !wanted.has(p.gameId))
        .map((p) => ({ gameId: p.gameId, to: targetOf.has(p.gameId) ? place(targetOf.get(p.gameId)!) : null }));
      const incoming = target
        .filter((p) => !here.has(p.gameId))
        .map((p) => {
          const from = games.get(p.gameId)!.placement;
          return { gameId: p.gameId, orientation: p.orientation, from: from ? place(from) : null };
        });
      const keep = target.filter((p) => here.has(p.gameId)).map((p) => p.gameId);
      const order = (list: Placement[]) => list.map((p) => `${p.gameId}/${p.orientation}`).join(',');
      const kept = now.filter((p) => wanted.has(p.gameId));
      const reorder = keep.length > 0 && order(kept) !== order(target.filter((p) => here.has(p.gameId)));
      const decorSame = sameDecor(zones, targetDecor);
      const targetItems = targetDecor.flatMap((z) => z.items);
      steps.push({
        key, ...parse(key), kind: 'cell', out, in: incoming, keep, reorder, target,
        decorOut: decorSame ? [] : minusItems(nowItems, targetItems),
        decorIn: decorSame ? [] : minusItems(targetItems, nowItems),
        targetDecor,
        done: !out.length && !incoming.length && !reorder && decorSame,
      });
    } else {
      const out = now.filter((p) => targetOf.has(p.gameId)).map((p) => ({ gameId: p.gameId, to: place(targetOf.get(p.gameId)!) }));
      const decorOut = nowItems.filter((i) => movedDecor.has(decorIdentity(i) ?? ''));
      if (!out.length && !decorOut.length) continue;
      steps.push({
        key, ...parse(key), kind: 'clear', out, in: [], keep: [], reorder: false, target: [], decorOut, decorIn: [], targetDecor: [], done: false,
      });
    }
  }

  const shelfOrder = new Map(sortShelves(state.shelves).map((s, i) => [s.id, i]));
  steps.sort((a, b) => (shelfOrder.get(a.shelfId) ?? 1e9) - (shelfOrder.get(b.shelfId) ?? 1e9) || a.row - b.row || a.col - b.col);
  const done = steps.filter((s) => s.done).length;
  return { steps, issues, moved, done, total: steps.length };
}

/** Cambios en la base de datos para dejar unos huecos como en la propuesta. */
export interface ProposalChanges {
  /** Colocaciones nuevas (sustituyen a la que tuviera cada juego). */
  place: Placement[];
  /** Juegos que se quedan sin sitio (los que sobran en un hueco). */
  unplace: string[];
  deleteZones: string[];
  updateZones: Array<{ id: string; items: DecorItem[] }>;
  createZones: ProposalDecor[];
  /** Huecos que se dejan como en la propuesta. */
  cells: string[];
}

/** Lo que hay que escribir para hacer los pasos `keys` (todos los pendientes si no se pasan). */
export function stepChanges(plan: ReorderPlan, state: ProposalState, keys?: string[]): ProposalChanges {
  const wanted = keys ? new Set(keys) : null;
  const steps = plan.steps.filter((s) => (wanted ? wanted.has(s.key) : !s.done));
  const changes: ProposalChanges = { place: [], unplace: [], deleteZones: [], updateZones: [], createZones: [], cells: steps.map((s) => s.key) };
  const placed = new Set<string>();
  const deleted = new Set<string>();
  const incoming = new Set<string>();
  const clearCells = new Set<string>();
  const allMoved = new Set(plan.steps.flatMap((s) => s.targetDecor.flatMap((z) => z.items.map(decorIdentity))).filter((x): x is string => !!x));

  for (const step of steps) {
    if (step.kind === 'cell') {
      step.target.forEach((p, position) => {
        changes.place.push({ ...p, position });
        placed.add(p.gameId);
      });
      for (const z of state.decor) {
        if (cellKey(z) === step.key) {
          changes.deleteZones.push(z.id);
          deleted.add(z.id);
        }
      }
      changes.createZones.push(...step.targetDecor);
      for (const z of step.targetDecor) for (const i of z.items) {
        const id = decorIdentity(i);
        if (id) incoming.add(id);
      }
    } else {
      clearCells.add(step.key);
    }
    for (const o of step.out) changes.unplace.push(o.gameId);
  }
  changes.unplace = [...new Set(changes.unplace)].filter((id) => !placed.has(id));

  // Los peluches que van a un hueco salen de donde estuvieran.
  for (const z of state.decor) {
    if (deleted.has(z.id)) continue;
    const clearing = clearCells.has(cellKey(z));
    const items = z.items.filter((i) => {
      const id = decorIdentity(i);
      return !id || !(incoming.has(id) || (clearing && allMoved.has(id)));
    });
    if (items.length === z.items.length) continue;
    if (items.length) changes.updateZones.push({ id: z.id, items });
    else changes.deleteZones.push(z.id);
  }
  return changes;
}

/** El estado con los cambios hechos (para dibujar "así quedaría"). Las zonas nuevas llevan ids provisionales. */
export function applyChanges(state: ProposalState, changes: ProposalChanges): ProposalState {
  const place = new Map(changes.place.map((p) => [p.gameId, p]));
  const unplace = new Set(changes.unplace);
  const deleted = new Set(changes.deleteZones);
  const updated = new Map(changes.updateZones.map((u) => [u.id, u.items]));
  return {
    shelves: state.shelves,
    games: state.games.map((g) =>
      place.has(g.id) ? { ...g, placement: place.get(g.id)! } : unplace.has(g.id) ? { ...g, placement: null } : g,
    ),
    decor: [
      ...state.decor.filter((z) => !deleted.has(z.id)).map((z) => (updated.has(z.id) ? { ...z, items: updated.get(z.id)! } : z)),
      ...changes.createZones.map((z, i) => ({
        ...z,
        inFront: !!z.inFront,
        id: `nueva-${i}`,
        items: z.items.map((item, j) => ({ id: item.id ?? `nueva-${i}-${j}`, type: item.type, label: item.label ?? null, color: item.color ?? null, ...(item.qty && item.qty > 1 ? { qty: item.qty } : {}) })),
      })),
    ],
  };
}

/** Cómo quedarían las estanterías con la propuesta entera. */
export function proposalAfter(proposal: ProposalContent, state: ProposalState): { plan: ReorderPlan; after: ProposalState } {
  const plan = reorderPlan(proposal, state);
  return { plan, after: applyChanges(state, stepChanges(plan, state)) };
}
