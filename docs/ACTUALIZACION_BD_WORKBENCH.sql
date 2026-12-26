-- =============================================================================
-- JCB CONECTA - SCRIPT REPETIBLE DE ACTUALIZACION DE BASE DE DATOS
-- =============================================================================
-- Uso: abrir en MySQL Workbench, seleccionar la base y ejecutar completo.
-- Se puede ejecutar varias veces: cada tabla, columna, indice, llave foranea y
-- dato inicial se crea solo si no existe. No borra ni pisa datos existentes.
--
-- Resultado: la misma base que deja "php artisan migrate" con todas las
-- migraciones de jcb-conecta-backend/database/migrations (tablas, columnas,
-- indices, llaves foraneas, datos de catalogo y registro en la tabla migrations,
-- para que Laravel las considere ejecutadas).
--
-- Las migraciones que ajustan datos ya existentes (por ejemplo, completar los
-- hitos de ordenes anteriores, fijar niveles de permiso o renombrar una etiqueta)
-- se aplican una sola vez: solo mientras esa migracion no este registrada en la
-- tabla migrations (o, para los niveles de permiso, mientras no exista su marca
-- en secuencias), igual que lo haria Laravel. En una base al dia no cambian nada.
--
-- Compatible con MySQL 8. No usa "ADD COLUMN IF NOT EXISTS" (MySQL 8 no lo
-- soporta): usa procedimientos temporales que consultan information_schema y se
-- eliminan al final.
--
-- Detalle de cada cambio: docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql
-- =============================================================================

-- Cambie el nombre si su base se llama distinto.
USE jcb_conecta;

-- La conexion usa la misma collation que las tablas (en MySQL 8 la de por defecto es otra).
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
-- Zona horaria de la aplicacion (config/app.php -> America/Lima, UTC-5 sin horario de verano):
-- las fechas created_at y updated_at quedan igual que las que guarda Laravel.
SET time_zone = '-05:00';
-- MySQL Workbench activa por defecto el modo de actualizaciones seguras; los UPDATE de este
-- script filtran por variables, asi que se desactiva y al final se restaura el valor original.
SET @jc_safe_updates = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- -----------------------------------------------------------------------------
-- Procedimientos auxiliares (temporales)
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS jc_agregar_columna;
DROP PROCEDURE IF EXISTS jc_agregar_indice;
DROP PROCEDURE IF EXISTS jc_agregar_fk;
DROP PROCEDURE IF EXISTS jc_permitir_nulo;
DROP PROCEDURE IF EXISTS jc_migrar_incidencias;

DELIMITER $$

-- Agrega una columna si no existe. p_definicion: tipo y opciones, por ejemplo
-- 'varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `actividad_at`'
CREATE PROCEDURE jc_agregar_columna(IN p_tabla VARCHAR(64), IN p_columna VARCHAR(64), IN p_definicion TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_tabla AND COLUMN_NAME = p_columna
    ) THEN
        SET @jc_sql = CONCAT('ALTER TABLE `', p_tabla, '` ADD COLUMN `', p_columna, '` ', p_definicion);
        PREPARE jc_stmt FROM @jc_sql;
        EXECUTE jc_stmt;
        DEALLOCATE PREPARE jc_stmt;
    END IF;
END$$

-- Agrega un indice si no existe. p_definicion: 'KEY `nombre` (`col`)' o 'UNIQUE KEY `nombre` (`col`)'
CREATE PROCEDURE jc_agregar_indice(IN p_tabla VARCHAR(64), IN p_indice VARCHAR(64), IN p_definicion TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_tabla AND INDEX_NAME = p_indice
    ) THEN
        SET @jc_sql = CONCAT('ALTER TABLE `', p_tabla, '` ADD ', p_definicion);
        PREPARE jc_stmt FROM @jc_sql;
        EXECUTE jc_stmt;
        DEALLOCATE PREPARE jc_stmt;
    END IF;
END$$

-- Agrega una llave foranea si no existe. p_definicion: 'FOREIGN KEY (`col`) REFERENCES `tabla` (`id`) ...'
CREATE PROCEDURE jc_agregar_fk(IN p_tabla VARCHAR(64), IN p_fk VARCHAR(64), IN p_definicion TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = p_tabla
          AND CONSTRAINT_NAME = p_fk AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    ) THEN
        SET @jc_sql = CONCAT('ALTER TABLE `', p_tabla, '` ADD CONSTRAINT `', p_fk, '` ', p_definicion);
        PREPARE jc_stmt FROM @jc_sql;
        EXECUTE jc_stmt;
        DEALLOCATE PREPARE jc_stmt;
    END IF;
END$$

-- Cambia una columna que hoy no acepta nulos para que los acepte (no toca los datos).
CREATE PROCEDURE jc_permitir_nulo(IN p_tabla VARCHAR(64), IN p_columna VARCHAR(64), IN p_definicion TEXT)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_tabla AND COLUMN_NAME = p_columna AND IS_NULLABLE = 'NO'
    ) THEN
        SET @jc_sql = CONCAT('ALTER TABLE `', p_tabla, '` MODIFY COLUMN `', p_columna, '` ', p_definicion);
        PREPARE jc_stmt FROM @jc_sql;
        EXECUTE jc_stmt;
        DEALLOCATE PREPARE jc_stmt;
    END IF;
END$$

-- F2-1 (P-57): cada incidencia de Fase 1 pasa a un caso de tipo Reclamo con codigo RC-0001,
-- RC-0002...; la respuesta del fabricante pasa a un mensaje del caso. Solo se ejecuta si la
-- migracion 2026_12_15_100100_datos_iniciales_f2_1 no esta registrada, y salta las
-- incidencias que ya tienen caso.
CREATE PROCEDURE jc_migrar_incidencias(IN p_pendiente INT)
BEGIN
    DECLARE v_fin INT DEFAULT 0;
    DECLARE v_id, v_orden, v_comprador, v_fabricante, v_user, v_resuelta_por, v_area, v_caso BIGINT UNSIGNED;
    DECLARE v_descripcion, v_respuesta, v_resolucion VARCHAR(1000);
    DECLARE v_reportada, v_estado VARCHAR(20);
    DECLARE v_resuelta_at, v_creada, v_actualizada TIMESTAMP;
    DECLARE v_n INT UNSIGNED;
    DECLARE c_incidencias CURSOR FOR
        SELECT i.`id`, o.`id`, o.`comprador_id`, o.`fabricante_id`, i.`user_id`, i.`resuelta_por`, i.`descripcion`,
               i.`respuesta_fabricante`, i.`resolucion`, i.`reportada_por`, i.`estado`, i.`resuelta_at`, i.`created_at`, i.`updated_at`
        FROM `incidencias` i
        JOIN `ordenes` o ON o.`id` = i.`orden_id`
        WHERE NOT EXISTS (SELECT 1 FROM `casos` c WHERE c.`incidencia_id` = i.`id`)
        ORDER BY i.`id`;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin = 1;

    IF p_pendiente = 1 THEN
        SET v_area = (SELECT `id` FROM `roles` WHERE `clave` = 'comercial');
        OPEN c_incidencias;
        leer: LOOP
            FETCH c_incidencias INTO v_id, v_orden, v_comprador, v_fabricante, v_user, v_resuelta_por, v_descripcion,
                v_respuesta, v_resolucion, v_reportada, v_estado, v_resuelta_at, v_creada, v_actualizada;
            IF v_fin = 1 THEN
                LEAVE leer;
            END IF;
            INSERT IGNORE INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`) VALUES ('RC', 0, NOW(), NOW());
            SET v_n = (SELECT `ultimo` FROM `secuencias` WHERE `clave` = 'RC') + 1;
            UPDATE `secuencias` SET `ultimo` = v_n, `updated_at` = NOW() WHERE `clave` = 'RC';
            INSERT INTO `casos` (`codigo`, `tipo`, `orden_id`, `comprador_id`, `fabricante_id`, `abierto_por`, `user_id`, `motivo`,
                `area_rol_id`, `plazo_at`, `estado`, `resolucion`, `resuelto_por`, `resuelto_at`, `incidencia_id`, `created_at`, `updated_at`)
            VALUES (CONCAT('RC-', IF(v_n < 10000, LPAD(v_n, 4, '0'), v_n)), 'Reclamo', v_orden, v_comprador, v_fabricante,
                IF(v_reportada = 'Comprador', 'comprador', 'jcb'), v_user, v_descripcion, v_area, DATE(v_creada),
                IF(v_estado = 'Resuelta', 'Resuelto', IF(v_respuesta IS NOT NULL AND v_respuesta NOT IN ('', '0'), 'En análisis', 'Abierto')),
                v_resolucion, v_resuelta_por, v_resuelta_at, v_id, v_creada, NOW());
            SET v_caso = LAST_INSERT_ID();
            IF v_respuesta IS NOT NULL AND v_respuesta NOT IN ('', '0') THEN
                INSERT INTO `caso_mensajes` (`caso_id`, `user_id`, `parte`, `texto`, `created_at`, `updated_at`)
                VALUES (v_caso, NULL, 'fabricante', v_respuesta, v_actualizada, v_actualizada);
            END IF;
        END LOOP;
        CLOSE c_incidencias;
    END IF;
END$$

DELIMITER ;

-- -----------------------------------------------------------------------------
-- Control de migraciones de Laravel
-- Las migraciones que este script aplica se registran con el siguiente numero
-- de lote (batch), como lo haria "php artisan migrate".
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `migrations` (
    `id` int unsigned NOT NULL AUTO_INCREMENT,
    `migration` varchar(255) NOT NULL,
    `batch` int NOT NULL,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @jc_lote = (SELECT COALESCE(MAX(`batch`), 0) + 1 FROM `migrations`);

-- =============================================================================
-- CAMBIO 001 - BASE DE LARAVEL
-- Usuarios, sesiones, cache, colas y tokens de Sanctum.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 001.1 Usuarios, recuperacion de contrasena y sesiones
-- Migracion: 0001_01_01_000000_create_users_table
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '0001_01_01_000000_create_users_table');

CREATE TABLE IF NOT EXISTS `users` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `rol_id` bigint unsigned DEFAULT NULL,
    `comprador_id` bigint unsigned DEFAULT NULL,
    `fabricante_id` bigint unsigned DEFAULT NULL,
    `name` varchar(255) NOT NULL,
    `email` varchar(255) NOT NULL,
    `email_verified_at` timestamp NULL DEFAULT NULL,
    `password` varchar(255) NOT NULL,
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `two_factor_secret` text,
    `two_factor_confirmado_at` timestamp NULL DEFAULT NULL,
    `two_factor_ultimo_paso` bigint unsigned DEFAULT NULL COMMENT 'Último paso de tiempo TOTP aceptado (evita reutilizar un código)',
    `ultimo_acceso_at` timestamp NULL DEFAULT NULL,
    `remember_token` varchar(100) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `users_email_unique` (`email`),
    KEY `users_rol_id_foreign` (`rol_id`),
    KEY `users_comprador_id_index` (`comprador_id`),
    KEY `users_fabricante_id_index` (`fabricante_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
    `email` varchar(255) NOT NULL,
    `token` varchar(255) NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
    `id` varchar(255) NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `ip_address` varchar(45) DEFAULT NULL,
    `user_agent` text,
    `payload` longtext NOT NULL,
    `last_activity` int NOT NULL,
    PRIMARY KEY (`id`),
    KEY `sessions_user_id_index` (`user_id`),
    KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


INSERT INTO `migrations` (`migration`, `batch`)
SELECT '0001_01_01_000000_create_users_table', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '0001_01_01_000000_create_users_table');

-- -----------------------------------------------------------------------------
-- 001.2 Cache
-- Migracion: 0001_01_01_000001_create_cache_table
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '0001_01_01_000001_create_cache_table');

CREATE TABLE IF NOT EXISTS `cache` (
    `key` varchar(255) NOT NULL,
    `value` mediumtext NOT NULL,
    `expiration` bigint NOT NULL,
    PRIMARY KEY (`key`),
    KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cache_locks` (
    `key` varchar(255) NOT NULL,
    `owner` varchar(255) NOT NULL,
    `expiration` bigint NOT NULL,
    PRIMARY KEY (`key`),
    KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


INSERT INTO `migrations` (`migration`, `batch`)
SELECT '0001_01_01_000001_create_cache_table', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '0001_01_01_000001_create_cache_table');

-- -----------------------------------------------------------------------------
-- 001.3 Colas de trabajo
-- Migracion: 0001_01_01_000002_create_jobs_table
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '0001_01_01_000002_create_jobs_table');

CREATE TABLE IF NOT EXISTS `jobs` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `queue` varchar(255) NOT NULL,
    `payload` longtext NOT NULL,
    `attempts` smallint unsigned NOT NULL,
    `reserved_at` int unsigned DEFAULT NULL,
    `available_at` int unsigned NOT NULL,
    `created_at` int unsigned NOT NULL,
    PRIMARY KEY (`id`),
    KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_batches` (
    `id` varchar(255) NOT NULL,
    `name` varchar(255) NOT NULL,
    `total_jobs` int NOT NULL,
    `pending_jobs` int NOT NULL,
    `failed_jobs` int NOT NULL,
    `failed_job_ids` longtext NOT NULL,
    `options` mediumtext,
    `cancelled_at` int DEFAULT NULL,
    `created_at` int NOT NULL,
    `finished_at` int DEFAULT NULL,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `failed_jobs` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `uuid` varchar(255) NOT NULL,
    `connection` varchar(255) NOT NULL,
    `queue` varchar(255) NOT NULL,
    `payload` longtext NOT NULL,
    `exception` longtext NOT NULL,
    `failed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`),
    KEY `failed_jobs_connection_queue_failed_at_index` (`connection`,`queue`,`failed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


INSERT INTO `migrations` (`migration`, `batch`)
SELECT '0001_01_01_000002_create_jobs_table', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '0001_01_01_000002_create_jobs_table');

-- -----------------------------------------------------------------------------
-- 001.4 Tokens de sesion (Sanctum)
-- Migracion: 2026_12_07_041131_create_personal_access_tokens_table
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_07_041131_create_personal_access_tokens_table');

CREATE TABLE IF NOT EXISTS `personal_access_tokens` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `tokenable_type` varchar(255) NOT NULL,
    `tokenable_id` bigint unsigned NOT NULL,
    `name` text NOT NULL,
    `token` varchar(64) NOT NULL,
    `abilities` text,
    `last_used_at` timestamp NULL DEFAULT NULL,
    `actividad_at` timestamp NULL DEFAULT NULL,
    `ip` varchar(45) DEFAULT NULL,
    `dispositivo` varchar(160) DEFAULT NULL,
    `expires_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
    KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
    KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_07_041131_create_personal_access_tokens_table', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_07_041131_create_personal_access_tokens_table');

-- =============================================================================
-- CAMBIO 002 - E0: ROLES, MODULOS, USUARIOS, BITACORA Y CONFIGURACION
-- Roles y permisos por modulo, ajustes de usuarios y tokens, bitacora, configuracion,
-- notificaciones, preferencias, consentimientos y sus datos de catalogo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 002.1 Roles, modulos y permisos por rol
-- Migracion: 2026_12_07_100000_crear_roles_y_modulos
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_07_100000_crear_roles_y_modulos');

CREATE TABLE IF NOT EXISTS `roles` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `clave` varchar(40) NOT NULL,
    `nombre` varchar(80) NOT NULL,
    `tipo` enum('interno','comprador','fabricante') NOT NULL,
    `descripcion` varchar(255) DEFAULT NULL,
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `roles_clave_unique` (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `modulos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `clave` varchar(60) NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `ruta` varchar(120) NOT NULL COMMENT 'Ruta del frontend',
    `icono` varchar(60) NOT NULL COMMENT 'Nombre del icono lucide-react',
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `modulos_clave_unique` (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `rol_modulo` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `rol_id` bigint unsigned NOT NULL,
    `modulo_id` bigint unsigned NOT NULL,
    `nivel` enum('ver','editar','aprobar') NOT NULL DEFAULT 'editar' COMMENT 'P-47: ver = solo consulta; editar = registra y modifica; aprobar = además autoriza',
    `seccion` varchar(60) NOT NULL COMMENT 'Sección del menú lateral para este rol',
    `titulo` varchar(120) DEFAULT NULL COMMENT 'Título del módulo para este rol, si difiere del nombre',
    `orden_seccion` smallint unsigned NOT NULL DEFAULT '0',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `rol_modulo_rol_id_modulo_id_unique` (`rol_id`,`modulo_id`),
    KEY `rol_modulo_modulo_id_foreign` (`modulo_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Llaves foraneas
CALL jc_agregar_fk('rol_modulo', 'rol_modulo_modulo_id_foreign', 'FOREIGN KEY (`modulo_id`) REFERENCES `modulos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('rol_modulo', 'rol_modulo_rol_id_foreign', 'FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_07_100000_crear_roles_y_modulos', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_07_100000_crear_roles_y_modulos');

-- -----------------------------------------------------------------------------
-- 002.2 Usuarios (rol, empresa, estado, dos pasos, borrado logico) y tokens (actividad, IP, dispositivo)
-- Migracion: 2026_12_07_100100_ajustar_usuarios_y_tokens
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_07_100100_ajustar_usuarios_y_tokens');

CALL jc_agregar_columna('users', 'rol_id', 'bigint unsigned DEFAULT NULL AFTER `id`');
CALL jc_agregar_columna('users', 'comprador_id', 'bigint unsigned DEFAULT NULL AFTER `rol_id`');
CALL jc_agregar_columna('users', 'fabricante_id', 'bigint unsigned DEFAULT NULL AFTER `comprador_id`');
CALL jc_agregar_columna('users', 'activo', 'tinyint(1) NOT NULL DEFAULT ''1'' AFTER `password`');
CALL jc_agregar_columna('users', 'two_factor_secret', 'text AFTER `activo`');
CALL jc_agregar_columna('users', 'two_factor_confirmado_at', 'timestamp NULL DEFAULT NULL AFTER `two_factor_secret`');
CALL jc_agregar_columna('users', 'ultimo_acceso_at', 'timestamp NULL DEFAULT NULL AFTER `two_factor_confirmado_at`');
CALL jc_agregar_columna('users', 'created_by', 'bigint unsigned DEFAULT NULL AFTER `updated_at`');
CALL jc_agregar_columna('users', 'updated_by', 'bigint unsigned DEFAULT NULL AFTER `created_by`');
CALL jc_agregar_columna('users', 'deleted_at', 'timestamp NULL DEFAULT NULL AFTER `updated_by`');
CALL jc_agregar_columna('personal_access_tokens', 'actividad_at', 'timestamp NULL DEFAULT NULL AFTER `last_used_at`');
CALL jc_agregar_columna('personal_access_tokens', 'ip', 'varchar(45) DEFAULT NULL AFTER `actividad_at`');
CALL jc_agregar_columna('personal_access_tokens', 'dispositivo', 'varchar(160) DEFAULT NULL AFTER `ip`');
CALL jc_agregar_indice('users', 'users_rol_id_foreign', 'KEY `users_rol_id_foreign` (`rol_id`)');
CALL jc_agregar_indice('users', 'users_comprador_id_index', 'KEY `users_comprador_id_index` (`comprador_id`)');
CALL jc_agregar_indice('users', 'users_fabricante_id_index', 'KEY `users_fabricante_id_index` (`fabricante_id`)');

-- Llaves foraneas
CALL jc_agregar_fk('users', 'users_rol_id_foreign', 'FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_07_100100_ajustar_usuarios_y_tokens', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_07_100100_ajustar_usuarios_y_tokens');

-- -----------------------------------------------------------------------------
-- 002.3 Bitacora, configuracion, notificaciones, preferencias y consentimientos
-- Migracion: 2026_12_07_100200_crear_bitacora_configuracion_notificaciones
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_07_100200_crear_bitacora_configuracion_notificaciones');

CREATE TABLE IF NOT EXISTS `bitacora` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `user_id` bigint unsigned DEFAULT NULL,
    `usuario` varchar(160) NOT NULL COMMENT 'Nombre del usuario al momento del evento',
    `accion` varchar(500) NOT NULL,
    `modulo` varchar(60) NOT NULL,
    `entidad_tipo` varchar(60) DEFAULT NULL,
    `entidad_id` bigint unsigned DEFAULT NULL,
    `ip` varchar(45) DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `bitacora_user_id_foreign` (`user_id`),
    KEY `bitacora_entidad_tipo_entidad_id_index` (`entidad_tipo`,`entidad_id`),
    KEY `bitacora_fecha_index` (`fecha`),
    KEY `bitacora_modulo_index` (`modulo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `configuracion` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `clave` varchar(60) NOT NULL,
    `valor` varchar(255) NOT NULL,
    `tipo` enum('entero','decimal','booleano','texto') NOT NULL,
    `grupo` varchar(60) NOT NULL,
    `pantalla` varchar(40) NOT NULL DEFAULT 'configuracion' COMMENT 'Pantalla donde se edita el parámetro',
    `etiqueta` varchar(160) NOT NULL,
    `descripcion` varchar(255) DEFAULT NULL,
    `minimo` decimal(12,4) DEFAULT NULL,
    `maximo` decimal(12,4) DEFAULT NULL,
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `configuracion_clave_unique` (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notificaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned NOT NULL,
    `evento` varchar(60) DEFAULT NULL,
    `texto` varchar(500) NOT NULL,
    `enlace` varchar(255) DEFAULT NULL,
    `leida_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `notificaciones_user_id_leida_at_index` (`user_id`,`leida_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `preferencias_notificacion` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned NOT NULL,
    `evento` varchar(60) NOT NULL,
    `app` tinyint(1) NOT NULL DEFAULT '1',
    `correo` tinyint(1) NOT NULL DEFAULT '1',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `preferencias_notificacion_user_id_evento_unique` (`user_id`,`evento`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consentimientos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned NOT NULL,
    `documento` enum('terminos','privacidad') NOT NULL,
    `version` varchar(20) NOT NULL,
    `aceptado_at` timestamp NOT NULL,
    `ip` varchar(45) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `consentimientos_user_id_documento_version_unique` (`user_id`,`documento`,`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Llaves foraneas
CALL jc_agregar_fk('bitacora', 'bitacora_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consentimientos', 'consentimientos_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('notificaciones', 'notificaciones_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('preferencias_notificacion', 'preferencias_notificacion_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_07_100200_crear_bitacora_configuracion_notificaciones', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_07_100200_crear_bitacora_configuracion_notificaciones');

-- -----------------------------------------------------------------------------
-- 002.4 Datos iniciales: roles, modulos, permisos y parametros
-- Migracion: 2026_12_07_100300_datos_iniciales_e0
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_07_100300_datos_iniciales_e0');

-- Roles
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'administrador', 'Administrador', 'interno', 1, 'Acceso total a la plataforma', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'administrador');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'gerencia', 'Gerencia', 'interno', 2, 'Supervisión de la operación', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'gerencia');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'comercial', 'Comercial', 'interno', 3, 'Cotizaciones, catálogo, chat y cuentas', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'comercial');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'finanzas', 'Finanzas', 'interno', 4, 'Anticipos y pagos', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'finanzas');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'compras', 'Compras', 'interno', 5, 'Órdenes y fabricantes', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'compras');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'almacen', 'Almacén', 'interno', 6, 'Recepción y almacén', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'almacen');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'exportaciones', 'Exportaciones', 'interno', 7, 'Embalaje, envío y logística', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'exportaciones');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'comprador', 'Comprador', 'comprador', 8, 'Empresa compradora', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'comprador');
INSERT INTO `roles` (`clave`, `nombre`, `tipo`, `orden`, `descripcion`, `created_at`, `updated_at`)
SELECT 'fabricante', 'Fabricante', 'fabricante', 9, 'Fabricante de Gamarra', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `roles` WHERE `clave` = 'fabricante');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `roles` x
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `clave`, 'Administrador' AS `nombre`, 'interno' AS `tipo`, 1 AS `orden`, 'Acceso total a la plataforma' AS `descripcion`
    UNION ALL SELECT 2, 'gerencia', 'Gerencia', 'interno', 2, 'Supervisión de la operación'
    UNION ALL SELECT 3, 'comercial', 'Comercial', 'interno', 3, 'Cotizaciones, catálogo, chat y cuentas'
    UNION ALL SELECT 4, 'finanzas', 'Finanzas', 'interno', 4, 'Anticipos y pagos'
    UNION ALL SELECT 5, 'compras', 'Compras', 'interno', 5, 'Órdenes y fabricantes'
    UNION ALL SELECT 6, 'almacen', 'Almacén', 'interno', 6, 'Recepción y almacén'
    UNION ALL SELECT 7, 'exportaciones', 'Exportaciones', 'interno', 7, 'Embalaje, envío y logística'
    UNION ALL SELECT 8, 'comprador', 'Comprador', 'comprador', 8, 'Empresa compradora'
    UNION ALL SELECT 9, 'fabricante', 'Fabricante', 'fabricante', 9, 'Fabricante de Gamarra'
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`tipo` = v.`tipo`, x.`orden` = v.`orden`, x.`descripcion` = v.`descripcion`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'equipo', 'Equipo y permisos', '/equipo', 'UsersRound', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'equipo');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'bitacora', 'Bitácora de auditoría', '/bitacora', 'ScrollText', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'bitacora');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'configuracion', 'Configuración', '/configuracion', 'Settings', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'configuracion');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'papelera', 'Papelera', '/papelera', 'Trash2', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'papelera');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'cuenta', 'Mi cuenta y seguridad', '/cuenta', 'UserCog', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'cuenta');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'equipo' AS `clave`, 'Equipo y permisos' AS `nombre`, '/equipo' AS `ruta`, 'UsersRound' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'bitacora', 'Bitácora de auditoría', '/bitacora', 'ScrollText', 1
    UNION ALL SELECT 3, 'configuracion', 'Configuración', '/configuracion', 'Settings', 1
    UNION ALL SELECT 4, 'papelera', 'Papelera', '/papelera', 'Trash2', 1
    UNION ALL SELECT 5, 'cuenta', 'Mi cuenta y seguridad', '/cuenta', 'UserCog', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol: seccion del menu, orden de seccion y orden
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'bitacora' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'equipo' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'configuracion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'papelera' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'bitacora' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'bitacora' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'bitacora' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 3, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cuenta' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'bitacora' AS `modulo`, 'Control' AS `seccion`, 3 AS `orden_seccion`, 10 AS `orden`
    UNION ALL SELECT 2, 'administrador', 'equipo', 'Control', 3, 20
    UNION ALL SELECT 3, 'administrador', 'configuracion', 'Control', 3, 40
    UNION ALL SELECT 4, 'administrador', 'papelera', 'Control', 3, 50
    UNION ALL SELECT 5, 'administrador', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 6, 'gerencia', 'bitacora', 'Control', 3, 10
    UNION ALL SELECT 7, 'gerencia', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 8, 'comercial', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 9, 'finanzas', 'bitacora', 'Control', 3, 10
    UNION ALL SELECT 10, 'finanzas', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 11, 'compras', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 12, 'almacen', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 13, 'exportaciones', 'bitacora', 'Control', 3, 10
    UNION ALL SELECT 14, 'exportaciones', 'cuenta', 'Control', 3, 90
    UNION ALL SELECT 15, 'comprador', 'cuenta', 'Cuenta', 3, 90
    UNION ALL SELECT 16, 'fabricante', 'cuenta', 'Cuenta', 2, 90
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'comision_a', '6', 'decimal', 'Modelo comercial', 'Comisión modalidad A · Intermediación (%)', 'Se congela en cada orden al aceptar la cotización.', 0, 100, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'comision_a');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'margen_b', '12', 'decimal', 'Modelo comercial', 'Margen modalidad B · Trading (%)', 'Se congela en cada orden al aceptar la cotización.', 0, 100, 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'margen_b');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'impuesto_tasa', '18', 'decimal', 'Modelo comercial', 'Tasa de impuesto (%)', 'Los montos se muestran sin impuesto y el impuesto en una línea aparte.', 0, 100, 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'impuesto_tasa');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'filtro_chat', '1', 'booleano', 'Chat protegido', 'Filtrar datos de contacto', 'Retiene mensajes con teléfonos, correos, redes o enlaces y los envía a revisión.', NULL, NULL, 10, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'filtro_chat');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_kg_prenda', '0.28', 'decimal', 'Costeo referencial', 'Peso estimado por prenda (kg)', NULL, 0, 100, 20, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_kg_prenda');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_flete_kg', '4.2', 'decimal', 'Costeo referencial', 'Flete Lima - Venezuela (US$ por kg)', NULL, 0, 1000, 21, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_flete_kg');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_seguro_pct', '0.5', 'decimal', 'Costeo referencial', 'Seguro de carga (%)', NULL, 0, 100, 22, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_seguro_pct');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_unidades_bulto', '60', 'entero', 'Costeo referencial', 'Unidades por bulto', 'Se usa para estimar bultos en el packing list.', 1, 10000, 23, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_unidades_bulto');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'comision_a' AS `clave`, '6' AS `valor`, 'decimal' AS `tipo`, 'Modelo comercial' AS `grupo`, 'Comisión modalidad A · Intermediación (%)' AS `etiqueta`, 'Se congela en cada orden al aceptar la cotización.' AS `descripcion`, 0 AS `minimo`, 100 AS `maximo`, 1 AS `orden`
    UNION ALL SELECT 2, 'margen_b', '12', 'decimal', 'Modelo comercial', 'Margen modalidad B · Trading (%)', 'Se congela en cada orden al aceptar la cotización.', 0, 100, 2
    UNION ALL SELECT 3, 'impuesto_tasa', '18', 'decimal', 'Modelo comercial', 'Tasa de impuesto (%)', 'Los montos se muestran sin impuesto y el impuesto en una línea aparte.', 0, 100, 3
    UNION ALL SELECT 4, 'filtro_chat', '1', 'booleano', 'Chat protegido', 'Filtrar datos de contacto', 'Retiene mensajes con teléfonos, correos, redes o enlaces y los envía a revisión.', NULL, NULL, 10
    UNION ALL SELECT 5, 'costeo_kg_prenda', '0.28', 'decimal', 'Costeo referencial', 'Peso estimado por prenda (kg)', NULL, 0, 100, 20
    UNION ALL SELECT 6, 'costeo_flete_kg', '4.2', 'decimal', 'Costeo referencial', 'Flete Lima - Venezuela (US$ por kg)', NULL, 0, 1000, 21
    UNION ALL SELECT 7, 'costeo_seguro_pct', '0.5', 'decimal', 'Costeo referencial', 'Seguro de carga (%)', NULL, 0, 100, 22
    UNION ALL SELECT 8, 'costeo_unidades_bulto', '60', 'entero', 'Costeo referencial', 'Unidades por bulto', 'Se usa para estimar bultos en el packing list.', 1, 10000, 23
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`grupo` = v.`grupo`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_07_100300_datos_iniciales_e0', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_07_100300_datos_iniciales_e0');

-- =============================================================================
-- CAMBIO 003 - E1: PLANES, COMPRADORES Y FABRICANTES
-- Planes, compradores, fabricantes, invitaciones, documentos, evaluacion, direcciones
-- y solicitudes de plan; planes, tipos de documento, criterios, modulos y permisos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 003.1 Tablas de planes y empresas; llaves de users hacia compradores y fabricantes
-- Migracion: 2026_12_08_100000_crear_planes_y_empresas
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_08_100000_crear_planes_y_empresas');

CREATE TABLE IF NOT EXISTS `planes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `tipo` enum('comprador','fabricante') NOT NULL,
    `nombre` varchar(60) NOT NULL,
    `precio_mensual` decimal(10,2) NOT NULL DEFAULT '0.00',
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
    `moneda` char(3) NOT NULL DEFAULT 'USD',
    `limite_cotizaciones_mes` int unsigned DEFAULT NULL COMMENT 'Nulo = sin límite',
    `limite_productos` int unsigned DEFAULT NULL COMMENT 'Nulo = sin límite',
    `video_max_segundos` int unsigned DEFAULT NULL,
    `nivel_recomendacion` tinyint unsigned DEFAULT NULL COMMENT 'Fabricante: 1 a 3',
    `recomendaciones` varchar(40) DEFAULT NULL COMMENT 'Comprador: Básicas, Ampliadas, Prioritarias',
    `capacidad_mensual` int unsigned DEFAULT NULL COMMENT 'Fabricante: unidades por mes',
    `descripcion` varchar(255) DEFAULT NULL,
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `planes_tipo_nombre_unique` (`tipo`,`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `compradores` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `razon_social` varchar(160) NOT NULL,
    `rif` varchar(30) NOT NULL COMMENT 'RIF u otro identificador fiscal',
    `pais` varchar(60) NOT NULL,
    `ciudad` varchar(80) NOT NULL,
    `contacto` varchar(120) NOT NULL,
    `correo` varchar(160) DEFAULT NULL,
    `telefono` varchar(40) DEFAULT NULL,
    `plan_id` bigint unsigned NOT NULL,
    `codigo_referido` varchar(12) DEFAULT NULL COMMENT 'Código propio para recomendar',
    `plan_base_id` bigint unsigned DEFAULT NULL,
    `premio_hasta` date DEFAULT NULL,
    `estado` enum('Pendiente','Activo','Suspendido') NOT NULL DEFAULT 'Pendiente',
    `fecha_alta` date NOT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `compradores_codigo_referido_unique` (`codigo_referido`),
    KEY `compradores_plan_id_foreign` (`plan_id`),
    KEY `compradores_plan_base_id_foreign` (`plan_base_id`),
    KEY `compradores_rif_index` (`rif`),
    KEY `compradores_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fabricantes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `razon_social` varchar(160) NOT NULL,
    `ruc` varchar(20) DEFAULT NULL,
    `rubro` varchar(120) NOT NULL,
    `punto_produccion` varchar(200) DEFAULT NULL,
    `ciudad` varchar(80) DEFAULT NULL,
    `contacto` varchar(120) DEFAULT NULL,
    `correo` varchar(160) DEFAULT NULL,
    `telefono` varchar(40) DEFAULT NULL,
    `plan_id` bigint unsigned NOT NULL,
    `codigo_referido` varchar(12) DEFAULT NULL COMMENT 'Código propio para recomendar',
    `plan_base_id` bigint unsigned DEFAULT NULL,
    `premio_hasta` date DEFAULT NULL,
    `estado` enum('Invitado','En revisión','Aprobado','Suspendido','Rechazado') NOT NULL DEFAULT 'En revisión',
    `fecha_alta` date NOT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `fabricantes_codigo_referido_unique` (`codigo_referido`),
    KEY `fabricantes_plan_id_foreign` (`plan_id`),
    KEY `fabricantes_plan_base_id_foreign` (`plan_base_id`),
    KEY `fabricantes_ruc_index` (`ruc`),
    KEY `fabricantes_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `invitaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fabricante_id` bigint unsigned NOT NULL,
    `correo` varchar(160) NOT NULL,
    `token_hash` varchar(64) NOT NULL,
    `vence_at` timestamp NOT NULL,
    `usada_at` timestamp NULL DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `invitaciones_token_hash_unique` (`token_hash`),
    KEY `invitaciones_fabricante_id_foreign` (`fabricante_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tipos_documento` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `clave` varchar(40) NOT NULL,
    `aplica_a` enum('comprador','fabricante') NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `obligatorio_registro` tinyint(1) NOT NULL DEFAULT '0',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `tipos_documento_clave_unique` (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `empresa_documentos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `documentable_type` varchar(255) NOT NULL,
    `documentable_id` bigint unsigned NOT NULL,
    `tipo_documento_id` bigint unsigned NOT NULL,
    `ruta` varchar(255) NOT NULL COMMENT 'Ruta en el disco privado',
    `nombre_original` varchar(200) NOT NULL,
    `mime` varchar(100) NOT NULL,
    `tamano` int unsigned NOT NULL COMMENT 'Bytes',
    `estado` enum('Pendiente','Verificado') NOT NULL DEFAULT 'Pendiente',
    `verificado_por` bigint unsigned DEFAULT NULL,
    `verificado_at` timestamp NULL DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `empresa_documentos_documentable_type_documentable_id_index` (`documentable_type`,`documentable_id`),
    KEY `empresa_documentos_tipo_documento_id_foreign` (`tipo_documento_id`),
    KEY `empresa_documentos_verificado_por_foreign` (`verificado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `evaluacion_criterios` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `clave` varchar(40) NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `evaluacion_criterios_clave_unique` (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fabricante_evaluaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fabricante_id` bigint unsigned NOT NULL,
    `criterio_id` bigint unsigned NOT NULL,
    `puntaje` tinyint unsigned NOT NULL COMMENT '1 a 5',
    `evaluado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `fabricante_evaluaciones_fabricante_id_criterio_id_unique` (`fabricante_id`,`criterio_id`),
    KEY `fabricante_evaluaciones_criterio_id_foreign` (`criterio_id`),
    KEY `fabricante_evaluaciones_evaluado_por_foreign` (`evaluado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `direcciones_entrega` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `comprador_id` bigint unsigned NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `direccion` varchar(255) DEFAULT NULL COMMENT 'Dirección y ciudad',
    `principal` tinyint(1) NOT NULL DEFAULT '0',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `direcciones_entrega_comprador_id_foreign` (`comprador_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `solicitudes_plan` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `empresa_type` varchar(255) NOT NULL,
    `empresa_id` bigint unsigned NOT NULL,
    `plan_actual_id` bigint unsigned NOT NULL,
    `plan_id` bigint unsigned NOT NULL,
    `estado` enum('Pendiente','Aplicada','Rechazada') NOT NULL DEFAULT 'Pendiente',
    `referencia_pago` varchar(120) DEFAULT NULL,
    `nota` varchar(255) DEFAULT NULL,
    `solicitado_por` bigint unsigned DEFAULT NULL,
    `resuelto_por` bigint unsigned DEFAULT NULL,
    `resuelto_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `solicitudes_plan_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `solicitudes_plan_plan_actual_id_foreign` (`plan_actual_id`),
    KEY `solicitudes_plan_plan_id_foreign` (`plan_id`),
    KEY `solicitudes_plan_solicitado_por_foreign` (`solicitado_por`),
    KEY `solicitudes_plan_resuelto_por_foreign` (`resuelto_por`),
    KEY `solicitudes_plan_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Llaves foraneas
CALL jc_agregar_fk('compradores', 'compradores_plan_base_id_foreign', 'FOREIGN KEY (`plan_base_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('compradores', 'compradores_plan_id_foreign', 'FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('direcciones_entrega', 'direcciones_entrega_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('empresa_documentos', 'empresa_documentos_tipo_documento_id_foreign', 'FOREIGN KEY (`tipo_documento_id`) REFERENCES `tipos_documento` (`id`)');
CALL jc_agregar_fk('empresa_documentos', 'empresa_documentos_verificado_por_foreign', 'FOREIGN KEY (`verificado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('fabricante_evaluaciones', 'fabricante_evaluaciones_criterio_id_foreign', 'FOREIGN KEY (`criterio_id`) REFERENCES `evaluacion_criterios` (`id`)');
CALL jc_agregar_fk('fabricante_evaluaciones', 'fabricante_evaluaciones_evaluado_por_foreign', 'FOREIGN KEY (`evaluado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('fabricante_evaluaciones', 'fabricante_evaluaciones_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('fabricantes', 'fabricantes_plan_base_id_foreign', 'FOREIGN KEY (`plan_base_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('fabricantes', 'fabricantes_plan_id_foreign', 'FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('invitaciones', 'invitaciones_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('solicitudes_plan', 'solicitudes_plan_plan_actual_id_foreign', 'FOREIGN KEY (`plan_actual_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('solicitudes_plan', 'solicitudes_plan_plan_id_foreign', 'FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('solicitudes_plan', 'solicitudes_plan_resuelto_por_foreign', 'FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_plan', 'solicitudes_plan_solicitado_por_foreign', 'FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('users', 'users_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('users', 'users_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_08_100000_crear_planes_y_empresas', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_08_100000_crear_planes_y_empresas');

-- -----------------------------------------------------------------------------
-- 003.2 Datos iniciales: planes, tipos de documento, criterios, modulos y permisos
-- Migracion: 2026_12_08_100100_datos_iniciales_e1
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_08_100100_datos_iniciales_e1');

-- Planes (si ya existen se conservan precio y limites; solo se actualizan descripcion y orden)
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'comprador', 'Starter', 0, 5, NULL, NULL, NULL, 'Básicas', NULL, 'Hasta 5 cotizaciones al mes', 1, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'comprador' AND `nombre` = 'Starter');
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'comprador', 'Business', 49, 20, NULL, NULL, NULL, 'Ampliadas', NULL, 'Hasta 20 cotizaciones al mes', 2, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'comprador' AND `nombre` = 'Business');
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'comprador', 'Premium', 129, NULL, NULL, NULL, NULL, 'Prioritarias', NULL, 'Cotizaciones ilimitadas y atención prioritaria', 3, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'comprador' AND `nombre` = 'Premium');
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'fabricante', 'Básico', 0, NULL, 10, 60, 1, NULL, 1500, '10 productos · video hasta 1 min', 1, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'fabricante' AND `nombre` = 'Básico');
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'fabricante', 'Pro', 39, NULL, 50, 180, 2, NULL, 5000, '50 productos · video hasta 3 min', 2, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'fabricante' AND `nombre` = 'Pro');
INSERT INTO `planes` (`tipo`, `nombre`, `precio_mensual`, `limite_cotizaciones_mes`, `limite_productos`, `video_max_segundos`, `nivel_recomendacion`, `recomendaciones`, `capacidad_mensual`, `descripcion`, `orden`, `moneda`, `precio_incluye_impuesto`, `created_at`, `updated_at`)
SELECT 'fabricante', 'Premium', 89, NULL, 200, 180, 3, NULL, 12000, '200 productos · video hasta 3 min · máxima recomendación', 3, 'USD', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `planes` WHERE `tipo` = 'fabricante' AND `nombre` = 'Premium');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `planes` x
JOIN (
    SELECT 1 AS `ord`, 'comprador' AS `tipo`, 'Starter' AS `nombre`, 0 AS `precio_mensual`, 5 AS `limite_cotizaciones_mes`, NULL AS `limite_productos`, NULL AS `video_max_segundos`, NULL AS `nivel_recomendacion`, 'Básicas' AS `recomendaciones`, NULL AS `capacidad_mensual`, 'Hasta 5 cotizaciones al mes' AS `descripcion`, 1 AS `orden`
    UNION ALL SELECT 2, 'comprador', 'Business', 49, 20, NULL, NULL, NULL, 'Ampliadas', NULL, 'Hasta 20 cotizaciones al mes', 2
    UNION ALL SELECT 3, 'comprador', 'Premium', 129, NULL, NULL, NULL, NULL, 'Prioritarias', NULL, 'Cotizaciones ilimitadas y atención prioritaria', 3
    UNION ALL SELECT 4, 'fabricante', 'Básico', 0, NULL, 10, 60, 1, NULL, 1500, '10 productos · video hasta 1 min', 1
    UNION ALL SELECT 5, 'fabricante', 'Pro', 39, NULL, 50, 180, 2, NULL, 5000, '50 productos · video hasta 3 min', 2
    UNION ALL SELECT 6, 'fabricante', 'Premium', 89, NULL, 200, 180, 3, NULL, 12000, '200 productos · video hasta 3 min · máxima recomendación', 3
) AS v ON x.`tipo` = v.`tipo` AND x.`nombre` = v.`nombre`
SET x.`descripcion` = v.`descripcion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Tipos de documento
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'ficha_ruc', 'fabricante', 'Ficha RUC vigente (SUNAT)', 1, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'ficha_ruc');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'documento_representante', 'fabricante', 'Documento del representante', 1, 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'documento_representante');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'fotos_taller', 'fabricante', 'Fotos del taller y maquinaria', 0, 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'fotos_taller');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'muestras_producto', 'fabricante', 'Muestras de producto', 0, 4, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'muestras_producto');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'referencias_fabricante', 'fabricante', 'Referencias comerciales', 0, 5, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'referencias_fabricante');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'declaracion_cumplimiento', 'fabricante', 'Declaración de cumplimiento', 0, 6, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'declaracion_cumplimiento');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'registro_mercantil', 'comprador', 'Registro mercantil / RIF', 1, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'registro_mercantil');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'cedula_representante', 'comprador', 'Cédula del representante', 1, 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'cedula_representante');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'referencias_comprador', 'comprador', 'Referencias comerciales', 0, 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'referencias_comprador');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `tipos_documento` x
JOIN (
    SELECT 1 AS `ord`, 'ficha_ruc' AS `clave`, 'fabricante' AS `aplica_a`, 'Ficha RUC vigente (SUNAT)' AS `nombre`, 1 AS `obligatorio_registro`, 1 AS `orden`
    UNION ALL SELECT 2, 'documento_representante', 'fabricante', 'Documento del representante', 1, 2
    UNION ALL SELECT 3, 'fotos_taller', 'fabricante', 'Fotos del taller y maquinaria', 0, 3
    UNION ALL SELECT 4, 'muestras_producto', 'fabricante', 'Muestras de producto', 0, 4
    UNION ALL SELECT 5, 'referencias_fabricante', 'fabricante', 'Referencias comerciales', 0, 5
    UNION ALL SELECT 6, 'declaracion_cumplimiento', 'fabricante', 'Declaración de cumplimiento', 0, 6
    UNION ALL SELECT 7, 'registro_mercantil', 'comprador', 'Registro mercantil / RIF', 1, 1
    UNION ALL SELECT 8, 'cedula_representante', 'comprador', 'Cédula del representante', 1, 2
    UNION ALL SELECT 9, 'referencias_comprador', 'comprador', 'Referencias comerciales', 0, 3
) AS v ON x.`clave` = v.`clave`
SET x.`aplica_a` = v.`aplica_a`, x.`nombre` = v.`nombre`, x.`obligatorio_registro` = v.`obligatorio_registro`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Criterios de evaluacion
INSERT INTO `evaluacion_criterios` (`clave`, `nombre`, `orden`, `created_at`, `updated_at`)
SELECT 'capacidad', 'Capacidad productiva', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `evaluacion_criterios` WHERE `clave` = 'capacidad');
INSERT INTO `evaluacion_criterios` (`clave`, `nombre`, `orden`, `created_at`, `updated_at`)
SELECT 'calidad', 'Calidad de acabados', 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `evaluacion_criterios` WHERE `clave` = 'calidad');
INSERT INTO `evaluacion_criterios` (`clave`, `nombre`, `orden`, `created_at`, `updated_at`)
SELECT 'cumplimiento', 'Cumplimiento legal y laboral', 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `evaluacion_criterios` WHERE `clave` = 'cumplimiento');
INSERT INTO `evaluacion_criterios` (`clave`, `nombre`, `orden`, `created_at`, `updated_at`)
SELECT 'referencias', 'Referencias del mercado', 4, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `evaluacion_criterios` WHERE `clave` = 'referencias');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `evaluacion_criterios` x
JOIN (
    SELECT 1 AS `ord`, 'capacidad' AS `clave`, 'Capacidad productiva' AS `nombre`, 1 AS `orden`
    UNION ALL SELECT 2, 'calidad', 'Calidad de acabados', 2
    UNION ALL SELECT 3, 'cumplimiento', 'Cumplimiento legal y laboral', 3
    UNION ALL SELECT 4, 'referencias', 'Referencias del mercado', 4
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'fabricantes', 'Fabricantes', '/fabricantes', 'Factory', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'fabricantes');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'evaluacion', 'Evaluación de fabricantes', '/evaluacion-fabricantes', 'ClipboardCheck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'evaluacion');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'compradores', 'Compradores', '/compradores', 'Users', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'compradores');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'membresias', 'Membresías', '/membresias', 'Crown', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'membresias');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'membresia', 'Mi membresía', '/mi-membresia', 'Crown', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'membresia');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'perfil_fabricante', 'Perfil del fabricante', '/perfil-fabricante', 'Factory', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'perfil_fabricante');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'verificacion', 'Mi verificación', '/mi-verificacion', 'BadgeCheck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'verificacion');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'fabricantes' AS `clave`, 'Fabricantes' AS `nombre`, '/fabricantes' AS `ruta`, 'Factory' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'evaluacion', 'Evaluación de fabricantes', '/evaluacion-fabricantes', 'ClipboardCheck', 1
    UNION ALL SELECT 3, 'compradores', 'Compradores', '/compradores', 'Users', 1
    UNION ALL SELECT 4, 'membresias', 'Membresías', '/membresias', 'Crown', 1
    UNION ALL SELECT 5, 'membresia', 'Mi membresía', '/mi-membresia', 'Crown', 1
    UNION ALL SELECT 6, 'perfil_fabricante', 'Perfil del fabricante', '/perfil-fabricante', 'Factory', 1
    UNION ALL SELECT 7, 'verificacion', 'Mi verificación', '/mi-verificacion', 'BadgeCheck', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'fabricantes' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 15, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'evaluacion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'compradores' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'membresias' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'fabricantes' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 15, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'evaluacion' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'compradores' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'membresias' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'fabricantes' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 15, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'evaluacion' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'compradores' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'fabricantes' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 15, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'evaluacion' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'compradores' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'membresias' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 3, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'membresia' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'membresia' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'perfil_fabricante' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'verificacion' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'fabricantes' AS `modulo`, 'Plataforma' AS `seccion`, 2 AS `orden_seccion`, 10 AS `orden`
    UNION ALL SELECT 2, 'administrador', 'evaluacion', 'Plataforma', 2, 15
    UNION ALL SELECT 3, 'administrador', 'compradores', 'Plataforma', 2, 20
    UNION ALL SELECT 4, 'administrador', 'membresias', 'Plataforma', 2, 30
    UNION ALL SELECT 5, 'gerencia', 'fabricantes', 'Plataforma', 2, 10
    UNION ALL SELECT 6, 'gerencia', 'evaluacion', 'Plataforma', 2, 15
    UNION ALL SELECT 7, 'gerencia', 'compradores', 'Plataforma', 2, 20
    UNION ALL SELECT 8, 'gerencia', 'membresias', 'Plataforma', 2, 30
    UNION ALL SELECT 9, 'comercial', 'fabricantes', 'Plataforma', 2, 10
    UNION ALL SELECT 10, 'comercial', 'evaluacion', 'Plataforma', 2, 15
    UNION ALL SELECT 11, 'comercial', 'compradores', 'Plataforma', 2, 20
    UNION ALL SELECT 12, 'compras', 'fabricantes', 'Plataforma', 2, 10
    UNION ALL SELECT 13, 'compras', 'evaluacion', 'Plataforma', 2, 15
    UNION ALL SELECT 14, 'compras', 'compradores', 'Plataforma', 2, 20
    UNION ALL SELECT 15, 'finanzas', 'membresias', 'Plataforma', 2, 30
    UNION ALL SELECT 16, 'comprador', 'membresia', 'Cuenta', 3, 20
    UNION ALL SELECT 17, 'fabricante', 'membresia', 'Cuenta', 2, 20
    UNION ALL SELECT 18, 'fabricante', 'perfil_fabricante', 'Cuenta', 2, 30
    UNION ALL SELECT 19, 'fabricante', 'verificacion', 'Cuenta', 2, 40
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_08_100100_datos_iniciales_e1', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_08_100100_datos_iniciales_e1');

-- =============================================================================
-- CAMBIO 004 - E2: CATALOGO DE PRODUCTOS
-- Categorias, productos, imagenes, variantes, favoritos y vistas; parametros de
-- recomendacion y de escalas de precio, modulos y permisos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 004.1 Tablas del catalogo; columna pantalla en configuracion
-- Migracion: 2026_12_09_100000_crear_catalogo
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_09_100000_crear_catalogo');

CREATE TABLE IF NOT EXISTS `categorias` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `nombre` varchar(60) NOT NULL,
    `activa` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `categorias_nombre_unique` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `productos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fabricante_id` bigint unsigned NOT NULL,
    `categoria_id` bigint unsigned NOT NULL,
    `nombre` varchar(160) NOT NULL,
    `precio_unitario` decimal(10,2) NOT NULL,
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
    `moneda` char(3) NOT NULL DEFAULT 'USD',
    `pedido_minimo` int unsigned NOT NULL,
    `tallas` varchar(60) DEFAULT NULL COMMENT 'Rango de tallas a mostrar, p. ej. S–XL',
    `video_ruta` varchar(255) DEFAULT NULL COMMENT 'Disco privado',
    `video_mime` varchar(60) DEFAULT NULL,
    `video_duracion_segundos` int unsigned DEFAULT NULL,
    `composicion` varchar(160) DEFAULT NULL,
    `gramaje` varchar(60) DEFAULT NULL,
    `tejido` varchar(80) DEFAULT NULL,
    `cuidado` varchar(160) DEFAULT NULL,
    `capacidad_mensual` int unsigned DEFAULT NULL COMMENT 'Unidades por mes declaradas por el fabricante',
    `dias_produccion` smallint unsigned DEFAULT NULL,
    `estado` enum('En revisión','Publicado','Rechazado','Pausado') NOT NULL DEFAULT 'En revisión',
    `motivo_rechazo` varchar(255) DEFAULT NULL,
    `publicado_at` timestamp NULL DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `productos_fabricante_id_foreign` (`fabricante_id`),
    KEY `productos_categoria_id_foreign` (`categoria_id`),
    KEY `productos_estado_categoria_id_index` (`estado`,`categoria_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `producto_imagenes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `producto_id` bigint unsigned NOT NULL,
    `ruta` varchar(255) NOT NULL COMMENT 'Disco privado',
    `mime` varchar(60) NOT NULL,
    `orden` tinyint unsigned NOT NULL DEFAULT '0' COMMENT '0 = principal',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `producto_imagenes_producto_id_foreign` (`producto_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `producto_variantes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `producto_id` bigint unsigned NOT NULL,
    `color` varchar(40) NOT NULL,
    `talla` varchar(20) NOT NULL,
    `stock` int unsigned NOT NULL DEFAULT '0' COMMENT 'Stock declarado por el fabricante',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `producto_variantes_producto_id_color_talla_index` (`producto_id`,`color`,`talla`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `favoritos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `comprador_id` bigint unsigned NOT NULL,
    `producto_id` bigint unsigned NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `favoritos_comprador_id_producto_id_unique` (`comprador_id`,`producto_id`),
    KEY `favoritos_producto_id_foreign` (`producto_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `producto_vistas` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `producto_id` bigint unsigned NOT NULL,
    `comprador_id` bigint unsigned DEFAULT NULL,
    `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `producto_vistas_comprador_id_foreign` (`comprador_id`),
    KEY `producto_vistas_producto_id_fecha_index` (`producto_id`,`fecha`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('configuracion', 'pantalla', 'varchar(40) NOT NULL DEFAULT ''configuracion'' COMMENT ''Pantalla donde se edita el parámetro'' AFTER `grupo`');

-- Llaves foraneas
CALL jc_agregar_fk('favoritos', 'favoritos_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('favoritos', 'favoritos_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('producto_imagenes', 'producto_imagenes_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('producto_variantes', 'producto_variantes_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('producto_vistas', 'producto_vistas_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('producto_vistas', 'producto_vistas_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('productos', 'productos_categoria_id_foreign', 'FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`)');
CALL jc_agregar_fk('productos', 'productos_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_09_100000_crear_catalogo', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_09_100000_crear_catalogo');

-- -----------------------------------------------------------------------------
-- 004.2 Datos iniciales: categorias, parametros, modulos y permisos
-- Migracion: 2026_12_09_100100_datos_iniciales_e2
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_09_100100_datos_iniciales_e2');

-- Categorias
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Polos', 1, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Polos');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Blusas', 1, 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Blusas');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Vestidos', 1, 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Vestidos');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Infantil', 1, 4, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Infantil');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Sweaters', 1, 5, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Sweaters');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Jeans', 1, 6, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Jeans');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Playa', 1, 7, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Playa');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Uniformes', 1, 8, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Uniformes');
INSERT INTO `categorias` (`nombre`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Accesorios', 1, 9, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `categorias` WHERE `nombre` = 'Accesorios');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `categorias` x
JOIN (
    SELECT 1 AS `ord`, 'Polos' AS `nombre`, 1 AS `activa`, 1 AS `orden`
    UNION ALL SELECT 2, 'Blusas', 1, 2
    UNION ALL SELECT 3, 'Vestidos', 1, 3
    UNION ALL SELECT 4, 'Infantil', 1, 4
    UNION ALL SELECT 5, 'Sweaters', 1, 5
    UNION ALL SELECT 6, 'Jeans', 1, 6
    UNION ALL SELECT 7, 'Playa', 1, 7
    UNION ALL SELECT 8, 'Uniformes', 1, 8
    UNION ALL SELECT 9, 'Accesorios', 1, 9
) AS v ON x.`nombre` = v.`nombre`
SET x.`activa` = v.`activa`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'peso_categoria', '40', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Afinidad con compras previas del comprador', NULL, 0, 100, 30, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'peso_categoria');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'peso_plan', '30', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Nivel de recomendación del plan del fabricante', NULL, 0, 100, 31, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'peso_plan');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'peso_calificacion', '20', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Calificación del fabricante', NULL, 0, 100, 32, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'peso_calificacion');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'peso_reciente', '10', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Novedad (productos aún no cotizados)', NULL, 0, 100, 33, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'peso_reciente');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'escala2_desde', '3', 'entero', 'Precios por volumen', 'configuracion', 'Segunda escala desde (veces el pedido mínimo)', 'Escalas referenciales de la ficha; el fabricante confirma en su cotización.', 2, 100, 40, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'escala2_desde');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'escala2_descuento', '4', 'decimal', 'Precios por volumen', 'configuracion', 'Descuento de la segunda escala (%)', NULL, 0, 90, 41, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'escala2_descuento');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'escala3_desde', '8', 'entero', 'Precios por volumen', 'configuracion', 'Tercera escala desde (veces el pedido mínimo)', NULL, 3, 1000, 42, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'escala3_desde');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'escala3_descuento', '8', 'decimal', 'Precios por volumen', 'configuracion', 'Descuento de la tercera escala (%)', NULL, 0, 90, 43, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'escala3_descuento');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'peso_categoria' AS `clave`, '40' AS `valor`, 'entero' AS `tipo`, 'Pesos del algoritmo' AS `grupo`, 'recomendaciones' AS `pantalla`, 'Afinidad con compras previas del comprador' AS `etiqueta`, NULL AS `descripcion`, 0 AS `minimo`, 100 AS `maximo`, 30 AS `orden`
    UNION ALL SELECT 2, 'peso_plan', '30', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Nivel de recomendación del plan del fabricante', NULL, 0, 100, 31
    UNION ALL SELECT 3, 'peso_calificacion', '20', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Calificación del fabricante', NULL, 0, 100, 32
    UNION ALL SELECT 4, 'peso_reciente', '10', 'entero', 'Pesos del algoritmo', 'recomendaciones', 'Novedad (productos aún no cotizados)', NULL, 0, 100, 33
    UNION ALL SELECT 5, 'escala2_desde', '3', 'entero', 'Precios por volumen', 'configuracion', 'Segunda escala desde (veces el pedido mínimo)', 'Escalas referenciales de la ficha; el fabricante confirma en su cotización.', 2, 100, 40
    UNION ALL SELECT 6, 'escala2_descuento', '4', 'decimal', 'Precios por volumen', 'configuracion', 'Descuento de la segunda escala (%)', NULL, 0, 90, 41
    UNION ALL SELECT 7, 'escala3_desde', '8', 'entero', 'Precios por volumen', 'configuracion', 'Tercera escala desde (veces el pedido mínimo)', NULL, 3, 1000, 42
    UNION ALL SELECT 8, 'escala3_descuento', '8', 'decimal', 'Precios por volumen', 'configuracion', 'Descuento de la tercera escala (%)', NULL, 0, 90, 43
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`grupo` = v.`grupo`, x.`pantalla` = v.`pantalla`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'catalogo_moderacion', 'Catálogo y videos', '/catalogo-videos', 'Boxes', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'catalogo_moderacion');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'recomendaciones', 'Recomendaciones', '/recomendaciones', 'Star', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'recomendaciones');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_productos', 'Mis productos', '/mis-productos', 'Package', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_productos');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'catalogo', 'Catálogo', '/catalogo', 'Package', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'catalogo');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'recomendados', 'Recomendados para mí', '/recomendados', 'Star', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'recomendados');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'favoritos', 'Mis favoritos', '/favoritos', 'Heart', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'favoritos');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'fabricantes_verificados', 'Fabricantes verificados', '/fabricantes-verificados', 'Factory', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'fabricantes_verificados');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'catalogo_moderacion' AS `clave`, 'Catálogo y videos' AS `nombre`, '/catalogo-videos' AS `ruta`, 'Boxes' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'recomendaciones', 'Recomendaciones', '/recomendaciones', 'Star', 1
    UNION ALL SELECT 3, 'mis_productos', 'Mis productos', '/mis-productos', 'Package', 1
    UNION ALL SELECT 4, 'catalogo', 'Catálogo', '/catalogo', 'Package', 1
    UNION ALL SELECT 5, 'recomendados', 'Recomendados para mí', '/recomendados', 'Star', 1
    UNION ALL SELECT 6, 'favoritos', 'Mis favoritos', '/favoritos', 'Heart', 1
    UNION ALL SELECT 7, 'fabricantes_verificados', 'Fabricantes verificados', '/fabricantes-verificados', 'Factory', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'catalogo_moderacion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomendaciones' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'catalogo_moderacion' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomendaciones' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'catalogo_moderacion' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomendaciones' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_productos' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi cuenta', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'catalogo' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi cuenta', 1, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomendados' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi cuenta', 1, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'favoritos' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi cuenta', 1, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'fabricantes_verificados' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'catalogo_moderacion' AS `modulo`, 'Plataforma' AS `seccion`, 2 AS `orden_seccion`, 40 AS `orden`
    UNION ALL SELECT 2, 'administrador', 'recomendaciones', 'Plataforma', 2, 50
    UNION ALL SELECT 3, 'gerencia', 'catalogo_moderacion', 'Plataforma', 2, 40
    UNION ALL SELECT 4, 'gerencia', 'recomendaciones', 'Plataforma', 2, 50
    UNION ALL SELECT 5, 'comercial', 'catalogo_moderacion', 'Plataforma', 2, 40
    UNION ALL SELECT 6, 'comercial', 'recomendaciones', 'Plataforma', 2, 50
    UNION ALL SELECT 7, 'fabricante', 'mis_productos', 'Mi taller', 1, 20
    UNION ALL SELECT 8, 'comprador', 'catalogo', 'Mi cuenta', 1, 20
    UNION ALL SELECT 9, 'comprador', 'recomendados', 'Mi cuenta', 1, 30
    UNION ALL SELECT 10, 'comprador', 'favoritos', 'Mi cuenta', 1, 40
    UNION ALL SELECT 11, 'comprador', 'fabricantes_verificados', 'Mi cuenta', 1, 50
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_09_100100_datos_iniciales_e2', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_09_100100_datos_iniciales_e2');

-- =============================================================================
-- CAMBIO 005 - E3: MOTOR COMERCIAL Y CHAT PROTEGIDO
-- Secuencias de codigos, cotizaciones, variantes, escalas, contraofertas, muestras,
-- ordenes y chat; modulos y permisos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 005.1 Tablas del motor comercial y del chat
-- Migracion: 2026_12_10_100000_crear_motor_comercial
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_10_100000_crear_motor_comercial');

CREATE TABLE IF NOT EXISTS `secuencias` (
    `clave` varchar(40) NOT NULL COMMENT 'Prefijo del código, p. ej. CT, MU, OC-2612',
    `ultimo` int unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `comprador_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `producto_id` bigint unsigned NOT NULL,
    `cantidad` int unsigned NOT NULL,
    `indicaciones` text,
    `solicita_muestra` tinyint(1) NOT NULL DEFAULT '0',
    `incoterm` enum('Puesto en almacén JCB Lima','FOB Callao','CIF La Guaira') DEFAULT NULL,
    `fecha_requerida` date DEFAULT NULL,
    `especificaciones` text,
    `orden_origen_id` bigint unsigned DEFAULT NULL,
    `estado` enum('Solicitada','Respondida','Aceptada','Rechazada','Vencida') NOT NULL DEFAULT 'Solicitada',
    `precio_unitario` decimal(10,2) DEFAULT NULL,
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
    `plazo_dias` smallint unsigned DEFAULT NULL,
    `validez_dias` smallint unsigned DEFAULT NULL,
    `vence_el` date DEFAULT NULL,
    `condicion_pago` varchar(60) DEFAULT NULL,
    `respondida_at` timestamp NULL DEFAULT NULL,
    `resuelta_at` timestamp NULL DEFAULT NULL COMMENT 'Aceptada, rechazada o vencida',
    `solicitada_por` bigint unsigned DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `cotizaciones_codigo_unique` (`codigo`),
    KEY `cotizaciones_producto_id_foreign` (`producto_id`),
    KEY `cotizaciones_solicitada_por_foreign` (`solicitada_por`),
    KEY `cotizaciones_comprador_id_created_at_index` (`comprador_id`,`created_at`),
    KEY `cotizaciones_fabricante_id_estado_index` (`fabricante_id`,`estado`),
    KEY `cotizaciones_orden_origen_id_foreign` (`orden_origen_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizacion_variantes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `cotizacion_id` bigint unsigned NOT NULL,
    `color` varchar(40) NOT NULL,
    `talla` varchar(20) NOT NULL,
    `cantidad` int unsigned NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `cotizacion_variantes_cotizacion_id_foreign` (`cotizacion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizacion_escalas` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `cotizacion_id` bigint unsigned NOT NULL,
    `desde_cantidad` int unsigned NOT NULL,
    `precio` decimal(10,2) NOT NULL,
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Regla 7: el precio incluye impuesto',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `cotizacion_escalas_cotizacion_id_foreign` (`cotizacion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contraofertas` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `cotizacion_id` bigint unsigned NOT NULL,
    `precio` decimal(10,2) NOT NULL,
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Regla 7: el precio incluye impuesto',
    `comentario` varchar(255) DEFAULT NULL,
    `estado` enum('Pendiente','Aceptada','Rechazada') NOT NULL DEFAULT 'Pendiente',
    `resuelta_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `contraofertas_cotizacion_id_unique` (`cotizacion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `muestras` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `cotizacion_id` bigint unsigned NOT NULL,
    `estado` enum('Solicitada','Enviada','Recibida','Aprobada','Rechazada') NOT NULL DEFAULT 'Solicitada',
    `guia` varchar(120) DEFAULT NULL COMMENT 'Courier y guía de seguimiento',
    `enviada_at` timestamp NULL DEFAULT NULL,
    `recibida_at` timestamp NULL DEFAULT NULL,
    `resuelta_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `muestras_codigo_unique` (`codigo`),
    UNIQUE KEY `muestras_cotizacion_id_unique` (`cotizacion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ordenes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `cotizacion_id` bigint unsigned NOT NULL,
    `comprador_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `producto_id` bigint unsigned NOT NULL,
    `cantidad` int unsigned NOT NULL,
    `precio_unitario` decimal(10,2) NOT NULL COMMENT 'Precio del fabricante, sin impuesto',
    `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
    `modalidad` enum('A','B') NOT NULL COMMENT 'A = Intermediación, B = Trading. Bloqueada.',
    `porcentaje_jcb` decimal(5,2) NOT NULL COMMENT 'Comisión (A) o margen (B) congelado al aceptar',
    `valor_mercaderia` decimal(12,2) NOT NULL COMMENT 'Cantidad x precio del fabricante',
    `monto_jcb` decimal(12,2) NOT NULL COMMENT 'Comisión o margen de JCB',
    `total_comprador` decimal(12,2) NOT NULL COMMENT 'Lo que paga el comprador, sin impuesto (P-02)',
    `condicion_pago` varchar(60) DEFAULT NULL,
    `incoterm` varchar(40) DEFAULT NULL,
    `plazo_dias` smallint unsigned DEFAULT NULL,
    `horas_incidencia` smallint unsigned DEFAULT NULL COMMENT 'Plazo para reportar incidencias, congelado al crear la orden',
    `hito_actual` tinyint unsigned NOT NULL DEFAULT '0' COMMENT '0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT',
    `cancelada_at` timestamp NULL DEFAULT NULL COMMENT 'P-58: orden cancelada (no avanza más)',
    `saldo_pagado_at` timestamp NULL DEFAULT NULL,
    `saldo_referencia` varchar(120) DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `ordenes_codigo_unique` (`codigo`),
    UNIQUE KEY `ordenes_cotizacion_id_unique` (`cotizacion_id`),
    KEY `ordenes_comprador_id_foreign` (`comprador_id`),
    KEY `ordenes_fabricante_id_foreign` (`fabricante_id`),
    KEY `ordenes_producto_id_foreign` (`producto_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_hilos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `comprador_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `referencia_tipo` enum('consulta','cotizacion','orden') NOT NULL DEFAULT 'consulta',
    `referencia_id` bigint unsigned DEFAULT NULL,
    `referencia` varchar(30) NOT NULL COMMENT 'Texto visible: Consulta, CT-0001, OC-2612-001',
    `ultimo_mensaje_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `chat_hilos_unico` (`comprador_id`,`fabricante_id`,`referencia_tipo`,`referencia_id`),
    KEY `chat_hilos_fabricante_id_foreign` (`fabricante_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_mensajes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `hilo_id` bigint unsigned NOT NULL,
    `emisor` enum('comprador','fabricante') NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `texto` text NOT NULL COMMENT 'Texto original escrito',
    `texto_publicado` text COMMENT 'Texto que ve la contraparte (con datos ocultos si se aprobó)',
    `estado` enum('Publicado','Pendiente','Aprobado','Bloqueado') NOT NULL DEFAULT 'Publicado',
    `motivo` varchar(80) DEFAULT NULL COMMENT 'Motivo de la retención',
    `revisado_por` bigint unsigned DEFAULT NULL,
    `revisado_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `chat_mensajes_user_id_foreign` (`user_id`),
    KEY `chat_mensajes_revisado_por_foreign` (`revisado_por`),
    KEY `chat_mensajes_hilo_id_id_index` (`hilo_id`,`id`),
    KEY `chat_mensajes_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_apelaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `mensaje_id` bigint unsigned NOT NULL,
    `motivo` varchar(500) NOT NULL,
    `estado` enum('Pendiente','Aceptada','Rechazada') NOT NULL DEFAULT 'Pendiente',
    `resuelta_por` bigint unsigned DEFAULT NULL,
    `resuelta_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `chat_apelaciones_mensaje_id_unique` (`mensaje_id`),
    KEY `chat_apelaciones_resuelta_por_foreign` (`resuelta_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Llaves foraneas
CALL jc_agregar_fk('chat_apelaciones', 'chat_apelaciones_mensaje_id_foreign', 'FOREIGN KEY (`mensaje_id`) REFERENCES `chat_mensajes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('chat_apelaciones', 'chat_apelaciones_resuelta_por_foreign', 'FOREIGN KEY (`resuelta_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('chat_hilos', 'chat_hilos_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('chat_hilos', 'chat_hilos_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('chat_mensajes', 'chat_mensajes_hilo_id_foreign', 'FOREIGN KEY (`hilo_id`) REFERENCES `chat_hilos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('chat_mensajes', 'chat_mensajes_revisado_por_foreign', 'FOREIGN KEY (`revisado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('chat_mensajes', 'chat_mensajes_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('contraofertas', 'contraofertas_cotizacion_id_foreign', 'FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('cotizacion_escalas', 'cotizacion_escalas_cotizacion_id_foreign', 'FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('cotizacion_variantes', 'cotizacion_variantes_cotizacion_id_foreign', 'FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_solicitada_por_foreign', 'FOREIGN KEY (`solicitada_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('muestras', 'muestras_cotizacion_id_foreign', 'FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('ordenes', 'ordenes_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('ordenes', 'ordenes_cotizacion_id_foreign', 'FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`)');
CALL jc_agregar_fk('ordenes', 'ordenes_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('ordenes', 'ordenes_producto_id_foreign', 'FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_10_100000_crear_motor_comercial', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_10_100000_crear_motor_comercial');

-- -----------------------------------------------------------------------------
-- 005.2 Datos iniciales: modulos y permisos
-- Migracion: 2026_12_10_100100_datos_iniciales_e3
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_10_100100_datos_iniciales_e3');

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'cotizaciones', 'Cotizaciones', '/cotizaciones', 'FileText', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'cotizaciones');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_cotizaciones', 'Mis cotizaciones', '/mis-cotizaciones', 'FileText', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_cotizaciones');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'solicitudes', 'Solicitudes de cotización', '/solicitudes', 'FileText', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'solicitudes');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'muestras', 'Muestras', '/muestras', 'PackageCheck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'muestras');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'chat', 'Chat protegido', '/chat', 'MessageSquare', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'chat');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'chat_revision', 'Chat · revisión', '/chat-revision', 'MessageSquareWarning', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'chat_revision');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'cotizaciones' AS `clave`, 'Cotizaciones' AS `nombre`, '/cotizaciones' AS `ruta`, 'FileText' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'mis_cotizaciones', 'Mis cotizaciones', '/mis-cotizaciones', 'FileText', 1
    UNION ALL SELECT 3, 'solicitudes', 'Solicitudes de cotización', '/solicitudes', 'FileText', 1
    UNION ALL SELECT 4, 'muestras', 'Muestras', '/muestras', 'PackageCheck', 1
    UNION ALL SELECT 5, 'chat', 'Chat protegido', '/chat', 'MessageSquare', 1
    UNION ALL SELECT 6, 'chat_revision', 'Chat · revisión', '/chat-revision', 'MessageSquareWarning', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'cotizaciones' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'muestras' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'muestras' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'muestras' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'chat_revision' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 90, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'chat_revision' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 10, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_cotizaciones' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 20, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'muestras' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 50, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'chat' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 30, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'solicitudes' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'muestras' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 60, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'chat' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'cotizaciones' AS `modulo`, 'Operación' AS `seccion`, 1 AS `orden_seccion`, 20 AS `orden`
    UNION ALL SELECT 2, 'gerencia', 'cotizaciones', 'Operación', 1, 20
    UNION ALL SELECT 3, 'comercial', 'cotizaciones', 'Operación', 1, 20
    UNION ALL SELECT 4, 'finanzas', 'cotizaciones', 'Operación', 1, 20
    UNION ALL SELECT 5, 'compras', 'cotizaciones', 'Operación', 1, 20
    UNION ALL SELECT 6, 'exportaciones', 'cotizaciones', 'Operación', 1, 20
    UNION ALL SELECT 7, 'administrador', 'muestras', 'Operación', 1, 30
    UNION ALL SELECT 8, 'gerencia', 'muestras', 'Operación', 1, 30
    UNION ALL SELECT 9, 'comercial', 'muestras', 'Operación', 1, 30
    UNION ALL SELECT 10, 'administrador', 'chat_revision', 'Operación', 1, 90
    UNION ALL SELECT 11, 'comercial', 'chat_revision', 'Operación', 1, 90
    UNION ALL SELECT 12, 'comprador', 'mis_cotizaciones', 'Mis compras', 2, 10
    UNION ALL SELECT 13, 'comprador', 'muestras', 'Mis compras', 2, 20
    UNION ALL SELECT 14, 'comprador', 'chat', 'Mis compras', 2, 50
    UNION ALL SELECT 15, 'fabricante', 'solicitudes', 'Mi taller', 1, 30
    UNION ALL SELECT 16, 'fabricante', 'muestras', 'Mi taller', 1, 40
    UNION ALL SELECT 17, 'fabricante', 'chat', 'Mi taller', 1, 60
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_10_100100_datos_iniciales_e3', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_10_100100_datos_iniciales_e3');

-- =============================================================================
-- CAMBIO 006 - E4: SEGUIMIENTO DE ORDENES
-- Anticipos, hitos, evidencias, terminos, incidencias, recepciones y calificaciones;
-- modulos, permisos y parametros de costeo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 006.1 Tablas de seguimiento; saldo en ordenes; hitos de ordenes anteriores
-- Migracion: 2026_12_11_100000_crear_ordenes_seguimiento
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_11_100000_crear_ordenes_seguimiento');

CREATE TABLE IF NOT EXISTS `anticipos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `comprador_id` bigint unsigned NOT NULL,
    `orden_id` bigint unsigned DEFAULT NULL,
    `orden_sugerida_id` bigint unsigned DEFAULT NULL,
    `monto` decimal(12,2) NOT NULL,
    `monto_reembolsado` decimal(14,2) DEFAULT NULL COMMENT 'P-58: puede ser menor al anticipo',
    `moneda` char(3) NOT NULL DEFAULT 'USD',
    `referencia` varchar(120) NOT NULL,
    `fecha_pago` date NOT NULL,
    `comprobante_ruta` varchar(255) DEFAULT NULL COMMENT 'Disco privado',
    `comprobante_mime` varchar(100) DEFAULT NULL,
    `comprobante_nombre` varchar(200) DEFAULT NULL,
    `estado` enum('Pendiente','En verificación','Confirmado','Comprometido','Aplicado','Reembolsado','Cerrado') NOT NULL DEFAULT 'Pendiente',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `anticipos_codigo_unique` (`codigo`),
    UNIQUE KEY `anticipos_orden_id_unique` (`orden_id`),
    KEY `anticipos_comprador_id_foreign` (`comprador_id`),
    KEY `anticipos_orden_sugerida_id_foreign` (`orden_sugerida_id`),
    KEY `anticipos_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orden_hitos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `numero` tinyint unsigned NOT NULL COMMENT '1 a 6',
    `fecha_plan` date NOT NULL,
    `fecha_real` timestamp NULL DEFAULT NULL,
    `registrado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `orden_hitos_orden_id_numero_unique` (`orden_id`,`numero`),
    KEY `orden_hitos_registrado_por_foreign` (`registrado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orden_evidencias` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `hito` tinyint unsigned NOT NULL COMMENT 'Hito al que corresponde la evidencia',
    `tipo` enum('foto','video','documento') NOT NULL,
    `ruta` varchar(255) NOT NULL COMMENT 'Disco privado',
    `mime` varchar(100) NOT NULL,
    `nombre_original` varchar(200) NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `orden_evidencias_orden_id_foreign` (`orden_id`),
    KEY `orden_evidencias_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orden_terminos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `parte` enum('comprador','fabricante') NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `aceptado_at` timestamp NOT NULL,
    `ip` varchar(45) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `orden_terminos_orden_id_parte_unique` (`orden_id`,`parte`),
    KEY `orden_terminos_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incidencias` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `descripcion` varchar(1000) NOT NULL,
    `reportada_por` enum('Comprador','JCB') NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `estado` enum('Abierta','Resuelta') NOT NULL DEFAULT 'Abierta',
    `respuesta_fabricante` varchar(1000) DEFAULT NULL,
    `resolucion` varchar(1000) DEFAULT NULL,
    `resuelta_por` bigint unsigned DEFAULT NULL,
    `resuelta_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `incidencias_orden_id_foreign` (`orden_id`),
    KEY `incidencias_user_id_foreign` (`user_id`),
    KEY `incidencias_resuelta_por_foreign` (`resuelta_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `recepciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `fecha` date NOT NULL,
    `bultos` int unsigned NOT NULL,
    `peso_kg` decimal(10,2) NOT NULL,
    `estado` enum('Conforme','Con observaciones') NOT NULL,
    `observaciones` varchar(1000) DEFAULT NULL,
    `registrado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `recepciones_orden_id_unique` (`orden_id`),
    KEY `recepciones_registrado_por_foreign` (`registrado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `calificaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `comprador_id` bigint unsigned NOT NULL,
    `estrellas` tinyint unsigned NOT NULL COMMENT '1 a 5',
    `comentario` varchar(1000) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `calificaciones_orden_id_unique` (`orden_id`),
    KEY `calificaciones_comprador_id_foreign` (`comprador_id`),
    KEY `calificaciones_fabricante_id_index` (`fabricante_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('ordenes', 'saldo_pagado_at', 'timestamp NULL DEFAULT NULL AFTER `hito_actual`');
CALL jc_agregar_columna('ordenes', 'saldo_referencia', 'varchar(120) DEFAULT NULL AFTER `saldo_pagado_at`');

-- Llaves foraneas
CALL jc_agregar_fk('anticipos', 'anticipos_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('anticipos', 'anticipos_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('anticipos', 'anticipos_orden_sugerida_id_foreign', 'FOREIGN KEY (`orden_sugerida_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('calificaciones', 'calificaciones_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('calificaciones', 'calificaciones_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('calificaciones', 'calificaciones_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('incidencias', 'incidencias_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('incidencias', 'incidencias_resuelta_por_foreign', 'FOREIGN KEY (`resuelta_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('incidencias', 'incidencias_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('orden_evidencias', 'orden_evidencias_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('orden_evidencias', 'orden_evidencias_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('orden_hitos', 'orden_hitos_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('orden_hitos', 'orden_hitos_registrado_por_foreign', 'FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('orden_terminos', 'orden_terminos_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('orden_terminos', 'orden_terminos_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('recepciones', 'recepciones_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('recepciones', 'recepciones_registrado_por_foreign', 'FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');

-- Plan de 6 hitos para las ordenes creadas antes de existir la tabla orden_hitos
-- (desfases en dias: 0, 3, 10, 14, 17 y 24, escalados al plazo de la orden, mas 2 dias).
INSERT INTO `orden_hitos` (`orden_id`, `numero`, `fecha_plan`, `created_at`, `updated_at`)
SELECT o.`id`, d.`numero`, DATE(o.`created_at`) + INTERVAL (ROUND(d.`desfase` * IF(o.`plazo_dias` IS NULL OR o.`plazo_dias` = 0, 24, o.`plazo_dias`) / 24) + 2) DAY, NOW(), NOW()
FROM `ordenes` o
CROSS JOIN (
    SELECT 1 AS `numero`, 0 AS `desfase` UNION ALL SELECT 2, 3 UNION ALL SELECT 3, 10
    UNION ALL SELECT 4, 14 UNION ALL SELECT 5, 17 UNION ALL SELECT 6, 24
) AS d
WHERE @jc_pendiente = 1
  AND NOT EXISTS (SELECT 1 FROM `orden_hitos` h WHERE h.`orden_id` = o.`id`)
ORDER BY o.`id`, d.`numero`;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_11_100000_crear_ordenes_seguimiento', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_11_100000_crear_ordenes_seguimiento');

-- -----------------------------------------------------------------------------
-- 006.2 Datos iniciales: modulos, parametros de costeo y permisos
-- Migracion: 2026_12_11_100100_datos_iniciales_e4
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_11_100100_datos_iniciales_e4');

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'ordenes', 'Órdenes', '/ordenes', 'ShieldCheck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'ordenes');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_ordenes', 'Mis órdenes', '/mis-ordenes', 'ShieldCheck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_ordenes');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'advance', 'ADVANCE CONTROL', '/advance-control', 'Banknote', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'advance');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_anticipos', 'Mis anticipos', '/mis-anticipos', 'Banknote', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_anticipos');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'recepcion', 'Recepción y logística', '/recepcion', 'Truck', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'recepcion');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'planificacion', 'Planificación', '/planificacion', 'CalendarRange', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'planificacion');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'ordenes' AS `clave`, 'Órdenes' AS `nombre`, '/ordenes' AS `ruta`, 'ShieldCheck' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'mis_ordenes', 'Mis órdenes', '/mis-ordenes', 'ShieldCheck', 1
    UNION ALL SELECT 3, 'advance', 'ADVANCE CONTROL', '/advance-control', 'Banknote', 1
    UNION ALL SELECT 4, 'mis_anticipos', 'Mis anticipos', '/mis-anticipos', 'Banknote', 1
    UNION ALL SELECT 5, 'recepcion', 'Recepción y logística', '/recepcion', 'Truck', 1
    UNION ALL SELECT 6, 'planificacion', 'Planificación', '/planificacion', 'CalendarRange', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_kg_prenda', '0.28', 'decimal', 'Costeo referencial', 'configuracion', 'Peso promedio por prenda (kg)', 'Se usa para estimar el flete de la orden.', 0.01, 20, 60, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_kg_prenda');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_flete_kg', '4.2', 'decimal', 'Costeo referencial', 'configuracion', 'Flete internacional por kg (US$)', NULL, 0, 1000, 61, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_flete_kg');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'costeo_seguro_pct', '0.5', 'decimal', 'Costeo referencial', 'configuracion', 'Seguro de la carga (% del valor)', NULL, 0, 20, 62, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'costeo_seguro_pct');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'costeo_kg_prenda' AS `clave`, '0.28' AS `valor`, 'decimal' AS `tipo`, 'Costeo referencial' AS `grupo`, 'configuracion' AS `pantalla`, 'Peso promedio por prenda (kg)' AS `etiqueta`, 'Se usa para estimar el flete de la orden.' AS `descripcion`, 0.01 AS `minimo`, 20 AS `maximo`, 60 AS `orden`
    UNION ALL SELECT 2, 'costeo_flete_kg', '4.2', 'decimal', 'Costeo referencial', 'configuracion', 'Flete internacional por kg (US$)', NULL, 0, 1000, 61
    UNION ALL SELECT 3, 'costeo_seguro_pct', '0.5', 'decimal', 'Costeo referencial', 'configuracion', 'Seguro de la carga (% del valor)', NULL, 0, 20, 62
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`grupo` = v.`grupo`, x.`pantalla` = v.`pantalla`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol (con titulo propio cuando difiere del nombre del modulo)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 22, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ordenes' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'planificacion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'planificacion' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'planificacion' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 25, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'advance' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 25, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'advance' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 25, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'advance' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 25, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'advance' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 40, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recepcion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 40, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recepcion' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 40, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recepcion' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 40, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recepcion' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 15, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_ordenes' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 30, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_anticipos' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 50, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_ordenes' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 55, 'Planificación y capacidad', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'planificacion' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'ordenes' AS `modulo`, 'Operación' AS `seccion`, 1 AS `orden_seccion`, 22 AS `orden`, NULL AS `titulo`
    UNION ALL SELECT 2, 'gerencia', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 3, 'comercial', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 4, 'finanzas', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 5, 'compras', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 6, 'exportaciones', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 7, 'almacen', 'ordenes', 'Operación', 1, 22, NULL
    UNION ALL SELECT 8, 'administrador', 'planificacion', 'Operación', 1, 23, NULL
    UNION ALL SELECT 9, 'gerencia', 'planificacion', 'Operación', 1, 23, NULL
    UNION ALL SELECT 10, 'compras', 'planificacion', 'Operación', 1, 23, NULL
    UNION ALL SELECT 11, 'administrador', 'advance', 'Operación', 1, 25, NULL
    UNION ALL SELECT 12, 'gerencia', 'advance', 'Operación', 1, 25, NULL
    UNION ALL SELECT 13, 'finanzas', 'advance', 'Operación', 1, 25, NULL
    UNION ALL SELECT 14, 'compras', 'advance', 'Operación', 1, 25, NULL
    UNION ALL SELECT 15, 'administrador', 'recepcion', 'Operación', 1, 40, NULL
    UNION ALL SELECT 16, 'gerencia', 'recepcion', 'Operación', 1, 40, NULL
    UNION ALL SELECT 17, 'almacen', 'recepcion', 'Operación', 1, 40, NULL
    UNION ALL SELECT 18, 'exportaciones', 'recepcion', 'Operación', 1, 40, NULL
    UNION ALL SELECT 19, 'comprador', 'mis_ordenes', 'Mis compras', 2, 15, NULL
    UNION ALL SELECT 20, 'comprador', 'mis_anticipos', 'Mis compras', 2, 30, NULL
    UNION ALL SELECT 21, 'fabricante', 'mis_ordenes', 'Mi taller', 1, 50, NULL
    UNION ALL SELECT 22, 'fabricante', 'planificacion', 'Mi taller', 1, 55, 'Planificación y capacidad'
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`titulo` = v.`titulo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_11_100100_datos_iniciales_e4', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_11_100100_datos_iniciales_e4');

-- =============================================================================
-- CAMBIO 007 - E5: LOGISTICA Y FINANZAS
-- Ubicaciones y movimientos de almacen, envios, pagos al fabricante y recompra;
-- ubicaciones iniciales, modulos y permisos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 007.1 Tablas de logistica y finanzas; recompra en cotizaciones
-- Migracion: 2026_12_12_100000_crear_logistica_finanzas
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_12_100000_crear_logistica_finanzas');

CREATE TABLE IF NOT EXISTS `ubicaciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(40) NOT NULL,
    `es_despacho` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Zona de despacho: destino de las salidas',
    `activa` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `ubicaciones_codigo_unique` (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `almacen_movimientos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `orden_id` bigint unsigned NOT NULL,
    `tipo` enum('Ingreso','Salida a despacho') NOT NULL,
    `cantidad` int unsigned NOT NULL,
    `ubicacion_id` bigint unsigned NOT NULL,
    `detalle` varchar(255) DEFAULT NULL,
    `fecha` date NOT NULL,
    `registrado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `almacen_movimientos_codigo_unique` (`codigo`),
    KEY `almacen_movimientos_ubicacion_id_foreign` (`ubicacion_id`),
    KEY `almacen_movimientos_registrado_por_foreign` (`registrado_por`),
    KEY `almacen_movimientos_orden_id_tipo_index` (`orden_id`,`tipo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `envios` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `bultos` int unsigned DEFAULT NULL,
    `peso_kg` decimal(10,2) DEFAULT NULL,
    `dimensiones` varchar(60) DEFAULT NULL,
    `observaciones` varchar(1000) DEFAULT NULL,
    `foto_ruta` varchar(255) DEFAULT NULL COMMENT 'Disco privado',
    `foto_mime` varchar(100) DEFAULT NULL,
    `consignatario` varchar(160) DEFAULT NULL,
    `destino` varchar(160) DEFAULT NULL,
    `ruta` varchar(200) DEFAULT NULL,
    `via` enum('Aérea','Marítima','Terrestre') DEFAULT NULL,
    `transportista` varchar(160) DEFAULT NULL,
    `guia` varchar(80) DEFAULT NULL,
    `fecha_salida` date DEFAULT NULL,
    `fecha_entrega` date DEFAULT NULL COMMENT 'Marca el hito 6 (P-20)',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `envios_orden_id_unique` (`orden_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pagos_fabricante` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `orden_id` bigint unsigned NOT NULL,
    `fecha` date NOT NULL,
    `monto` decimal(12,2) NOT NULL,
    `referencia` varchar(120) NOT NULL COMMENT 'Operación o comprobante',
    `concepto` varchar(160) NOT NULL,
    `comprobante_ruta` varchar(255) DEFAULT NULL COMMENT 'Disco privado',
    `comprobante_mime` varchar(100) DEFAULT NULL,
    `comprobante_nombre` varchar(200) DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `pagos_fabricante_orden_id_index` (`orden_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('cotizaciones', 'orden_origen_id', 'bigint unsigned DEFAULT NULL AFTER `especificaciones`');
CALL jc_agregar_indice('cotizaciones', 'cotizaciones_orden_origen_id_foreign', 'KEY `cotizaciones_orden_origen_id_foreign` (`orden_origen_id`)');

-- Llaves foraneas
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_registrado_por_foreign', 'FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_ubicacion_id_foreign', 'FOREIGN KEY (`ubicacion_id`) REFERENCES `ubicaciones` (`id`)');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_orden_origen_id_foreign', 'FOREIGN KEY (`orden_origen_id`) REFERENCES `ordenes` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('envios', 'envios_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('pagos_fabricante', 'pagos_fabricante_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_12_100000_crear_logistica_finanzas', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_12_100000_crear_logistica_finanzas');

-- -----------------------------------------------------------------------------
-- 007.2 Datos iniciales: ubicaciones, modulos y permisos
-- Migracion: 2026_12_12_100100_datos_iniciales_e5
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_12_100100_datos_iniciales_e5');

-- Ubicaciones del almacen
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'A-01', 0, 1, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'A-01');
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'A-02', 0, 1, 2, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'A-02');
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'B-01', 0, 1, 3, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'B-01');
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'B-02', 0, 1, 4, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'B-02');
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'C-01', 0, 1, 5, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'C-01');
INSERT INTO `ubicaciones` (`codigo`, `es_despacho`, `activa`, `orden`, `created_at`, `updated_at`)
SELECT 'Zona de despacho', 1, 1, 6, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `ubicaciones` WHERE `codigo` = 'Zona de despacho');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `ubicaciones` x
JOIN (
    SELECT 1 AS `ord`, 'A-01' AS `codigo`, 0 AS `es_despacho`, 1 AS `activa`, 1 AS `orden`
    UNION ALL SELECT 2, 'A-02', 0, 1, 2
    UNION ALL SELECT 3, 'B-01', 0, 1, 3
    UNION ALL SELECT 4, 'B-02', 0, 1, 4
    UNION ALL SELECT 5, 'C-01', 0, 1, 5
    UNION ALL SELECT 6, 'Zona de despacho', 1, 1, 6
) AS v ON x.`codigo` = v.`codigo`
SET x.`es_despacho` = v.`es_despacho`, x.`activa` = v.`activa`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'pagos_fabricante', 'Pagos y registro económico', '/pagos-fabricante', 'Wallet', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'pagos_fabricante');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'almacen', 'Almacén', '/almacen', 'Warehouse', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'almacen');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'envios', 'Embalaje y envío', '/embalaje-envio', 'PackageOpen', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'envios');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'estado_cuenta', 'Estado de cuenta', '/estado-cuenta', 'Receipt', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'estado_cuenta');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_proveedores', 'Mis proveedores', '/mis-proveedores', 'Handshake', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_proveedores');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_clientes', 'Mis clientes', '/mis-clientes', 'Users', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_clientes');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'pagos_fabricante' AS `clave`, 'Pagos y registro económico' AS `nombre`, '/pagos-fabricante' AS `ruta`, 'Wallet' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'almacen', 'Almacén', '/almacen', 'Warehouse', 1
    UNION ALL SELECT 3, 'envios', 'Embalaje y envío', '/embalaje-envio', 'PackageOpen', 1
    UNION ALL SELECT 4, 'estado_cuenta', 'Estado de cuenta', '/estado-cuenta', 'Receipt', 1
    UNION ALL SELECT 5, 'mis_proveedores', 'Mis proveedores', '/mis-proveedores', 'Handshake', 1
    UNION ALL SELECT 6, 'mis_clientes', 'Mis clientes', '/mis-clientes', 'Users', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 26, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'pagos_fabricante' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 26, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'pagos_fabricante' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 26, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'pagos_fabricante' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 26, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'pagos_fabricante' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 42, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'almacen' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 42, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'almacen' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 42, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'almacen' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 42, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'almacen' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 44, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'envios' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 44, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'envios' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 44, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'envios' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 44, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'envios' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 35, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'estado_cuenta' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 40, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_proveedores' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 52, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_clientes' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'pagos_fabricante' AS `modulo`, 'Operación' AS `seccion`, 1 AS `orden_seccion`, 26 AS `orden`
    UNION ALL SELECT 2, 'gerencia', 'pagos_fabricante', 'Operación', 1, 26
    UNION ALL SELECT 3, 'finanzas', 'pagos_fabricante', 'Operación', 1, 26
    UNION ALL SELECT 4, 'compras', 'pagos_fabricante', 'Operación', 1, 26
    UNION ALL SELECT 5, 'administrador', 'almacen', 'Operación', 1, 42
    UNION ALL SELECT 6, 'gerencia', 'almacen', 'Operación', 1, 42
    UNION ALL SELECT 7, 'almacen', 'almacen', 'Operación', 1, 42
    UNION ALL SELECT 8, 'exportaciones', 'almacen', 'Operación', 1, 42
    UNION ALL SELECT 9, 'administrador', 'envios', 'Operación', 1, 44
    UNION ALL SELECT 10, 'gerencia', 'envios', 'Operación', 1, 44
    UNION ALL SELECT 11, 'almacen', 'envios', 'Operación', 1, 44
    UNION ALL SELECT 12, 'exportaciones', 'envios', 'Operación', 1, 44
    UNION ALL SELECT 13, 'comprador', 'estado_cuenta', 'Mis compras', 2, 35
    UNION ALL SELECT 14, 'comprador', 'mis_proveedores', 'Mis compras', 2, 40
    UNION ALL SELECT 15, 'fabricante', 'mis_clientes', 'Mi taller', 1, 52
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_12_100100_datos_iniciales_e5', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_12_100100_datos_iniciales_e5');

-- =============================================================================
-- CAMBIO 008 - E6: RED, REFERIDOS Y SOPORTE
-- Codigos de referido, premios, referidos, canjes, tickets, comunicados y primeros
-- pasos; parametros, premios, modulos y permisos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 008.1 Codigo de referido en empresas; tablas de red y soporte
-- Migracion: 2026_12_13_100000_crear_red_y_soporte
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_13_100000_crear_red_y_soporte');

CREATE TABLE IF NOT EXISTS `premios` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `nombre` varchar(120) NOT NULL,
    `puntos` int unsigned NOT NULL,
    `tipo` enum('upgrade','beneficio') NOT NULL COMMENT 'upgrade: plan superior temporal',
    `meses` smallint unsigned DEFAULT NULL COMMENT 'Duración del plan superior',
    `dias` smallint unsigned DEFAULT NULL COMMENT 'Duración del beneficio',
    `para` enum('C','F','CF') NOT NULL,
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referidos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `referente_type` varchar(255) NOT NULL,
    `referente_id` bigint unsigned NOT NULL,
    `nombre` varchar(160) NOT NULL COMMENT 'Empresa recomendada',
    `tipo` enum('Comprador','Fabricante') NOT NULL,
    `contacto` varchar(160) DEFAULT NULL,
    `empresa_type` varchar(255) DEFAULT NULL,
    `empresa_id` bigint unsigned DEFAULT NULL,
    `estado` enum('Invitado','Registrado','En evaluación','Calificado','Rechazado') NOT NULL DEFAULT 'Invitado',
    `puntos` int unsigned NOT NULL DEFAULT '0',
    `calificado_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `referidos_referente_type_referente_id_index` (`referente_type`,`referente_id`),
    KEY `referidos_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `referidos_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `canjes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `empresa_type` varchar(255) NOT NULL,
    `empresa_id` bigint unsigned NOT NULL,
    `premio_id` bigint unsigned NOT NULL,
    `premio_nombre` varchar(120) NOT NULL COMMENT 'Nombre al momento del canje',
    `puntos` int unsigned NOT NULL,
    `estado` enum('Aplicado','Vencido') NOT NULL DEFAULT 'Aplicado',
    `vigente_hasta` date DEFAULT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `canjes_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `canjes_premio_id_foreign` (`premio_id`),
    KEY `canjes_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tickets` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL,
    `user_id` bigint unsigned NOT NULL,
    `empresa_type` varchar(255) DEFAULT NULL,
    `empresa_id` bigint unsigned DEFAULT NULL,
    `asunto` varchar(160) NOT NULL,
    `estado` enum('Abierto','Respondido','Cerrado') NOT NULL DEFAULT 'Abierto',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `tickets_codigo_unique` (`codigo`),
    KEY `tickets_user_id_foreign` (`user_id`),
    KEY `tickets_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `tickets_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_mensajes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `ticket_id` bigint unsigned NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `de_jcb` tinyint(1) NOT NULL DEFAULT '0',
    `mensaje` text NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `ticket_mensajes_ticket_id_foreign` (`ticket_id`),
    KEY `ticket_mensajes_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `comunicados` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `audiencia` enum('Todos','Compradores','Fabricantes') NOT NULL,
    `titulo` varchar(160) NOT NULL,
    `mensaje` text NOT NULL,
    `cuentas` int unsigned NOT NULL DEFAULT '0' COMMENT 'Empresas activas que lo recibieron',
    `user_id` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `comunicados_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `primeros_pasos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned NOT NULL,
    `paso` tinyint unsigned NOT NULL COMMENT '1 a 5',
    `completado_at` timestamp NULL DEFAULT NULL COMMENT 'Nulo = paso desmarcado',
    PRIMARY KEY (`id`),
    UNIQUE KEY `primeros_pasos_user_id_paso_unique` (`user_id`,`paso`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('compradores', 'codigo_referido', 'varchar(12) DEFAULT NULL COMMENT ''Código propio para recomendar'' AFTER `plan_id`');
CALL jc_agregar_columna('fabricantes', 'codigo_referido', 'varchar(12) DEFAULT NULL COMMENT ''Código propio para recomendar'' AFTER `plan_id`');

-- Codigo de referido para las empresas que ya existian (C o F mas 7 caracteres).
UPDATE `compradores` SET `codigo_referido` = CONCAT('C', UPPER(SUBSTRING(MD5(CONCAT(`id`, RAND(), NOW(6))), 1, 7)))
WHERE @jc_pendiente = 1 AND `codigo_referido` IS NULL;
UPDATE `fabricantes` SET `codigo_referido` = CONCAT('F', UPPER(SUBSTRING(MD5(CONCAT(`id`, RAND(), NOW(6))), 1, 7)))
WHERE @jc_pendiente = 1 AND `codigo_referido` IS NULL;

CALL jc_agregar_indice('compradores', 'compradores_codigo_referido_unique', 'UNIQUE KEY `compradores_codigo_referido_unique` (`codigo_referido`)');
CALL jc_agregar_indice('fabricantes', 'fabricantes_codigo_referido_unique', 'UNIQUE KEY `fabricantes_codigo_referido_unique` (`codigo_referido`)');

-- Llaves foraneas
CALL jc_agregar_fk('canjes', 'canjes_premio_id_foreign', 'FOREIGN KEY (`premio_id`) REFERENCES `premios` (`id`)');
CALL jc_agregar_fk('canjes', 'canjes_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('comunicados', 'comunicados_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('primeros_pasos', 'primeros_pasos_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('ticket_mensajes', 'ticket_mensajes_ticket_id_foreign', 'FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('ticket_mensajes', 'ticket_mensajes_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('tickets', 'tickets_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_13_100000_crear_red_y_soporte', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_13_100000_crear_red_y_soporte');

-- -----------------------------------------------------------------------------
-- 008.2 Datos iniciales: parametros, premios, modulos y permisos
-- Migracion: 2026_12_13_100100_datos_iniciales_e6
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_13_100100_datos_iniciales_e6');

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'ref_puntos_comprador', '100', 'entero', 'Puntos por referido calificado', 'referidos', 'Comprador', NULL, 0, 100000, 70, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'ref_puntos_comprador');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'ref_puntos_fabricante', '150', 'entero', 'Puntos por referido calificado', 'referidos', 'Fabricante', NULL, 0, 100000, 71, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'ref_puntos_fabricante');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'ref_vencimiento_meses', '12', 'entero', 'Puntos por referido calificado', 'referidos', 'Vencimiento de puntos (meses)', 'Los puntos de un referido calificado vencen pasado este plazo.', 1, 120, 72, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'ref_vencimiento_meses');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'ref_puntos_comprador' AS `clave`, '100' AS `valor`, 'entero' AS `tipo`, 'Puntos por referido calificado' AS `grupo`, 'referidos' AS `pantalla`, 'Comprador' AS `etiqueta`, NULL AS `descripcion`, 0 AS `minimo`, 100000 AS `maximo`, 70 AS `orden`
    UNION ALL SELECT 2, 'ref_puntos_fabricante', '150', 'entero', 'Puntos por referido calificado', 'referidos', 'Fabricante', NULL, 0, 100000, 71
    UNION ALL SELECT 3, 'ref_vencimiento_meses', '12', 'entero', 'Puntos por referido calificado', 'referidos', 'Vencimiento de puntos (meses)', 'Los puntos de un referido calificado vencen pasado este plazo.', 1, 120, 72
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`grupo` = v.`grupo`, x.`pantalla` = v.`pantalla`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Premios (si ya existe uno con el mismo nombre no se toca)
INSERT INTO `premios` (`nombre`, `puntos`, `tipo`, `meses`, `dias`, `para`, `orden`, `activo`, `created_at`, `updated_at`)
SELECT '1 mes del plan superior', 300, 'upgrade', 1, NULL, 'CF', 1, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `premios` WHERE `nombre` = '1 mes del plan superior');
INSERT INTO `premios` (`nombre`, `puntos`, `tipo`, `meses`, `dias`, `para`, `orden`, `activo`, `created_at`, `updated_at`)
SELECT '3 meses del plan superior', 800, 'upgrade', 3, NULL, 'CF', 2, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `premios` WHERE `nombre` = '3 meses del plan superior');
INSERT INTO `premios` (`nombre`, `puntos`, `tipo`, `meses`, `dias`, `para`, `orden`, `activo`, `created_at`, `updated_at`)
SELECT '12 meses del plan superior', 1500, 'upgrade', 12, NULL, 'CF', 3, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `premios` WHERE `nombre` = '12 meses del plan superior');
INSERT INTO `premios` (`nombre`, `puntos`, `tipo`, `meses`, `dias`, `para`, `orden`, `activo`, `created_at`, `updated_at`)
SELECT 'Aviso prioritario de fabricantes nuevos (30 días)', 200, 'beneficio', NULL, 30, 'C', 4, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `premios` WHERE `nombre` = 'Aviso prioritario de fabricantes nuevos (30 días)');
INSERT INTO `premios` (`nombre`, `puntos`, `tipo`, `meses`, `dias`, `para`, `orden`, `activo`, `created_at`, `updated_at`)
SELECT 'Destacado en recomendaciones (15 días)', 400, 'beneficio', NULL, 15, 'F', 5, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `premios` WHERE `nombre` = 'Destacado en recomendaciones (15 días)');

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'panel', 'Centro de control', '/centro-control', 'LayoutDashboard', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'panel');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'inicio', 'Inicio', '/inicio', 'Home', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'inicio');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'reportes', 'Reportes', '/reportes', 'BarChart3', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'reportes');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'referidos', 'Programa de referidos', '/referidos', 'Gift', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'referidos');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'recomienda', 'Recomienda y gana', '/recomienda-y-gana', 'Gift', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'recomienda');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'comunicados', 'Comunicados', '/comunicados', 'Megaphone', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'comunicados');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'ayuda', 'Ayuda y soporte', '/ayuda', 'LifeBuoy', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'ayuda');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'panel' AS `clave`, 'Centro de control' AS `nombre`, '/centro-control' AS `ruta`, 'LayoutDashboard' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'inicio', 'Inicio', '/inicio', 'Home', 1
    UNION ALL SELECT 3, 'reportes', 'Reportes', '/reportes', 'BarChart3', 1
    UNION ALL SELECT 4, 'referidos', 'Programa de referidos', '/referidos', 'Gift', 1
    UNION ALL SELECT 5, 'recomienda', 'Recomienda y gana', '/recomienda-y-gana', 'Gift', 1
    UNION ALL SELECT 6, 'comunicados', 'Comunicados', '/comunicados', 'Megaphone', 1
    UNION ALL SELECT 7, 'ayuda', 'Ayuda y soporte', '/ayuda', 'LifeBuoy', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol (con titulo propio cuando difiere del nombre del modulo)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'panel' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 60, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'referidos' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 60, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'referidos' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 60, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'referidos' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 15, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'reportes' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 15, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'reportes' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 15, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'reportes' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 15, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'reportes' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 70, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'comunicados' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 70, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'comunicados' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 70, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'comunicados' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 75, 'Soporte (tickets)', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ayuda' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 75, 'Soporte (tickets)', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ayuda' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Control', 3, 75, 'Soporte (tickets)', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ayuda' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi cuenta', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'inicio' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'inicio' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 3, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomienda' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 5, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'recomienda' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 3, 95, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ayuda' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `titulo`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 95, NULL, NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'ayuda' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `rol_modulo` x
JOIN `roles` r ON r.`id` = x.`rol_id`
JOIN `modulos` m ON m.`id` = x.`modulo_id`
JOIN (
    SELECT 1 AS `ord`, 'administrador' AS `rol`, 'panel' AS `modulo`, 'Operación' AS `seccion`, 1 AS `orden_seccion`, 5 AS `orden`, NULL AS `titulo`
    UNION ALL SELECT 2, 'gerencia', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 3, 'comercial', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 4, 'finanzas', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 5, 'compras', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 6, 'almacen', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 7, 'exportaciones', 'panel', 'Operación', 1, 5, NULL
    UNION ALL SELECT 8, 'administrador', 'referidos', 'Plataforma', 2, 60, NULL
    UNION ALL SELECT 9, 'gerencia', 'referidos', 'Plataforma', 2, 60, NULL
    UNION ALL SELECT 10, 'comercial', 'referidos', 'Plataforma', 2, 60, NULL
    UNION ALL SELECT 11, 'administrador', 'reportes', 'Control', 3, 15, NULL
    UNION ALL SELECT 12, 'gerencia', 'reportes', 'Control', 3, 15, NULL
    UNION ALL SELECT 13, 'finanzas', 'reportes', 'Control', 3, 15, NULL
    UNION ALL SELECT 14, 'comercial', 'reportes', 'Control', 3, 15, NULL
    UNION ALL SELECT 15, 'administrador', 'comunicados', 'Control', 3, 70, NULL
    UNION ALL SELECT 16, 'gerencia', 'comunicados', 'Control', 3, 70, NULL
    UNION ALL SELECT 17, 'comercial', 'comunicados', 'Control', 3, 70, NULL
    UNION ALL SELECT 18, 'administrador', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'
    UNION ALL SELECT 19, 'gerencia', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'
    UNION ALL SELECT 20, 'comercial', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'
    UNION ALL SELECT 21, 'comprador', 'inicio', 'Mi cuenta', 1, 5, NULL
    UNION ALL SELECT 22, 'fabricante', 'inicio', 'Mi taller', 1, 5, NULL
    UNION ALL SELECT 23, 'comprador', 'recomienda', 'Cuenta', 3, 5, NULL
    UNION ALL SELECT 24, 'fabricante', 'recomienda', 'Cuenta', 2, 5, NULL
    UNION ALL SELECT 25, 'comprador', 'ayuda', 'Cuenta', 3, 95, NULL
    UNION ALL SELECT 26, 'fabricante', 'ayuda', 'Cuenta', 2, 95, NULL
) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`
SET x.`seccion` = v.`seccion`, x.`orden_seccion` = v.`orden_seccion`, x.`orden` = v.`orden`, x.`titulo` = v.`titulo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_13_100100_datos_iniciales_e6', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_13_100100_datos_iniciales_e6');

-- =============================================================================
-- CAMBIO 009 - REVISION GENERAL (E7 A E35)
-- TOTP sin reutilizar codigos, borrado logico de evaluaciones, impuesto en escalas y
-- contraofertas, primeros pasos desmarcables, plazo de incidencias por orden y reglas de operacion.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 009.1 Columnas nuevas, primeros pasos desmarcables y reglas de operacion
-- Migracion: 2026_12_14_100000_ajustes_revision_general
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_14_100000_ajustes_revision_general');

CALL jc_agregar_columna('users', 'two_factor_ultimo_paso', 'bigint unsigned DEFAULT NULL COMMENT ''Último paso de tiempo TOTP aceptado (evita reutilizar un código)'' AFTER `two_factor_confirmado_at`');
CALL jc_agregar_columna('fabricante_evaluaciones', 'deleted_at', 'timestamp NULL DEFAULT NULL AFTER `updated_at`');
CALL jc_agregar_columna('ordenes', 'horas_incidencia', 'smallint unsigned DEFAULT NULL COMMENT ''Plazo para reportar incidencias, congelado al crear la orden'' AFTER `plazo_dias`');
CALL jc_agregar_columna('cotizacion_escalas', 'precio_incluye_impuesto', 'tinyint(1) NOT NULL DEFAULT ''0'' COMMENT ''Regla 7: el precio incluye impuesto'' AFTER `precio`');
CALL jc_agregar_columna('contraofertas', 'precio_incluye_impuesto', 'tinyint(1) NOT NULL DEFAULT ''0'' COMMENT ''Regla 7: el precio incluye impuesto'' AFTER `precio`');

-- primeros_pasos.completado_at pasa a aceptar nulo (paso desmarcado).
CALL jc_permitir_nulo('primeros_pasos', 'completado_at', 'TIMESTAMP NULL DEFAULT NULL COMMENT ''Nulo = paso desmarcado''');

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'riesgo_dias_atraso', '3', 'entero', 'Días de atraso para marcar una orden como atrasada', 'Días sobre la fecha plan del siguiente hito.', 0, 60, 80, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'riesgo_dias_atraso');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'incidencia_horas', '72', 'entero', 'Plazo para reportar incidencias (horas)', 'Horas desde la entrega en las que el comprador puede reportar una incidencia.', 1, 720, 81, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'incidencia_horas');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'aprobacion_documentos_minimos', '4', 'entero', 'Documentos mínimos para aprobar un fabricante', NULL, 0, 20, 82, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'aprobacion_documentos_minimos');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'aprobacion_puntaje_minimo', '3.0', 'decimal', 'Puntaje mínimo de evaluación para aprobar', 'Promedio de la evaluación (1 a 5).', 1, 5, 83, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'aprobacion_puntaje_minimo');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'cotizacion_validez_dias', '15', 'entero', 'Validez sugerida de una cotización (días)', NULL, 1, 180, 84, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'cotizacion_validez_dias');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'invitacion_dias', '14', 'entero', 'Vigencia de una invitación al equipo (días)', NULL, 1, 90, 85, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'invitacion_dias');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'capacidad_umbral_alto', '85', 'entero', 'Uso de capacidad alto (%)', 'Por encima de este uso la barra se muestra en rojo.', 1, 200, 86, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'capacidad_umbral_alto');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'capacidad_umbral_medio', '60', 'entero', 'Uso de capacidad medio (%)', 'Por encima de este uso la barra se muestra en ámbar.', 1, 200, 87, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'capacidad_umbral_medio');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'contraoferta_descuento_sugerido', '5.0', 'decimal', 'Descuento sugerido en contraofertas (%)', 'Precio que se propone al comprador al contraofertar.', 0, 90, 88, 'Reglas de operación', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'contraoferta_descuento_sugerido');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'riesgo_dias_atraso' AS `clave`, '3' AS `valor`, 'entero' AS `tipo`, 'Días de atraso para marcar una orden como atrasada' AS `etiqueta`, 'Días sobre la fecha plan del siguiente hito.' AS `descripcion`, 0 AS `minimo`, 60 AS `maximo`, 80 AS `orden`, 'Reglas de operación' AS `grupo`, 'configuracion' AS `pantalla`
    UNION ALL SELECT 2, 'incidencia_horas', '72', 'entero', 'Plazo para reportar incidencias (horas)', 'Horas desde la entrega en las que el comprador puede reportar una incidencia.', 1, 720, 81, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 3, 'aprobacion_documentos_minimos', '4', 'entero', 'Documentos mínimos para aprobar un fabricante', NULL, 0, 20, 82, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 4, 'aprobacion_puntaje_minimo', '3.0', 'decimal', 'Puntaje mínimo de evaluación para aprobar', 'Promedio de la evaluación (1 a 5).', 1, 5, 83, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 5, 'cotizacion_validez_dias', '15', 'entero', 'Validez sugerida de una cotización (días)', NULL, 1, 180, 84, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 6, 'invitacion_dias', '14', 'entero', 'Vigencia de una invitación al equipo (días)', NULL, 1, 90, 85, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 7, 'capacidad_umbral_alto', '85', 'entero', 'Uso de capacidad alto (%)', 'Por encima de este uso la barra se muestra en rojo.', 1, 200, 86, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 8, 'capacidad_umbral_medio', '60', 'entero', 'Uso de capacidad medio (%)', 'Por encima de este uso la barra se muestra en ámbar.', 1, 200, 87, 'Reglas de operación', 'configuracion'
    UNION ALL SELECT 9, 'contraoferta_descuento_sugerido', '5.0', 'decimal', 'Descuento sugerido en contraofertas (%)', 'Precio que se propone al comprador al contraofertar.', 0, 90, 88, 'Reglas de operación', 'configuracion'
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`grupo` = v.`grupo`, x.`pantalla` = v.`pantalla`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Las ordenes anteriores quedan con el plazo de incidencias vigente al aplicar este cambio.
SET @jc_horas = COALESCE((SELECT CAST(`valor` AS SIGNED) FROM `configuracion` WHERE `clave` = 'incidencia_horas'), 72);
UPDATE `ordenes` SET `horas_incidencia` = @jc_horas WHERE @jc_pendiente = 1 AND `horas_incidencia` IS NULL;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_14_100000_ajustes_revision_general', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_14_100000_ajustes_revision_general');

-- =============================================================================
-- CAMBIO 010 - F2-1: CONTROL INTERNO Y POSTVENTA
-- Niveles de permiso (ver, editar, aprobar), feriados, casos y sus mensajes,
-- cancelacion de ordenes y reembolsos; paso de incidencias a casos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 010.1 Nivel en permisos; feriados, casos y mensajes; cancelacion y reembolso
-- Migracion: 2026_12_15_100000_crear_control_interno_postventa
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_15_100000_crear_control_interno_postventa');

CREATE TABLE IF NOT EXISTS `feriados` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fecha` date NOT NULL,
    `descripcion` varchar(120) NOT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `feriados_fecha_unique` (`fecha`),
    KEY `feriados_created_by_foreign` (`created_by`),
    KEY `feriados_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `casos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'RC-0001',
    `tipo` enum('Reclamo','Devolución','Cancelación') NOT NULL,
    `orden_id` bigint unsigned NOT NULL,
    `comprador_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `abierto_por` enum('comprador','fabricante','jcb') NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `motivo` text NOT NULL,
    `area_rol_id` bigint unsigned DEFAULT NULL,
    `plazo_at` date NOT NULL COMMENT 'Fecha límite de respuesta (días hábiles, P-60)',
    `estado` enum('Abierto','En análisis','Resuelto','Rechazado') NOT NULL DEFAULT 'Abierto',
    `fabricante_acepta` tinyint(1) DEFAULT NULL COMMENT 'P-58: cancelación con producción iniciada',
    `fabricante_respuesta_at` timestamp NULL DEFAULT NULL,
    `resolucion` text,
    `resuelto_por` bigint unsigned DEFAULT NULL,
    `resuelto_at` timestamp NULL DEFAULT NULL,
    `monto_reembolso` decimal(14,2) DEFAULT NULL COMMENT 'P-58: reembolso del anticipo al cancelar',
    `incidencia_id` bigint unsigned DEFAULT NULL COMMENT 'Incidencia de Fase 1 de la que proviene',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `casos_codigo_unique` (`codigo`),
    UNIQUE KEY `casos_incidencia_id_unique` (`incidencia_id`),
    KEY `casos_orden_id_foreign` (`orden_id`),
    KEY `casos_comprador_id_foreign` (`comprador_id`),
    KEY `casos_fabricante_id_foreign` (`fabricante_id`),
    KEY `casos_user_id_foreign` (`user_id`),
    KEY `casos_area_rol_id_foreign` (`area_rol_id`),
    KEY `casos_resuelto_por_foreign` (`resuelto_por`),
    KEY `casos_created_by_foreign` (`created_by`),
    KEY `casos_updated_by_foreign` (`updated_by`),
    KEY `casos_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `caso_mensajes` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `caso_id` bigint unsigned NOT NULL,
    `user_id` bigint unsigned DEFAULT NULL,
    `parte` enum('comprador','fabricante','jcb') NOT NULL,
    `texto` text NOT NULL,
    `adjunto_ruta` varchar(255) DEFAULT NULL COMMENT 'Archivo privado (evidencia)',
    `adjunto_mime` varchar(100) DEFAULT NULL,
    `adjunto_nombre` varchar(200) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `caso_mensajes_caso_id_foreign` (`caso_id`),
    KEY `caso_mensajes_user_id_foreign` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('rol_modulo', 'nivel', 'enum(''ver'',''editar'',''aprobar'') NOT NULL DEFAULT ''editar'' COMMENT ''P-47: ver = solo consulta; editar = registra y modifica; aprobar = además autoriza'' AFTER `modulo_id`');
CALL jc_agregar_columna('ordenes', 'cancelada_at', 'timestamp NULL DEFAULT NULL COMMENT ''P-58: orden cancelada (no avanza más)'' AFTER `hito_actual`');
CALL jc_agregar_columna('anticipos', 'monto_reembolsado', 'decimal(14,2) DEFAULT NULL COMMENT ''P-58: puede ser menor al anticipo'' AFTER `monto`');

-- Llaves foraneas
CALL jc_agregar_fk('caso_mensajes', 'caso_mensajes_caso_id_foreign', 'FOREIGN KEY (`caso_id`) REFERENCES `casos` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('caso_mensajes', 'caso_mensajes_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('casos', 'casos_area_rol_id_foreign', 'FOREIGN KEY (`area_rol_id`) REFERENCES `roles` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('casos', 'casos_comprador_id_foreign', 'FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`)');
CALL jc_agregar_fk('casos', 'casos_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('casos', 'casos_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('casos', 'casos_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('casos', 'casos_resuelto_por_foreign', 'FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('casos', 'casos_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('casos', 'casos_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('feriados', 'feriados_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('feriados', 'feriados_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_15_100000_crear_control_interno_postventa', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_15_100000_crear_control_interno_postventa');

-- -----------------------------------------------------------------------------
-- 010.2 Datos: niveles de permisos, modulos de casos, plazos, feriados e incidencias a casos
-- Migracion: 2026_12_15_100100_datos_iniciales_f2_1
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_15_100100_datos_iniciales_f2_1');

-- Niveles de los permisos existentes (solo la primera vez; despues los cambia JCB en Equipo y permisos):
-- todos Editar; Administrador y Gerencia Aprobar; los roles internos con ADVANCE CONTROL, Aprobar en ese modulo.
SET @jc_niveles = (SELECT COUNT(*) = 0 FROM `secuencias` WHERE `clave` = 'F2-1-niveles');
UPDATE `rol_modulo` SET `nivel` = 'editar' WHERE @jc_niveles = 1;
UPDATE `rol_modulo` SET `nivel` = 'aprobar'
WHERE @jc_niveles = 1 AND `rol_id` IN (SELECT `id` FROM `roles` WHERE `clave` IN ('administrador', 'gerencia'));
UPDATE `rol_modulo` SET `nivel` = 'aprobar'
WHERE @jc_niveles = 1
  AND `rol_id` IN (SELECT `id` FROM `roles` WHERE `tipo` = 'interno')
  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'advance');
INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)
SELECT 'F2-1-niveles', 1, NOW(), NOW() FROM DUAL WHERE @jc_niveles = 1;

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'casos', 'Reclamos y casos', '/casos', 'MessageSquareWarning', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'casos');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_casos', 'Reclamos y devoluciones', '/mis-casos', 'MessageSquareWarning', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_casos');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'casos' AS `clave`, 'Reclamos y casos' AS `nombre`, '/casos' AS `ruta`, 'MessageSquareWarning' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'mis_casos', 'Reclamos y devoluciones', '/mis-casos', 'MessageSquareWarning', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol con su nivel (solo se insertan los que falten)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 23, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'casos' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 16, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_casos' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 51, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_casos' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);

-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'caso_plazo_reclamo', '5', 'entero', 'Reclamo (días hábiles)', 'Plazo para responder un reclamo.', 1, 60, 90, 'Plazos de reclamos, devoluciones y cancelaciones', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'caso_plazo_reclamo');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'caso_plazo_devolucion', '7', 'entero', 'Devolución (días hábiles)', 'Plazo para responder una devolución.', 1, 60, 91, 'Plazos de reclamos, devoluciones y cancelaciones', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'caso_plazo_devolucion');
INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `grupo`, `pantalla`, `created_at`, `updated_at`)
SELECT 'caso_plazo_cancelacion', '3', 'entero', 'Cancelación (días hábiles)', 'Plazo para responder una solicitud de cancelación.', 1, 60, 92, 'Plazos de reclamos, devoluciones y cancelaciones', 'configuracion', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'caso_plazo_cancelacion');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `configuracion` x
JOIN (
    SELECT 1 AS `ord`, 'caso_plazo_reclamo' AS `clave`, '5' AS `valor`, 'entero' AS `tipo`, 'Reclamo (días hábiles)' AS `etiqueta`, 'Plazo para responder un reclamo.' AS `descripcion`, 1 AS `minimo`, 60 AS `maximo`, 90 AS `orden`, 'Plazos de reclamos, devoluciones y cancelaciones' AS `grupo`, 'configuracion' AS `pantalla`
    UNION ALL SELECT 2, 'caso_plazo_devolucion', '7', 'entero', 'Devolución (días hábiles)', 'Plazo para responder una devolución.', 1, 60, 91, 'Plazos de reclamos, devoluciones y cancelaciones', 'configuracion'
    UNION ALL SELECT 3, 'caso_plazo_cancelacion', '3', 'entero', 'Cancelación (días hábiles)', 'Plazo para responder una solicitud de cancelación.', 1, 60, 92, 'Plazos de reclamos, devoluciones y cancelaciones', 'configuracion'
) AS v ON x.`clave` = v.`clave`
SET x.`tipo` = v.`tipo`, x.`etiqueta` = v.`etiqueta`, x.`descripcion` = v.`descripcion`, x.`minimo` = v.`minimo`, x.`maximo` = v.`maximo`, x.`orden` = v.`orden`, x.`grupo` = v.`grupo`, x.`pantalla` = v.`pantalla`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;
UPDATE `configuracion`
SET `etiqueta` = 'Plazo para reportar reclamos tras la entrega (horas)',
    `descripcion` = 'Horas desde la entrega en las que el comprador puede abrir un reclamo de la orden.'
WHERE @jc_pendiente = 1 AND `clave` = 'incidencia_horas';

-- Feriados nacionales de Peru 2026 y 2027 (JCB los revisa y completa en Configuracion)
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-01-01', 'Año Nuevo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-01-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-04-02', 'Jueves Santo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-04-02');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-04-03', 'Viernes Santo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-04-03');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-05-01', 'Día del Trabajo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-05-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-06-07', 'Batalla de Arica y Día de la Bandera', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-06-07');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-06-29', 'San Pedro y San Pablo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-06-29');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-07-23', 'Día de la Fuerza Aérea del Perú', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-07-23');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-07-28', 'Fiestas Patrias', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-07-28');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-07-29', 'Fiestas Patrias', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-07-29');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-08-06', 'Batalla de Junín', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-08-06');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-08-30', 'Santa Rosa de Lima', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-08-30');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-10-08', 'Combate de Angamos', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-10-08');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-11-01', 'Día de Todos los Santos', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-11-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-12-08', 'Inmaculada Concepción', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-12-08');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-12-09', 'Batalla de Ayacucho', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-12-09');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2026-12-25', 'Navidad', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2026-12-25');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-01-01', 'Año Nuevo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-01-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-03-25', 'Jueves Santo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-03-25');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-03-26', 'Viernes Santo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-03-26');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-05-01', 'Día del Trabajo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-05-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-06-07', 'Batalla de Arica y Día de la Bandera', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-06-07');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-06-29', 'San Pedro y San Pablo', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-06-29');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-07-23', 'Día de la Fuerza Aérea del Perú', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-07-23');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-07-28', 'Fiestas Patrias', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-07-28');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-07-29', 'Fiestas Patrias', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-07-29');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-08-06', 'Batalla de Junín', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-08-06');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-08-30', 'Santa Rosa de Lima', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-08-30');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-10-08', 'Combate de Angamos', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-10-08');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-11-01', 'Día de Todos los Santos', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-11-01');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-12-08', 'Inmaculada Concepción', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-12-08');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-12-09', 'Batalla de Ayacucho', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-12-09');
INSERT INTO `feriados` (`fecha`, `descripcion`, `created_at`, `updated_at`)
SELECT '2027-12-25', 'Navidad', NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `feriados` WHERE `fecha` = '2027-12-25');

-- Preferencias de notificacion: el evento "incidencia" pasa a llamarse "caso".
UPDATE `preferencias_notificacion` SET `evento` = 'caso'
WHERE @jc_pendiente = 1 AND `evento` = 'incidencia'
  AND `user_id` NOT IN (SELECT `user_id` FROM (SELECT `user_id` FROM `preferencias_notificacion` WHERE `evento` = 'caso') AS c);
-- Las que quedan en "incidencia" son de usuarios que ya tenian "caso" (duplicadas).
DELETE FROM `preferencias_notificacion` WHERE @jc_pendiente = 1 AND `evento` = 'incidencia';

-- Cada incidencia de Fase 1 pasa a un caso de tipo Reclamo (P-57).
CALL jc_migrar_incidencias(@jc_pendiente);

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_15_100100_datos_iniciales_f2_1', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_15_100100_datos_iniciales_f2_1');

-- =============================================================================
-- CAMBIO 011 - ETIQUETA DE LA VIGENCIA DE INVITACIONES
-- La vigencia de invitacion_dias es la del enlace enviado a un fabricante invitado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 011.1 Etiqueta de invitacion_dias
-- Migracion: 2026_12_16_100000_etiqueta_invitacion_fabricante
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_16_100000_etiqueta_invitacion_fabricante');

UPDATE `configuracion` SET `etiqueta` = 'Vigencia de la invitación a un fabricante (días)'
WHERE @jc_pendiente = 1 AND `clave` = 'invitacion_dias';

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_16_100000_etiqueta_invitacion_fabricante', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_16_100000_etiqueta_invitacion_fabricante');

-- =============================================================================
-- CAMBIO 012 - F2-2: PAGOS AL FABRICANTE Y TRADING
-- Solicitudes de pago al fabricante, ajustes y ordenes de compra nacionales;
-- modulos, permisos y nivel Aprobar de Finanzas en pagos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 012.1 Tablas de pagos al fabricante y trading
-- Migracion: 2026_12_17_100000_crear_pagos_fabricante_trading
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_17_100000_crear_pagos_fabricante_trading');

CREATE TABLE IF NOT EXISTS `solicitudes_pago_fabricante` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'SP-0001',
    `orden_id` bigint unsigned NOT NULL,
    `concepto` enum('Adelanto al taller','Saldo') NOT NULL,
    `monto` decimal(14,2) NOT NULL,
    `nota` varchar(300) DEFAULT NULL,
    `estado` enum('Solicitado','Aprobado','Rechazado','Pagado') NOT NULL DEFAULT 'Solicitado',
    `solicitado_por` bigint unsigned DEFAULT NULL,
    `decidido_por` bigint unsigned DEFAULT NULL,
    `decidido_at` timestamp NULL DEFAULT NULL,
    `motivo_rechazo` varchar(300) DEFAULT NULL,
    `pago_fabricante_id` bigint unsigned DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `solicitudes_pago_fabricante_codigo_unique` (`codigo`),
    UNIQUE KEY `solicitudes_pago_fabricante_pago_fabricante_id_unique` (`pago_fabricante_id`),
    KEY `solicitudes_pago_fabricante_orden_id_foreign` (`orden_id`),
    KEY `solicitudes_pago_fabricante_solicitado_por_foreign` (`solicitado_por`),
    KEY `solicitudes_pago_fabricante_decidido_por_foreign` (`decidido_por`),
    KEY `solicitudes_pago_fabricante_created_by_foreign` (`created_by`),
    KEY `solicitudes_pago_fabricante_updated_by_foreign` (`updated_by`),
    KEY `solicitudes_pago_fabricante_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ajustes_fabricante` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'AJ-0001',
    `orden_id` bigint unsigned NOT NULL,
    `monto` decimal(14,2) NOT NULL COMMENT 'Positivo suma al saldo del fabricante; negativo lo descuenta',
    `motivo` enum('Diferencia de cantidad','Calidad','Devolución','Penalidad','Otro') NOT NULL,
    `detalle` varchar(500) NOT NULL,
    `origen` enum('Manual','Reclamo','Inspección') NOT NULL DEFAULT 'Manual',
    `caso_id` bigint unsigned DEFAULT NULL,
    `estado` enum('Solicitado','Aprobado','Rechazado') NOT NULL DEFAULT 'Solicitado',
    `solicitado_por` bigint unsigned DEFAULT NULL,
    `decidido_por` bigint unsigned DEFAULT NULL,
    `decidido_at` timestamp NULL DEFAULT NULL,
    `motivo_rechazo` varchar(300) DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `ajustes_fabricante_codigo_unique` (`codigo`),
    KEY `ajustes_fabricante_orden_id_foreign` (`orden_id`),
    KEY `ajustes_fabricante_caso_id_foreign` (`caso_id`),
    KEY `ajustes_fabricante_solicitado_por_foreign` (`solicitado_por`),
    KEY `ajustes_fabricante_decidido_por_foreign` (`decidido_por`),
    KEY `ajustes_fabricante_created_by_foreign` (`created_by`),
    KEY `ajustes_fabricante_updated_by_foreign` (`updated_by`),
    KEY `ajustes_fabricante_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ordenes_compra_nacionales` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'ON-0001: orden de compra de JCB al fabricante (modalidad B)',
    `orden_id` bigint unsigned NOT NULL,
    `monto` decimal(14,2) NOT NULL COMMENT 'Costo: valor de la mercadería al emitirla',
    `emitida_por` bigint unsigned DEFAULT NULL,
    `emitida_at` timestamp NOT NULL,
    `factura_fabricante_numero` varchar(40) DEFAULT NULL COMMENT 'Factura del fabricante a JCB',
    `factura_fabricante_ruta` varchar(255) DEFAULT NULL,
    `factura_fabricante_mime` varchar(100) DEFAULT NULL,
    `factura_fabricante_nombre` varchar(200) DEFAULT NULL,
    `propiedad_por` bigint unsigned DEFAULT NULL,
    `propiedad_at` timestamp NULL DEFAULT NULL COMMENT 'La mercadería pasa a ser de JCB',
    `inventario_por` bigint unsigned DEFAULT NULL,
    `inventario_at` timestamp NULL DEFAULT NULL,
    `factura_exportacion_numero` varchar(40) DEFAULT NULL COMMENT 'P-52: emitida en el facturador de JCB',
    `factura_exportacion_ruta` varchar(255) DEFAULT NULL,
    `factura_exportacion_mime` varchar(100) DEFAULT NULL,
    `factura_exportacion_nombre` varchar(200) DEFAULT NULL,
    `factura_exportacion_por` bigint unsigned DEFAULT NULL,
    `factura_exportacion_at` timestamp NULL DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `ordenes_compra_nacionales_codigo_unique` (`codigo`),
    UNIQUE KEY `ordenes_compra_nacionales_orden_id_unique` (`orden_id`),
    KEY `ordenes_compra_nacionales_emitida_por_foreign` (`emitida_por`),
    KEY `ordenes_compra_nacionales_propiedad_por_foreign` (`propiedad_por`),
    KEY `ordenes_compra_nacionales_inventario_por_foreign` (`inventario_por`),
    KEY `ordenes_compra_nacionales_factura_exportacion_por_foreign` (`factura_exportacion_por`),
    KEY `ordenes_compra_nacionales_created_by_foreign` (`created_by`),
    KEY `ordenes_compra_nacionales_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Llaves foraneas
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_caso_id_foreign', 'FOREIGN KEY (`caso_id`) REFERENCES `casos` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_decidido_por_foreign', 'FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_solicitado_por_foreign', 'FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ajustes_fabricante', 'ajustes_fabricante_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_emitida_por_foreign', 'FOREIGN KEY (`emitida_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_factura_exportacion_por_foreign', 'FOREIGN KEY (`factura_exportacion_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_inventario_por_foreign', 'FOREIGN KEY (`inventario_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_propiedad_por_foreign', 'FOREIGN KEY (`propiedad_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes_compra_nacionales', 'ordenes_compra_nacionales_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_decidido_por_foreign', 'FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_pago_fabricante_id_foreign', 'FOREIGN KEY (`pago_fabricante_id`) REFERENCES `pagos_fabricante` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_solicitado_por_foreign', 'FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('solicitudes_pago_fabricante', 'solicitudes_pago_fabricante_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_17_100000_crear_pagos_fabricante_trading', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_17_100000_crear_pagos_fabricante_trading');

-- -----------------------------------------------------------------------------
-- 012.2 Datos: modulos, permisos y nivel de Finanzas en pagos
-- Migracion: 2026_12_17_100100_datos_iniciales_f2_2
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_17_100100_datos_iniciales_f2_2');

-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'trading', 'Compras y trading', '/trading', 'ArrowRightLeft', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'trading');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mis_pagos', 'Mis pagos y saldos', '/mis-pagos', 'Wallet', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mis_pagos');
-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).
UPDATE `modulos` x
JOIN (
    SELECT 1 AS `ord`, 'trading' AS `clave`, 'Compras y trading' AS `nombre`, '/trading' AS `ruta`, 'ArrowRightLeft' AS `icono`, 1 AS `activo`
    UNION ALL SELECT 2, 'mis_pagos', 'Mis pagos y saldos', '/mis-pagos', 'Wallet', 1
) AS v ON x.`clave` = v.`clave`
SET x.`nombre` = v.`nombre`, x.`ruta` = v.`ruta`, x.`icono` = v.`icono`, x.`activo` = v.`activo`, x.`updated_at` = NOW()
WHERE @jc_pendiente = 1;

-- Permisos por rol con su nivel (solo se insertan los que falten)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'compras'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 27, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'trading' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mi taller', 1, 53, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mis_pagos' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);

-- Finanzas aprueba los pagos al fabricante (solo la primera vez; despues lo cambia JCB).
SET @jc_niveles = (SELECT COUNT(*) = 0 FROM `secuencias` WHERE `clave` = 'F2-2-niveles');
UPDATE `rol_modulo` SET `nivel` = 'aprobar', `updated_at` = NOW()
WHERE @jc_niveles = 1
  AND `rol_id` = (SELECT `id` FROM `roles` WHERE `clave` = 'finanzas')
  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'pagos_fabricante');
INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)
SELECT 'F2-2-niveles', 1, NOW(), NOW() FROM DUAL WHERE @jc_niveles = 1;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_17_100100_datos_iniciales_f2_2', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_17_100100_datos_iniciales_f2_2');

-- =============================================================================
-- CAMBIO 013 - APP-7: NOTIFICACIONES PUSH
-- Telefonos con la app que reciben avisos push (Firebase Cloud Messaging).
-- Cada uno queda ligado a la sesion de la app: al cerrarla se borra.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 013.1 Tabla dispositivos
-- Migracion: 2026_12_18_100000_crear_dispositivos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `dispositivos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned NOT NULL,
    `token_acceso_id` bigint unsigned NOT NULL COMMENT 'Sesión de la app: al cerrarla deja de recibir avisos',
    `token_push` varchar(255) NOT NULL COMMENT 'Token de Firebase del teléfono',
    `plataforma` enum('android','ios') NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `dispositivos_token_push_unique` (`token_push`),
    KEY `dispositivos_token_acceso_id_foreign` (`token_acceso_id`),
    KEY `dispositivos_user_id_index` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_fk('dispositivos', 'dispositivos_token_acceso_id_foreign', 'FOREIGN KEY (`token_acceso_id`) REFERENCES `personal_access_tokens` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('dispositivos', 'dispositivos_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_18_100000_crear_dispositivos', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_18_100000_crear_dispositivos');

-- =============================================================================
-- CAMBIO 014 - F2-3: ALMACEN (INSPECCION, KARDEX, AJUSTES Y REVERSOS)
-- Puntos de control configurables e inspeccion de cada recepcion (P-53); lote por
-- recepcion y Kardex por variante (P-54); ajustes y reversos con aprobacion (P-47).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 014.1 Tablas y columnas
-- Migracion: 2026_12_19_100000_crear_almacen_f2_3
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_19_100000_crear_almacen_f2_3');
CREATE TABLE IF NOT EXISTS `puntos_control` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `nombre` varchar(80) NOT NULL,
    `descripcion` varchar(200) DEFAULT NULL COMMENT 'Qué se revisa',
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `puntos_control_nombre_unique` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inspecciones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `recepcion_id` bigint unsigned NOT NULL,
    `orden_id` bigint unsigned NOT NULL,
    `unidades_esperadas` int unsigned NOT NULL COMMENT 'Cantidad de la orden',
    `unidades_recibidas` int unsigned NOT NULL,
    `diferencia` int NOT NULL COMMENT 'Recibidas − esperadas (negativo = faltan)',
    `estado` enum('Conforme','Con observaciones') NOT NULL,
    `responsable_id` bigint unsigned DEFAULT NULL,
    `ajuste_fabricante_id` bigint unsigned DEFAULT NULL COMMENT 'P-53: ajuste sugerido al saldo del fabricante',
    `caso_id` bigint unsigned DEFAULT NULL COMMENT 'P-53: caso abierto por la inspección',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `inspecciones_recepcion_id_unique` (`recepcion_id`),
    KEY `inspecciones_orden_id_foreign` (`orden_id`),
    KEY `inspecciones_responsable_id_foreign` (`responsable_id`),
    KEY `inspecciones_ajuste_fabricante_id_foreign` (`ajuste_fabricante_id`),
    KEY `inspecciones_caso_id_foreign` (`caso_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inspeccion_puntos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `inspeccion_id` bigint unsigned NOT NULL,
    `punto_control_id` bigint unsigned DEFAULT NULL,
    `nombre` varchar(80) NOT NULL COMMENT 'Nombre del punto al momento de inspeccionar',
    `conforme` tinyint(1) NOT NULL,
    `nota` varchar(300) DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `inspeccion_puntos_inspeccion_id_foreign` (`inspeccion_id`),
    KEY `inspeccion_puntos_punto_control_id_foreign` (`punto_control_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_columna('recepciones', 'lote', 'varchar(20) DEFAULT NULL COMMENT ''P-54: lote del Kardex (LT-0001)'' AFTER `orden_id`');
CALL jc_agregar_indice('recepciones', 'recepciones_lote_unique', 'UNIQUE KEY `recepciones_lote_unique` (`lote`)');
CALL jc_agregar_columna('almacen_movimientos', 'color', 'varchar(40) DEFAULT NULL COMMENT ''P-54: variante'' AFTER `tipo`');
CALL jc_agregar_columna('almacen_movimientos', 'talla', 'varchar(20) DEFAULT NULL AFTER `color`');
CALL jc_agregar_columna('almacen_movimientos', 'recepcion_id', 'bigint unsigned DEFAULT NULL COMMENT ''P-54: lote'' AFTER `talla`');
CALL jc_agregar_columna('almacen_movimientos', 'signo', 'tinyint NOT NULL DEFAULT ''1'' COMMENT ''+1 entra, −1 sale'' AFTER `cantidad`');
CALL jc_agregar_columna('almacen_movimientos', 'estado', 'enum(''Aplicado'',''Por aprobar'',''Rechazado'') NOT NULL DEFAULT ''Aplicado'' COMMENT ''Ajustes y reversos esperan la aprobación; solo los aplicados cuentan en el saldo'' AFTER `signo`');
CALL jc_agregar_columna('almacen_movimientos', 'motivo', 'varchar(255) DEFAULT NULL COMMENT ''Ajustes y reversos'' AFTER `detalle`');
CALL jc_agregar_columna('almacen_movimientos', 'revierte_id', 'bigint unsigned DEFAULT NULL COMMENT ''Movimiento que este reverso anula'' AFTER `motivo`');
CALL jc_agregar_columna('almacen_movimientos', 'decidido_por', 'bigint unsigned DEFAULT NULL AFTER `registrado_por`');
CALL jc_agregar_columna('almacen_movimientos', 'decidido_at', 'timestamp NULL DEFAULT NULL AFTER `decidido_por`');
CALL jc_agregar_columna('almacen_movimientos', 'motivo_rechazo', 'varchar(300) DEFAULT NULL AFTER `decidido_at`');
CALL jc_agregar_indice('almacen_movimientos', 'almacen_movimientos_orden_id_color_talla_index', 'INDEX `almacen_movimientos_orden_id_color_talla_index` (`orden_id`, `color`, `talla`)');
ALTER TABLE `almacen_movimientos` MODIFY `tipo` enum('Ingreso','Salida a despacho','Ajuste','Reverso') NOT NULL;

CALL jc_agregar_fk('inspecciones', 'inspecciones_ajuste_fabricante_id_foreign', 'FOREIGN KEY (`ajuste_fabricante_id`) REFERENCES `ajustes_fabricante` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('inspecciones', 'inspecciones_caso_id_foreign', 'FOREIGN KEY (`caso_id`) REFERENCES `casos` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('inspecciones', 'inspecciones_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('inspecciones', 'inspecciones_recepcion_id_foreign', 'FOREIGN KEY (`recepcion_id`) REFERENCES `recepciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('inspecciones', 'inspecciones_responsable_id_foreign', 'FOREIGN KEY (`responsable_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('inspeccion_puntos', 'inspeccion_puntos_inspeccion_id_foreign', 'FOREIGN KEY (`inspeccion_id`) REFERENCES `inspecciones` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('inspeccion_puntos', 'inspeccion_puntos_punto_control_id_foreign', 'FOREIGN KEY (`punto_control_id`) REFERENCES `puntos_control` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_recepcion_id_foreign', 'FOREIGN KEY (`recepcion_id`) REFERENCES `recepciones` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_revierte_id_foreign', 'FOREIGN KEY (`revierte_id`) REFERENCES `almacen_movimientos` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('almacen_movimientos', 'almacen_movimientos_decidido_por_foreign', 'FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_19_100000_crear_almacen_f2_3', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_19_100000_crear_almacen_f2_3');

-- -----------------------------------------------------------------------------
-- 014.2 Datos: puntos de control, lotes, signo de las salidas y nombres de menu
-- Migracion: 2026_12_19_100100_datos_iniciales_f2_3
-- -----------------------------------------------------------------------------
SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '2026_12_19_100100_datos_iniciales_f2_3');
-- Puntos de control iniciales, solo si la lista está vacía.
INSERT INTO `puntos_control` (`nombre`, `descripcion`, `activo`, `orden`, `created_at`, `updated_at`)
SELECT x.`nombre`, x.`descripcion`, 1, x.`orden`, NOW(), NOW() FROM (
    SELECT 'Costuras' AS `nombre`, 'Puntadas parejas, sin hilos sueltos ni costuras abiertas.' AS `descripcion`, 1 AS `orden`
    UNION ALL SELECT 'Tallas', 'Medidas y etiqueta de talla según la ficha del producto.', 2
    UNION ALL SELECT 'Etiquetas', 'Etiquetas de marca, composición y cuidado completas y legibles.', 3
    UNION ALL SELECT 'Empaque', 'Prendas dobladas, embolsadas y en cajas rotuladas sin daños.', 4
) x WHERE NOT EXISTS (SELECT 1 FROM `puntos_control`);

-- Lote (LT-0001) para las recepciones que no lo tienen, en orden de registro.
SET @jc_lt = (SELECT COALESCE(MAX(`ultimo`), 0) FROM `secuencias` WHERE `clave` = 'LT');
UPDATE `recepciones` r
JOIN (SELECT `id`, ROW_NUMBER() OVER (ORDER BY `id`) AS `n` FROM `recepciones` WHERE `lote` IS NULL) x ON x.`id` = r.`id`
SET r.`lote` = CONCAT('LT-', LPAD(@jc_lt + x.`n`, 4, '0'));
INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)
SELECT 'LT', COALESCE(MAX(CAST(SUBSTRING(`lote`, 4) AS UNSIGNED)), 0), NOW(), NOW() FROM `recepciones` WHERE `lote` IS NOT NULL
ON DUPLICATE KEY UPDATE `ultimo` = GREATEST(`secuencias`.`ultimo`, VALUES(`ultimo`)), `updated_at` = NOW();

-- Movimientos anteriores: las salidas restan (una sola vez) y cada movimiento va al lote de la recepción de su orden.
UPDATE `almacen_movimientos` SET `signo` = -1 WHERE @jc_pendiente AND `tipo` = 'Salida a despacho' AND `signo` = 1;
UPDATE `almacen_movimientos` m JOIN `recepciones` r ON r.`orden_id` = m.`orden_id` SET m.`recepcion_id` = r.`id` WHERE m.`recepcion_id` IS NULL;

-- Nombres de menú del prototipo (una sola vez).
UPDATE `modulos` SET `nombre` = 'Recepción e inspección', `updated_at` = NOW() WHERE @jc_pendiente AND `clave` = 'recepcion';
UPDATE `modulos` SET `nombre` = 'Almacén e inventario', `updated_at` = NOW() WHERE @jc_pendiente AND `clave` = 'almacen';

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_19_100100_datos_iniciales_f2_3', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_19_100100_datos_iniciales_f2_3');

-- =============================================================================
-- CAMBIO 015 - F2-4: EXPORTACION (CONSOLIDADOS, DOCUMENTOS Y TRAMOS)
-- Consolidados con ordenes del mismo destino y via (P-55), documentos de
-- exportacion y tracking por tramos configurables por via (P-56); modulos
-- «Consolidacion y exportacion» (JCB) y «Seguimiento de exportacion» (comprador).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 015.1 Tablas
-- Migracion: 2026_12_20_100000_crear_exportacion_f2_4
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tramos_exportacion` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `via` enum('Aérea','Marítima','Terrestre') NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `tramos_exportacion_via_nombre_unique` (`via`,`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consolidados` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'C-0001',
    `via` enum('Aérea','Marítima','Terrestre') NOT NULL,
    `destino` varchar(160) NOT NULL COMMENT 'Ciudad de los compradores (P-55)',
    `bultos` int unsigned DEFAULT NULL,
    `peso_kg` decimal(10,2) DEFAULT NULL,
    `volumen_m3` decimal(8,2) DEFAULT NULL,
    `transportista` varchar(160) DEFAULT NULL,
    `guia` varchar(80) DEFAULT NULL COMMENT 'Guía aérea, conocimiento de embarque o guía terrestre',
    `estado` enum('En preparación','En tránsito','Entregado') NOT NULL DEFAULT 'En preparación',
    `tramos` json NOT NULL COMMENT 'Tramos de la vía al crearlo; el último es «Entregado al comprador»',
    `tramo_actual` smallint unsigned NOT NULL DEFAULT '0' COMMENT 'Índice en tramos',
    `observaciones` varchar(1000) DEFAULT NULL,
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `consolidados_codigo_unique` (`codigo`),
    KEY `consolidados_created_by_foreign` (`created_by`),
    KEY `consolidados_updated_by_foreign` (`updated_by`),
    KEY `consolidados_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consolidado_orden` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `consolidado_id` bigint unsigned NOT NULL,
    `orden_id` bigint unsigned NOT NULL COMMENT 'Una orden viaja en un solo consolidado',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `consolidado_orden_orden_id_unique` (`orden_id`),
    KEY `consolidado_orden_consolidado_id_foreign` (`consolidado_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consolidado_tramos` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `consolidado_id` bigint unsigned NOT NULL,
    `indice` smallint unsigned NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `fecha` date NOT NULL,
    `nota` varchar(300) DEFAULT NULL,
    `registrado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `consolidado_tramos_consolidado_id_foreign` (`consolidado_id`),
    KEY `consolidado_tramos_registrado_por_foreign` (`registrado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `documentos_exportacion` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `consolidado_id` bigint unsigned NOT NULL,
    `tipo` enum('factura_exportacion','guia_nacional','guia_internacional','certificado_origen') NOT NULL,
    `numero` varchar(80) DEFAULT NULL,
    `fecha` date DEFAULT NULL,
    `ruta` varchar(255) NOT NULL COMMENT 'Disco privado',
    `mime` varchar(100) NOT NULL,
    `nombre` varchar(200) NOT NULL,
    `subido_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `documentos_exportacion_consolidado_id_tipo_unique` (`consolidado_id`,`tipo`),
    KEY `documentos_exportacion_subido_por_foreign` (`subido_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_fk('consolidados', 'consolidados_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consolidados', 'consolidados_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consolidado_orden', 'consolidado_orden_consolidado_id_foreign', 'FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('consolidado_orden', 'consolidado_orden_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)');
CALL jc_agregar_fk('consolidado_tramos', 'consolidado_tramos_consolidado_id_foreign', 'FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('consolidado_tramos', 'consolidado_tramos_registrado_por_foreign', 'FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('documentos_exportacion', 'documentos_exportacion_consolidado_id_foreign', 'FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE');
CALL jc_agregar_fk('documentos_exportacion', 'documentos_exportacion_subido_por_foreign', 'FOREIGN KEY (`subido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_20_100000_crear_exportacion_f2_4', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_20_100000_crear_exportacion_f2_4');

-- -----------------------------------------------------------------------------
-- 015.2 Datos: tramos por via, modulos y permisos
-- Migracion: 2026_12_20_100100_datos_iniciales_f2_4
-- -----------------------------------------------------------------------------
-- Tramos por via (solo si la via no tiene ninguno; despues los cambia JCB en Configuracion)
INSERT INTO `tramos_exportacion` (`via`, `nombre`, `activo`, `orden`, `created_at`, `updated_at`)
SELECT 'Aérea', x.`nombre`, 1, x.`orden`, NOW(), NOW() FROM (
    SELECT 'Preparación en Lima' AS `nombre`, 1 AS `orden`
    UNION ALL SELECT 'Salida del aeropuerto de Lima', 2
    UNION ALL SELECT 'Tránsito por tercer país (Panamá)', 3
    UNION ALL SELECT 'Llegada a Venezuela', 4
) x WHERE NOT EXISTS (SELECT 1 FROM `tramos_exportacion` WHERE `via` = 'Aérea');
INSERT INTO `tramos_exportacion` (`via`, `nombre`, `activo`, `orden`, `created_at`, `updated_at`)
SELECT 'Marítima', x.`nombre`, 1, x.`orden`, NOW(), NOW() FROM (
    SELECT 'Preparación en Lima' AS `nombre`, 1 AS `orden`
    UNION ALL SELECT 'Embarque en el Callao', 2
    UNION ALL SELECT 'Tránsito internacional', 3
    UNION ALL SELECT 'Arribo a La Guaira', 4
) x WHERE NOT EXISTS (SELECT 1 FROM `tramos_exportacion` WHERE `via` = 'Marítima');
INSERT INTO `tramos_exportacion` (`via`, `nombre`, `activo`, `orden`, `created_at`, `updated_at`)
SELECT 'Terrestre', x.`nombre`, 1, x.`orden`, NOW(), NOW() FROM (
    SELECT 'Preparación en Lima' AS `nombre`, 1 AS `orden`
    UNION ALL SELECT 'Salida de Lima', 2
    UNION ALL SELECT 'Paso de frontera (Tumbes, Cúcuta)', 3
    UNION ALL SELECT 'Llegada a Venezuela', 4
) x WHERE NOT EXISTS (SELECT 1 FROM `tramos_exportacion` WHERE `via` = 'Terrestre');
-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'exportacion', 'Consolidación y exportación', '/exportacion', 'Ship', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'exportacion');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'seguimiento', 'Seguimiento de exportación', '/seguimiento-exportacion', 'MapPinned', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'seguimiento');
-- Permisos por rol con su nivel (solo se insertan los que falten)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 45, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'exportacion' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 45, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'exportacion' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 45, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'exportacion' WHERE r.`clave` = 'exportaciones'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Operación', 1, 45, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'exportacion' WHERE r.`clave` = 'almacen'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Mis compras', 2, 17, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'seguimiento' WHERE r.`clave` = 'comprador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_20_100100_datos_iniciales_f2_4', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_20_100100_datos_iniciales_f2_4');

-- =============================================================================
-- CAMBIO 016 - F2-5: MEMBRESIAS Y PUBLICIDAD
-- Cobros por transferencia con voucher (membresia y publicidad), cupones (P-46),
-- tipo de cambio para pagar en soles (P-44), vencimiento del plan pagado
-- (plan_hasta) y espacios de publicidad contratados por los fabricantes (P-48).
-- Las solicitudes de cambio de plan de la Fase 1 se copian a cobros.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 016.1 Tablas y columnas
-- Migracion: 2026_12_21_100000_crear_membresias_publicidad_f2_5
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tipos_cambio` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `fecha` date NOT NULL,
    `valor` decimal(8,4) NOT NULL COMMENT 'Soles por 1 US$',
    `registrado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `tipos_cambio_fecha_unique` (`fecha`),
    KEY `tipos_cambio_registrado_por_foreign` (`registrado_por`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cupones` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(30) NOT NULL COMMENT 'En mayúsculas',
    `descripcion` varchar(160) NOT NULL,
    `porcentaje` decimal(5,2) NOT NULL,
    `desde` date DEFAULT NULL,
    `hasta` date DEFAULT NULL,
    `usos_maximos` int unsigned DEFAULT NULL COMMENT 'Empresas distintas; nulo = sin límite',
    `aplica_a` enum('comprador','fabricante','ambos') NOT NULL DEFAULT 'ambos',
    `todos_los_cobros` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'La misma empresa lo puede usar en cada pago',
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `cupones_codigo_unique` (`codigo`),
    KEY `cupones_created_by_foreign` (`created_by`),
    KEY `cupones_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cobros` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'CB-0001',
    `empresa_type` varchar(255) NOT NULL,
    `empresa_id` bigint unsigned NOT NULL,
    `concepto` enum('membresia','publicidad') NOT NULL,
    `plan_id` bigint unsigned DEFAULT NULL COMMENT 'Plan pagado (membresía)',
    `plan_actual_id` bigint unsigned DEFAULT NULL COMMENT 'Plan que tenía al pedirlo',
    `meses` tinyint unsigned DEFAULT NULL,
    `precio` decimal(10,2) NOT NULL COMMENT 'US$ sin impuesto: precio × meses o precio por día × días',
    `cupon_id` bigint unsigned DEFAULT NULL,
    `descuento` decimal(10,2) NOT NULL DEFAULT '0.00',
    `monto` decimal(10,2) NOT NULL COMMENT 'US$ a pagar',
    `moneda` char(3) NOT NULL DEFAULT 'USD' COMMENT 'USD o PEN',
    `tipo_cambio` decimal(8,4) DEFAULT NULL COMMENT 'Usado si se paga en soles',
    `monto_moneda` decimal(12,2) NOT NULL COMMENT 'Monto en la moneda de pago',
    `medio` enum('transferencia','tarjeta') NOT NULL DEFAULT 'transferencia',
    `estado` enum('Pendiente','Aprobado','Rechazado','Anulado') NOT NULL DEFAULT 'Pendiente',
    `referencia` varchar(120) DEFAULT NULL,
    `fecha_pago` date DEFAULT NULL,
    `comprobante_ruta` varchar(255) DEFAULT NULL COMMENT 'Disco privado',
    `comprobante_mime` varchar(100) DEFAULT NULL,
    `comprobante_nombre` varchar(200) DEFAULT NULL,
    `pasarela_id` varchar(120) DEFAULT NULL COMMENT 'Reservado para la pasarela (P-43)',
    `nota` varchar(255) DEFAULT NULL COMMENT 'Motivo del rechazo',
    `vigente_desde` date DEFAULT NULL COMMENT 'Membresía: periodo que cubrió al aprobarse',
    `vigente_hasta` date DEFAULT NULL,
    `solicitado_por` bigint unsigned DEFAULT NULL,
    `resuelto_por` bigint unsigned DEFAULT NULL,
    `resuelto_at` timestamp NULL DEFAULT NULL,
    `solicitud_plan_id` bigint unsigned DEFAULT NULL COMMENT 'Copia de una solicitud de la Fase 1',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `cobros_codigo_unique` (`codigo`),
    UNIQUE KEY `cobros_solicitud_plan_id_unique` (`solicitud_plan_id`),
    KEY `cobros_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `cobros_plan_id_foreign` (`plan_id`),
    KEY `cobros_plan_actual_id_foreign` (`plan_actual_id`),
    KEY `cobros_cupon_id_foreign` (`cupon_id`),
    KEY `cobros_solicitado_por_foreign` (`solicitado_por`),
    KEY `cobros_resuelto_por_foreign` (`resuelto_por`),
    KEY `cobros_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `espacios_publicidad` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `ubicacion` enum('banner','categoria','busqueda') NOT NULL,
    `nombre` varchar(120) NOT NULL,
    `descripcion` varchar(255) DEFAULT NULL,
    `cupos` smallint unsigned NOT NULL COMMENT 'Marcas a la vez (por categoría, si es por categoría)',
    `precio_dia` decimal(10,2) NOT NULL COMMENT 'US$ sin impuesto',
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `espacios_publicidad_ubicacion_unique` (`ubicacion`),
    KEY `espacios_publicidad_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contrataciones_publicidad` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `codigo` varchar(20) NOT NULL COMMENT 'PB-0001',
    `espacio_id` bigint unsigned NOT NULL,
    `fabricante_id` bigint unsigned NOT NULL,
    `categoria_id` bigint unsigned DEFAULT NULL COMMENT 'Solo en el destacado por categoría',
    `desde` date NOT NULL,
    `hasta` date NOT NULL,
    `dias` smallint unsigned NOT NULL,
    `precio_dia` decimal(10,2) NOT NULL,
    `cobro_id` bigint unsigned DEFAULT NULL,
    `estado` enum('Solicitado','Aprobado','Activo','Vencido','Rechazado','Cancelado') NOT NULL DEFAULT 'Solicitado',
    `orden` smallint unsigned DEFAULT NULL COMMENT 'Lo fija JCB; nulo = rota',
    `nota` varchar(255) DEFAULT NULL,
    `solicitado_por` bigint unsigned DEFAULT NULL,
    `resuelto_por` bigint unsigned DEFAULT NULL,
    `resuelto_at` timestamp NULL DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `contrataciones_publicidad_codigo_unique` (`codigo`),
    KEY `contrataciones_publicidad_fabricante_id_foreign` (`fabricante_id`),
    KEY `contrataciones_publicidad_categoria_id_foreign` (`categoria_id`),
    KEY `contrataciones_publicidad_cobro_id_foreign` (`cobro_id`),
    KEY `contrataciones_publicidad_solicitado_por_foreign` (`solicitado_por`),
    KEY `contrataciones_publicidad_resuelto_por_foreign` (`resuelto_por`),
    KEY `contrataciones_publicidad_espacio_id_desde_hasta_index` (`espacio_id`,`desde`,`hasta`),
    KEY `contrataciones_publicidad_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_fk('tipos_cambio', 'tipos_cambio_registrado_por_foreign', 'FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('cupones', 'cupones_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('cupones', 'cupones_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('cobros', 'cobros_cupon_id_foreign', 'FOREIGN KEY (`cupon_id`) REFERENCES `cupones` (`id`)');
CALL jc_agregar_fk('cobros', 'cobros_plan_actual_id_foreign', 'FOREIGN KEY (`plan_actual_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('cobros', 'cobros_plan_id_foreign', 'FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)');
CALL jc_agregar_fk('cobros', 'cobros_resuelto_por_foreign', 'FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('cobros', 'cobros_solicitado_por_foreign', 'FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('cobros', 'cobros_solicitud_plan_id_foreign', 'FOREIGN KEY (`solicitud_plan_id`) REFERENCES `solicitudes_plan` (`id`)');
CALL jc_agregar_fk('espacios_publicidad', 'espacios_publicidad_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_categoria_id_foreign', 'FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`)');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_cobro_id_foreign', 'FOREIGN KEY (`cobro_id`) REFERENCES `cobros` (`id`)');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_espacio_id_foreign', 'FOREIGN KEY (`espacio_id`) REFERENCES `espacios_publicidad` (`id`)');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_fabricante_id_foreign', 'FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_resuelto_por_foreign', 'FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('contrataciones_publicidad', 'contrataciones_publicidad_solicitado_por_foreign', 'FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');

CALL jc_agregar_columna('compradores', 'plan_hasta', 'date DEFAULT NULL COMMENT ''Vence el plan pagado; nulo = no vence'' AFTER `plan_base_id`');
CALL jc_agregar_columna('fabricantes', 'plan_hasta', 'date DEFAULT NULL COMMENT ''Vence el plan pagado; nulo = no vence'' AFTER `plan_base_id`');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_21_100000_crear_membresias_publicidad_f2_5', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_21_100000_crear_membresias_publicidad_f2_5');

-- -----------------------------------------------------------------------------
-- 016.2 Datos: espacios, modulos, permisos y copia de las solicitudes de plan
-- Migracion: 2026_12_21_100100_datos_iniciales_f2_5
-- -----------------------------------------------------------------------------
-- Espacios de publicidad (solo los que falten; despues los cambia JCB en Publicidad).
-- Precios de referencia: JCB los fija antes de usarlos.
INSERT INTO `espacios_publicidad` (`ubicacion`, `nombre`, `descripcion`, `cupos`, `precio_dia`, `activo`, `created_at`, `updated_at`)
SELECT 'banner', 'Banner del catálogo', 'Arriba del catálogo del comprador, rotativo.', 3, 10, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `espacios_publicidad` WHERE `ubicacion` = 'banner');
INSERT INTO `espacios_publicidad` (`ubicacion`, `nombre`, `descripcion`, `cupos`, `precio_dia`, `activo`, `created_at`, `updated_at`)
SELECT 'categoria', 'Destacado por categoría', 'Primera marca al filtrar por una categoría.', 1, 8, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `espacios_publicidad` WHERE `ubicacion` = 'categoria');
INSERT INTO `espacios_publicidad` (`ubicacion`, `nombre`, `descripcion`, `cupos`, `precio_dia`, `activo`, `created_at`, `updated_at`)
SELECT 'busqueda', 'Primeros resultados de búsqueda', 'Tus productos primero cuando coinciden con lo que busca el comprador.', 5, 5, 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `espacios_publicidad` WHERE `ubicacion` = 'busqueda');
-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'publicidad', 'Publicidad', '/publicidad', 'Megaphone', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'publicidad');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'mi_publicidad', 'Mi publicidad', '/mi-publicidad', 'Megaphone', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'mi_publicidad');
-- Permisos por rol con su nivel (solo se insertan los que falten)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 35, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'publicidad' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 35, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'publicidad' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 35, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'publicidad' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 35, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'publicidad' WHERE r.`clave` = 'finanzas'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Cuenta', 2, 22, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'mi_publicidad' WHERE r.`clave` = 'fabricante'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
-- Finanzas aprueba los cobros de membresia (flujo 3.1). Solo la primera vez:
-- despues lo cambia JCB en Equipo y permisos.
SET @jc_niveles_f25 = NOT EXISTS (SELECT 1 FROM `secuencias` WHERE `clave` = 'F2-5-niveles');
UPDATE `rol_modulo` rm JOIN `roles` r ON r.`id` = rm.`rol_id` JOIN `modulos` m ON m.`id` = rm.`modulo_id`
SET rm.`nivel` = 'aprobar' WHERE @jc_niveles_f25 AND r.`clave` = 'finanzas' AND m.`clave` = 'membresias';
INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)
SELECT 'F2-5-niveles', 1, NOW(), NOW() FROM DUAL WHERE @jc_niveles_f25;
-- Copia de las solicitudes de cambio de plan a cobros (un mes, sin voucher). Solo las que falten.
SET @jc_tasa = COALESCE((SELECT CAST(`valor` AS DECIMAL(6,2)) FROM `configuracion` WHERE `clave` = 'impuesto_tasa'), 0);
INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`) SELECT 'CB', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `secuencias` WHERE `clave` = 'CB');
SET @jc_cb = (SELECT `ultimo` FROM `secuencias` WHERE `clave` = 'CB');
INSERT INTO `cobros` (`codigo`, `empresa_type`, `empresa_id`, `concepto`, `plan_id`, `plan_actual_id`, `meses`, `precio`, `descuento`,
    `monto`, `moneda`, `monto_moneda`, `medio`, `estado`, `referencia`, `fecha_pago`, `nota`, `solicitado_por`, `resuelto_por`,
    `resuelto_at`, `solicitud_plan_id`, `created_at`, `updated_at`)
SELECT CONCAT('CB-', LPAD(@jc_cb + x.`n`, 4, '0')), s.`empresa_type`, s.`empresa_id`, 'membresia', s.`plan_id`, s.`plan_actual_id`, 1,
    x.`precio`, 0, x.`precio`, 'USD', x.`precio`, 'transferencia',
    CASE s.`estado` WHEN 'Aplicada' THEN 'Aprobado' WHEN 'Rechazada' THEN 'Rechazado' ELSE 'Pendiente' END,
    s.`referencia_pago`, DATE(s.`resuelto_at`), s.`nota`, s.`solicitado_por`, s.`resuelto_por`, s.`resuelto_at`, s.`id`,
    s.`created_at`, s.`updated_at`
FROM `solicitudes_plan` s
JOIN (SELECT sp.`id`, ROW_NUMBER() OVER (ORDER BY sp.`id`) AS `n`,
             IF(p.`precio_incluye_impuesto`, ROUND(p.`precio_mensual` / (1 + @jc_tasa / 100), 2), ROUND(p.`precio_mensual`, 2)) AS `precio`
      FROM `solicitudes_plan` sp JOIN `planes` p ON p.`id` = sp.`plan_id`
      WHERE NOT EXISTS (SELECT 1 FROM `cobros` c WHERE c.`solicitud_plan_id` = sp.`id`)) x ON x.`id` = s.`id`;
UPDATE `secuencias` SET `ultimo` = GREATEST(`ultimo`, COALESCE((SELECT MAX(CAST(SUBSTRING(`codigo`, 4) AS UNSIGNED)) FROM `cobros`), 0)),
    `updated_at` = NOW() WHERE `clave` = 'CB';

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_21_100100_datos_iniciales_f2_5', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_21_100100_datos_iniciales_f2_5');

-- =============================================================================
-- CAMBIO 017 - F2-6: ATENCION Y COMUNICACION
-- Asistente de ayuda con base de conocimiento y derivacion a ticket (P-49),
-- WhatsApp Business por evento con opt-in e historial, en modo prueba hasta
-- tener la cuenta de Meta (P-50). Los indicadores de la Fase 2 no cambian la base.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 017.1 Tablas y columnas
-- Migracion: 2026_12_22_100000_crear_atencion_whatsapp_f2_6
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `conocimiento` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `pregunta` varchar(200) NOT NULL COMMENT 'Título que ve el usuario',
    `palabras_clave` varchar(500) NOT NULL COMMENT 'Separadas por espacio o coma, sin tildes',
    `respuesta` text NOT NULL COMMENT 'Admite {videos}: límites de video de los planes',
    `aplica_a` enum('comprador','fabricante','ambos') NOT NULL DEFAULT 'ambos',
    `activo` tinyint(1) NOT NULL DEFAULT '1',
    `orden` smallint unsigned NOT NULL DEFAULT '0',
    `created_by` bigint unsigned DEFAULT NULL,
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    `deleted_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `conocimiento_created_by_foreign` (`created_by`),
    KEY `conocimiento_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consultas_asistente` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned DEFAULT NULL,
    `empresa_type` varchar(255) DEFAULT NULL,
    `empresa_id` bigint unsigned DEFAULT NULL,
    `pregunta` varchar(500) NOT NULL,
    `conocimiento_id` bigint unsigned DEFAULT NULL COMMENT 'Respuesta dada; nulo = sin respuesta',
    `util` tinyint(1) DEFAULT NULL COMMENT '¿Te sirvió?',
    `ticket_id` bigint unsigned DEFAULT NULL COMMENT 'Derivada a un asesor',
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `consultas_asistente_user_id_foreign` (`user_id`),
    KEY `consultas_asistente_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
    KEY `consultas_asistente_conocimiento_id_foreign` (`conocimiento_id`),
    KEY `consultas_asistente_ticket_id_foreign` (`ticket_id`),
    KEY `consultas_asistente_created_at_index` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `plantillas_whatsapp` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `evento` varchar(60) NOT NULL COMMENT 'Evento de aviso (config/notificaciones.php)',
    `nombre_meta` varchar(100) NOT NULL COMMENT 'Nombre de la plantilla aprobada en Meta',
    `idioma` varchar(10) NOT NULL DEFAULT 'es',
    `texto` varchar(1000) NOT NULL COMMENT 'Admite {nombre} y {aviso}',
    `activo` tinyint(1) NOT NULL DEFAULT '0',
    `updated_by` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `plantillas_whatsapp_evento_unique` (`evento`),
    KEY `plantillas_whatsapp_updated_by_foreign` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mensajes_whatsapp` (
    `id` bigint unsigned NOT NULL AUTO_INCREMENT,
    `user_id` bigint unsigned DEFAULT NULL COMMENT 'Nulo = mensaje de prueba de JCB',
    `telefono` varchar(20) NOT NULL,
    `evento` varchar(60) DEFAULT NULL,
    `texto` varchar(1200) NOT NULL,
    `estado` enum('Simulado','Enviado','Fallido') NOT NULL,
    `error` varchar(500) DEFAULT NULL,
    `id_meta` varchar(120) DEFAULT NULL,
    `prueba` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Enviado desde «Enviar mensaje de prueba»',
    `enviado_por` bigint unsigned DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `mensajes_whatsapp_user_id_foreign` (`user_id`),
    KEY `mensajes_whatsapp_enviado_por_foreign` (`enviado_por`),
    KEY `mensajes_whatsapp_created_at_index` (`created_at`),
    KEY `mensajes_whatsapp_estado_index` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CALL jc_agregar_fk('conocimiento', 'conocimiento_created_by_foreign', 'FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('conocimiento', 'conocimiento_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consultas_asistente', 'consultas_asistente_conocimiento_id_foreign', 'FOREIGN KEY (`conocimiento_id`) REFERENCES `conocimiento` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consultas_asistente', 'consultas_asistente_ticket_id_foreign', 'FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('consultas_asistente', 'consultas_asistente_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('plantillas_whatsapp', 'plantillas_whatsapp_updated_by_foreign', 'FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('mensajes_whatsapp', 'mensajes_whatsapp_enviado_por_foreign', 'FOREIGN KEY (`enviado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('mensajes_whatsapp', 'mensajes_whatsapp_user_id_foreign', 'FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_columna('users', 'whatsapp', 'varchar(20) DEFAULT NULL COMMENT ''Número en formato internacional (+58...)'' AFTER `email`');
CALL jc_agregar_columna('users', 'whatsapp_aceptado_at', 'timestamp NULL DEFAULT NULL COMMENT ''Aceptó recibir WhatsApp; nulo = no recibe'' AFTER `whatsapp`');
CALL jc_agregar_columna('preferencias_notificacion', 'whatsapp', 'tinyint(1) NOT NULL DEFAULT ''0'' AFTER `correo`');
-- consentimientos admite «whatsapp» (repetible: la lista completa se vuelve a declarar)
ALTER TABLE `consentimientos` MODIFY `documento` enum('terminos','privacidad','whatsapp') NOT NULL;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_22_100000_crear_atencion_whatsapp_f2_6', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_22_100000_crear_atencion_whatsapp_f2_6');

-- -----------------------------------------------------------------------------
-- 017.2 Datos: base de conocimiento, plantillas, modulos y permisos
-- Migracion: 2026_12_22_100100_datos_iniciales_f2_6
-- -----------------------------------------------------------------------------
-- Base de conocimiento inicial (solo si está vacía; después la edita JCB en «Asistente de ayuda»)
INSERT INTO `conocimiento` (`pregunta`, `palabras_clave`, `respuesta`, `aplica_a`, `activo`, `orden`, `created_at`, `updated_at`)
SELECT x.`pregunta`, x.`palabras_clave`, x.`respuesta`, x.`aplica_a`, 1, x.`orden`, NOW(), NOW() FROM (
    SELECT '¿Cómo funciona el anticipo?' AS `pregunta`, 'anticipo adelanto abono pago comprobante voucher' AS `palabras_clave`, 'Registras el anticipo en «Mis anticipos» con su comprobante. JCB lo verifica y lo vincula a una sola orden. Con el anticipo confirmado se inicia la producción.' AS `respuesta`, 'comprador' AS `aplica_a`, 1 AS `orden`
    UNION ALL SELECT '¿Puedo contactar al fabricante por fuera de la plataforma?', 'contactar contacto telefono correo directo fuera whatsapp fabricante', 'No durante la operación. El chat protegido retiene teléfonos, correos y enlaces para proteger a ambas partes.', 'ambos', 2
    UNION ALL SELECT '¿Qué es la modalidad A y B?', 'modalidad intermediacion trading comision margen', 'A: JCB intermedia y cobra una comisión. B: JCB compra al fabricante y revende, con un margen. Se elige al aceptar la cotización y no puede cambiarse.', 'ambos', 3
    UNION ALL SELECT '¿Cómo sé qué pasa con mi pedido?', 'pedido orden estado hitos avance produccion seguimiento', 'Cada orden muestra seis hitos TRADE PROTECT con fechas y evidencias, y recibes un aviso en cada avance.', 'ambos', 4
    UNION ALL SELECT '¿Qué hago si hay un problema con la mercadería?', 'reclamo problema devolucion defecto calidad faltante', 'Abre un reclamo desde la orden o en «Reclamos y devoluciones» dentro de las {horas_reclamo} horas de la entrega. Cada caso tiene un responsable y un plazo de respuesta en días hábiles.', 'ambos', 5
    UNION ALL SELECT '¿Puedo cancelar una orden?', 'cancelar cancelacion anular pedido orden', 'Sí, antes del despacho: solicítalo en «Reclamos y devoluciones». Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. Después del despacho corresponde una devolución.', 'ambos', 6
    UNION ALL SELECT '¿Cómo pago o renuevo mi plan?', 'membresia plan pagar renovar premium business pro vencimiento', 'En «Mi membresía» eliges el plan, los meses, la moneda y un cupón si tienes. Transfieres a la cuenta de JCB y subes el voucher. JCB activa el plan al verificar el pago y te avisa antes de que venza.', 'ambos', 7
    UNION ALL SELECT '¿Tengo un cupón de descuento, dónde lo uso?', 'cupon descuento codigo promocion', 'Al pagar tu plan en «Mi membresía», escribe el código en «Cupón» y pulsa «Aplicar». El descuento se aplica al total del pago.', 'ambos', 8
    UNION ALL SELECT '¿Dónde veo por dónde va mi mercadería?', 'envio tracking exportacion llegada transito despacho tramo consolidado', '«Seguimiento de exportación» muestra el tramo en que va cada orden, desde la preparación en Lima hasta la entrega.', 'comprador', 9
    UNION ALL SELECT '¿Cómo pido una cotización?', 'cotizacion cotizar precio solicitar presupuesto', 'Abre el producto en el catálogo y pulsa «Solicitar cotización». El fabricante responde con su precio y plazo, y lo ves en «Mis cotizaciones».', 'comprador', 10
    UNION ALL SELECT '¿Cuánto puede durar el video de un producto?', 'video duracion minutos segundos', 'La duración máxima depende de tu plan: {videos}.', 'fabricante', 11
    UNION ALL SELECT '¿Cómo destaco mi marca en el catálogo?', 'publicidad destacar anuncio banner posicionamiento visibilidad', 'En «Mi publicidad» contratas el banner del catálogo, el destacado de una categoría o los primeros resultados de búsqueda, por 7, 15 o 30 días. JCB lo activa al verificar el pago.', 'fabricante', 12
    UNION ALL SELECT '¿Cuándo me paga JCB?', 'pago cobro saldo me pagan transferencia', '«Mis pagos y saldos» muestra lo que JCB te paga por cada orden, los ajustes y los comprobantes.', 'fabricante', 13
    UNION ALL SELECT '¿Puedo recibir los avisos por WhatsApp?', 'whatsapp mensajes avisos notificaciones celular', 'Sí. En «Mi cuenta y seguridad», pestaña Notificaciones, registra tu número de WhatsApp, acepta recibir mensajes y elige qué avisos te llegan.', 'ambos', 14
) x WHERE NOT EXISTS (SELECT 1 FROM `conocimiento`);
-- Plantillas de WhatsApp por evento (solo las que falten)
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'cotizacion_respondida', 'jcb_cotizacion_respondida', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'cotizacion_respondida');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'anticipo_confirmado', 'jcb_anticipo_confirmado', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'anticipo_confirmado');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'avance_orden', 'jcb_avance_orden', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'avance_orden');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'mensaje_chat', 'jcb_mensaje_chat', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'mensaje_chat');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'caso', 'jcb_caso', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'caso');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'membresia', 'jcb_membresia', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'membresia');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'novedades', 'jcb_novedades', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'novedades');
-- Modulos
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'asistente', 'Asistente de ayuda', '/asistente', 'Bot', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'asistente');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'whatsapp', 'WhatsApp Business', '/whatsapp', 'MessageCircle', 1, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'whatsapp');
-- Permisos por rol con su nivel (solo se insertan los que falten)
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 70, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'asistente' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 70, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'asistente' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 70, 'editar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'asistente' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 75, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'whatsapp' WHERE r.`clave` = 'administrador'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 75, 'aprobar', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'whatsapp' WHERE r.`clave` = 'gerencia'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `seccion`, `orden_seccion`, `orden`, `nivel`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'Plataforma', 2, 75, 'ver', NOW(), NOW()
FROM `roles` r JOIN `modulos` m ON m.`clave` = 'whatsapp' WHERE r.`clave` = 'comercial'
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_22_100100_datos_iniciales_f2_6', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_22_100100_datos_iniciales_f2_6');

-- =============================================================================
-- CAMBIO 018 - E37: PALABRAS CLAVE DEL ASISTENTE
-- «¿Como pago mi plan?» empataba con el anticipo. Se agrega «pago» al tema del
-- plan, solo si JCB no cambio esas palabras desde la pantalla Asistente.
-- Migracion: 2026_12_23_100000_ajuste_asistente_e37
-- =============================================================================
UPDATE `conocimiento`
SET `palabras_clave` = 'membresia plan pago pagar renovar premium business pro vencimiento', `updated_at` = NOW()
WHERE `pregunta` = '¿Cómo pago o renuevo mi plan?'
  AND `palabras_clave` = 'membresia plan pagar renovar premium business pro vencimiento';

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_23_100000_ajuste_asistente_e37', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_23_100000_ajuste_asistente_e37');

-- =============================================================================
-- CAMBIO 019 - E44: ANULAR COTIZACIONES
-- JCB anula una cotizacion sin orden con un motivo (D-25): estado «Anulada»,
-- motivo y usuario que la anulo. No se borra ni se edita.
-- Migracion: 2026_12_24_100000_anular_cotizaciones
-- =============================================================================
ALTER TABLE `cotizaciones` MODIFY `estado` enum('Solicitada','Respondida','Aceptada','Rechazada','Vencida','Anulada') NOT NULL DEFAULT 'Solicitada';
CALL jc_agregar_columna('cotizaciones', 'motivo_anulacion', 'varchar(500) DEFAULT NULL AFTER `resuelta_at`');
CALL jc_agregar_columna('cotizaciones', 'anulada_por', 'bigint unsigned DEFAULT NULL AFTER `motivo_anulacion`');
CALL jc_agregar_fk('cotizaciones', 'cotizaciones_anulada_por_foreign', 'FOREIGN KEY (`anulada_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_24_100000_anular_cotizaciones', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_24_100000_anular_cotizaciones');

-- =============================================================================
-- CAMBIO 020 - V1 Y V3: REGISTRO, RECLAMOS Y TICKETS
-- Pedidos de la reunion del 22/12/2026. Registro con cargo del contacto, cuenta
-- bancaria y de detracciones del fabricante, y documentos nuevos (D-26). Casos con
-- asunto, prioridad y cantidad; tickets con area, prioridad y orden (D-27).
-- Migracion: 2026_12_26_100000_registro_reclamos_y_tickets_v1_v3
-- =============================================================================
CALL jc_agregar_columna('compradores', 'contacto_cargo', 'varchar(80) DEFAULT NULL AFTER `contacto`');
CALL jc_agregar_columna('fabricantes', 'contacto_cargo', 'varchar(80) DEFAULT NULL AFTER `contacto`');
CALL jc_agregar_columna('fabricantes', 'banco', 'varchar(80) DEFAULT NULL AFTER `telefono`');
CALL jc_agregar_columna('fabricantes', 'cuenta_titular', 'varchar(160) DEFAULT NULL AFTER `banco`');
CALL jc_agregar_columna('fabricantes', 'cuenta_numero', 'varchar(30) DEFAULT NULL AFTER `cuenta_titular`');
CALL jc_agregar_columna('fabricantes', 'cuenta_cci', 'varchar(20) DEFAULT NULL AFTER `cuenta_numero`');
CALL jc_agregar_columna('fabricantes', 'cuenta_detracciones', 'varchar(20) DEFAULT NULL AFTER `cuenta_cci`');
CALL jc_agregar_columna('fabricantes', 'cuenta_moneda', 'enum(''PEN'',''USD'') DEFAULT NULL AFTER `cuenta_detracciones`');
CALL jc_agregar_columna('casos', 'asunto', 'varchar(40) DEFAULT NULL COMMENT ''Sobre qué es el caso: calidad, cantidad, demora...'' AFTER `tipo`');
CALL jc_agregar_columna('casos', 'prioridad', 'enum(''Baja'',''Media'',''Alta'') NOT NULL DEFAULT ''Media'' AFTER `asunto`');
CALL jc_agregar_columna('casos', 'cantidad_afectada', 'int unsigned DEFAULT NULL AFTER `motivo`');
CALL jc_agregar_columna('tickets', 'area', 'varchar(40) NOT NULL DEFAULT ''Otra consulta'' AFTER `asunto`');
CALL jc_agregar_columna('tickets', 'prioridad', 'enum(''Baja'',''Media'',''Alta'') NOT NULL DEFAULT ''Media'' AFTER `area`');
CALL jc_agregar_columna('tickets', 'orden_id', 'bigint unsigned DEFAULT NULL AFTER `prioridad`');
CALL jc_agregar_fk('tickets', 'tickets_orden_id_foreign', 'FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE SET NULL');

-- Solo la primera vez: si JCB los cambia despues, el script no los pisa.
UPDATE `tipos_documento` SET `nombre` = 'Foto de la fábrica, taller o tienda', `obligatorio_registro` = 1, `updated_at` = NOW()
WHERE `clave` = 'fotos_taller' AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_26_100000_registro_reclamos_y_tickets_v1_v3');
UPDATE `tipos_documento` SET `orden` = CASE `clave` WHEN 'muestras_producto' THEN 9 WHEN 'referencias_fabricante' THEN 10 ELSE 11 END
WHERE `clave` IN ('muestras_producto', 'referencias_fabricante', 'declaracion_cumplimiento')
  AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_26_100000_registro_reclamos_y_tickets_v1_v3');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'carta_responsabilidad', 'fabricante', 'Carta de responsabilidad de productos y marcas', 1, 4, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'carta_responsabilidad');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'constancia_cuenta', 'fabricante', 'Constancia o estado de cuenta bancaria', 0, 5, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'constancia_cuenta');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'constancia_detracciones', 'fabricante', 'Constancia de la cuenta de detracciones (Banco de la Nación)', 0, 6, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'constancia_detracciones');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'registro_marca', 'fabricante', 'Registro de marca o autorización de uso (Indecopi)', 0, 7, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'registro_marca');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'logo_marca', 'fabricante', 'Logo de la marca', 0, 8, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'logo_marca');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_26_100000_registro_reclamos_y_tickets_v1_v3', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_26_100000_registro_reclamos_y_tickets_v1_v3');

-- =============================================================================
-- CAMBIO 021 - V5: VER COMO OTRO USUARIO
-- El token de una vista guarda que administrador mira (D-29).
-- Migracion: 2026_12_27_100000_ver_como_otro_usuario_v5
-- =============================================================================
CALL jc_agregar_columna('personal_access_tokens', 'visto_por', 'bigint unsigned DEFAULT NULL AFTER `dispositivo`');
CALL jc_agregar_fk('personal_access_tokens', 'personal_access_tokens_visto_por_foreign', 'FOREIGN KEY (`visto_por`) REFERENCES `users` (`id`) ON DELETE CASCADE');

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_27_100000_ver_como_otro_usuario_v5', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_27_100000_ver_como_otro_usuario_v5');

-- =============================================================================
-- CAMBIO 022 - PAGOS SEGUROS Y REGISTRO DE EMPRESAS (E52 A E61)
-- Anticipos: quien verifico, confirmo y vinculo; numero de operacion unico y estado
-- Observado. Ordenes: monto recibido del saldo. En ADVANCE CONTROL, Finanzas verifica
-- y Gerencia confirma (D-31). Datos personales del representante, direccion y rubro
-- del comprador, carta del comprador y tercera aceptacion (D-32). Enlace de primer
-- acceso con vigencia propia (D-33).
-- Migracion: 2026_12_28_100000_pagos_seguros_y_registro_de_empresas
-- =============================================================================
CALL jc_agregar_columna('anticipos', 'referencia_clave', 'varchar(120) DEFAULT NULL COMMENT ''Número de operación sin signos ni espacios'' AFTER `referencia`');
CALL jc_agregar_indice('anticipos', 'anticipos_referencia_clave_index', 'KEY `anticipos_referencia_clave_index` (`referencia_clave`)');
CALL jc_agregar_columna('anticipos', 'motivo_observacion', 'varchar(300) DEFAULT NULL AFTER `estado`');
CALL jc_agregar_columna('anticipos', 'verificado_por', 'bigint unsigned DEFAULT NULL');
CALL jc_agregar_columna('anticipos', 'verificado_at', 'timestamp NULL DEFAULT NULL');
CALL jc_agregar_columna('anticipos', 'confirmado_por', 'bigint unsigned DEFAULT NULL');
CALL jc_agregar_columna('anticipos', 'confirmado_at', 'timestamp NULL DEFAULT NULL');
CALL jc_agregar_columna('anticipos', 'vinculado_por', 'bigint unsigned DEFAULT NULL');
CALL jc_agregar_columna('anticipos', 'vinculado_at', 'timestamp NULL DEFAULT NULL');
CALL jc_agregar_fk('anticipos', 'anticipos_verificado_por_foreign', 'FOREIGN KEY (`verificado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('anticipos', 'anticipos_confirmado_por_foreign', 'FOREIGN KEY (`confirmado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('anticipos', 'anticipos_vinculado_por_foreign', 'FOREIGN KEY (`vinculado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
ALTER TABLE `anticipos` MODIFY `estado` ENUM('Pendiente','En verificación','Observado','Confirmado','Comprometido','Aplicado','Reembolsado','Cerrado') NOT NULL DEFAULT 'Pendiente';
CALL jc_agregar_columna('ordenes', 'saldo_monto', 'decimal(14,2) DEFAULT NULL COMMENT ''Monto recibido del saldo'' AFTER `saldo_pagado_at`');
CALL jc_agregar_columna('ordenes', 'saldo_referencia_clave', 'varchar(120) DEFAULT NULL AFTER `saldo_referencia`');
CALL jc_agregar_indice('ordenes', 'ordenes_saldo_referencia_clave_index', 'KEY `ordenes_saldo_referencia_clave_index` (`saldo_referencia_clave`)');

-- Solo la primera vez: datos ya registrados.
UPDATE `anticipos` SET `referencia_clave` = LEFT(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(`referencia`), 'Á', 'A'), 'É', 'E'), 'Í', 'I'), 'Ó', 'O'), 'Ú', 'U'), 'Ü', 'U'), 'Ñ', 'N'), '[^A-Z0-9]', ''), 120) WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
UPDATE `ordenes` SET
  `saldo_monto` = ROUND(`total_comprador` - ROUND(`total_comprador` * IF(`condicion_pago` REGEXP '^[0-9]+[[:space:]]*%', CAST(REGEXP_SUBSTR(`condicion_pago`, '^[0-9]+') AS UNSIGNED), 100) / 100, 2), 2),
  `saldo_referencia_clave` = NULLIF(LEFT(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(`saldo_referencia`), 'Á', 'A'), 'É', 'E'), 'Í', 'I'), 'Ó', 'O'), 'Ú', 'U'), 'Ü', 'U'), 'Ñ', 'N'), '[^A-Z0-9]', ''), 120), '')
WHERE `saldo_pagado_at` IS NOT NULL AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
UPDATE `rol_modulo` SET `nivel` = 'editar' WHERE `nivel` = 'aprobar' AND `rol_id` = (SELECT `id` FROM `roles` WHERE `clave` = 'finanzas')
  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'advance') AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
UPDATE `rol_modulo` SET `nivel` = 'ver' WHERE `nivel` = 'aprobar' AND `rol_id` = (SELECT `id` FROM `roles` WHERE `clave` = 'compras')
  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'advance') AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');

CALL jc_agregar_columna('compradores', 'contacto_nombres', 'varchar(80) DEFAULT NULL AFTER `contacto`');
CALL jc_agregar_columna('compradores', 'contacto_apellidos', 'varchar(80) DEFAULT NULL AFTER `contacto_nombres`');
CALL jc_agregar_columna('compradores', 'contacto_pais', 'varchar(40) DEFAULT NULL AFTER `contacto_apellidos`');
CALL jc_agregar_columna('compradores', 'contacto_tipo_documento', 'varchar(30) DEFAULT NULL AFTER `contacto_pais`');
CALL jc_agregar_columna('compradores', 'contacto_documento', 'varchar(30) DEFAULT NULL AFTER `contacto_tipo_documento`');
CALL jc_agregar_columna('fabricantes', 'contacto_nombres', 'varchar(80) DEFAULT NULL AFTER `contacto`');
CALL jc_agregar_columna('fabricantes', 'contacto_apellidos', 'varchar(80) DEFAULT NULL AFTER `contacto_nombres`');
CALL jc_agregar_columna('fabricantes', 'contacto_pais', 'varchar(40) DEFAULT NULL AFTER `contacto_apellidos`');
CALL jc_agregar_columna('fabricantes', 'contacto_tipo_documento', 'varchar(30) DEFAULT NULL AFTER `contacto_pais`');
CALL jc_agregar_columna('fabricantes', 'contacto_documento', 'varchar(30) DEFAULT NULL AFTER `contacto_tipo_documento`');
CALL jc_agregar_columna('compradores', 'rubro', 'varchar(120) DEFAULT NULL AFTER `razon_social`');
CALL jc_agregar_columna('compradores', 'direccion', 'varchar(200) DEFAULT NULL AFTER `ciudad`');
ALTER TABLE `consentimientos` MODIFY `documento` ENUM('terminos','privacidad','whatsapp','veracidad') NOT NULL;

UPDATE `tipos_documento` SET `nombre` = 'Carta de responsabilidad de servicios', `updated_at` = NOW() WHERE `clave` = 'carta_responsabilidad' AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
UPDATE `tipos_documento` SET `nombre` = 'Foto del local o fábrica', `updated_at` = NOW() WHERE `clave` = 'fotos_taller' AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
UPDATE `tipos_documento` SET `orden` = 5 WHERE `clave` = 'referencias_comprador' AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'carta_comprador', 'comprador', 'Carta de responsabilidad de servicios', 1, 3, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'carta_comprador');
INSERT INTO `tipos_documento` (`clave`, `aplica_a`, `nombre`, `obligatorio_registro`, `orden`, `created_at`, `updated_at`)
SELECT 'foto_local', 'comprador', 'Foto de la tienda o local', 0, 4, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `tipos_documento` WHERE `clave` = 'foto_local');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'solicitud_cotizacion', 'jcb_solicitud_cotizacion', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'solicitud_cotizacion');
INSERT INTO `plantillas_whatsapp` (`evento`, `nombre_meta`, `idioma`, `texto`, `activo`, `created_at`, `updated_at`)
SELECT 'muestra', 'jcb_muestra', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 0, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `plantillas_whatsapp` WHERE `evento` = 'muestra');

CREATE TABLE IF NOT EXISTS `password_creation_tokens` (
    `email` varchar(255) NOT NULL,
    `token` varchar(255) NOT NULL,
    `created_at` timestamp NULL DEFAULT NULL,
    PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_28_100000_pagos_seguros_y_registro_de_empresas', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_28_100000_pagos_seguros_y_registro_de_empresas');

-- =============================================================================
-- CAMBIO 023 - CARRITO, IMPUESTOS, ENLACE DE PAGO Y DOBLE CONTROL DEL SALDO
-- Saldo de la orden: lo registra una persona y lo confirma otra (D-34). Carrito del
-- comprador que termina en cotizaciones (V7, D-35). Impuestos de Peru y Venezuela, sin
-- tasa ni activar hasta que JCB las defina (V9, D-36). Enlace temporal para pagar la
-- membresia (V10, D-37).
-- Migracion: 2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo
-- =============================================================================
CALL jc_agregar_columna('ordenes', 'saldo_registrado_at', 'timestamp NULL DEFAULT NULL COMMENT ''Pago del saldo registrado; cuenta como cobrado desde saldo_pagado_at'' AFTER `hito_actual`');
CALL jc_agregar_columna('ordenes', 'saldo_registrado_por', 'bigint unsigned DEFAULT NULL AFTER `saldo_registrado_at`');
CALL jc_agregar_columna('ordenes', 'saldo_confirmado_por', 'bigint unsigned DEFAULT NULL AFTER `saldo_registrado_por`');
CALL jc_agregar_fk('ordenes', 'ordenes_saldo_registrado_por_foreign', 'FOREIGN KEY (`saldo_registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
CALL jc_agregar_fk('ordenes', 'ordenes_saldo_confirmado_por_foreign', 'FOREIGN KEY (`saldo_confirmado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL');
-- Solo la primera vez: los saldos ya pagados siguen confirmados.
UPDATE `ordenes` SET `saldo_registrado_at` = `saldo_pagado_at` WHERE `saldo_pagado_at` IS NOT NULL AND `saldo_registrado_at` IS NULL
  AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo');

CREATE TABLE IF NOT EXISTS `carrito_items` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `comprador_id` bigint unsigned NOT NULL,
  `producto_id` bigint unsigned NOT NULL,
  `cantidad` int unsigned NOT NULL,
  `variantes` json DEFAULT NULL COMMENT 'Cantidades por color y talla',
  `indicaciones` varchar(1000) DEFAULT NULL,
  `solicita_muestra` tinyint(1) NOT NULL DEFAULT '0',
  `agregado_por` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `carrito_items_comprador_id_producto_id_unique` (`comprador_id`,`producto_id`),
  KEY `carrito_items_producto_id_foreign` (`producto_id`),
  KEY `carrito_items_agregado_por_foreign` (`agregado_por`),
  CONSTRAINT `carrito_items_agregado_por_foreign` FOREIGN KEY (`agregado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `carrito_items_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`) ON DELETE CASCADE,
  CONSTRAINT `carrito_items_producto_id_foreign` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tributos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `pais` enum('Perú','Venezuela') NOT NULL,
  `nombre` varchar(80) NOT NULL,
  `tasa` decimal(6,3) DEFAULT NULL COMMENT 'Porcentaje; vacío mientras JCB no lo define',
  `base` enum('mercaderia','cif','cif_tributos') NOT NULL DEFAULT 'cif',
  `nota` varchar(300) DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '0',
  `orden` smallint unsigned NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tributos_pais_nombre_unique` (`pais`,`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `enlaces_pago` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `token_hash` char(64) NOT NULL,
  `empresa_type` varchar(40) NOT NULL,
  `empresa_id` bigint unsigned NOT NULL,
  `plan_id` bigint unsigned NOT NULL,
  `meses` tinyint unsigned NOT NULL,
  `expira_at` timestamp NULL DEFAULT NULL,
  `usado_at` timestamp NULL DEFAULT NULL,
  `anulado_at` timestamp NULL DEFAULT NULL,
  `cobro_id` bigint unsigned DEFAULT NULL,
  `creado_por` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `enlaces_pago_token_hash_unique` (`token_hash`),
  KEY `enlaces_pago_plan_id_foreign` (`plan_id`),
  KEY `enlaces_pago_cobro_id_foreign` (`cobro_id`),
  KEY `enlaces_pago_creado_por_foreign` (`creado_por`),
  KEY `enlaces_pago_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
  CONSTRAINT `enlaces_pago_cobro_id_foreign` FOREIGN KEY (`cobro_id`) REFERENCES `cobros` (`id`) ON DELETE SET NULL,
  CONSTRAINT `enlaces_pago_creado_por_foreign` FOREIGN KEY (`creado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `enlaces_pago_plan_id_foreign` FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `tributos` (`pais`, `nombre`, `base`, `nota`, `orden`, `created_at`, `updated_at`) VALUES
  ('Perú', 'IGV en la exportación', 'mercaderia', 'Por definir con el contador de JCB: si la venta sale como exportación o con IGV.', 1, NOW(), NOW()),
  ('Venezuela', 'Arancel de importación', 'cif', 'Depende de la partida arancelaria de la prenda. Por definir con el agente de aduana.', 2, NOW(), NOW()),
  ('Venezuela', 'Tasa por servicios de aduana', 'cif', 'Por definir con el agente de aduana.', 3, NOW(), NOW()),
  ('Venezuela', 'IVA de importación', 'cif_tributos', 'Se calcula sobre el valor en aduana más los tributos anteriores. Por definir con el agente de aduana.', 4, NOW(), NOW());

INSERT INTO `configuracion` (`clave`, `valor`, `tipo`, `grupo`, `pantalla`, `etiqueta`, `descripcion`, `minimo`, `maximo`, `orden`, `created_at`, `updated_at`)
SELECT 'enlace_pago_dias', '7', 'entero', 'Reglas de operación', 'configuracion', 'Vigencia del enlace de pago de la membresía (días)', 'Pasado este plazo se genera otro enlace.', 1, 60, 89, NOW(), NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `configuracion` WHERE `clave` = 'enlace_pago_dias');
INSERT INTO `modulos` (`clave`, `nombre`, `ruta`, `icono`, `activo`, `created_at`, `updated_at`)
SELECT 'carrito', 'Mi carrito', '/carrito', 'ShoppingCart', 1, NOW(), NOW() FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `modulos` WHERE `clave` = 'carrito');
INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, `nivel`, `seccion`, `orden_seccion`, `orden`, `created_at`, `updated_at`)
SELECT r.`id`, m.`id`, 'editar', 'Mis compras', 2, 5, NOW(), NOW() FROM `roles` r JOIN `modulos` m ON m.`clave` = 'carrito'
WHERE r.`clave` = 'comprador' AND NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo')
  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo', @jc_lote FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo');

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
SELECT 'tablas' AS verificacion, COUNT(*) AS encontrado, 90 AS esperado
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'ajustes_fabricante', 'almacen_movimientos', 'anticipos', 'bitacora', 'cache', 'cache_locks',
    'calificaciones', 'canjes', 'carrito_items', 'caso_mensajes', 'casos', 'cobros', 'conocimiento', 'consolidado_orden', 'consolidado_tramos', 'consolidados', 'categorias', 'chat_apelaciones',
    'chat_hilos', 'chat_mensajes', 'compradores', 'comunicados', 'configuracion', 'consentimientos',
    'consultas_asistente', 'contraofertas', 'contrataciones_publicidad', 'cotizacion_escalas', 'cotizacion_variantes', 'cotizaciones', 'cupones', 'direcciones_entrega', 'dispositivos', 'documentos_exportacion', 'empresa_documentos', 'enlaces_pago',
    'envios', 'espacios_publicidad', 'evaluacion_criterios', 'fabricante_evaluaciones', 'fabricantes', 'failed_jobs', 'favoritos',
    'feriados', 'incidencias', 'inspeccion_puntos', 'inspecciones', 'invitaciones', 'job_batches', 'jobs', 'mensajes_whatsapp', 'migrations',
    'modulos', 'muestras', 'notificaciones', 'orden_evidencias', 'orden_hitos', 'orden_terminos',
    'ordenes', 'ordenes_compra_nacionales', 'pagos_fabricante', 'password_creation_tokens', 'password_reset_tokens', 'personal_access_tokens', 'planes', 'plantillas_whatsapp',
    'preferencias_notificacion', 'premios', 'primeros_pasos', 'producto_imagenes', 'producto_variantes', 'producto_vistas', 'puntos_control',
    'productos', 'recepciones', 'referidos', 'rol_modulo', 'roles', 'secuencias',
    'sessions', 'solicitudes_pago_fabricante', 'solicitudes_plan', 'ticket_mensajes', 'tickets', 'tipos_cambio', 'tipos_documento',
    'tramos_exportacion', 'tributos', 'ubicaciones', 'users')
UNION ALL SELECT 'migraciones registradas', COUNT(*), 41 FROM `migrations`
UNION ALL SELECT 'roles', COUNT(*), 9 FROM `roles`
UNION ALL SELECT 'modulos', COUNT(*), 55 FROM `modulos`
UNION ALL SELECT 'permisos por rol', COUNT(*), 159 FROM `rol_modulo`
UNION ALL SELECT 'permisos con nivel aprobar', COUNT(*), 62 FROM `rol_modulo` WHERE `nivel` = 'aprobar'
UNION ALL SELECT 'parametros de configuracion', COUNT(*), 32 FROM `configuracion`
UNION ALL SELECT 'planes', COUNT(*), 6 FROM `planes`
UNION ALL SELECT 'tipos de documento', COUNT(*), 16 FROM `tipos_documento`
UNION ALL SELECT 'criterios de evaluacion', COUNT(*), 4 FROM `evaluacion_criterios`
UNION ALL SELECT 'categorias', COUNT(*), 9 FROM `categorias`
UNION ALL SELECT 'ubicaciones', COUNT(*), 6 FROM `ubicaciones`
UNION ALL SELECT 'premios', COUNT(*), 5 FROM `premios`
UNION ALL SELECT 'feriados', COUNT(*), 32 FROM `feriados`
UNION ALL SELECT 'marcas de niveles en secuencias', COUNT(*), 3 FROM `secuencias` WHERE `clave` IN ('F2-1-niveles', 'F2-2-niveles', 'F2-5-niveles')
UNION ALL SELECT 'espacios de publicidad', COUNT(*), 3 FROM `espacios_publicidad`
UNION ALL SELECT 'respuestas del asistente', COUNT(*), 14 FROM `conocimiento`
UNION ALL SELECT 'impuestos', COUNT(*), 4 FROM `tributos`
UNION ALL SELECT 'plantillas de whatsapp', COUNT(*), 9 FROM `plantillas_whatsapp`;
