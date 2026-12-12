// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { Context } from 'hono';

export interface Env {
  DB: D1Database;
  /** Secreto opcional: si existe, toda la API exige la cabecera x-access-code. */
  ACCESS_CODE?: string;
}
/** Quien entra con un token de invitado (server/guest.ts). null: la casa. */
export interface GuestClaim {
  personId: string;
  expiresAt: number;
}
export type AppEnv = { Bindings: Env; Variables: { guest: GuestClaim | null } };

/** undefined si no hay JSON válido; la validación responde 400. */
export async function readBody(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}
