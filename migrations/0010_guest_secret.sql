-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Secretos del servidor. 'guest': firma las invitaciones de invitado (enlace o QR de 12 horas).
-- Se genera solo la primera vez que hace falta y nunca sale por la API ni en la exportación.
CREATE TABLE secrets (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
