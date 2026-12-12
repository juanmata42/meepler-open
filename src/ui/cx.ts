// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
export const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');
