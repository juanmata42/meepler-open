-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Juegos caseros, cajas especiales y cosas sin caja. box_w_cm, box_h_cm y box_d_cm son
-- las medidas de lo que ocupa, sea caja o no.
ALTER TABLE games ADD COLUMN shape TEXT NOT NULL DEFAULT 'box' CHECK (shape IN ('box', 'chest', 'tower', 'bag', 'loose'));
ALTER TABLE games ADD COLUMN homemade INTEGER NOT NULL DEFAULT 0 CHECK (homemade IN (0, 1));
ALTER TABLE games ADD COLUMN contents TEXT;
