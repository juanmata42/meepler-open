-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Libros en las mismas estanterías (manuales de rol, libros de arte): ocupan sitio y se buscan
-- como un juego, pero no se proponen para jugar ni cuentan en las estadísticas de juegos.
ALTER TABLE games ADD COLUMN kind TEXT NOT NULL DEFAULT 'game' CHECK (kind IN ('game', 'book'));
