-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Precio de cada juego o libro, en euros. price_type dice de dónde sale: 'current' (lo que cuesta
-- ahora), 'launch' (precio de salida) o 'estimated' (a ojo). NULL: sin precio.
ALTER TABLE games ADD COLUMN price_eur REAL CHECK (price_eur >= 0);
ALTER TABLE games ADD COLUMN price_type TEXT CHECK (price_type IN ('current', 'launch', 'estimated'));

-- Invitados: juegan y salen en las estadísticas, pero no usan la app (no eligen "quién soy",
-- no valoran ni deslizan). Viven en people para que las partidas los traten igual.
ALTER TABLE people ADD COLUMN guest INTEGER NOT NULL DEFAULT 0 CHECK (guest IN (0, 1));

-- Puntos de cada jugador en una partida (opcional; muchos juegos no tienen).
ALTER TABLE play_people ADD COLUMN score REAL;
