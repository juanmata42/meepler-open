-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- "¿Habéis jugado?" al revisar el catálogo, para juegos sin partidas apuntadas.
-- NULL: sin revisar. Una partida apuntada en la app manda sobre este campo.
ALTER TABLE games ADD COLUMN played_status TEXT CHECK (played_status IN ('never', 'long_ago', 'last_year'));
