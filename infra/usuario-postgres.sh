#!/usr/bin/env bash
# Crea el usuario de PostgreSQL con el que trabaja la API: sin permisos de superusuario y dueño solo de la base de JCB CONECTA y sus
# tablas, para que los cambios de estructura se sigan aplicando al arrancar. «jcb» queda para respaldos y mantenimiento.
# Se puede repetir: deja todo igual y pone la contraseña indicada. Uso, con la API detenida y un respaldo hecho:
#   read -rs CLAVE_APP && export CLAVE_APP && ./usuario-postgres.sh
# Después, en jcb-conecta-api/.env: PG_USUARIO=conecta_app y PG_CLAVE con esa contraseña. infra/.env no cambia.
# Volver atrás: PG_USUARIO=jcb y su clave en jcb-conecta-api/.env. No hace falta deshacer nada en la base.
set -euo pipefail
: "${CLAVE_APP:?Falta CLAVE_APP con la contraseña del usuario nuevo}"
[ "${#CLAVE_APP}" -ge 20 ] || { echo "La contraseña debe tener al menos 20 caracteres."; exit 1; }
export CLAVE_APP
CONTENEDOR="${CONTENEDOR:-jcb-conecta-postgres}"
BASE="${BASE:-jcb_conecta}"
docker exec -i -e CLAVE_APP "$CONTENEDOR" psql -X -q -v ON_ERROR_STOP=1 -U "${ADMIN:-jcb}" -d "$BASE" --single-transaction <<'SQL'
\getenv clave CLAVE_APP
SET LOCAL log_statement = 'none';
SET LOCAL log_min_error_statement = 'panic';
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'conecta_app') AS falta \gset
\if :falta
CREATE ROLE conecta_app;
\endif
ALTER ROLE conecta_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'clave';
DO $$
DECLARE r record;
BEGIN
  EXECUTE format('ALTER DATABASE %I OWNER TO conecta_app', current_database());
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  ALTER SCHEMA public OWNER TO conecta_app;
  -- Los índices y las secuencias de cada columna siguen a su tabla. Lo que pertenece a una extensión no se toca.
  FOR r IN SELECT c.oid::regclass AS nombre, c.relkind FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'S')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND (d.deptype = 'e' OR (c.relkind = 'S' AND d.deptype IN ('a', 'i')))) LOOP
    EXECUTE format('ALTER %s %s OWNER TO conecta_app', CASE r.relkind WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END, r.nombre);
  END LOOP;
  FOR r IN SELECT collname AS nombre FROM pg_collation WHERE collnamespace = 'public'::regnamespace LOOP
    EXECUTE format('ALTER COLLATION public.%I OWNER TO conecta_app', r.nombre);
  END LOOP;
  FOR r IN SELECT p.oid::regprocedure AS nombre FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e') LOOP
    EXECUTE format('ALTER ROUTINE %s OWNER TO conecta_app', r.nombre);
  END LOOP;
END $$;
SELECT 'Tablas de conecta_app: ' || count(*) FILTER (WHERE tableowner = 'conecta_app') || ' de ' || count(*) FROM pg_tables WHERE schemaname = 'public';
SQL
