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
@@MIGRATIONS@@
SET @jc_lote = (SELECT COALESCE(MAX(`batch`), 0) + 1 FROM `migrations`);
