-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Propuestas de ordenación (p. ej. las que prepara Claude con tools/propuestas): se ven, se valoran
-- y, si os convence una, se aplica paso a paso ("Vamos a reordenar") o de golpe ("ya está así").
-- placements: JSON [{gameId, shelfId, col, row, position, orientation}]; decor: JSON de zonas
-- [{shelfId, col, row, side, widthCm, heightCm, items}]; extra: JSON libre (cifras, avisos...).
-- done: JSON con los huecos ya hechos al reordenar ("shelfId:col:row").
CREATE TABLE proposals (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  based_on    TEXT,
  placements  TEXT NOT NULL DEFAULT '[]',
  decor       TEXT NOT NULL DEFAULT '[]',
  extra       TEXT,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'chosen', 'applied', 'discarded')),
  done        TEXT NOT NULL DEFAULT '[]',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Valoración de cada persona: me gusta o no, y un comentario corto.
CREATE TABLE proposal_reviews (
  proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  person_id   TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  liked       INTEGER CHECK (liked IN (0, 1)),
  comment     TEXT,
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (proposal_id, person_id)
);
