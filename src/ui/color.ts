// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
/** Tinta o blanco, lo que mejor se lea sobre un color #rrggbb. */
export function textOn(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return 'var(--ink)';
  const n = parseInt(match[1]!, 16);
  const luminance = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.55 ? 'var(--ink)' : '#ffffff';
}
