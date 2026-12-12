-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
CREATE TABLE people (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE games (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  bgg_id           INTEGER UNIQUE,
  year             INTEGER,
  image_url        TEXT,
  min_players      INTEGER CHECK (min_players >= 1),
  max_players      INTEGER CHECK (max_players >= 1),
  best_players     INTEGER CHECK (best_players >= 1),
  min_age          INTEGER,
  complexity       REAL CHECK (complexity BETWEEN 1 AND 5),
  setup_min        INTEGER CHECK (setup_min >= 0),
  play_min         INTEGER CHECK (play_min >= 0),
  teardown_min     INTEGER CHECK (teardown_min >= 0),
  cooperative      INTEGER NOT NULL DEFAULT 0 CHECK (cooperative IN (0, 1)),
  box_w_cm         REAL CHECK (box_w_cm > 0),
  box_h_cm         REAL CHECK (box_h_cm > 0),
  box_d_cm         REAL CHECK (box_d_cm > 0),
  color_primary    TEXT,
  color_secondary  TEXT,
  description      TEXT,
  notes            TEXT,
  archived         INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- person_id NULL: etiqueta general. Con valor: etiqueta personal de esa persona.
CREATE TABLE tags (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('genre', 'theme', 'mechanic', 'mood', 'custom')),
  name       TEXT NOT NULL,
  person_id  TEXT REFERENCES people(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX tags_unique ON tags (kind, name COLLATE NOCASE, ifnull(person_id, ''));

CREATE TABLE game_tags (
  game_id  TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  tag_id   TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (game_id, tag_id)
);

CREATE TABLE ratings (
  game_id     TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id   TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 10),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (game_id, person_id)
);

-- Estanterías. col y row empiezan en 0 (row 0 = fila de arriba). blocked: JSON [{col,row,kind,label}].
-- kind 'kallax': medidas fijas (col_widths, row_heights y depth_cm a NULL).
-- kind 'custom': col_widths y row_heights son JSON [cm] y depth_cm es obligatorio.
-- pos_x: cm desde la esquina izquierda de la pared; pos_y: cm desde el suelo.
CREATE TABLE shelves (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'kallax' CHECK (kind IN ('kallax', 'custom')),
  room         TEXT,
  cols         INTEGER NOT NULL CHECK (cols BETWEEN 1 AND 10),
  rows         INTEGER NOT NULL CHECK (rows BETWEEN 1 AND 10),
  pos_x        REAL NOT NULL DEFAULT 0,
  pos_y        REAL NOT NULL DEFAULT 0,
  col_widths   TEXT,
  row_heights  TEXT,
  depth_cm     REAL CHECK (depth_cm > 0),
  blocked      TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE placements (
  game_id      TEXT PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  shelf_id     TEXT NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  col          INTEGER NOT NULL CHECK (col >= 0),
  row          INTEGER NOT NULL CHECK (row >= 0),
  position     INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  orientation  TEXT NOT NULL CHECK (orientation IN ('upright', 'stacked'))
);

-- Decoración: como mucho una zona por lado de cada hueco. width_cm NULL = hueco entero;
-- height_cm NULL = hasta arriba. items: JSON [{id,type,label,color}].
CREATE TABLE decor_zones (
  id         TEXT PRIMARY KEY,
  shelf_id   TEXT NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  col        INTEGER NOT NULL CHECK (col >= 0),
  row        INTEGER NOT NULL CHECK (row >= 0),
  side       TEXT NOT NULL CHECK (side IN ('left', 'right')),
  width_cm   REAL CHECK (width_cm > 0),
  height_cm  REAL CHECK (height_cm > 0),
  items      TEXT NOT NULL DEFAULT '[]',
  UNIQUE (shelf_id, col, row, side)
);

CREATE TABLE sessions (
  id              TEXT PRIMARY KEY,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'exhausted', 'cancelled')),
  filters         TEXT NOT NULL,
  deck            TEXT NOT NULL,
  chosen_game_id  TEXT REFERENCES games(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE session_people (
  session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  person_id   TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, person_id)
);

CREATE TABLE swipes (
  session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  person_id   TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  game_id     TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  liked       INTEGER NOT NULL CHECK (liked IN (0, 1)),
  created_at  TEXT NOT NULL,
  PRIMARY KEY (session_id, person_id, game_id)
);

CREATE TABLE plays (
  id                TEXT PRIMARY KEY,
  game_id           TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  session_id        TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  played_on         TEXT NOT NULL,
  setup_min         INTEGER CHECK (setup_min >= 0),
  play_min          INTEGER CHECK (play_min >= 0),
  teardown_min      INTEGER CHECK (teardown_min >= 0),
  winner_person_id  TEXT REFERENCES people(id) ON DELETE SET NULL,
  coop_won          INTEGER CHECK (coop_won IN (0, 1)),
  notes             TEXT,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX plays_game ON plays (game_id, played_on);

CREATE TABLE play_people (
  play_id    TEXT NOT NULL REFERENCES plays(id) ON DELETE CASCADE,
  person_id  TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (play_id, person_id)
);

-- Pesos del recomendador. Se editan con PUT /api/settings o directamente aquí.
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  REAL NOT NULL
);

INSERT INTO people (id, name, color) VALUES
  ('leo', 'Leo', '#ff5a3c'),
  ('eva', 'Eva', '#5b3bf0');

INSERT INTO settings (key, value) VALUES
  ('moodTag', 3),
  ('themeTag', 2.5),
  ('genreTag', 2),
  ('mechanicTag', 1.5),
  ('customTag', 1.5),
  ('personalTagWanted', 2),
  ('personalTag', 0.5),
  ('rating', 3),
  ('staleness', 2),
  ('staleDays', 90),
  ('neverPlayed', 2),
  ('bestPlayers', 1),
  ('swipe', 2),
  ('swipeHalfLifeDays', 30),
  ('deckSize', 15);
