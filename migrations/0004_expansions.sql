-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Expansiones. base_game_id puede quedar a NULL (juego base que no tenéis, o borrado):
-- sigue siendo una expansión.
ALTER TABLE games ADD COLUMN base_game_id TEXT REFERENCES games(id) ON DELETE SET NULL;
ALTER TABLE games ADD COLUMN is_expansion INTEGER NOT NULL DEFAULT 0 CHECK (is_expansion IN (0, 1));
CREATE INDEX games_base ON games (base_game_id);
-- Saga o familia ("Dinosaur"): se ordenan juntos en las estanterías.
ALTER TABLE games ADD COLUMN family TEXT;
