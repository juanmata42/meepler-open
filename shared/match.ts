// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Reglas de match. Funciones puras, usables también en el frontend.

export interface Vote {
  personId: string;
  gameId: string;
  liked: boolean;
}

/**
 * 1 persona: dice sí. 2 personas: ambas dicen sí.
 * 3 o 4: la mayoría de participantes dice sí y nadie ha dicho no.
 */
export function isMatch(participantIds: string[], votes: Vote[], gameId: string): boolean {
  const byPerson = new Map<string, boolean>();
  for (const vote of votes) {
    if (vote.gameId === gameId && participantIds.includes(vote.personId)) byPerson.set(vote.personId, vote.liked);
  }
  const answers = [...byPerson.values()];
  const total = participantIds.length;
  if (total === 0 || answers.includes(false)) return false;
  return total <= 2 ? answers.length === total : answers.length > total / 2;
}

/** Primera carta del mazo a la que esa persona aún no ha respondido, o null si ya ha votado todo. */
export function nextCard(personId: string, deckGameIds: string[], votes: Vote[]): string | null {
  const answered = new Set(votes.filter((v) => v.personId === personId).map((v) => v.gameId));
  return deckGameIds.find((g) => !answered.has(g)) ?? null;
}

/** Cuántas cartas del mazo ha respondido cada participante (sin decir qué votó). */
export function progress(participantIds: string[], deckGameIds: string[], votes: Vote[]): Record<string, number> {
  const deck = new Set(deckGameIds);
  const seen = new Set<string>();
  const out: Record<string, number> = Object.fromEntries(participantIds.map((p) => [p, 0]));
  for (const v of votes) {
    const key = JSON.stringify([v.personId, v.gameId]);
    if (v.personId in out && deck.has(v.gameId) && !seen.has(key)) {
      seen.add(key);
      out[v.personId]! += 1;
    }
  }
  return out;
}

/**
 * Para cuando se acaba el mazo sin match: juegos con algún "sí", de más a menos síes
 * (en empate, menos "no" y luego el orden del mazo), con quién dijo sí y quién no.
 */
export function nearMatches(
  participantIds: string[],
  deckGameIds: string[],
  votes: Vote[],
): Array<{ gameId: string; yes: string[]; no: string[] }> {
  const last = new Map<string, boolean>();
  for (const v of votes) if (participantIds.includes(v.personId)) last.set(JSON.stringify([v.personId, v.gameId]), v.liked);
  return deckGameIds
    .map((gameId, index) => {
      const yes: string[] = [];
      const no: string[] = [];
      for (const p of participantIds) {
        const vote = last.get(JSON.stringify([p, gameId]));
        if (vote === true) yes.push(p);
        if (vote === false) no.push(p);
      }
      return { gameId, yes, no, index };
    })
    .filter((g) => g.yes.length > 0)
    .sort((a, b) => b.yes.length - a.yes.length || a.no.length - b.no.length || a.index - b.index)
    .map(({ index: _, ...rest }) => rest);
}

/** true si todos los participantes han respondido a todas las cartas. */
export function isDeckExhausted(participantIds: string[], deckGameIds: string[], votes: Vote[]): boolean {
  const answered = new Set(votes.map((v) => JSON.stringify([v.personId, v.gameId])));
  return participantIds.every((p) => deckGameIds.every((g) => answered.has(JSON.stringify([p, g]))));
}
