-- Extensiones requeridas: PostGIS (consultas de cercanía), pg_trgm (búsqueda tolerante a errores), unaccent.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
