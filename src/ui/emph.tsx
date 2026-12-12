// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
/** Marca con <em> o <strong> lo que va entre asteriscos, sin partir la frase que se traduce. */
export const emph = (text: string, Tag: 'em' | 'strong' = 'strong') =>
  text.split('*').map((part, i) => (i % 2 ? <Tag key={i}>{part}</Tag> : part));
