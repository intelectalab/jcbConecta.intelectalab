
-- =============================================================================
-- Cache de la aplicacion
-- La configuracion y los permisos por rol se guardan en cache (CACHE_STORE=database).
-- Se borran esas entradas para que el sistema lea los valores nuevos; se vuelven a
-- generar solas en la siguiente consulta. No es informacion del negocio.
-- =============================================================================
DELETE FROM `cache`
WHERE `key` LIKE '%configuracion:valores'
   OR `key` REGEXP 'rol:[0-9]+:(modulos|niveles)$';

-- =============================================================================
-- Limpieza: procedimientos temporales y modo de actualizaciones seguras
-- =============================================================================
DROP PROCEDURE IF EXISTS jc_agregar_columna;
DROP PROCEDURE IF EXISTS jc_agregar_indice;
DROP PROCEDURE IF EXISTS jc_agregar_fk;
DROP PROCEDURE IF EXISTS jc_permitir_nulo;
DROP PROCEDURE IF EXISTS jc_migrar_incidencias;
SET SQL_SAFE_UPDATES = @jc_safe_updates;

-- =============================================================================
-- Verificacion rapida (debe mostrar los conteos esperados)
-- Los conteos de datos son los de una base nueva; si ya se agregaron o
-- cambiaron registros desde la aplicacion, pueden ser distintos.
-- =============================================================================
SELECT 'tablas' AS verificacion, COUNT(*) AS encontrado, @@N_TABLAS@@ AS esperado
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
@@LISTA_TABLAS@@)
UNION ALL SELECT 'migraciones registradas', COUNT(*), @@N_MIGRACIONES@@ FROM `migrations`
UNION ALL SELECT 'roles', COUNT(*), 9 FROM `roles`
UNION ALL SELECT 'modulos', COUNT(*), 48 FROM `modulos`
UNION ALL SELECT 'permisos por rol', COUNT(*), 142 FROM `rol_modulo`
UNION ALL SELECT 'permisos con nivel aprobar', COUNT(*), 55 FROM `rol_modulo` WHERE `nivel` = 'aprobar'
UNION ALL SELECT 'parametros de configuracion', COUNT(*), 31 FROM `configuracion`
UNION ALL SELECT 'planes', COUNT(*), 6 FROM `planes`
UNION ALL SELECT 'tipos de documento', COUNT(*), 9 FROM `tipos_documento`
UNION ALL SELECT 'criterios de evaluacion', COUNT(*), 4 FROM `evaluacion_criterios`
UNION ALL SELECT 'categorias', COUNT(*), 9 FROM `categorias`
UNION ALL SELECT 'ubicaciones', COUNT(*), 6 FROM `ubicaciones`
UNION ALL SELECT 'premios', COUNT(*), 5 FROM `premios`
UNION ALL SELECT 'feriados', COUNT(*), 32 FROM `feriados`
UNION ALL SELECT 'marcas de niveles en secuencias', COUNT(*), 2 FROM `secuencias` WHERE `clave` IN ('F2-1-niveles', 'F2-2-niveles');
