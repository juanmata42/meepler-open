-- Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
-- Atribución obligatoria / attribution required: see LICENSE. Do not remove.
-- Decoración "delante": va por delante de los juegos (un peluche apoyado en el borde de la balda).
-- No quita sitio a los juegos ni los bloquea; se dibuja por encima de los lomos. 0: como siempre.
ALTER TABLE decor_zones ADD COLUMN in_front INTEGER NOT NULL DEFAULT 0 CHECK (in_front IN (0, 1));
