-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Varios muros por habitación. Cada estantería está en un muro de su habitación; las que ya había
-- quedan todas en «Pared 1», con su posición de siempre.
ALTER TABLE shelves ADD COLUMN wall TEXT NOT NULL DEFAULT 'Pared 1';
