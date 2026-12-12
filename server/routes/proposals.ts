// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Propuestas de ordenación: guardarlas, valorarlas y aplicarlas hueco a hueco o de golpe.
import { Hono } from 'hono';
import { applyChanges, reorderPlan, stepChanges, type ProposalChanges } from '../../shared/proposals';
import type {
  DecorSide, Orientation, Proposal, ProposalApplyResponse, ProposalDecor, ProposalReview, ProposalStatus, ProposalSummary,
} from '../../shared/types';
import { all, getDecor, getGames, getShelves, insertMany, mustExist, newId, nowIso, run, update, type Row } from '../db';
import { readBody, type AppEnv } from '../env';
import { bool, fail, int, list, nullable, num, object, oneOf, str, type Check } from '../validate';
import { itemType } from './shelves';

const STATUSES: ProposalStatus[] = ['new', 'chosen', 'applied', 'discarded'];

const maxLength = (n: number): Check<string> => (v, at) => {
  const s = str(v, at);
  if (s.length > n) fail(400, `${at}: como mucho ${n} caracteres`);
  return s;
};
const proposalId: Check<string> = (v, at) => {
  const id = str(v, at);
  if (!/^[a-z0-9][a-z0-9_-]{0,59}$/i.test(id)) fail(400, `${at}: solo letras, números, - y _ (hasta 60)`);
  return id;
};
/** Objeto JSON libre, no muy grande. */
const freeObject: Check<Record<string, unknown>> = (v, at) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(400, `${at}: debe ser un objeto`);
  if (JSON.stringify(v).length > 100_000) fail(400, `${at}: demasiado grande`);
  return v as Record<string, unknown>;
};

const placement = object(
  {
    gameId: str,
    shelfId: str,
    col: int(0, 9),
    row: int(0, 9),
    position: int(0, 999),
    orientation: oneOf<Orientation>('upright', 'stacked'),
  },
  ['gameId', 'shelfId', 'col', 'row', 'orientation'],
);
const decorItem = object(
  { type: itemType, label: nullable(maxLength(80)), color: nullable(str), qty: int(1, 999) },
  ['type'],
);
const decorZone = object(
  {
    shelfId: str,
    col: int(0, 9),
    row: int(0, 9),
    side: oneOf<DecorSide>('left', 'right'),
    widthCm: nullable(num(1, 500)),
    heightCm: nullable(num(1, 500)),
    inFront: bool,
    items: list(decorItem),
  },
  ['shelfId', 'col', 'row', 'side'],
);
const proposalBody = object({
  id: proposalId,
  name: maxLength(120),
  description: nullable(maxLength(4000)),
  basedOn: nullable(maxLength(200)),
  placements: list(placement),
  decor: list(decorZone),
  extra: nullable(freeObject),
  status: oneOf<ProposalStatus>(...STATUSES),
});
const reviewBody = object({ liked: nullable(bool), comment: nullable(maxLength(280)) });
const stepBody = object({ cell: str }, ['cell']);

type Body = ReturnType<typeof proposalBody>;

function normalizePlacements(list: NonNullable<Body['placements']>) {
  const ids = list.map((p) => p.gameId!);
  if (new Set(ids).size !== ids.length) fail(400, 'placements: hay juegos repetidos');
  return list.map((p) => ({ ...p, position: p.position ?? 0 }));
}
function normalizeDecor(list: NonNullable<Body['decor']>): ProposalDecor[] {
  return list.map((z) => ({
    shelfId: z.shelfId!, col: z.col!, row: z.row!, side: z.side!, widthCm: z.widthCm ?? null, heightCm: z.heightCm ?? null,
    ...(z.inFront ? { inFront: true } : {}),
    items: (z.items ?? []).map((i) => ({ type: i.type!, label: i.label ?? null, color: i.color ?? null, ...(i.qty && i.qty > 1 ? { qty: i.qty } : {}) })),
  }));
}

const toReview = (r: Row): ProposalReview => ({
  personId: r.person_id as string,
  liked: r.liked === null ? null : r.liked === 1,
  comment: r.comment as string | null,
  updatedAt: r.updated_at as string,
});

function toSummary(r: Row, reviews: ProposalReview[]): ProposalSummary {
  return {
    id: r.id as string,
    name: r.name as string,
    description: r.description as string | null,
    basedOn: r.based_on as string | null,
    status: r.status as ProposalStatus,
    extra: r.extra ? JSON.parse(r.extra as string) : null,
    reviews,
    gameCount: r.game_count as number,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

const SUMMARY_SQL = 'SELECT id, name, description, based_on, status, extra, created_at, updated_at, json_array_length(placements) AS game_count FROM proposals';

async function getProposal(db: D1Database, id: string): Promise<Proposal> {
  const row = await db.prepare('SELECT *, json_array_length(placements) AS game_count FROM proposals WHERE id = ?').bind(id).first<Row>();
  if (!row) fail(404, `No existe: proposals/${id}`);
  const reviews = (await all(db, 'SELECT * FROM proposal_reviews WHERE proposal_id = ? ORDER BY updated_at', id)).map(toReview);
  return { ...toSummary(row, reviews), placements: JSON.parse(row.placements as string), decor: JSON.parse(row.decor as string) };
}

async function getSummary(db: D1Database, id: string): Promise<ProposalSummary> {
  const { placements: _, decor: __, ...summary } = await getProposal(db, id);
  return summary;
}

/** Escribe los cambios de unos pasos (todo o nada) y actualiza el estado de la propuesta. */
async function writeChanges(db: D1Database, proposal: Proposal, changes: ProposalChanges, applied: boolean) {
  const now = nowIso();
  const status: ProposalStatus = applied ? 'applied' : 'chosen';
  const statements: D1PreparedStatement[] = [];
  if (changes.unplace.length) {
    statements.push(db.prepare('DELETE FROM placements WHERE game_id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(changes.unplace)));
  }
  statements.push(
    ...insertMany(
      db,
      'placements',
      changes.place.map((p) => ({ game_id: p.gameId, shelf_id: p.shelfId, col: p.col, row: p.row, position: p.position, orientation: p.orientation })),
      'ON CONFLICT (game_id) DO UPDATE SET shelf_id = excluded.shelf_id, col = excluded.col, row = excluded.row, position = excluded.position, orientation = excluded.orientation',
    ),
  );
  if (changes.deleteZones.length) {
    statements.push(db.prepare('DELETE FROM decor_zones WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(changes.deleteZones)));
  }
  for (const u of changes.updateZones) statements.push(...update(db, 'decor_zones', u.id, { items: JSON.stringify(u.items) }));
  statements.push(
    ...insertMany(
      db,
      'decor_zones',
      changes.createZones.map((z) => ({
        id: newId(), shelf_id: z.shelfId, col: z.col, row: z.row, side: z.side, width_cm: z.widthCm, height_cm: z.heightCm, in_front: z.inFront ? 1 : 0,
        items: JSON.stringify(z.items.map((i) => ({ id: newId(), type: i.type, label: i.label ?? null, color: i.color ?? null, ...(i.qty && i.qty > 1 ? { qty: i.qty } : {}) }))),
      })),
    ),
  );
  // Solo una propuesta puede estar "así están ahora" o "reordenando".
  statements.push(
    db.prepare("UPDATE proposals SET status = 'new', updated_at = ? WHERE id <> ? AND status IN ('chosen', 'applied')").bind(now, proposal.id),
    db.prepare('UPDATE proposals SET status = ?, updated_at = ? WHERE id = ?').bind(status, now, proposal.id),
  );
  await run(db, statements);
}

async function currentState(db: D1Database) {
  const [games, shelves, decor] = await Promise.all([getGames(db), getShelves(db), getDecor(db)]);
  return { games, shelves, decor };
}

export const proposals = new Hono<AppEnv>()
  .get('/', async (c) => {
    const db = c.env.DB;
    const rows = await all(db, `${SUMMARY_SQL} ORDER BY created_at DESC, name`);
    const reviews = (await all(db, 'SELECT * FROM proposal_reviews ORDER BY updated_at')).map((r) => [r.proposal_id as string, toReview(r)] as const);
    return c.json<ProposalSummary[]>(rows.map((r) => toSummary(r, reviews.filter(([id]) => id === r.id).map(([, v]) => v))));
  })
  .get('/:id', async (c) => c.json<Proposal>(await getProposal(c.env.DB, c.req.param('id'))))
  .post('/', async (c) => {
    const db = c.env.DB;
    const body = proposalBody(await readBody(c), 'body');
    if (!body.name || !body.placements) fail(400, 'name y placements son obligatorios');
    const id = body.id ?? newId();
    if (await db.prepare('SELECT 1 FROM proposals WHERE id = ?').bind(id).first()) fail(409, `Ya existe la propuesta «${id}»`);
    const now = nowIso();
    await run(db, insertMany(db, 'proposals', [{
      id,
      name: body.name,
      description: body.description ?? null,
      based_on: body.basedOn ?? null,
      placements: JSON.stringify(normalizePlacements(body.placements)),
      decor: JSON.stringify(normalizeDecor(body.decor ?? [])),
      extra: body.extra ? JSON.stringify(body.extra) : null,
      status: body.status ?? 'new',
      created_at: now,
      updated_at: now,
    }]));
    return c.json<Proposal>(await getProposal(db, id), 201);
  })
  .patch('/:id', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    await getProposal(db, id);
    const body = proposalBody(await readBody(c), 'body');
    if (body.id !== undefined && body.id !== id) fail(400, 'id: no se puede cambiar');
    const row: Row = {};
    if (body.name !== undefined) row.name = body.name;
    if (body.description !== undefined) row.description = body.description;
    if (body.basedOn !== undefined) row.based_on = body.basedOn;
    if (body.placements !== undefined) row.placements = JSON.stringify(normalizePlacements(body.placements));
    if (body.decor !== undefined) row.decor = JSON.stringify(normalizeDecor(body.decor));
    if (body.extra !== undefined) row.extra = body.extra ? JSON.stringify(body.extra) : null;
    if (body.status !== undefined) row.status = body.status;
    if (Object.keys(row).length) await run(db, update(db, 'proposals', id, { ...row, updated_at: nowIso() }));
    return c.json<Proposal>(await getProposal(db, id));
  })
  .delete('/:id', async (c) => {
    const db = c.env.DB;
    await getProposal(db, c.req.param('id'));
    await db.prepare('DELETE FROM proposals WHERE id = ?').bind(c.req.param('id')).run();
    return c.body(null, 204);
  })
  .put('/:id/reviews/:personId', async (c) => {
    const db = c.env.DB;
    const { id, personId } = c.req.param();
    await getProposal(db, id);
    await mustExist(db, 'people', personId);
    const body = reviewBody(await readBody(c), 'body');
    const current = await db.prepare('SELECT * FROM proposal_reviews WHERE proposal_id = ? AND person_id = ?').bind(id, personId).first<Row>();
    const liked = body.liked !== undefined ? body.liked : current ? toReview(current).liked : null;
    const comment = body.comment !== undefined ? body.comment : ((current?.comment as string | null) ?? null);
    await db
      .prepare(
        `INSERT INTO proposal_reviews (proposal_id, person_id, liked, comment, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (proposal_id, person_id) DO UPDATE SET liked = excluded.liked, comment = excluded.comment, updated_at = excluded.updated_at`,
      )
      .bind(id, personId, liked === null ? null : Number(liked), comment, nowIso())
      .run();
    return c.json<ProposalSummary>(await getSummary(db, id));
  })
  // Un hueco: queda como en la propuesta.
  .post('/:id/steps', async (c) => {
    const db = c.env.DB;
    const proposal = await getProposal(db, c.req.param('id'));
    const cell = stepBody(await readBody(c), 'body').cell!;
    const state = await currentState(db);
    const plan = reorderPlan(proposal, state);
    if (!plan.steps.some((s) => s.key === cell)) fail(404, 'Ese hueco no tiene nada que hacer en esta propuesta');
    const changes = stepChanges(plan, state, [cell]);
    const finished = reorderPlan(proposal, applyChanges(state, changes)).steps.every((s) => s.done);
    await writeChanges(db, proposal, changes, finished);
    return c.json<ProposalApplyResponse>({ proposal: await getSummary(db, proposal.id), cells: changes.cells });
  })
  // "Ya está así": todos los huecos de golpe.
  .post('/:id/apply', async (c) => {
    const db = c.env.DB;
    const proposal = await getProposal(db, c.req.param('id'));
    const state = await currentState(db);
    const changes = stepChanges(reorderPlan(proposal, state), state);
    await writeChanges(db, proposal, changes, true);
    return c.json<ProposalApplyResponse>({ proposal: await getSummary(db, proposal.id), cells: changes.cells });
  });
