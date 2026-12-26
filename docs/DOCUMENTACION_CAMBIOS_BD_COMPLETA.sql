-- =====================================================================================
-- JCB CONECTA - Documentación de cambios de base de datos (SQL puro, MySQL 8)
-- =====================================================================================
-- Este archivo documenta en SQL lo que hacen las migraciones de Laravel.
-- La fuente que se ejecuta en los entornos es `php artisan migrate`; este archivo sirve
-- para revisar, auditar o aplicar a mano desde MySQL Workbench.
--
-- Convenciones de cada sección:
--   N.1 Cambio     N.2 Verificación     N.3 Reversión (comentada; ejecutar solo si se necesita)
-- Los UPDATE guardan y restauran SQL_SAFE_UPDATES. Las consultas grandes activan
-- SQL_BIG_SELECTS en la sesión.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 0. Base de Laravel (migraciones 0001_01_01_* y create_personal_access_tokens_table)
-- -------------------------------------------------------------------------------------
-- Tablas que crea Laravel 13 al instalar: users, password_reset_tokens, sessions, cache,
-- cache_locks, jobs, job_batches, failed_jobs, personal_access_tokens (Sanctum).
-- Se documentan solo las columnas que el sistema agrega (secciones 2 en adelante).


-- =====================================================================================
-- 1. E0 - Roles, módulos y permisos por rol
--    Migración: 2026_12_07_100000_crear_roles_y_modulos
-- =====================================================================================

-- 1.1 Cambio
CREATE TABLE IF NOT EXISTS roles (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    clave        VARCHAR(40)  NOT NULL,
    nombre       VARCHAR(80)  NOT NULL,
    tipo         ENUM('interno','comprador','fabricante') NOT NULL,
    descripcion  VARCHAR(255) NULL,
    orden        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at   TIMESTAMP NULL,
    updated_at   TIMESTAMP NULL,
    UNIQUE KEY roles_clave_unique (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modulos (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    clave       VARCHAR(60)  NOT NULL,
    nombre      VARCHAR(120) NOT NULL,
    ruta        VARCHAR(120) NOT NULL COMMENT 'Ruta del frontend',
    icono       VARCHAR(60)  NOT NULL COMMENT 'Nombre del icono lucide-react',
    activo      TINYINT(1)   NOT NULL DEFAULT 1,
    created_at  TIMESTAMP NULL,
    updated_at  TIMESTAMP NULL,
    UNIQUE KEY modulos_clave_unique (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rol_modulo (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    rol_id         BIGINT UNSIGNED NOT NULL,
    modulo_id      BIGINT UNSIGNED NOT NULL,
    seccion        VARCHAR(60)  NOT NULL COMMENT 'Sección del menú lateral para este rol',
    titulo         VARCHAR(120) NULL     COMMENT 'Título del módulo para este rol, si difiere del nombre',
    orden_seccion  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    orden          SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at     TIMESTAMP NULL,
    updated_at     TIMESTAMP NULL,
    UNIQUE KEY rol_modulo_rol_id_modulo_id_unique (rol_id, modulo_id),
    CONSTRAINT rol_modulo_rol_id_foreign    FOREIGN KEY (rol_id)    REFERENCES roles (id)   ON DELETE CASCADE,
    CONSTRAINT rol_modulo_modulo_id_foreign FOREIGN KEY (modulo_id) REFERENCES modulos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1.2 Verificación
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE() AND table_name IN ('roles','modulos','rol_modulo');

-- 1.3 Reversión
-- DROP TABLE IF EXISTS rol_modulo;
-- DROP TABLE IF EXISTS modulos;
-- DROP TABLE IF EXISTS roles;


-- =====================================================================================
-- 2. E0 - Usuarios (rol, empresa, estado, dos pasos, borrado lógico) y tokens (sesiones)
--    Migración: 2026_12_07_100100_ajustar_usuarios_y_tokens
-- =====================================================================================

-- 2.1 Cambio
ALTER TABLE users
    ADD COLUMN rol_id                   BIGINT UNSIGNED NULL AFTER id,
    ADD COLUMN comprador_id             BIGINT UNSIGNED NULL AFTER rol_id,
    ADD COLUMN fabricante_id            BIGINT UNSIGNED NULL AFTER comprador_id,
    ADD COLUMN activo                   TINYINT(1) NOT NULL DEFAULT 1 AFTER password,
    ADD COLUMN two_factor_secret        TEXT NULL AFTER activo,          -- cifrado por la aplicación
    ADD COLUMN two_factor_confirmado_at TIMESTAMP NULL AFTER two_factor_secret,
    ADD COLUMN ultimo_acceso_at         TIMESTAMP NULL AFTER two_factor_confirmado_at,
    ADD COLUMN created_by               BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by               BIGINT UNSIGNED NULL,
    ADD COLUMN deleted_at               TIMESTAMP NULL,
    ADD INDEX users_comprador_id_index (comprador_id),
    ADD INDEX users_fabricante_id_index (fabricante_id),
    ADD CONSTRAINT users_rol_id_foreign FOREIGN KEY (rol_id) REFERENCES roles (id);
-- Las llaves foráneas de comprador_id y fabricante_id se agregan en E1 (tablas compradores y fabricantes).

ALTER TABLE personal_access_tokens
    ADD COLUMN actividad_at TIMESTAMP NULL AFTER last_used_at,   -- última actividad (cierre por inactividad)
    ADD COLUMN ip           VARCHAR(45)  NULL AFTER actividad_at,
    ADD COLUMN dispositivo  VARCHAR(160) NULL AFTER ip;          -- "Chrome · Windows"

-- 2.2 Verificación
SELECT column_name FROM information_schema.columns
 WHERE table_schema = DATABASE() AND table_name = 'users'
   AND column_name IN ('rol_id','comprador_id','fabricante_id','activo','two_factor_secret',
                       'two_factor_confirmado_at','ultimo_acceso_at','created_by','updated_by','deleted_at');
SELECT column_name FROM information_schema.columns
 WHERE table_schema = DATABASE() AND table_name = 'personal_access_tokens'
   AND column_name IN ('actividad_at','ip','dispositivo');

-- 2.3 Reversión
-- ALTER TABLE personal_access_tokens DROP COLUMN actividad_at, DROP COLUMN ip, DROP COLUMN dispositivo;
-- ALTER TABLE users DROP FOREIGN KEY users_rol_id_foreign;
-- ALTER TABLE users DROP COLUMN rol_id, DROP COLUMN comprador_id, DROP COLUMN fabricante_id, DROP COLUMN activo,
--   DROP COLUMN two_factor_secret, DROP COLUMN two_factor_confirmado_at, DROP COLUMN ultimo_acceso_at,
--   DROP COLUMN created_by, DROP COLUMN updated_by, DROP COLUMN deleted_at;


-- =====================================================================================
-- 3. E0 - Bitácora, configuración, notificaciones, preferencias y consentimientos
--    Migración: 2026_12_07_100200_crear_bitacora_configuracion_notificaciones
-- =====================================================================================

-- 3.1 Cambio
CREATE TABLE IF NOT EXISTS bitacora (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    fecha         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_id       BIGINT UNSIGNED NULL,
    usuario       VARCHAR(160) NOT NULL COMMENT 'Nombre del usuario al momento del evento',
    accion        VARCHAR(500) NOT NULL,
    modulo        VARCHAR(60)  NOT NULL,
    entidad_tipo  VARCHAR(60)  NULL,
    entidad_id    BIGINT UNSIGNED NULL,
    ip            VARCHAR(45)  NULL,
    INDEX bitacora_fecha_index (fecha),
    INDEX bitacora_modulo_index (modulo),
    INDEX bitacora_entidad_tipo_entidad_id_index (entidad_tipo, entidad_id),
    CONSTRAINT bitacora_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- La aplicación no permite modificar ni borrar filas de la bitácora.

CREATE TABLE IF NOT EXISTS configuracion (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    clave        VARCHAR(60)  NOT NULL,
    valor        VARCHAR(255) NOT NULL,
    tipo         ENUM('entero','decimal','booleano','texto') NOT NULL,
    grupo        VARCHAR(60)  NOT NULL,
    etiqueta     VARCHAR(160) NOT NULL,
    descripcion  VARCHAR(255) NULL,
    minimo       DECIMAL(12,4) NULL,
    maximo       DECIMAL(12,4) NULL,
    orden        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    updated_by   BIGINT UNSIGNED NULL,
    created_at   TIMESTAMP NULL,
    updated_at   TIMESTAMP NULL,
    UNIQUE KEY configuracion_clave_unique (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notificaciones (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    evento      VARCHAR(60)  NULL,
    texto       VARCHAR(500) NOT NULL,
    enlace      VARCHAR(255) NULL,
    leida_at    TIMESTAMP NULL,
    created_at  TIMESTAMP NULL,
    updated_at  TIMESTAMP NULL,
    INDEX notificaciones_user_id_leida_at_index (user_id, leida_at),
    CONSTRAINT notificaciones_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS preferencias_notificacion (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    evento      VARCHAR(60) NOT NULL,
    app         TINYINT(1) NOT NULL DEFAULT 1,
    correo      TINYINT(1) NOT NULL DEFAULT 1,
    created_at  TIMESTAMP NULL,
    updated_at  TIMESTAMP NULL,
    UNIQUE KEY preferencias_notificacion_user_id_evento_unique (user_id, evento),
    CONSTRAINT preferencias_notificacion_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS consentimientos (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT UNSIGNED NOT NULL,
    documento    ENUM('terminos','privacidad') NOT NULL,
    version      VARCHAR(20) NOT NULL,
    aceptado_at  TIMESTAMP NOT NULL,
    ip           VARCHAR(45) NULL,
    created_at   TIMESTAMP NULL,
    updated_at   TIMESTAMP NULL,
    UNIQUE KEY consentimientos_user_id_documento_version_unique (user_id, documento, version),
    CONSTRAINT consentimientos_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3.2 Verificación
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('bitacora','configuracion','notificaciones','preferencias_notificacion','consentimientos');

-- 3.3 Reversión
-- DROP TABLE IF EXISTS consentimientos;
-- DROP TABLE IF EXISTS preferencias_notificacion;
-- DROP TABLE IF EXISTS notificaciones;
-- DROP TABLE IF EXISTS configuracion;
-- DROP TABLE IF EXISTS bitacora;


-- =====================================================================================
-- 4. E0 - Datos de catálogo: roles, módulos, permisos y parámetros
--    Migración: 2026_12_07_100300_datos_iniciales_e0
--    Repetible: inserta o actualiza por clave. En configuracion conserva el valor existente.
-- =====================================================================================

-- 4.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

INSERT INTO roles (clave, nombre, tipo, orden, descripcion, created_at, updated_at) VALUES
 ('administrador','Administrador','interno',1,'Acceso total a la plataforma',NOW(),NOW()),
 ('gerencia','Gerencia','interno',2,'Supervisión de la operación',NOW(),NOW()),
 ('comercial','Comercial','interno',3,'Cotizaciones, catálogo, chat y cuentas',NOW(),NOW()),
 ('finanzas','Finanzas','interno',4,'Anticipos y pagos',NOW(),NOW()),
 ('compras','Compras','interno',5,'Órdenes y fabricantes',NOW(),NOW()),
 ('almacen','Almacén','interno',6,'Recepción y almacén',NOW(),NOW()),
 ('exportaciones','Exportaciones','interno',7,'Embalaje, envío y logística',NOW(),NOW()),
 ('comprador','Comprador','comprador',8,'Empresa compradora',NOW(),NOW()),
 ('fabricante','Fabricante','fabricante',9,'Fabricante de Gamarra',NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, tipo = nuevo.tipo, orden = nuevo.orden,
                        descripcion = nuevo.descripcion, updated_at = NOW();

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('equipo','Equipo y permisos','/equipo','UsersRound',1,NOW(),NOW()),
 ('bitacora','Bitácora de auditoría','/bitacora','ScrollText',1,NOW(),NOW()),
 ('configuracion','Configuración','/configuracion','Settings',1,NOW(),NOW()),
 ('papelera','Papelera','/papelera','Trash2',1,NOW(),NOW()),
 ('cuenta','Mi cuenta y seguridad','/cuenta','UserCog',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'bitacora' modulo, 'Control' seccion, 3 orden_seccion, 10 orden
UNION ALL SELECT 'administrador','equipo','Control',3,20
UNION ALL SELECT 'administrador','configuracion','Control',3,40
UNION ALL SELECT 'administrador','papelera','Control',3,50
UNION ALL SELECT 'administrador','cuenta','Control',3,90
UNION ALL SELECT 'gerencia','bitacora','Control',3,10
UNION ALL SELECT 'gerencia','cuenta','Control',3,90
UNION ALL SELECT 'comercial','cuenta','Control',3,90
UNION ALL SELECT 'finanzas','bitacora','Control',3,10
UNION ALL SELECT 'finanzas','cuenta','Control',3,90
UNION ALL SELECT 'compras','cuenta','Control',3,90
UNION ALL SELECT 'almacen','cuenta','Control',3,90
UNION ALL SELECT 'exportaciones','bitacora','Control',3,10
UNION ALL SELECT 'exportaciones','cuenta','Control',3,90
UNION ALL SELECT 'comprador','cuenta','Cuenta',3,90
UNION ALL SELECT 'fabricante','cuenta','Cuenta',2,90
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), updated_at = NOW();

-- Parámetros: si ya existen se conserva el valor fijado por el administrador.
INSERT INTO configuracion (clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('comision_a','6','decimal','Modelo comercial','Comisión modalidad A · Intermediación (%)','Se congela en cada orden al aceptar la cotización.',0,100,1,NOW(),NOW()),
 ('margen_b','12','decimal','Modelo comercial','Margen modalidad B · Trading (%)','Se congela en cada orden al aceptar la cotización.',0,100,2,NOW(),NOW()),
 ('impuesto_tasa','18','decimal','Modelo comercial','Tasa de impuesto (%)','Los montos se muestran sin impuesto y el impuesto en una línea aparte.',0,100,3,NOW(),NOW()),
 ('filtro_chat','1','booleano','Chat protegido','Filtrar datos de contacto','Retiene mensajes con teléfonos, correos, redes o enlaces y los envía a revisión.',NULL,NULL,10,NOW(),NOW()),
 ('costeo_kg_prenda','0.28','decimal','Costeo referencial','Peso estimado por prenda (kg)',NULL,0,100,20,NOW(),NOW()),
 ('costeo_flete_kg','4.2','decimal','Costeo referencial','Flete Lima - Venezuela (US$ por kg)',NULL,0,1000,21,NOW(),NOW()),
 ('costeo_seguro_pct','0.5','decimal','Costeo referencial','Seguro de carga (%)',NULL,0,100,22,NOW(),NOW()),
 ('costeo_unidades_bulto','60','entero','Costeo referencial','Unidades por bulto','Se usa para estimar bultos en el packing list.',1,10000,23,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo,
                        orden = nuevo.orden, updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 4.2 Verificación (esperado: 9 roles, 5 módulos, 16 permisos, 8 parámetros)
SELECT (SELECT COUNT(*) FROM roles) AS roles,
       (SELECT COUNT(*) FROM modulos WHERE clave IN ('equipo','bitacora','configuracion','papelera','cuenta')) AS modulos,
       (SELECT COUNT(*) FROM rol_modulo) AS permisos,
       (SELECT COUNT(*) FROM configuracion) AS parametros;

-- 4.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE FROM configuracion WHERE clave IN ('comision_a','margen_b','impuesto_tasa','filtro_chat',
--   'costeo_kg_prenda','costeo_flete_kg','costeo_seguro_pct','costeo_unidades_bulto');
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('equipo','bitacora','configuracion','papelera','cuenta');
-- DELETE FROM modulos WHERE clave IN ('equipo','bitacora','configuracion','papelera','cuenta');
-- DELETE FROM roles WHERE clave IN ('administrador','gerencia','comercial','finanzas','compras',
--   'almacen','exportaciones','comprador','fabricante');
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 5. E1 - Planes, compradores, fabricantes, invitaciones, documentos, evaluación,
--    direcciones de entrega y solicitudes de cambio de plan
--    Migración: 2026_12_08_100000_crear_planes_y_empresas
-- =====================================================================================

-- 5.1 Cambio
CREATE TABLE IF NOT EXISTS planes (
    id                       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    tipo                     ENUM('comprador','fabricante') NOT NULL,
    nombre                   VARCHAR(60) NOT NULL,
    precio_mensual           DECIMAL(10,2) NOT NULL DEFAULT 0,
    precio_incluye_impuesto  TINYINT(1) NOT NULL DEFAULT 0,      -- regla 7: siempre se guarda si incluye impuesto
    moneda                   CHAR(3) NOT NULL DEFAULT 'USD',
    limite_cotizaciones_mes  INT UNSIGNED NULL COMMENT 'Nulo = sin límite',
    limite_productos         INT UNSIGNED NULL COMMENT 'Nulo = sin límite',
    video_max_segundos       INT UNSIGNED NULL,
    nivel_recomendacion      TINYINT UNSIGNED NULL COMMENT 'Fabricante: 1 a 3',
    recomendaciones          VARCHAR(40) NULL COMMENT 'Comprador: Básicas, Ampliadas, Prioritarias',
    capacidad_mensual        INT UNSIGNED NULL COMMENT 'Fabricante: unidades por mes',
    descripcion              VARCHAR(255) NULL,
    orden                    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    updated_by               BIGINT UNSIGNED NULL,
    created_at               TIMESTAMP NULL,
    updated_at               TIMESTAMP NULL,
    UNIQUE KEY planes_tipo_nombre_unique (tipo, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS compradores (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    razon_social  VARCHAR(160) NOT NULL,
    rif           VARCHAR(30)  NOT NULL COMMENT 'RIF u otro identificador fiscal',
    pais          VARCHAR(60)  NOT NULL,
    ciudad        VARCHAR(80)  NOT NULL,
    contacto      VARCHAR(120) NOT NULL,
    correo        VARCHAR(160) NULL,
    telefono      VARCHAR(40)  NULL,
    plan_id       BIGINT UNSIGNED NOT NULL,
    plan_base_id  BIGINT UNSIGNED NULL COMMENT 'Plan al que vuelve al vencer un premio',
    premio_hasta  DATE NULL,
    estado        ENUM('Pendiente','Activo','Suspendido') NOT NULL DEFAULT 'Pendiente',
    fecha_alta    DATE NOT NULL,
    created_by    BIGINT UNSIGNED NULL,
    updated_by    BIGINT UNSIGNED NULL,
    created_at    TIMESTAMP NULL,
    updated_at    TIMESTAMP NULL,
    deleted_at    TIMESTAMP NULL,
    INDEX compradores_rif_index (rif),
    INDEX compradores_estado_index (estado),
    CONSTRAINT compradores_plan_id_foreign      FOREIGN KEY (plan_id)      REFERENCES planes (id),
    CONSTRAINT compradores_plan_base_id_foreign FOREIGN KEY (plan_base_id) REFERENCES planes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fabricantes (
    id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    razon_social      VARCHAR(160) NOT NULL,
    ruc               VARCHAR(20)  NULL,
    rubro             VARCHAR(120) NOT NULL,
    punto_produccion  VARCHAR(200) NULL,
    ciudad            VARCHAR(80)  NULL,
    contacto          VARCHAR(120) NULL,
    correo            VARCHAR(160) NULL,
    telefono          VARCHAR(40)  NULL,
    plan_id           BIGINT UNSIGNED NOT NULL,
    plan_base_id      BIGINT UNSIGNED NULL,
    premio_hasta      DATE NULL,
    estado            ENUM('Invitado','En revisión','Aprobado','Suspendido','Rechazado') NOT NULL DEFAULT 'En revisión',
    fecha_alta        DATE NOT NULL,
    created_by        BIGINT UNSIGNED NULL,
    updated_by        BIGINT UNSIGNED NULL,
    created_at        TIMESTAMP NULL,
    updated_at        TIMESTAMP NULL,
    deleted_at        TIMESTAMP NULL,
    INDEX fabricantes_ruc_index (ruc),
    INDEX fabricantes_estado_index (estado),
    CONSTRAINT fabricantes_plan_id_foreign      FOREIGN KEY (plan_id)      REFERENCES planes (id),
    CONSTRAINT fabricantes_plan_base_id_foreign FOREIGN KEY (plan_base_id) REFERENCES planes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitaciones (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    fabricante_id  BIGINT UNSIGNED NOT NULL,
    correo         VARCHAR(160) NOT NULL,
    token_hash     VARCHAR(64)  NOT NULL COMMENT 'SHA-256 del token enviado por correo',
    vence_at       TIMESTAMP NOT NULL,
    usada_at       TIMESTAMP NULL,
    created_by     BIGINT UNSIGNED NULL,
    created_at     TIMESTAMP NULL,
    updated_at     TIMESTAMP NULL,
    UNIQUE KEY invitaciones_token_hash_unique (token_hash),
    CONSTRAINT invitaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES fabricantes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tipos_documento (
    id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    clave                 VARCHAR(40) NOT NULL,
    aplica_a              ENUM('comprador','fabricante') NOT NULL,
    nombre                VARCHAR(120) NOT NULL,
    obligatorio_registro  TINYINT(1) NOT NULL DEFAULT 0,
    orden                 SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at            TIMESTAMP NULL,
    updated_at            TIMESTAMP NULL,
    UNIQUE KEY tipos_documento_clave_unique (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS empresa_documentos (
    id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    documentable_type  VARCHAR(255) NOT NULL COMMENT 'comprador | fabricante',
    documentable_id    BIGINT UNSIGNED NOT NULL,
    tipo_documento_id  BIGINT UNSIGNED NOT NULL,
    ruta               VARCHAR(255) NOT NULL COMMENT 'Ruta en el disco privado (storage/app/private)',
    nombre_original    VARCHAR(200) NOT NULL,
    mime               VARCHAR(100) NOT NULL,
    tamano             INT UNSIGNED NOT NULL COMMENT 'Bytes',
    estado             ENUM('Pendiente','Verificado') NOT NULL DEFAULT 'Pendiente',
    verificado_por     BIGINT UNSIGNED NULL,
    verificado_at      TIMESTAMP NULL,
    created_by         BIGINT UNSIGNED NULL,
    updated_by         BIGINT UNSIGNED NULL,
    created_at         TIMESTAMP NULL,
    updated_at         TIMESTAMP NULL,
    deleted_at         TIMESTAMP NULL,
    INDEX empresa_documentos_documentable_type_documentable_id_index (documentable_type, documentable_id),
    CONSTRAINT empresa_documentos_tipo_documento_id_foreign FOREIGN KEY (tipo_documento_id) REFERENCES tipos_documento (id),
    CONSTRAINT empresa_documentos_verificado_por_foreign   FOREIGN KEY (verificado_por)    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evaluacion_criterios (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    clave       VARCHAR(40) NOT NULL,
    nombre      VARCHAR(120) NOT NULL,
    orden       SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NULL,
    updated_at  TIMESTAMP NULL,
    UNIQUE KEY evaluacion_criterios_clave_unique (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fabricante_evaluaciones (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    fabricante_id  BIGINT UNSIGNED NOT NULL,
    criterio_id    BIGINT UNSIGNED NOT NULL,
    puntaje        TINYINT UNSIGNED NOT NULL COMMENT '1 a 5',
    evaluado_por   BIGINT UNSIGNED NULL,
    created_at     TIMESTAMP NULL,
    updated_at     TIMESTAMP NULL,
    UNIQUE KEY fabricante_evaluaciones_fabricante_id_criterio_id_unique (fabricante_id, criterio_id),
    CONSTRAINT fabricante_evaluaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES fabricantes (id) ON DELETE CASCADE,
    CONSTRAINT fabricante_evaluaciones_criterio_id_foreign   FOREIGN KEY (criterio_id)   REFERENCES evaluacion_criterios (id),
    CONSTRAINT fabricante_evaluaciones_evaluado_por_foreign  FOREIGN KEY (evaluado_por)  REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS direcciones_entrega (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    comprador_id  BIGINT UNSIGNED NOT NULL,
    nombre        VARCHAR(120) NOT NULL,
    direccion     VARCHAR(255) NULL COMMENT 'Dirección y ciudad',
    principal     TINYINT(1) NOT NULL DEFAULT 0,
    created_by    BIGINT UNSIGNED NULL,
    updated_by    BIGINT UNSIGNED NULL,
    created_at    TIMESTAMP NULL,
    updated_at    TIMESTAMP NULL,
    deleted_at    TIMESTAMP NULL,
    CONSTRAINT direcciones_entrega_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES compradores (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS solicitudes_plan (
    id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    empresa_type     VARCHAR(255) NOT NULL COMMENT 'comprador | fabricante',
    empresa_id       BIGINT UNSIGNED NOT NULL,
    plan_actual_id   BIGINT UNSIGNED NOT NULL,
    plan_id          BIGINT UNSIGNED NOT NULL COMMENT 'Plan solicitado',
    estado           ENUM('Pendiente','Aplicada','Rechazada') NOT NULL DEFAULT 'Pendiente',
    referencia_pago  VARCHAR(120) NULL,
    nota             VARCHAR(255) NULL,
    solicitado_por   BIGINT UNSIGNED NULL,
    resuelto_por     BIGINT UNSIGNED NULL,
    resuelto_at      TIMESTAMP NULL,
    created_at       TIMESTAMP NULL,
    updated_at       TIMESTAMP NULL,
    INDEX solicitudes_plan_empresa_type_empresa_id_index (empresa_type, empresa_id),
    INDEX solicitudes_plan_estado_index (estado),
    CONSTRAINT solicitudes_plan_plan_actual_id_foreign FOREIGN KEY (plan_actual_id) REFERENCES planes (id),
    CONSTRAINT solicitudes_plan_plan_id_foreign        FOREIGN KEY (plan_id)        REFERENCES planes (id),
    CONSTRAINT solicitudes_plan_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT solicitudes_plan_resuelto_por_foreign   FOREIGN KEY (resuelto_por)   REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Llaves foráneas de usuarios hacia su empresa (columnas creadas en la sección 2).
ALTER TABLE users
    ADD CONSTRAINT users_comprador_id_foreign  FOREIGN KEY (comprador_id)  REFERENCES compradores (id),
    ADD CONSTRAINT users_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES fabricantes (id);

-- 5.2 Verificación (esperado: 10 tablas y 2 llaves de users)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('planes','compradores','fabricantes','invitaciones','tipos_documento','empresa_documentos',
                      'evaluacion_criterios','fabricante_evaluaciones','direcciones_entrega','solicitudes_plan');
SELECT constraint_name FROM information_schema.table_constraints
 WHERE table_schema = DATABASE() AND table_name = 'users'
   AND constraint_name IN ('users_comprador_id_foreign','users_fabricante_id_foreign');

-- 5.3 Reversión
-- ALTER TABLE users DROP FOREIGN KEY users_comprador_id_foreign, DROP FOREIGN KEY users_fabricante_id_foreign;
-- DROP TABLE IF EXISTS solicitudes_plan;
-- DROP TABLE IF EXISTS direcciones_entrega;
-- DROP TABLE IF EXISTS fabricante_evaluaciones;
-- DROP TABLE IF EXISTS evaluacion_criterios;
-- DROP TABLE IF EXISTS empresa_documentos;
-- DROP TABLE IF EXISTS tipos_documento;
-- DROP TABLE IF EXISTS invitaciones;
-- DROP TABLE IF EXISTS fabricantes;
-- DROP TABLE IF EXISTS compradores;
-- DROP TABLE IF EXISTS planes;


-- =====================================================================================
-- 6. E1 - Datos de catálogo: planes, tipos de documento, criterios, módulos y permisos
--    Migración: 2026_12_08_100100_datos_iniciales_e1
--    Repetible. En planes se conservan precio y límites si el administrador ya los cambió.
-- =====================================================================================

-- 6.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

INSERT INTO planes (tipo, nombre, precio_mensual, limite_cotizaciones_mes, limite_productos, video_max_segundos,
                    nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, moneda,
                    precio_incluye_impuesto, created_at, updated_at) VALUES
 ('comprador','Starter',0,5,NULL,NULL,NULL,'Básicas',NULL,'Hasta 5 cotizaciones al mes',1,'USD',0,NOW(),NOW()),
 ('comprador','Business',49,20,NULL,NULL,NULL,'Ampliadas',NULL,'Hasta 20 cotizaciones al mes',2,'USD',0,NOW(),NOW()),
 ('comprador','Premium',129,NULL,NULL,NULL,NULL,'Prioritarias',NULL,'Cotizaciones ilimitadas y atención prioritaria',3,'USD',0,NOW(),NOW()),
 ('fabricante','Básico',0,NULL,10,60,1,NULL,1500,'10 productos · video hasta 1 min',1,'USD',0,NOW(),NOW()),
 ('fabricante','Pro',39,NULL,50,180,2,NULL,5000,'50 productos · video hasta 3 min',2,'USD',0,NOW(),NOW()),
 ('fabricante','Premium',89,NULL,200,180,3,NULL,12000,'200 productos · video hasta 3 min · máxima recomendación',3,'USD',0,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE descripcion = nuevo.descripcion, orden = nuevo.orden, updated_at = NOW();

INSERT INTO tipos_documento (clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES
 ('ficha_ruc','fabricante','Ficha RUC vigente (SUNAT)',1,1,NOW(),NOW()),
 ('documento_representante','fabricante','Documento del representante',1,2,NOW(),NOW()),
 ('fotos_taller','fabricante','Fotos del taller y maquinaria',0,3,NOW(),NOW()),
 ('muestras_producto','fabricante','Muestras de producto',0,4,NOW(),NOW()),
 ('referencias_fabricante','fabricante','Referencias comerciales',0,5,NOW(),NOW()),
 ('declaracion_cumplimiento','fabricante','Declaración de cumplimiento',0,6,NOW(),NOW()),
 ('registro_mercantil','comprador','Registro mercantil / RIF',1,1,NOW(),NOW()),
 ('cedula_representante','comprador','Cédula del representante',1,2,NOW(),NOW()),
 ('referencias_comprador','comprador','Referencias comerciales',0,3,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE aplica_a = nuevo.aplica_a, nombre = nuevo.nombre,
                        obligatorio_registro = nuevo.obligatorio_registro, orden = nuevo.orden, updated_at = NOW();

INSERT INTO evaluacion_criterios (clave, nombre, orden, created_at, updated_at) VALUES
 ('capacidad','Capacidad productiva',1,NOW(),NOW()),
 ('calidad','Calidad de acabados',2,NOW(),NOW()),
 ('cumplimiento','Cumplimiento legal y laboral',3,NOW(),NOW()),
 ('referencias','Referencias del mercado',4,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, orden = nuevo.orden, updated_at = NOW();

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('fabricantes','Fabricantes','/fabricantes','Factory',1,NOW(),NOW()),
 ('evaluacion','Evaluación de fabricantes','/evaluacion-fabricantes','ClipboardCheck',1,NOW(),NOW()),
 ('compradores','Compradores','/compradores','Users',1,NOW(),NOW()),
 ('membresias','Membresías','/membresias','Crown',1,NOW(),NOW()),
 ('membresia','Mi membresía','/mi-membresia','Crown',1,NOW(),NOW()),
 ('perfil_fabricante','Perfil del fabricante','/perfil-fabricante','Factory',1,NOW(),NOW()),
 ('verificacion','Mi verificación','/mi-verificacion','BadgeCheck',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'fabricantes' modulo, 'Plataforma' seccion, 2 orden_seccion, 10 orden
UNION ALL SELECT 'administrador','evaluacion','Plataforma',2,15
UNION ALL SELECT 'administrador','compradores','Plataforma',2,20
UNION ALL SELECT 'administrador','membresias','Plataforma',2,30
UNION ALL SELECT 'gerencia','fabricantes','Plataforma',2,10
UNION ALL SELECT 'gerencia','evaluacion','Plataforma',2,15
UNION ALL SELECT 'gerencia','compradores','Plataforma',2,20
UNION ALL SELECT 'gerencia','membresias','Plataforma',2,30
UNION ALL SELECT 'comercial','fabricantes','Plataforma',2,10
UNION ALL SELECT 'comercial','evaluacion','Plataforma',2,15
UNION ALL SELECT 'comercial','compradores','Plataforma',2,20
UNION ALL SELECT 'compras','fabricantes','Plataforma',2,10
UNION ALL SELECT 'compras','evaluacion','Plataforma',2,15
UNION ALL SELECT 'compras','compradores','Plataforma',2,20
UNION ALL SELECT 'finanzas','membresias','Plataforma',2,30
UNION ALL SELECT 'comprador','membresia','Cuenta',3,20
UNION ALL SELECT 'fabricante','membresia','Cuenta',2,20
UNION ALL SELECT 'fabricante','perfil_fabricante','Cuenta',2,30
UNION ALL SELECT 'fabricante','verificacion','Cuenta',2,40
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 6.2 Verificación (esperado: 6 planes, 9 tipos de documento, 4 criterios, 12 módulos, 35 permisos)
SELECT (SELECT COUNT(*) FROM planes) AS planes,
       (SELECT COUNT(*) FROM tipos_documento) AS tipos_documento,
       (SELECT COUNT(*) FROM evaluacion_criterios) AS criterios,
       (SELECT COUNT(*) FROM modulos) AS modulos,
       (SELECT COUNT(*) FROM rol_modulo) AS permisos;

-- 6.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('fabricantes','evaluacion','compradores','membresias','membresia','perfil_fabricante','verificacion');
-- DELETE FROM modulos WHERE clave IN ('fabricantes','evaluacion','compradores','membresias','membresia','perfil_fabricante','verificacion');
-- DELETE FROM evaluacion_criterios WHERE clave IN ('capacidad','calidad','cumplimiento','referencias');
-- DELETE FROM tipos_documento;   -- solo si no hay documentos cargados
-- DELETE FROM planes;            -- solo si no hay empresas registradas
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 7. E2 - Catálogo: categorías, productos, imágenes, variantes, favoritos, vistas
--    y columna "pantalla" de configuración
--    Migración: 2026_12_09_100000_crear_catalogo
-- =====================================================================================

-- 7.1 Cambio
CREATE TABLE IF NOT EXISTS categorias (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(60) NOT NULL,
    activa      TINYINT(1) NOT NULL DEFAULT 1,
    orden       SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NULL,
    updated_at  TIMESTAMP NULL,
    UNIQUE KEY categorias_nombre_unique (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS productos (
    id                       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    fabricante_id            BIGINT UNSIGNED NOT NULL,
    categoria_id             BIGINT UNSIGNED NOT NULL,
    nombre                   VARCHAR(160) NOT NULL,
    precio_unitario          DECIMAL(10,2) NOT NULL,
    precio_incluye_impuesto  TINYINT(1) NOT NULL DEFAULT 0,   -- regla 7
    moneda                   CHAR(3) NOT NULL DEFAULT 'USD',
    pedido_minimo            INT UNSIGNED NOT NULL,
    tallas                   VARCHAR(60) NULL COMMENT 'Rango de tallas a mostrar, p. ej. S–XL',
    video_ruta               VARCHAR(255) NULL COMMENT 'Disco privado',
    video_mime               VARCHAR(60) NULL,
    video_duracion_segundos  INT UNSIGNED NULL,
    composicion              VARCHAR(160) NULL,
    gramaje                  VARCHAR(60) NULL,
    tejido                   VARCHAR(80) NULL,
    cuidado                  VARCHAR(160) NULL,
    capacidad_mensual        INT UNSIGNED NULL COMMENT 'Unidades por mes declaradas por el fabricante',
    dias_produccion          SMALLINT UNSIGNED NULL,
    estado                   ENUM('En revisión','Publicado','Rechazado','Pausado') NOT NULL DEFAULT 'En revisión',
    motivo_rechazo           VARCHAR(255) NULL,
    publicado_at             TIMESTAMP NULL,
    created_by               BIGINT UNSIGNED NULL,
    updated_by               BIGINT UNSIGNED NULL,
    created_at               TIMESTAMP NULL,
    updated_at               TIMESTAMP NULL,
    deleted_at               TIMESTAMP NULL,
    INDEX productos_estado_categoria_id_index (estado, categoria_id),
    CONSTRAINT productos_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES fabricantes (id),
    CONSTRAINT productos_categoria_id_foreign  FOREIGN KEY (categoria_id)  REFERENCES categorias (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_imagenes (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    producto_id  BIGINT UNSIGNED NOT NULL,
    ruta         VARCHAR(255) NOT NULL COMMENT 'Disco privado',
    mime         VARCHAR(60) NOT NULL,
    orden        TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 = principal',
    created_at   TIMESTAMP NULL,
    updated_at   TIMESTAMP NULL,
    deleted_at   TIMESTAMP NULL,
    CONSTRAINT producto_imagenes_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_variantes (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    producto_id  BIGINT UNSIGNED NOT NULL,
    color        VARCHAR(40) NOT NULL,
    talla        VARCHAR(20) NOT NULL,
    stock        INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Stock declarado por el fabricante',
    created_at   TIMESTAMP NULL,
    updated_at   TIMESTAMP NULL,
    deleted_at   TIMESTAMP NULL,
    INDEX producto_variantes_producto_id_color_talla_index (producto_id, color, talla),
    CONSTRAINT producto_variantes_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS favoritos (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    comprador_id  BIGINT UNSIGNED NOT NULL,
    producto_id   BIGINT UNSIGNED NOT NULL,
    created_at    TIMESTAMP NULL,
    updated_at    TIMESTAMP NULL,
    UNIQUE KEY favoritos_comprador_id_producto_id_unique (comprador_id, producto_id),
    CONSTRAINT favoritos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES compradores (id) ON DELETE CASCADE,
    CONSTRAINT favoritos_producto_id_foreign  FOREIGN KEY (producto_id)  REFERENCES productos (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_vistas (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    producto_id   BIGINT UNSIGNED NOT NULL,
    comprador_id  BIGINT UNSIGNED NULL,
    fecha         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX producto_vistas_producto_id_fecha_index (producto_id, fecha),
    CONSTRAINT producto_vistas_producto_id_foreign  FOREIGN KEY (producto_id)  REFERENCES productos (id)   ON DELETE CASCADE,
    CONSTRAINT producto_vistas_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES compradores (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE configuracion
    ADD COLUMN pantalla VARCHAR(40) NOT NULL DEFAULT 'configuracion' COMMENT 'Pantalla donde se edita el parámetro' AFTER grupo;

-- 7.2 Verificación (esperado: 6 tablas y la columna pantalla)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('categorias','productos','producto_imagenes','producto_variantes','favoritos','producto_vistas');
SELECT column_name FROM information_schema.columns
 WHERE table_schema = DATABASE() AND table_name = 'configuracion' AND column_name = 'pantalla';

-- 7.3 Reversión
-- ALTER TABLE configuracion DROP COLUMN pantalla;
-- DROP TABLE IF EXISTS producto_vistas;
-- DROP TABLE IF EXISTS favoritos;
-- DROP TABLE IF EXISTS producto_variantes;
-- DROP TABLE IF EXISTS producto_imagenes;
-- DROP TABLE IF EXISTS productos;
-- DROP TABLE IF EXISTS categorias;


-- =====================================================================================
-- 8. E2 - Datos de catálogo: categorías, parámetros de recomendación y de escalas,
--    módulos del catálogo y permisos
--    Migración: 2026_12_09_100100_datos_iniciales_e2
-- =====================================================================================

-- 8.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

INSERT INTO categorias (nombre, activa, orden, created_at, updated_at) VALUES
 ('Polos',1,1,NOW(),NOW()), ('Blusas',1,2,NOW(),NOW()), ('Vestidos',1,3,NOW(),NOW()), ('Infantil',1,4,NOW(),NOW()),
 ('Sweaters',1,5,NOW(),NOW()), ('Jeans',1,6,NOW(),NOW()), ('Playa',1,7,NOW(),NOW()), ('Uniformes',1,8,NOW(),NOW()),
 ('Accesorios',1,9,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE orden = nuevo.orden, updated_at = NOW();

-- Parámetros: si ya existen se conserva el valor fijado por el administrador.
INSERT INTO configuracion (clave, valor, tipo, grupo, pantalla, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('peso_categoria','40','entero','Pesos del algoritmo','recomendaciones','Afinidad con compras previas del comprador',NULL,0,100,30,NOW(),NOW()),
 ('peso_plan','30','entero','Pesos del algoritmo','recomendaciones','Nivel de recomendación del plan del fabricante',NULL,0,100,31,NOW(),NOW()),
 ('peso_calificacion','20','entero','Pesos del algoritmo','recomendaciones','Calificación del fabricante',NULL,0,100,32,NOW(),NOW()),
 ('peso_reciente','10','entero','Pesos del algoritmo','recomendaciones','Novedad (productos aún no cotizados)',NULL,0,100,33,NOW(),NOW()),
 ('escala2_desde','3','entero','Precios por volumen','configuracion','Segunda escala desde (veces el pedido mínimo)','Escalas referenciales de la ficha; el fabricante confirma en su cotización.',2,100,40,NOW(),NOW()),
 ('escala2_descuento','4','decimal','Precios por volumen','configuracion','Descuento de la segunda escala (%)',NULL,0,90,41,NOW(),NOW()),
 ('escala3_desde','8','entero','Precios por volumen','configuracion','Tercera escala desde (veces el pedido mínimo)',NULL,3,1000,42,NOW(),NOW()),
 ('escala3_descuento','8','decimal','Precios por volumen','configuracion','Descuento de la tercera escala (%)',NULL,0,90,43,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, pantalla = nuevo.pantalla, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo, orden = nuevo.orden, updated_at = NOW();

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('catalogo_moderacion','Catálogo y videos','/catalogo-videos','Boxes',1,NOW(),NOW()),
 ('recomendaciones','Recomendaciones','/recomendaciones','Star',1,NOW(),NOW()),
 ('mis_productos','Mis productos','/mis-productos','Package',1,NOW(),NOW()),
 ('catalogo','Catálogo','/catalogo','Package',1,NOW(),NOW()),
 ('recomendados','Recomendados para mí','/recomendados','Star',1,NOW(),NOW()),
 ('favoritos','Mis favoritos','/favoritos','Heart',1,NOW(),NOW()),
 ('fabricantes_verificados','Fabricantes verificados','/fabricantes-verificados','Factory',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'catalogo_moderacion' modulo, 'Plataforma' seccion, 2 orden_seccion, 40 orden
UNION ALL SELECT 'administrador','recomendaciones','Plataforma',2,50
UNION ALL SELECT 'gerencia','catalogo_moderacion','Plataforma',2,40
UNION ALL SELECT 'gerencia','recomendaciones','Plataforma',2,50
UNION ALL SELECT 'comercial','catalogo_moderacion','Plataforma',2,40
UNION ALL SELECT 'comercial','recomendaciones','Plataforma',2,50
UNION ALL SELECT 'fabricante','mis_productos','Mi taller',1,20
UNION ALL SELECT 'comprador','catalogo','Mi cuenta',1,20
UNION ALL SELECT 'comprador','recomendados','Mi cuenta',1,30
UNION ALL SELECT 'comprador','favoritos','Mi cuenta',1,40
UNION ALL SELECT 'comprador','fabricantes_verificados','Mi cuenta',1,50
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 8.2 Verificación (esperado: 9 categorías, 16 parámetros, 19 módulos, 46 permisos)
SELECT (SELECT COUNT(*) FROM categorias) AS categorias,
       (SELECT COUNT(*) FROM configuracion) AS parametros,
       (SELECT COUNT(*) FROM modulos) AS modulos,
       (SELECT COUNT(*) FROM rol_modulo) AS permisos;

-- 8.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('catalogo_moderacion','recomendaciones','mis_productos','catalogo','recomendados','favoritos','fabricantes_verificados');
-- DELETE FROM modulos WHERE clave IN ('catalogo_moderacion','recomendaciones','mis_productos','catalogo','recomendados','favoritos','fabricantes_verificados');
-- DELETE FROM configuracion WHERE clave IN ('peso_categoria','peso_plan','peso_calificacion','peso_reciente',
--   'escala2_desde','escala2_descuento','escala3_desde','escala3_descuento');
-- DELETE FROM categorias;   -- solo si no hay productos
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 9. E3 - Motor comercial y chat protegido: secuencias de códigos, cotizaciones (variantes,
--    escalas, contraoferta), muestras, órdenes (creación al aceptar), hilos, mensajes y apelaciones
--    Migración: 2026_12_10_100000_crear_motor_comercial
--    (Estructura tomada de la base real con SHOW CREATE TABLE.)
-- =====================================================================================

-- 9.1 Cambio
CREATE TABLE IF NOT EXISTS `secuencias` (
  `clave` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Prefijo del código, p. ej. CT, MU, OC-2612',
  `ultimo` int unsigned NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizaciones` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `comprador_id` bigint unsigned NOT NULL,
  `fabricante_id` bigint unsigned NOT NULL,
  `producto_id` bigint unsigned NOT NULL,
  `cantidad` int unsigned NOT NULL,
  `indicaciones` text COLLATE utf8mb4_unicode_ci,
  `solicita_muestra` tinyint(1) NOT NULL DEFAULT '0',
  `incoterm` enum('Puesto en almacén JCB Lima','FOB Callao','CIF La Guaira') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_requerida` date DEFAULT NULL,
  `especificaciones` text COLLATE utf8mb4_unicode_ci,
  `estado` enum('Solicitada','Respondida','Aceptada','Rechazada','Vencida') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Solicitada',
  `precio_unitario` decimal(10,2) DEFAULT NULL,
  `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
  `plazo_dias` smallint unsigned DEFAULT NULL,
  `validez_dias` smallint unsigned DEFAULT NULL,
  `vence_el` date DEFAULT NULL,
  `condicion_pago` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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
  CONSTRAINT `cotizaciones_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`),
  CONSTRAINT `cotizaciones_fabricante_id_foreign` FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`),
  CONSTRAINT `cotizaciones_producto_id_foreign` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`),
  CONSTRAINT `cotizaciones_solicitada_por_foreign` FOREIGN KEY (`solicitada_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizacion_variantes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `cotizacion_id` bigint unsigned NOT NULL,
  `color` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `talla` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `cotizacion_variantes_cotizacion_id_foreign` (`cotizacion_id`),
  CONSTRAINT `cotizacion_variantes_cotizacion_id_foreign` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cotizacion_escalas` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `cotizacion_id` bigint unsigned NOT NULL,
  `desde_cantidad` int unsigned NOT NULL,
  `precio` decimal(10,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `cotizacion_escalas_cotizacion_id_foreign` (`cotizacion_id`),
  CONSTRAINT `cotizacion_escalas_cotizacion_id_foreign` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contraofertas` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `cotizacion_id` bigint unsigned NOT NULL,
  `precio` decimal(10,2) NOT NULL,
  `comentario` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('Pendiente','Aceptada','Rechazada') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pendiente',
  `resuelta_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `contraofertas_cotizacion_id_unique` (`cotizacion_id`),
  CONSTRAINT `contraofertas_cotizacion_id_foreign` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `muestras` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cotizacion_id` bigint unsigned NOT NULL,
  `estado` enum('Solicitada','Enviada','Recibida','Aprobada','Rechazada') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Solicitada',
  `guia` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Courier y guía de seguimiento',
  `enviada_at` timestamp NULL DEFAULT NULL,
  `recibida_at` timestamp NULL DEFAULT NULL,
  `resuelta_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `muestras_codigo_unique` (`codigo`),
  UNIQUE KEY `muestras_cotizacion_id_unique` (`cotizacion_id`),
  CONSTRAINT `muestras_cotizacion_id_foreign` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ordenes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cotizacion_id` bigint unsigned NOT NULL,
  `comprador_id` bigint unsigned NOT NULL,
  `fabricante_id` bigint unsigned NOT NULL,
  `producto_id` bigint unsigned NOT NULL,
  `cantidad` int unsigned NOT NULL,
  `precio_unitario` decimal(10,2) NOT NULL COMMENT 'Precio del fabricante, sin impuesto',
  `precio_incluye_impuesto` tinyint(1) NOT NULL DEFAULT '0',
  `modalidad` enum('A','B') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'A = Intermediación, B = Trading. Bloqueada.',
  `porcentaje_jcb` decimal(5,2) NOT NULL COMMENT 'Comisión (A) o margen (B) congelado al aceptar',
  `valor_mercaderia` decimal(12,2) NOT NULL COMMENT 'Cantidad x precio del fabricante',
  `monto_jcb` decimal(12,2) NOT NULL COMMENT 'Comisión o margen de JCB',
  `total_comprador` decimal(12,2) NOT NULL COMMENT 'Lo que paga el comprador, sin impuesto (P-02)',
  `condicion_pago` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `incoterm` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `plazo_dias` smallint unsigned DEFAULT NULL,
  `hito_actual` tinyint unsigned NOT NULL DEFAULT '0' COMMENT '0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT',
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
  KEY `ordenes_producto_id_foreign` (`producto_id`),
  CONSTRAINT `ordenes_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`),
  CONSTRAINT `ordenes_cotizacion_id_foreign` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`),
  CONSTRAINT `ordenes_fabricante_id_foreign` FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`),
  CONSTRAINT `ordenes_producto_id_foreign` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_hilos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `comprador_id` bigint unsigned NOT NULL,
  `fabricante_id` bigint unsigned NOT NULL,
  `referencia_tipo` enum('consulta','cotizacion','orden') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'consulta',
  `referencia_id` bigint unsigned DEFAULT NULL,
  `referencia` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Texto visible: Consulta, CT-0001, OC-2612-001',
  `ultimo_mensaje_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `chat_hilos_unico` (`comprador_id`,`fabricante_id`,`referencia_tipo`,`referencia_id`),
  KEY `chat_hilos_fabricante_id_foreign` (`fabricante_id`),
  CONSTRAINT `chat_hilos_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`),
  CONSTRAINT `chat_hilos_fabricante_id_foreign` FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_mensajes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `hilo_id` bigint unsigned NOT NULL,
  `emisor` enum('comprador','fabricante') COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `texto` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Texto original escrito',
  `texto_publicado` text COLLATE utf8mb4_unicode_ci COMMENT 'Texto que ve la contraparte (con datos ocultos si se aprobó)',
  `estado` enum('Publicado','Pendiente','Aprobado','Bloqueado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Publicado',
  `motivo` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Motivo de la retención',
  `revisado_por` bigint unsigned DEFAULT NULL,
  `revisado_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `chat_mensajes_user_id_foreign` (`user_id`),
  KEY `chat_mensajes_revisado_por_foreign` (`revisado_por`),
  KEY `chat_mensajes_hilo_id_id_index` (`hilo_id`,`id`),
  KEY `chat_mensajes_estado_index` (`estado`),
  CONSTRAINT `chat_mensajes_hilo_id_foreign` FOREIGN KEY (`hilo_id`) REFERENCES `chat_hilos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chat_mensajes_revisado_por_foreign` FOREIGN KEY (`revisado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chat_mensajes_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_apelaciones` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `mensaje_id` bigint unsigned NOT NULL,
  `motivo` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('Pendiente','Aceptada','Rechazada') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pendiente',
  `resuelta_por` bigint unsigned DEFAULT NULL,
  `resuelta_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `chat_apelaciones_mensaje_id_unique` (`mensaje_id`),
  KEY `chat_apelaciones_resuelta_por_foreign` (`resuelta_por`),
  CONSTRAINT `chat_apelaciones_mensaje_id_foreign` FOREIGN KEY (`mensaje_id`) REFERENCES `chat_mensajes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chat_apelaciones_resuelta_por_foreign` FOREIGN KEY (`resuelta_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9.2 Verificación (esperado: 10 tablas)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('secuencias','cotizaciones','cotizacion_variantes','cotizacion_escalas','contraofertas',
                      'muestras','ordenes','chat_hilos','chat_mensajes','chat_apelaciones');

-- 9.3 Reversión
-- DROP TABLE IF EXISTS chat_apelaciones;
-- DROP TABLE IF EXISTS chat_mensajes;
-- DROP TABLE IF EXISTS chat_hilos;
-- DROP TABLE IF EXISTS ordenes;
-- DROP TABLE IF EXISTS muestras;
-- DROP TABLE IF EXISTS contraofertas;
-- DROP TABLE IF EXISTS cotizacion_escalas;
-- DROP TABLE IF EXISTS cotizacion_variantes;
-- DROP TABLE IF EXISTS cotizaciones;
-- DROP TABLE IF EXISTS secuencias;


-- =====================================================================================
-- 10. E3 - Módulos del motor comercial y del chat, y permisos por rol
--     Migración: 2026_12_10_100100_datos_iniciales_e3
-- =====================================================================================

-- 10.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('cotizaciones','Cotizaciones','/cotizaciones','FileText',1,NOW(),NOW()),
 ('mis_cotizaciones','Mis cotizaciones','/mis-cotizaciones','FileText',1,NOW(),NOW()),
 ('solicitudes','Solicitudes de cotización','/solicitudes','FileText',1,NOW(),NOW()),
 ('muestras','Muestras','/muestras','PackageCheck',1,NOW(),NOW()),
 ('chat','Chat protegido','/chat','MessageSquare',1,NOW(),NOW()),
 ('chat_revision','Chat · revisión','/chat-revision','MessageSquareWarning',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'cotizaciones' modulo, 'Operación' seccion, 1 orden_seccion, 20 orden
UNION ALL SELECT 'gerencia','cotizaciones','Operación',1,20
UNION ALL SELECT 'comercial','cotizaciones','Operación',1,20
UNION ALL SELECT 'finanzas','cotizaciones','Operación',1,20
UNION ALL SELECT 'compras','cotizaciones','Operación',1,20
UNION ALL SELECT 'exportaciones','cotizaciones','Operación',1,20
UNION ALL SELECT 'administrador','muestras','Operación',1,30
UNION ALL SELECT 'gerencia','muestras','Operación',1,30
UNION ALL SELECT 'comercial','muestras','Operación',1,30
UNION ALL SELECT 'administrador','chat_revision','Operación',1,90
UNION ALL SELECT 'comercial','chat_revision','Operación',1,90
UNION ALL SELECT 'comprador','mis_cotizaciones','Mis compras',2,10
UNION ALL SELECT 'comprador','muestras','Mis compras',2,20
UNION ALL SELECT 'comprador','chat','Mis compras',2,50
UNION ALL SELECT 'fabricante','solicitudes','Mi taller',1,30
UNION ALL SELECT 'fabricante','muestras','Mi taller',1,40
UNION ALL SELECT 'fabricante','chat','Mi taller',1,60
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 10.2 Verificación (esperado: 25 módulos y 63 permisos)
SELECT (SELECT COUNT(*) FROM modulos) AS modulos, (SELECT COUNT(*) FROM rol_modulo) AS permisos;

-- 10.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('cotizaciones','mis_cotizaciones','solicitudes','muestras','chat','chat_revision');
-- DELETE FROM modulos WHERE clave IN ('cotizaciones','mis_cotizaciones','solicitudes','muestras','chat','chat_revision');
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 11. E4 - Seguimiento de órdenes: anticipos (ADVANCE CONTROL), plan de hitos TRADE PROTECT,
--     evidencias de producción, términos aceptados, incidencias, recepción en JCB,
--     calificaciones y registro del pago del saldo en la orden
--     Migración: 2026_12_11_100000_crear_ordenes_seguimiento
--     (Estructura tomada de la base real con SHOW CREATE TABLE.)
-- =====================================================================================

-- 11.1 Cambio
-- Columnas del pago del saldo en la orden (MySQL 8 no admite ADD COLUMN IF NOT EXISTS:
-- se agregan solo si no existen, con una sentencia preparada).
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'ordenes' AND column_name = 'saldo_pagado_at');
SET @sql := IF(@falta,
  'ALTER TABLE ordenes ADD COLUMN saldo_pagado_at TIMESTAMP NULL DEFAULT NULL AFTER hito_actual,
                       ADD COLUMN saldo_referencia VARCHAR(120) NULL DEFAULT NULL AFTER saldo_pagado_at',
  'SELECT ''ordenes ya tiene las columnas del saldo''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

CREATE TABLE IF NOT EXISTS `anticipos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `comprador_id` bigint unsigned NOT NULL,
  `orden_id` bigint unsigned DEFAULT NULL,
  `orden_sugerida_id` bigint unsigned DEFAULT NULL,
  `monto` decimal(12,2) NOT NULL,
  `moneda` char(3) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'USD',
  `referencia` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fecha_pago` date NOT NULL,
  `comprobante_ruta` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Disco privado',
  `comprobante_mime` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comprobante_nombre` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('Pendiente','En verificación','Confirmado','Comprometido','Aplicado','Reembolsado','Cerrado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pendiente',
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
  KEY `anticipos_estado_index` (`estado`),
  CONSTRAINT `anticipos_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`),
  CONSTRAINT `anticipos_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`),
  CONSTRAINT `anticipos_orden_sugerida_id_foreign` FOREIGN KEY (`orden_sugerida_id`) REFERENCES `ordenes` (`id`)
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
  KEY `orden_hitos_registrado_por_foreign` (`registrado_por`),
  CONSTRAINT `orden_hitos_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `orden_hitos_registrado_por_foreign` FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orden_evidencias` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `hito` tinyint unsigned NOT NULL COMMENT 'Hito al que corresponde la evidencia',
  `tipo` enum('foto','video','documento') COLLATE utf8mb4_unicode_ci NOT NULL,
  `ruta` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Disco privado',
  `mime` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_original` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `orden_evidencias_orden_id_foreign` (`orden_id`),
  KEY `orden_evidencias_user_id_foreign` (`user_id`),
  CONSTRAINT `orden_evidencias_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `orden_evidencias_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orden_terminos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `parte` enum('comprador','fabricante') COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `aceptado_at` timestamp NOT NULL,
  `ip` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `orden_terminos_orden_id_parte_unique` (`orden_id`,`parte`),
  KEY `orden_terminos_user_id_foreign` (`user_id`),
  CONSTRAINT `orden_terminos_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `orden_terminos_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incidencias` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `descripcion` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reportada_por` enum('Comprador','JCB') COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `estado` enum('Abierta','Resuelta') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Abierta',
  `respuesta_fabricante` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolucion` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resuelta_por` bigint unsigned DEFAULT NULL,
  `resuelta_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `incidencias_orden_id_foreign` (`orden_id`),
  KEY `incidencias_user_id_foreign` (`user_id`),
  KEY `incidencias_resuelta_por_foreign` (`resuelta_por`),
  CONSTRAINT `incidencias_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `incidencias_resuelta_por_foreign` FOREIGN KEY (`resuelta_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `incidencias_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `recepciones` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `fecha` date NOT NULL,
  `bultos` int unsigned NOT NULL,
  `peso_kg` decimal(10,2) NOT NULL,
  `estado` enum('Conforme','Con observaciones') COLLATE utf8mb4_unicode_ci NOT NULL,
  `observaciones` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `registrado_por` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `recepciones_orden_id_unique` (`orden_id`),
  KEY `recepciones_registrado_por_foreign` (`registrado_por`),
  CONSTRAINT `recepciones_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recepciones_registrado_por_foreign` FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `calificaciones` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `fabricante_id` bigint unsigned NOT NULL,
  `comprador_id` bigint unsigned NOT NULL,
  `estrellas` tinyint unsigned NOT NULL COMMENT '1 a 5',
  `comentario` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `calificaciones_orden_id_unique` (`orden_id`),
  KEY `calificaciones_comprador_id_foreign` (`comprador_id`),
  KEY `calificaciones_fabricante_id_index` (`fabricante_id`),
  CONSTRAINT `calificaciones_comprador_id_foreign` FOREIGN KEY (`comprador_id`) REFERENCES `compradores` (`id`),
  CONSTRAINT `calificaciones_fabricante_id_foreign` FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`),
  CONSTRAINT `calificaciones_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Plan de hitos de las órdenes creadas antes de esta entrega (las nuevas lo crean al aceptar la cotización).
-- Fecha plan del hito i = fecha de la orden + ROUND(desfase[i] x plazo / 24) + 2 días; desfases 0, 3, 10, 14, 17, 24.
INSERT INTO orden_hitos (orden_id, numero, fecha_plan, created_at, updated_at)
SELECT o.id, d.numero,
       DATE_ADD(DATE(o.created_at), INTERVAL ROUND(d.desfase * COALESCE(NULLIF(o.plazo_dias, 0), 24) / 24) + 2 DAY),
       NOW(), NOW()
FROM ordenes o
CROSS JOIN (SELECT 1 numero, 0 desfase UNION ALL SELECT 2, 3 UNION ALL SELECT 3, 10
            UNION ALL SELECT 4, 14 UNION ALL SELECT 5, 17 UNION ALL SELECT 6, 24) d
WHERE NOT EXISTS (SELECT 1 FROM orden_hitos h WHERE h.orden_id = o.id);

-- 11.2 Verificación (esperado: 7 tablas, 2 columnas en ordenes y 6 hitos por orden)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('anticipos','orden_hitos','orden_evidencias','orden_terminos','incidencias','recepciones','calificaciones');
SELECT column_name FROM information_schema.columns
 WHERE table_schema = DATABASE() AND table_name = 'ordenes' AND column_name IN ('saldo_pagado_at','saldo_referencia');
SET SESSION SQL_BIG_SELECTS = 1;
SELECT o.codigo, COUNT(h.id) AS hitos FROM ordenes o LEFT JOIN orden_hitos h ON h.orden_id = o.id GROUP BY o.id, o.codigo;

-- 11.3 Reversión
-- DROP TABLE IF EXISTS calificaciones;
-- DROP TABLE IF EXISTS recepciones;
-- DROP TABLE IF EXISTS incidencias;
-- DROP TABLE IF EXISTS orden_terminos;
-- DROP TABLE IF EXISTS orden_evidencias;
-- DROP TABLE IF EXISTS orden_hitos;
-- DROP TABLE IF EXISTS anticipos;
-- ALTER TABLE ordenes DROP COLUMN saldo_pagado_at, DROP COLUMN saldo_referencia;


-- =====================================================================================
-- 12. E4 - Módulos de órdenes, anticipos, recepción y planificación; permisos por rol;
--     parámetros del costeo referencial
--     Migración: 2026_12_11_100100_datos_iniciales_e4
-- =====================================================================================

-- 12.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- Parámetros: si ya existen se conserva el valor fijado por el administrador.
INSERT INTO configuracion (clave, valor, tipo, grupo, pantalla, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('costeo_kg_prenda','0.28','decimal','Costeo referencial','configuracion','Peso promedio por prenda (kg)','Se usa para estimar el flete de la orden.',0.01,20,60,NOW(),NOW()),
 ('costeo_flete_kg','4.2','decimal','Costeo referencial','configuracion','Flete internacional por kg (US$)',NULL,0,1000,61,NOW(),NOW()),
 ('costeo_seguro_pct','0.5','decimal','Costeo referencial','configuracion','Seguro de la carga (% del valor)',NULL,0,20,62,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, pantalla = nuevo.pantalla, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo, orden = nuevo.orden, updated_at = NOW();

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('ordenes','Órdenes','/ordenes','ShieldCheck',1,NOW(),NOW()),
 ('mis_ordenes','Mis órdenes','/mis-ordenes','ShieldCheck',1,NOW(),NOW()),
 ('advance','ADVANCE CONTROL','/advance-control','Banknote',1,NOW(),NOW()),
 ('mis_anticipos','Mis anticipos','/mis-anticipos','Banknote',1,NOW(),NOW()),
 ('recepcion','Recepción y logística','/recepcion','Truck',1,NOW(),NOW()),
 ('planificacion','Planificación','/planificacion','CalendarRange',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

-- El fabricante ve "Planificación" con el título "Planificación y capacidad" (columna titulo de rol_modulo).
INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, titulo, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, p.titulo, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'ordenes' modulo, 'Operación' seccion, 1 orden_seccion, 22 orden, NULL titulo
UNION ALL SELECT 'gerencia','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'comercial','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'finanzas','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'compras','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'exportaciones','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'almacen','ordenes','Operación',1,22,NULL
UNION ALL SELECT 'administrador','planificacion','Operación',1,23,NULL
UNION ALL SELECT 'gerencia','planificacion','Operación',1,23,NULL
UNION ALL SELECT 'compras','planificacion','Operación',1,23,NULL
UNION ALL SELECT 'administrador','advance','Operación',1,25,NULL
UNION ALL SELECT 'gerencia','advance','Operación',1,25,NULL
UNION ALL SELECT 'finanzas','advance','Operación',1,25,NULL
UNION ALL SELECT 'compras','advance','Operación',1,25,NULL
UNION ALL SELECT 'administrador','recepcion','Operación',1,40,NULL
UNION ALL SELECT 'gerencia','recepcion','Operación',1,40,NULL
UNION ALL SELECT 'almacen','recepcion','Operación',1,40,NULL
UNION ALL SELECT 'exportaciones','recepcion','Operación',1,40,NULL
UNION ALL SELECT 'comprador','mis_ordenes','Mis compras',2,15,NULL
UNION ALL SELECT 'comprador','mis_anticipos','Mis compras',2,30,NULL
UNION ALL SELECT 'fabricante','mis_ordenes','Mi taller',1,50,NULL
UNION ALL SELECT 'fabricante','planificacion','Mi taller',1,55,'Planificación y capacidad'
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), titulo = VALUES(titulo), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 12.2 Verificación (esperado: 31 módulos, 85 permisos y 3 parámetros de costeo)
SELECT (SELECT COUNT(*) FROM modulos) AS modulos, (SELECT COUNT(*) FROM rol_modulo) AS permisos,
       (SELECT COUNT(*) FROM configuracion WHERE clave IN ('costeo_kg_prenda','costeo_flete_kg','costeo_seguro_pct')) AS costeo;

-- 12.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('ordenes','mis_ordenes','advance','mis_anticipos','recepcion','planificacion');
-- DELETE FROM modulos WHERE clave IN ('ordenes','mis_ordenes','advance','mis_anticipos','recepcion','planificacion');
-- DELETE FROM configuracion WHERE clave IN ('costeo_kg_prenda','costeo_flete_kg','costeo_seguro_pct');
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 13. E5 - Logística y finanzas: ubicaciones y movimientos de almacén, embalaje y ficha
--     de envío, pagos al fabricante y origen de la recompra en la cotización
--     Migración: 2026_12_12_100000_crear_logistica_finanzas
--     (Estructura tomada de la base real con SHOW CREATE TABLE.)
-- =====================================================================================

-- 13.1 Cambio
CREATE TABLE IF NOT EXISTS `ubicaciones` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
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
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `orden_id` bigint unsigned NOT NULL,
  `tipo` enum('Ingreso','Salida a despacho') COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int unsigned NOT NULL,
  `ubicacion_id` bigint unsigned NOT NULL,
  `detalle` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha` date NOT NULL,
  `registrado_por` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `almacen_movimientos_codigo_unique` (`codigo`),
  KEY `almacen_movimientos_ubicacion_id_foreign` (`ubicacion_id`),
  KEY `almacen_movimientos_registrado_por_foreign` (`registrado_por`),
  KEY `almacen_movimientos_orden_id_tipo_index` (`orden_id`,`tipo`),
  CONSTRAINT `almacen_movimientos_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`),
  CONSTRAINT `almacen_movimientos_registrado_por_foreign` FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `almacen_movimientos_ubicacion_id_foreign` FOREIGN KEY (`ubicacion_id`) REFERENCES `ubicaciones` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `envios` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `bultos` int unsigned DEFAULT NULL,
  `peso_kg` decimal(10,2) DEFAULT NULL,
  `dimensiones` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `observaciones` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `foto_ruta` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Disco privado',
  `foto_mime` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `consignatario` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destino` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ruta` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `via` enum('Aérea','Marítima','Terrestre') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transportista` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guia` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_salida` date DEFAULT NULL,
  `fecha_entrega` date DEFAULT NULL COMMENT 'Marca el hito 6 (P-20)',
  `created_by` bigint unsigned DEFAULT NULL,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `envios_orden_id_unique` (`orden_id`),
  CONSTRAINT `envios_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pagos_fabricante` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `orden_id` bigint unsigned NOT NULL,
  `fecha` date NOT NULL,
  `monto` decimal(12,2) NOT NULL,
  `referencia` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Operación o comprobante',
  `concepto` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `comprobante_ruta` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Disco privado',
  `comprobante_mime` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comprobante_nombre` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `pagos_fabricante_orden_id_index` (`orden_id`),
  CONSTRAINT `pagos_fabricante_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Recompra: cotización creada desde una orden anterior (MySQL 8 no admite ADD COLUMN IF NOT EXISTS:
-- se agrega solo si no existe, con una sentencia preparada).
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'cotizaciones' AND column_name = 'orden_origen_id');
SET @sql := IF(@falta,
  'ALTER TABLE cotizaciones ADD COLUMN orden_origen_id BIGINT UNSIGNED NULL DEFAULT NULL AFTER especificaciones,
                            ADD KEY cotizaciones_orden_origen_id_foreign (orden_origen_id),
                            ADD CONSTRAINT cotizaciones_orden_origen_id_foreign FOREIGN KEY (orden_origen_id) REFERENCES ordenes (id) ON DELETE SET NULL',
  'SELECT ''cotizaciones ya tiene orden_origen_id''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

-- 13.2 Verificación (esperado: 4 tablas y la columna orden_origen_id)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE() AND table_name IN ('ubicaciones','almacen_movimientos','envios','pagos_fabricante');
SELECT column_name FROM information_schema.columns
 WHERE table_schema = DATABASE() AND table_name = 'cotizaciones' AND column_name = 'orden_origen_id';

-- 13.3 Reversión
-- ALTER TABLE cotizaciones DROP FOREIGN KEY cotizaciones_orden_origen_id_foreign, DROP COLUMN orden_origen_id;
-- DROP TABLE IF EXISTS pagos_fabricante;
-- DROP TABLE IF EXISTS envios;
-- DROP TABLE IF EXISTS almacen_movimientos;
-- DROP TABLE IF EXISTS ubicaciones;


-- =====================================================================================
-- 14. E5 - Ubicaciones del almacén, módulos de logística y finanzas, y permisos por rol
--     Migración: 2026_12_12_100100_datos_iniciales_e5
-- =====================================================================================

-- 14.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

INSERT INTO ubicaciones (codigo, es_despacho, activa, orden, created_at, updated_at) VALUES
 ('A-01',0,1,1,NOW(),NOW()), ('A-02',0,1,2,NOW(),NOW()), ('B-01',0,1,3,NOW(),NOW()),
 ('B-02',0,1,4,NOW(),NOW()), ('C-01',0,1,5,NOW(),NOW()), ('Zona de despacho',1,1,6,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE es_despacho = nuevo.es_despacho, orden = nuevo.orden, updated_at = NOW();

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('pagos_fabricante','Pagos y registro económico','/pagos-fabricante','Wallet',1,NOW(),NOW()),
 ('almacen','Almacén','/almacen','Warehouse',1,NOW(),NOW()),
 ('envios','Embalaje y envío','/embalaje-envio','PackageOpen',1,NOW(),NOW()),
 ('estado_cuenta','Estado de cuenta','/estado-cuenta','Receipt',1,NOW(),NOW()),
 ('mis_proveedores','Mis proveedores','/mis-proveedores','Handshake',1,NOW(),NOW()),
 ('mis_clientes','Mis clientes','/mis-clientes','Users',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'pagos_fabricante' modulo, 'Operación' seccion, 1 orden_seccion, 26 orden
UNION ALL SELECT 'gerencia','pagos_fabricante','Operación',1,26
UNION ALL SELECT 'finanzas','pagos_fabricante','Operación',1,26
UNION ALL SELECT 'compras','pagos_fabricante','Operación',1,26
UNION ALL SELECT 'administrador','almacen','Operación',1,42
UNION ALL SELECT 'gerencia','almacen','Operación',1,42
UNION ALL SELECT 'almacen','almacen','Operación',1,42
UNION ALL SELECT 'exportaciones','almacen','Operación',1,42
UNION ALL SELECT 'administrador','envios','Operación',1,44
UNION ALL SELECT 'gerencia','envios','Operación',1,44
UNION ALL SELECT 'almacen','envios','Operación',1,44
UNION ALL SELECT 'exportaciones','envios','Operación',1,44
UNION ALL SELECT 'comprador','estado_cuenta','Mis compras',2,35
UNION ALL SELECT 'comprador','mis_proveedores','Mis compras',2,40
UNION ALL SELECT 'fabricante','mis_clientes','Mi taller',1,52
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 14.2 Verificación (esperado: 37 módulos, 100 permisos y 6 ubicaciones)
SELECT (SELECT COUNT(*) FROM modulos) AS modulos, (SELECT COUNT(*) FROM rol_modulo) AS permisos,
       (SELECT COUNT(*) FROM ubicaciones) AS ubicaciones;

-- 14.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('pagos_fabricante','almacen','envios','estado_cuenta','mis_proveedores','mis_clientes');
-- DELETE FROM modulos WHERE clave IN ('pagos_fabricante','almacen','envios','estado_cuenta','mis_proveedores','mis_clientes');
-- DELETE FROM ubicaciones WHERE codigo IN ('A-01','A-02','B-01','B-02','C-01','Zona de despacho');
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 15. E6 - Red y soporte: código de recomendación de la empresa, referidos, premios,
--     canjes, tickets de soporte, comunicados y primeros pasos
--     Migración: 2026_12_13_100000_crear_red_y_soporte
--     (Estructura tomada de la base real con SHOW CREATE TABLE. plan_base_id y premio_hasta
--     existen desde E1, sección 5.)
-- =====================================================================================

-- 15.1 Cambio
-- Código de recomendación de cada empresa (MySQL 8 no admite ADD COLUMN IF NOT EXISTS: sentencia preparada).
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'compradores' AND column_name = 'codigo_referido');
SET @sql := IF(@falta, 'ALTER TABLE compradores ADD COLUMN codigo_referido VARCHAR(12) NULL DEFAULT NULL COMMENT ''Código propio para recomendar'' AFTER plan_id',
  'SELECT ''compradores ya tiene codigo_referido''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'fabricantes' AND column_name = 'codigo_referido');
SET @sql := IF(@falta, 'ALTER TABLE fabricantes ADD COLUMN codigo_referido VARCHAR(12) NULL DEFAULT NULL COMMENT ''Código propio para recomendar'' AFTER plan_id',
  'SELECT ''fabricantes ya tiene codigo_referido''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

-- Código para las empresas existentes: prefijo C o F + 7 caracteres (la aplicación genera los de empresas nuevas).
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;
UPDATE compradores SET codigo_referido = CONCAT('C', UPPER(SUBSTRING(MD5(CONCAT(id, RAND())), 1, 7))) WHERE codigo_referido IS NULL;
UPDATE fabricantes SET codigo_referido = CONCAT('F', UPPER(SUBSTRING(MD5(CONCAT(id, RAND())), 1, 7))) WHERE codigo_referido IS NULL;
SET SQL_SAFE_UPDATES = @safe_updates_previo;

SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.statistics
                WHERE table_schema = DATABASE() AND table_name = 'compradores' AND index_name = 'compradores_codigo_referido_unique');
SET @sql := IF(@falta, 'ALTER TABLE compradores ADD UNIQUE KEY compradores_codigo_referido_unique (codigo_referido)', 'SELECT 1');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.statistics
                WHERE table_schema = DATABASE() AND table_name = 'fabricantes' AND index_name = 'fabricantes_codigo_referido_unique');
SET @sql := IF(@falta, 'ALTER TABLE fabricantes ADD UNIQUE KEY fabricantes_codigo_referido_unique (codigo_referido)', 'SELECT 1');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

CREATE TABLE IF NOT EXISTS `premios` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `puntos` int unsigned NOT NULL,
  `tipo` enum('upgrade','beneficio') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'upgrade: plan superior temporal',
  `meses` smallint unsigned DEFAULT NULL COMMENT 'Duración del plan superior',
  `dias` smallint unsigned DEFAULT NULL COMMENT 'Duración del beneficio',
  `para` enum('C','F','CF') COLLATE utf8mb4_unicode_ci NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `orden` smallint unsigned NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referidos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `referente_type` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `referente_id` bigint unsigned NOT NULL,
  `nombre` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Empresa recomendada',
  `tipo` enum('Comprador','Fabricante') COLLATE utf8mb4_unicode_ci NOT NULL,
  `contacto` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `empresa_type` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `empresa_id` bigint unsigned DEFAULT NULL,
  `estado` enum('Invitado','Registrado','En evaluación','Calificado','Rechazado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Invitado',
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
  `empresa_type` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `empresa_id` bigint unsigned NOT NULL,
  `premio_id` bigint unsigned NOT NULL,
  `premio_nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Nombre al momento del canje',
  `puntos` int unsigned NOT NULL,
  `estado` enum('Aplicado','Vencido') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aplicado',
  `vigente_hasta` date DEFAULT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `canjes_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
  KEY `canjes_premio_id_foreign` (`premio_id`),
  KEY `canjes_user_id_foreign` (`user_id`),
  CONSTRAINT `canjes_premio_id_foreign` FOREIGN KEY (`premio_id`) REFERENCES `premios` (`id`),
  CONSTRAINT `canjes_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tickets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `empresa_type` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `empresa_id` bigint unsigned DEFAULT NULL,
  `asunto` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('Abierto','Respondido','Cerrado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Abierto',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tickets_codigo_unique` (`codigo`),
  KEY `tickets_user_id_foreign` (`user_id`),
  KEY `tickets_empresa_type_empresa_id_index` (`empresa_type`,`empresa_id`),
  KEY `tickets_estado_index` (`estado`),
  CONSTRAINT `tickets_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_mensajes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `ticket_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `de_jcb` tinyint(1) NOT NULL DEFAULT '0',
  `mensaje` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ticket_mensajes_ticket_id_foreign` (`ticket_id`),
  KEY `ticket_mensajes_user_id_foreign` (`user_id`),
  CONSTRAINT `ticket_mensajes_ticket_id_foreign` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ticket_mensajes_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `comunicados` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `audiencia` enum('Todos','Compradores','Fabricantes') COLLATE utf8mb4_unicode_ci NOT NULL,
  `titulo` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mensaje` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `cuentas` int unsigned NOT NULL DEFAULT '0' COMMENT 'Empresas activas que lo recibieron',
  `user_id` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `comunicados_user_id_foreign` (`user_id`),
  CONSTRAINT `comunicados_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `primeros_pasos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `paso` tinyint unsigned NOT NULL COMMENT '1 a 5',
  `completado_at` timestamp NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `primeros_pasos_user_id_paso_unique` (`user_id`,`paso`),
  CONSTRAINT `primeros_pasos_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15.2 Verificación (esperado: 7 tablas y códigos únicos en todas las empresas)
SELECT table_name FROM information_schema.tables
 WHERE table_schema = DATABASE()
   AND table_name IN ('premios','referidos','canjes','tickets','ticket_mensajes','comunicados','primeros_pasos');
SELECT (SELECT COUNT(*) FROM compradores WHERE codigo_referido IS NULL) + (SELECT COUNT(*) FROM fabricantes WHERE codigo_referido IS NULL) AS sin_codigo;

-- 15.3 Reversión
-- DROP TABLE IF EXISTS primeros_pasos;
-- DROP TABLE IF EXISTS comunicados;
-- DROP TABLE IF EXISTS ticket_mensajes;
-- DROP TABLE IF EXISTS tickets;
-- DROP TABLE IF EXISTS canjes;
-- DROP TABLE IF EXISTS referidos;
-- DROP TABLE IF EXISTS premios;
-- ALTER TABLE compradores DROP INDEX compradores_codigo_referido_unique, DROP COLUMN codigo_referido;
-- ALTER TABLE fabricantes DROP INDEX fabricantes_codigo_referido_unique, DROP COLUMN codigo_referido;


-- =====================================================================================
-- 16. E6 - Parámetros y premios de referidos, módulos de paneles, red y soporte, y permisos
--     Migración: 2026_12_13_100100_datos_iniciales_e6
-- =====================================================================================

-- 16.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- Parámetros: si ya existen se conserva el valor fijado por el administrador.
INSERT INTO configuracion (clave, valor, tipo, grupo, pantalla, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('ref_puntos_comprador','100','entero','Puntos por referido calificado','referidos','Comprador',NULL,0,100000,70,NOW(),NOW()),
 ('ref_puntos_fabricante','150','entero','Puntos por referido calificado','referidos','Fabricante',NULL,0,100000,71,NOW(),NOW()),
 ('ref_vencimiento_meses','12','entero','Puntos por referido calificado','referidos','Vencimiento de puntos (meses)','Los puntos de un referido calificado vencen pasado este plazo.',1,120,72,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, pantalla = nuevo.pantalla, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo, orden = nuevo.orden, updated_at = NOW();

-- Premios del prototipo (solo si no existen; los puntos los ajusta JCB).
INSERT INTO premios (nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at)
SELECT p.nombre, p.puntos, p.tipo, p.meses, p.dias, p.para, 1, p.orden, NOW(), NOW()
FROM (
          SELECT '1 mes del plan superior' nombre, 300 puntos, 'upgrade' tipo, 1 meses, NULL dias, 'CF' para, 1 orden
UNION ALL SELECT '3 meses del plan superior', 800, 'upgrade', 3, NULL, 'CF', 2
UNION ALL SELECT '12 meses del plan superior', 1500, 'upgrade', 12, NULL, 'CF', 3
UNION ALL SELECT 'Aviso prioritario de fabricantes nuevos (30 días)', 200, 'beneficio', NULL, 30, 'C', 4
UNION ALL SELECT 'Destacado en recomendaciones (15 días)', 400, 'beneficio', NULL, 15, 'F', 5
) p
WHERE NOT EXISTS (SELECT 1 FROM premios x WHERE x.nombre = p.nombre);

INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('panel','Centro de control','/centro-control','LayoutDashboard',1,NOW(),NOW()),
 ('inicio','Inicio','/inicio','Home',1,NOW(),NOW()),
 ('reportes','Reportes','/reportes','BarChart3',1,NOW(),NOW()),
 ('referidos','Programa de referidos','/referidos','Gift',1,NOW(),NOW()),
 ('recomienda','Recomienda y gana','/recomienda-y-gana','Gift',1,NOW(),NOW()),
 ('comunicados','Comunicados','/comunicados','Megaphone',1,NOW(),NOW()),
 ('ayuda','Ayuda y soporte','/ayuda','LifeBuoy',1,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

-- JCB ve "Ayuda y soporte" con el título "Soporte (tickets)" (columna titulo de rol_modulo).
INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, titulo, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, p.titulo, NOW(), NOW()
FROM (
          SELECT 'administrador' rol, 'panel' modulo, 'Operación' seccion, 1 orden_seccion, 5 orden, NULL titulo
UNION ALL SELECT 'gerencia','panel','Operación',1,5,NULL
UNION ALL SELECT 'comercial','panel','Operación',1,5,NULL
UNION ALL SELECT 'finanzas','panel','Operación',1,5,NULL
UNION ALL SELECT 'compras','panel','Operación',1,5,NULL
UNION ALL SELECT 'almacen','panel','Operación',1,5,NULL
UNION ALL SELECT 'exportaciones','panel','Operación',1,5,NULL
UNION ALL SELECT 'administrador','referidos','Plataforma',2,60,NULL
UNION ALL SELECT 'gerencia','referidos','Plataforma',2,60,NULL
UNION ALL SELECT 'comercial','referidos','Plataforma',2,60,NULL
UNION ALL SELECT 'administrador','reportes','Control',3,15,NULL
UNION ALL SELECT 'gerencia','reportes','Control',3,15,NULL
UNION ALL SELECT 'finanzas','reportes','Control',3,15,NULL
UNION ALL SELECT 'comercial','reportes','Control',3,15,NULL
UNION ALL SELECT 'administrador','comunicados','Control',3,70,NULL
UNION ALL SELECT 'gerencia','comunicados','Control',3,70,NULL
UNION ALL SELECT 'comercial','comunicados','Control',3,70,NULL
UNION ALL SELECT 'administrador','ayuda','Control',3,75,'Soporte (tickets)'
UNION ALL SELECT 'gerencia','ayuda','Control',3,75,'Soporte (tickets)'
UNION ALL SELECT 'comercial','ayuda','Control',3,75,'Soporte (tickets)'
UNION ALL SELECT 'comprador','inicio','Mi cuenta',1,5,NULL
UNION ALL SELECT 'fabricante','inicio','Mi taller',1,5,NULL
UNION ALL SELECT 'comprador','recomienda','Cuenta',3,5,NULL
UNION ALL SELECT 'fabricante','recomienda','Cuenta',2,5,NULL
UNION ALL SELECT 'comprador','ayuda','Cuenta',3,95,NULL
UNION ALL SELECT 'fabricante','ayuda','Cuenta',2,95,NULL
) p
JOIN roles r   ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), orden_seccion = VALUES(orden_seccion),
                        orden = VALUES(orden), titulo = VALUES(titulo), updated_at = NOW();

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 16.2 Verificación (esperado: 44 módulos, 126 permisos, 5 premios y 3 parámetros de referidos)
SELECT (SELECT COUNT(*) FROM modulos) AS modulos, (SELECT COUNT(*) FROM rol_modulo) AS permisos,
       (SELECT COUNT(*) FROM premios) AS premios,
       (SELECT COUNT(*) FROM configuracion WHERE clave IN ('ref_puntos_comprador','ref_puntos_fabricante','ref_vencimiento_meses')) AS parametros;

-- 16.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE rm FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id
--   WHERE m.clave IN ('panel','inicio','reportes','referidos','recomienda','comunicados','ayuda');
-- DELETE FROM modulos WHERE clave IN ('panel','inicio','reportes','referidos','recomienda','comunicados','ayuda');
-- DELETE FROM premios WHERE id NOT IN (SELECT premio_id FROM canjes);   -- los premios canjeados se conservan
-- DELETE FROM configuracion WHERE clave IN ('ref_puntos_comprador','ref_puntos_fabricante','ref_vencimiento_meses');
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- =====================================================================================
-- 17. Revisión general (E7 a E35) - columnas nuevas y reglas de operación configurables
--     Migración: 2026_12_14_100000_ajustes_revision_general
--     (Definiciones tomadas de la base real en information_schema.columns.)
-- =====================================================================================

-- 17.1 Cambio
--  E11: users.two_factor_ultimo_paso       E21: fabricante_evaluaciones.deleted_at
--  E24: precio_incluye_impuesto en escalas y contraofertas
--  E33: primeros_pasos.completado_at admite nulo (desmarcar sin borrar la fila)
--  Plazo de incidencias congelado en cada orden: ordenes.horas_incidencia (las existentes toman el vigente)
--  E22: parámetros del grupo "Reglas de operación" en Configuración
SET @safe_updates_previo = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'two_factor_ultimo_paso');
SET @sql := IF(@falta, 'ALTER TABLE users ADD COLUMN two_factor_ultimo_paso BIGINT UNSIGNED NULL DEFAULT NULL COMMENT ''Último paso de tiempo TOTP aceptado (evita reutilizar un código)'' AFTER two_factor_confirmado_at',
  'SELECT ''users ya tiene two_factor_ultimo_paso''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'fabricante_evaluaciones' AND column_name = 'deleted_at');
SET @sql := IF(@falta, 'ALTER TABLE fabricante_evaluaciones ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL',
  'SELECT ''fabricante_evaluaciones ya tiene deleted_at''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'cotizacion_escalas' AND column_name = 'precio_incluye_impuesto');
SET @sql := IF(@falta, 'ALTER TABLE cotizacion_escalas ADD COLUMN precio_incluye_impuesto TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Regla 7: el precio incluye impuesto'' AFTER precio',
  'SELECT ''cotizacion_escalas ya tiene precio_incluye_impuesto''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'contraofertas' AND column_name = 'precio_incluye_impuesto');
SET @sql := IF(@falta, 'ALTER TABLE contraofertas ADD COLUMN precio_incluye_impuesto TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Regla 7: el precio incluye impuesto'' AFTER precio',
  'SELECT ''contraofertas ya tiene precio_incluye_impuesto''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'ordenes' AND column_name = 'horas_incidencia');
SET @sql := IF(@falta, 'ALTER TABLE ordenes ADD COLUMN horas_incidencia SMALLINT UNSIGNED NULL DEFAULT NULL COMMENT ''Plazo para reportar incidencias, congelado al crear la orden'' AFTER plazo_dias',
  'SELECT ''ordenes ya tiene horas_incidencia''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

ALTER TABLE primeros_pasos MODIFY completado_at TIMESTAMP NULL DEFAULT NULL COMMENT 'Nulo = paso desmarcado';

-- Parámetros: si ya existen se conserva el valor fijado por el administrador.
INSERT INTO configuracion (clave, valor, tipo, grupo, pantalla, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('riesgo_dias_atraso','3','entero','Reglas de operación','configuracion','Días de atraso para marcar una orden como atrasada','Días sobre la fecha plan del siguiente hito.',0,60,80,NOW(),NOW()),
 ('incidencia_horas','72','entero','Reglas de operación','configuracion','Plazo para reportar incidencias (horas)','Horas desde la entrega en las que el comprador puede reportar una incidencia.',1,720,81,NOW(),NOW()),
 ('aprobacion_documentos_minimos','4','entero','Reglas de operación','configuracion','Documentos mínimos para aprobar un fabricante',NULL,0,20,82,NOW(),NOW()),
 ('aprobacion_puntaje_minimo','3.0','decimal','Reglas de operación','configuracion','Puntaje mínimo de evaluación para aprobar','Promedio de la evaluación (1 a 5).',1,5,83,NOW(),NOW()),
 ('cotizacion_validez_dias','15','entero','Reglas de operación','configuracion','Validez sugerida de una cotización (días)',NULL,1,180,84,NOW(),NOW()),
 ('invitacion_dias','14','entero','Reglas de operación','configuracion','Vigencia de una invitación al equipo (días)',NULL,1,90,85,NOW(),NOW()),
 ('capacidad_umbral_alto','85','entero','Reglas de operación','configuracion','Uso de capacidad alto (%)','Por encima de este uso la barra se muestra en rojo.',1,200,86,NOW(),NOW()),
 ('capacidad_umbral_medio','60','entero','Reglas de operación','configuracion','Uso de capacidad medio (%)','Por encima de este uso la barra se muestra en ámbar.',1,200,87,NOW(),NOW()),
 ('contraoferta_descuento_sugerido','5.0','decimal','Reglas de operación','configuracion','Descuento sugerido en contraofertas (%)','Precio que se propone al comprador al contraofertar.',0,90,88,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, pantalla = nuevo.pantalla, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo, orden = nuevo.orden, updated_at = NOW();

-- Las órdenes anteriores quedan con el plazo vigente.
UPDATE ordenes SET horas_incidencia = COALESCE((SELECT CAST(valor AS UNSIGNED) FROM configuracion WHERE clave = 'incidencia_horas'), 72)
WHERE horas_incidencia IS NULL;

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 17.2 Verificación (esperado: 5 columnas nuevas, completado_at nulable, 9 parámetros y 0 órdenes sin plazo)
SELECT (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND (
          (table_name = 'users' AND column_name = 'two_factor_ultimo_paso') OR (table_name = 'fabricante_evaluaciones' AND column_name = 'deleted_at')
       OR (table_name IN ('cotizacion_escalas','contraofertas') AND column_name = 'precio_incluye_impuesto')
       OR (table_name = 'ordenes' AND column_name = 'horas_incidencia'))) AS columnas,
       (SELECT is_nullable FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'primeros_pasos' AND column_name = 'completado_at') AS completado_nulable,
       (SELECT COUNT(*) FROM configuracion WHERE grupo = 'Reglas de operación') AS parametros,
       (SELECT COUNT(*) FROM ordenes WHERE horas_incidencia IS NULL) AS ordenes_sin_plazo;

-- 17.3 Reversión
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE FROM configuracion WHERE grupo = 'Reglas de operación';
-- DELETE FROM primeros_pasos WHERE completado_at IS NULL;
-- ALTER TABLE primeros_pasos MODIFY completado_at TIMESTAMP NOT NULL;
-- ALTER TABLE contraofertas DROP COLUMN precio_incluye_impuesto;
-- ALTER TABLE cotizacion_escalas DROP COLUMN precio_incluye_impuesto;
-- ALTER TABLE fabricante_evaluaciones DROP COLUMN deleted_at;
-- ALTER TABLE users DROP COLUMN two_factor_ultimo_paso;
-- ALTER TABLE ordenes DROP COLUMN horas_incidencia;
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;


-- =====================================================================================
-- 18. F2-1 Control interno y postventa (P-47, P-57, P-58, P-60)
--     Niveles de permiso, feriados, casos (reclamos, devoluciones y cancelaciones) que reemplazan
--     a las incidencias, y cancelación de órdenes con reembolso del anticipo. Repetible.
-- =====================================================================================

-- 18.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;

-- P-47: nivel por rol y módulo.
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'rol_modulo' AND column_name = 'nivel');
SET @sql := IF(@falta, 'ALTER TABLE rol_modulo ADD COLUMN nivel ENUM(''ver'',''editar'',''aprobar'') NOT NULL DEFAULT ''editar'' COMMENT ''P-47: ver = solo consulta; editar = registra y modifica; aprobar = además autoriza'' AFTER modulo_id',
  'SELECT ''rol_modulo ya tiene nivel''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

-- P-60: feriados.
CREATE TABLE IF NOT EXISTS feriados (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  fecha DATE NOT NULL,
  descripcion VARCHAR(120) NOT NULL,
  created_by BIGINT UNSIGNED NULL DEFAULT NULL,
  updated_by BIGINT UNSIGNED NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT NULL,
  updated_at TIMESTAMP NULL DEFAULT NULL,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY feriados_fecha_unique (fecha),
  CONSTRAINT feriados_created_by_foreign FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT feriados_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- P-57: casos y sus mensajes.
CREATE TABLE IF NOT EXISTS casos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(20) NOT NULL COMMENT 'RC-0001',
  tipo ENUM('Reclamo','Devolución','Cancelación') NOT NULL,
  orden_id BIGINT UNSIGNED NOT NULL,
  comprador_id BIGINT UNSIGNED NOT NULL,
  fabricante_id BIGINT UNSIGNED NOT NULL,
  abierto_por ENUM('comprador','fabricante','jcb') NOT NULL,
  user_id BIGINT UNSIGNED NULL DEFAULT NULL,
  motivo TEXT NOT NULL,
  area_rol_id BIGINT UNSIGNED NULL DEFAULT NULL COMMENT 'Área responsable (rol interno)',
  plazo_at DATE NOT NULL COMMENT 'Fecha límite de respuesta (días hábiles, P-60)',
  estado ENUM('Abierto','En análisis','Resuelto','Rechazado') NOT NULL DEFAULT 'Abierto',
  fabricante_acepta TINYINT(1) NULL DEFAULT NULL COMMENT 'P-58: cancelación con producción iniciada',
  fabricante_respuesta_at TIMESTAMP NULL DEFAULT NULL,
  resolucion TEXT NULL,
  resuelto_por BIGINT UNSIGNED NULL DEFAULT NULL,
  resuelto_at TIMESTAMP NULL DEFAULT NULL,
  monto_reembolso DECIMAL(14,2) NULL DEFAULT NULL COMMENT 'P-58: reembolso del anticipo al cancelar',
  incidencia_id BIGINT UNSIGNED NULL DEFAULT NULL COMMENT 'Incidencia de Fase 1 de la que proviene',
  created_by BIGINT UNSIGNED NULL DEFAULT NULL,
  updated_by BIGINT UNSIGNED NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT NULL,
  updated_at TIMESTAMP NULL DEFAULT NULL,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY casos_codigo_unique (codigo),
  UNIQUE KEY casos_incidencia_id_unique (incidencia_id),
  KEY casos_estado_index (estado),
  CONSTRAINT casos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES ordenes (id) ON DELETE CASCADE,
  CONSTRAINT casos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES compradores (id),
  CONSTRAINT casos_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES fabricantes (id),
  CONSTRAINT casos_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT casos_area_rol_id_foreign FOREIGN KEY (area_rol_id) REFERENCES roles (id) ON DELETE SET NULL,
  CONSTRAINT casos_resuelto_por_foreign FOREIGN KEY (resuelto_por) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT casos_created_by_foreign FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT casos_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS caso_mensajes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  caso_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL DEFAULT NULL,
  parte ENUM('comprador','fabricante','jcb') NOT NULL,
  texto TEXT NOT NULL,
  adjunto_ruta VARCHAR(255) NULL DEFAULT NULL COMMENT 'Archivo privado (evidencia)',
  adjunto_mime VARCHAR(100) NULL DEFAULT NULL,
  adjunto_nombre VARCHAR(200) NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT NULL,
  updated_at TIMESTAMP NULL DEFAULT NULL,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  CONSTRAINT caso_mensajes_caso_id_foreign FOREIGN KEY (caso_id) REFERENCES casos (id) ON DELETE CASCADE,
  CONSTRAINT caso_mensajes_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- P-58: cancelación de la orden y monto reembolsado del anticipo.
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'ordenes' AND column_name = 'cancelada_at');
SET @sql := IF(@falta, 'ALTER TABLE ordenes ADD COLUMN cancelada_at TIMESTAMP NULL DEFAULT NULL COMMENT ''P-58: orden cancelada (no avanza más)'' AFTER hito_actual',
  'SELECT ''ordenes ya tiene cancelada_at''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;
SET @falta := (SELECT COUNT(*) = 0 FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'anticipos' AND column_name = 'monto_reembolsado');
SET @sql := IF(@falta, 'ALTER TABLE anticipos ADD COLUMN monto_reembolsado DECIMAL(14,2) NULL DEFAULT NULL COMMENT ''P-58: puede ser menor al anticipo'' AFTER monto',
  'SELECT ''anticipos ya tiene monto_reembolsado''');
PREPARE paso FROM @sql; EXECUTE paso; DEALLOCATE PREPARE paso;

-- P-47: niveles de los permisos existentes, solo la primera vez (después los cambia JCB en Equipo y permisos).
-- Administrador y Gerencia: Aprobar. Quien hoy usa ADVANCE CONTROL: Aprobar en ese módulo (ya reembolsa). El resto: Editar.
SET @primera := (SELECT COUNT(*) = 0 FROM secuencias WHERE clave = 'F2-1-niveles');
UPDATE rol_modulo SET nivel = 'editar' WHERE @primera;
UPDATE rol_modulo SET nivel = 'aprobar' WHERE @primera AND rol_id IN (SELECT id FROM roles WHERE clave IN ('administrador','gerencia'));
UPDATE rol_modulo SET nivel = 'aprobar' WHERE @primera AND rol_id IN (SELECT id FROM roles WHERE tipo = 'interno')
  AND modulo_id = (SELECT id FROM modulos WHERE clave = 'advance');
INSERT IGNORE INTO secuencias (clave, ultimo, created_at, updated_at) VALUES ('F2-1-niveles', 1, NOW(), NOW());

-- P-57: módulos y permisos.
INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
 ('casos','Reclamos y casos','/casos','MessageSquareWarning',1,NOW(),NOW()),
 ('mis_casos','Reclamos y devoluciones','/mis-casos','MessageSquareWarning',1,NOW(),NOW())
AS nuevo ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, ruta = nuevo.ruta, icono = nuevo.icono, updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, nivel, seccion, orden_seccion, orden, created_at, updated_at)
SELECT r.id, m.id, p.nivel, p.seccion, p.orden_seccion, p.orden, NOW(), NOW()
FROM (SELECT 'administrador' rol, 'casos' modulo, 'aprobar' nivel, 'Operación' seccion, 1 orden_seccion, 23 orden
      UNION ALL SELECT 'gerencia','casos','aprobar','Operación',1,23
      UNION ALL SELECT 'comercial','casos','editar','Operación',1,23
      UNION ALL SELECT 'finanzas','casos','editar','Operación',1,23
      UNION ALL SELECT 'compras','casos','ver','Operación',1,23
      UNION ALL SELECT 'almacen','casos','ver','Operación',1,23
      UNION ALL SELECT 'exportaciones','casos','ver','Operación',1,23
      UNION ALL SELECT 'comprador','mis_casos','editar','Mis compras',2,16
      UNION ALL SELECT 'fabricante','mis_casos','editar','Mi taller',1,51) p
JOIN roles r ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
WHERE NOT EXISTS (SELECT 1 FROM rol_modulo x WHERE x.rol_id = r.id AND x.modulo_id = m.id);

-- P-60: plazos de respuesta por tipo de caso (si ya existen se conserva el valor fijado por JCB).
INSERT INTO configuracion (clave, valor, tipo, grupo, pantalla, etiqueta, descripcion, minimo, maximo, orden, created_at, updated_at) VALUES
 ('caso_plazo_reclamo','5','entero','Plazos de reclamos, devoluciones y cancelaciones','configuracion','Reclamo (días hábiles)','Plazo para responder un reclamo.',1,60,90,NOW(),NOW()),
 ('caso_plazo_devolucion','7','entero','Plazos de reclamos, devoluciones y cancelaciones','configuracion','Devolución (días hábiles)','Plazo para responder una devolución.',1,60,91,NOW(),NOW()),
 ('caso_plazo_cancelacion','3','entero','Plazos de reclamos, devoluciones y cancelaciones','configuracion','Cancelación (días hábiles)','Plazo para responder una solicitud de cancelación.',1,60,92,NOW(),NOW())
AS nuevo
ON DUPLICATE KEY UPDATE tipo = nuevo.tipo, grupo = nuevo.grupo, pantalla = nuevo.pantalla, etiqueta = nuevo.etiqueta,
                        descripcion = nuevo.descripcion, minimo = nuevo.minimo, maximo = nuevo.maximo, orden = nuevo.orden, updated_at = NOW();
UPDATE configuracion SET etiqueta = 'Plazo para reportar reclamos tras la entrega (horas)',
  descripcion = 'Horas desde la entrega en las que el comprador puede abrir un reclamo de la orden.' WHERE clave = 'incidencia_horas';

-- P-60: feriados nacionales de Perú 2026 y 2027 (JCB los revisa en Configuración).
INSERT IGNORE INTO feriados (fecha, descripcion, created_at, updated_at) VALUES
 ('2026-01-01','Año Nuevo',NOW(),NOW()), ('2026-04-02','Jueves Santo',NOW(),NOW()), ('2026-04-03','Viernes Santo',NOW(),NOW()),
 ('2026-05-01','Día del Trabajo',NOW(),NOW()), ('2026-06-07','Batalla de Arica y Día de la Bandera',NOW(),NOW()),
 ('2026-06-29','San Pedro y San Pablo',NOW(),NOW()), ('2026-07-23','Día de la Fuerza Aérea del Perú',NOW(),NOW()),
 ('2026-07-28','Fiestas Patrias',NOW(),NOW()), ('2026-07-29','Fiestas Patrias',NOW(),NOW()), ('2026-08-06','Batalla de Junín',NOW(),NOW()),
 ('2026-08-30','Santa Rosa de Lima',NOW(),NOW()), ('2026-10-08','Combate de Angamos',NOW(),NOW()), ('2026-11-01','Día de Todos los Santos',NOW(),NOW()),
 ('2026-12-08','Inmaculada Concepción',NOW(),NOW()), ('2026-12-09','Batalla de Ayacucho',NOW(),NOW()), ('2026-12-25','Navidad',NOW(),NOW()),
 ('2027-01-01','Año Nuevo',NOW(),NOW()), ('2027-03-25','Jueves Santo',NOW(),NOW()), ('2027-03-26','Viernes Santo',NOW(),NOW()),
 ('2027-05-01','Día del Trabajo',NOW(),NOW()), ('2027-06-07','Batalla de Arica y Día de la Bandera',NOW(),NOW()),
 ('2027-06-29','San Pedro y San Pablo',NOW(),NOW()), ('2027-07-23','Día de la Fuerza Aérea del Perú',NOW(),NOW()),
 ('2027-07-28','Fiestas Patrias',NOW(),NOW()), ('2027-07-29','Fiestas Patrias',NOW(),NOW()), ('2027-08-06','Batalla de Junín',NOW(),NOW()),
 ('2027-08-30','Santa Rosa de Lima',NOW(),NOW()), ('2027-10-08','Combate de Angamos',NOW(),NOW()), ('2027-11-01','Día de Todos los Santos',NOW(),NOW()),
 ('2027-12-08','Inmaculada Concepción',NOW(),NOW()), ('2027-12-09','Batalla de Ayacucho',NOW(),NOW()), ('2027-12-25','Navidad',NOW(),NOW());

-- Preferencias de notificación: el evento "incidencia" pasa a "caso".
CREATE TEMPORARY TABLE IF NOT EXISTS tmp_con_caso AS SELECT user_id FROM preferencias_notificacion WHERE evento = 'caso';
UPDATE preferencias_notificacion SET evento = 'caso' WHERE evento = 'incidencia' AND user_id NOT IN (SELECT user_id FROM tmp_con_caso);
DELETE FROM preferencias_notificacion WHERE evento = 'incidencia';
DROP TEMPORARY TABLE IF EXISTS tmp_con_caso;

-- P-57: cada incidencia de Fase 1 pasa a un caso de tipo Reclamo (código RC correlativo); la respuesta del fabricante pasa a un mensaje.
INSERT IGNORE INTO secuencias (clave, ultimo, created_at, updated_at) VALUES ('RC', 0, NOW(), NOW());
SET @ultimo := (SELECT ultimo FROM secuencias WHERE clave = 'RC');
INSERT INTO casos (codigo, tipo, orden_id, comprador_id, fabricante_id, abierto_por, user_id, motivo, area_rol_id, plazo_at, estado,
                   resolucion, resuelto_por, resuelto_at, incidencia_id, created_at, updated_at)
SELECT CONCAT('RC-', LPAD(@ultimo + ROW_NUMBER() OVER (ORDER BY i.id), 4, '0')), 'Reclamo', o.id, o.comprador_id, o.fabricante_id,
       IF(i.reportada_por = 'Comprador', 'comprador', 'jcb'), i.user_id, i.descripcion, (SELECT id FROM roles WHERE clave = 'comercial'),
       DATE(i.created_at), IF(i.estado = 'Resuelta', 'Resuelto', IF(i.respuesta_fabricante IS NULL, 'Abierto', 'En análisis')),
       i.resolucion, i.resuelta_por, i.resuelta_at, i.id, i.created_at, NOW()
FROM incidencias i JOIN ordenes o ON o.id = i.orden_id
WHERE NOT EXISTS (SELECT 1 FROM casos c WHERE c.incidencia_id = i.id)
ORDER BY i.id;
UPDATE secuencias SET ultimo = GREATEST(ultimo, COALESCE((SELECT MAX(CAST(SUBSTRING(codigo, 4) AS UNSIGNED)) FROM casos), 0)), updated_at = NOW() WHERE clave = 'RC';
INSERT INTO caso_mensajes (caso_id, user_id, parte, texto, created_at, updated_at)
SELECT c.id, NULL, 'fabricante', i.respuesta_fabricante, i.updated_at, i.updated_at
FROM incidencias i JOIN casos c ON c.incidencia_id = i.id
WHERE i.respuesta_fabricante IS NOT NULL AND NOT EXISTS (SELECT 1 FROM caso_mensajes m WHERE m.caso_id = c.id);
-- La tabla incidencias se conserva como respaldo; la aplicación ya no la usa.

SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- Después de aplicar este SQL, limpiar la caché de permisos de la aplicación (php artisan cache:clear),
-- porque los módulos y niveles de cada rol se guardan en caché por 5 minutos.

-- 18.2 Verificación (esperado: nivel, 3 tablas, 2 columnas, 2 módulos, 9 permisos de casos, 3 plazos, 32 feriados o más,
--      tantos casos de incidencias como incidencias y 0 preferencias "incidencia")
SELECT (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'rol_modulo' AND column_name = 'nivel') AS nivel,
       (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN ('feriados','casos','caso_mensajes')) AS tablas,
       (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE()
          AND ((table_name = 'ordenes' AND column_name = 'cancelada_at') OR (table_name = 'anticipos' AND column_name = 'monto_reembolsado'))) AS columnas,
       (SELECT COUNT(*) FROM modulos WHERE clave IN ('casos','mis_casos')) AS modulos,
       (SELECT COUNT(*) FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('casos','mis_casos'))) AS permisos_casos,
       (SELECT COUNT(*) FROM configuracion WHERE clave LIKE 'caso_plazo_%') AS plazos,
       (SELECT COUNT(*) FROM feriados) AS feriados,
       (SELECT COUNT(*) FROM incidencias) AS incidencias,
       (SELECT COUNT(*) FROM casos WHERE incidencia_id IS NOT NULL) AS casos_de_incidencias,
       (SELECT COUNT(*) FROM preferencias_notificacion WHERE evento = 'incidencia') AS preferencias_incidencia;

-- 18.3 Reversión (los casos creados después se pierden: respaldar antes)
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- UPDATE preferencias_notificacion SET evento = 'incidencia' WHERE evento = 'caso';
-- DELETE FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('casos','mis_casos'));
-- DELETE FROM modulos WHERE clave IN ('casos','mis_casos');
-- DELETE FROM configuracion WHERE clave LIKE 'caso_plazo_%';
-- DELETE FROM secuencias WHERE clave IN ('F2-1-niveles','RC');
-- DROP TABLE caso_mensajes; DROP TABLE casos; DROP TABLE feriados;
-- ALTER TABLE anticipos DROP COLUMN monto_reembolsado;
-- ALTER TABLE ordenes DROP COLUMN cancelada_at;
-- ALTER TABLE rol_modulo DROP COLUMN nivel;
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- =====================================================================================
-- 19. Etiqueta de la vigencia de invitaciones a fabricantes (08/12/2026)
--     Migración: 2026_12_16_100000_etiqueta_invitacion_fabricante. Solo cambia el texto que se ve en Configuración.
-- =====================================================================================

-- 19.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
UPDATE configuracion SET etiqueta = 'Vigencia de la invitación a un fabricante (días)' WHERE clave = 'invitacion_dias';
SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- 19.2 Verificación (esperado: la etiqueta nueva)
SELECT etiqueta FROM configuracion WHERE clave = 'invitacion_dias';

-- 19.3 Reversión
-- UPDATE configuracion SET etiqueta = 'Vigencia de una invitación al equipo (días)' WHERE clave = 'invitacion_dias';

-- =====================================================================================
-- 20. F2-2 Pagos al fabricante y trading (P-47, P-51, P-52; flujos 3.2 y 3.3) (08/12/2026)
--     Migraciones: 2026_12_17_100000_crear_pagos_fabricante_trading y 2026_12_17_100100_datos_iniciales_f2_2.
--     Saldo del fabricante = valor de la mercadería ± ajustes aprobados − pagos. Cada pago nace como solicitud
--     que aprueba alguien con nivel «Aprobar» en Pagos que no la pidió. Finanzas recibe «Aprobar» en Pagos.
-- =====================================================================================

-- 20.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;

CREATE TABLE IF NOT EXISTS `solicitudes_pago_fabricante` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'SP-0001',
  `orden_id` bigint unsigned NOT NULL,
  `concepto` enum('Adelanto al taller','Saldo') COLLATE utf8mb4_unicode_ci NOT NULL,
  `monto` decimal(14,2) NOT NULL,
  `nota` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('Solicitado','Aprobado','Rechazado','Pagado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Solicitado',
  `solicitado_por` bigint unsigned DEFAULT NULL,
  `decidido_por` bigint unsigned DEFAULT NULL,
  `decidido_at` timestamp NULL DEFAULT NULL,
  `motivo_rechazo` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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
  KEY `solicitudes_pago_fabricante_estado_index` (`estado`),
  CONSTRAINT `solicitudes_pago_fabricante_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `solicitudes_pago_fabricante_decidido_por_foreign` FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `solicitudes_pago_fabricante_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `solicitudes_pago_fabricante_pago_fabricante_id_foreign` FOREIGN KEY (`pago_fabricante_id`) REFERENCES `pagos_fabricante` (`id`) ON DELETE SET NULL,
  CONSTRAINT `solicitudes_pago_fabricante_solicitado_por_foreign` FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `solicitudes_pago_fabricante_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ajustes_fabricante` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'AJ-0001',
  `orden_id` bigint unsigned NOT NULL,
  `monto` decimal(14,2) NOT NULL COMMENT 'Positivo suma al saldo del fabricante; negativo lo descuenta',
  `motivo` enum('Diferencia de cantidad','Calidad','Devolución','Penalidad','Otro') COLLATE utf8mb4_unicode_ci NOT NULL,
  `detalle` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `origen` enum('Manual','Reclamo','Inspección') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Manual',
  `caso_id` bigint unsigned DEFAULT NULL,
  `estado` enum('Solicitado','Aprobado','Rechazado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Solicitado',
  `solicitado_por` bigint unsigned DEFAULT NULL,
  `decidido_por` bigint unsigned DEFAULT NULL,
  `decidido_at` timestamp NULL DEFAULT NULL,
  `motivo_rechazo` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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
  KEY `ajustes_fabricante_estado_index` (`estado`),
  CONSTRAINT `ajustes_fabricante_caso_id_foreign` FOREIGN KEY (`caso_id`) REFERENCES `casos` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ajustes_fabricante_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ajustes_fabricante_decidido_por_foreign` FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ajustes_fabricante_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ajustes_fabricante_solicitado_por_foreign` FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ajustes_fabricante_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ordenes_compra_nacionales` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ON-0001: orden de compra de JCB al fabricante (modalidad B)',
  `orden_id` bigint unsigned NOT NULL,
  `monto` decimal(14,2) NOT NULL COMMENT 'Costo: valor de la mercadería al emitirla',
  `emitida_por` bigint unsigned DEFAULT NULL,
  `emitida_at` timestamp NOT NULL,
  `factura_fabricante_numero` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Factura del fabricante a JCB',
  `factura_fabricante_ruta` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `factura_fabricante_mime` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `factura_fabricante_nombre` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `propiedad_por` bigint unsigned DEFAULT NULL,
  `propiedad_at` timestamp NULL DEFAULT NULL COMMENT 'La mercadería pasa a ser de JCB',
  `inventario_por` bigint unsigned DEFAULT NULL,
  `inventario_at` timestamp NULL DEFAULT NULL,
  `factura_exportacion_numero` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'P-52: emitida en el facturador de JCB',
  `factura_exportacion_ruta` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `factura_exportacion_mime` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `factura_exportacion_nombre` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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
  KEY `ordenes_compra_nacionales_updated_by_foreign` (`updated_by`),
  CONSTRAINT `ordenes_compra_nacionales_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ordenes_compra_nacionales_emitida_por_foreign` FOREIGN KEY (`emitida_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ordenes_compra_nacionales_factura_exportacion_por_foreign` FOREIGN KEY (`factura_exportacion_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ordenes_compra_nacionales_inventario_por_foreign` FOREIGN KEY (`inventario_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ordenes_compra_nacionales_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ordenes_compra_nacionales_propiedad_por_foreign` FOREIGN KEY (`propiedad_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ordenes_compra_nacionales_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Módulos «Compras y trading» (JCB) y «Mis pagos y saldos» (fabricante).
INSERT INTO modulos (clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES
  ('trading', 'Compras y trading', '/trading', 'ArrowRightLeft', 1, NOW(), NOW()),
  ('mis_pagos', 'Mis pagos y saldos', '/mis-pagos', 'Wallet', 1, NOW(), NOW())
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), ruta = VALUES(ruta), icono = VALUES(icono), updated_at = NOW();

INSERT INTO rol_modulo (rol_id, modulo_id, seccion, orden_seccion, orden, nivel, created_at, updated_at)
SELECT r.id, m.id, p.seccion, p.orden_seccion, p.orden, p.nivel, NOW(), NOW()
FROM (SELECT 'administrador' rol, 'trading' modulo, 'Operación' seccion, 1 orden_seccion, 27 orden, 'aprobar' nivel
      UNION ALL SELECT 'gerencia', 'trading', 'Operación', 1, 27, 'aprobar'
      UNION ALL SELECT 'compras', 'trading', 'Operación', 1, 27, 'editar'
      UNION ALL SELECT 'finanzas', 'trading', 'Operación', 1, 27, 'editar'
      UNION ALL SELECT 'almacen', 'trading', 'Operación', 1, 27, 'ver'
      UNION ALL SELECT 'exportaciones', 'trading', 'Operación', 1, 27, 'editar'
      UNION ALL SELECT 'fabricante', 'mis_pagos', 'Mi taller', 1, 53, 'editar') p
JOIN roles r ON r.clave = p.rol
JOIN modulos m ON m.clave = p.modulo
WHERE NOT EXISTS (SELECT 1 FROM rol_modulo x WHERE x.rol_id = r.id AND x.modulo_id = m.id);

-- Finanzas aprueba los pagos al fabricante (solo la primera vez; después se cambia en Equipo y permisos).
UPDATE rol_modulo rm
JOIN roles r ON r.id = rm.rol_id AND r.clave = 'finanzas'
JOIN modulos m ON m.id = rm.modulo_id AND m.clave = 'pagos_fabricante'
SET rm.nivel = 'aprobar', rm.updated_at = NOW()
WHERE NOT EXISTS (SELECT 1 FROM secuencias WHERE clave = 'F2-2-niveles');
INSERT IGNORE INTO secuencias (clave, ultimo, created_at, updated_at) VALUES ('F2-2-niveles', 1, NOW(), NOW());

SET SQL_SAFE_UPDATES = @safe_updates_previo;
-- Después de aplicarlo a mano: php artisan cache:clear (los permisos por rol están en caché).

-- 20.2 Verificación (esperado: 3 tablas, 2 módulos, 7 permisos nuevos y Finanzas con «aprobar» en Pagos)
SELECT COUNT(*) AS tablas FROM information_schema.tables
 WHERE table_schema = DATABASE() AND table_name IN ('solicitudes_pago_fabricante','ajustes_fabricante','ordenes_compra_nacionales');
SELECT COUNT(*) AS modulos FROM modulos WHERE clave IN ('trading','mis_pagos');
SELECT COUNT(*) AS permisos FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('trading','mis_pagos'));
SELECT rm.nivel AS nivel_finanzas_pagos FROM rol_modulo rm JOIN roles r ON r.id = rm.rol_id JOIN modulos m ON m.id = rm.modulo_id
 WHERE r.clave = 'finanzas' AND m.clave = 'pagos_fabricante';

-- 20.3 Reversión (las solicitudes, ajustes y órdenes nacionales creadas después se pierden: respaldar antes)
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- DELETE FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('trading','mis_pagos'));
-- DELETE FROM modulos WHERE clave IN ('trading','mis_pagos');
-- UPDATE rol_modulo rm JOIN roles r ON r.id = rm.rol_id AND r.clave = 'finanzas' JOIN modulos m ON m.id = rm.modulo_id AND m.clave = 'pagos_fabricante' SET rm.nivel = 'editar';
-- DELETE FROM secuencias WHERE clave IN ('F2-2-niveles','SP','AJ','ON');
-- DROP TABLE ordenes_compra_nacionales; DROP TABLE ajustes_fabricante; DROP TABLE solicitudes_pago_fabricante;
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- =====================================================================================
-- 21. APP-7 Notificaciones push (P-69) (11/12/2026)
--     Migración: 2026_12_18_100000_crear_dispositivos.
--     Teléfonos con la app que reciben los avisos de la campana como notificación push (Firebase Cloud Messaging).
--     Cada dispositivo queda ligado a la sesión de la app (personal_access_tokens): al cerrar sesión, cerrar
--     todas las sesiones o eliminar la cuenta, se borra solo y deja de recibir avisos.
--     APP-6 (eliminar cuenta) no tuvo cambios en la base de datos: usa el borrado lógico que ya existía.
-- =====================================================================================

-- 21.1 Cambio
CREATE TABLE IF NOT EXISTS `dispositivos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `token_acceso_id` bigint unsigned NOT NULL COMMENT 'Sesión de la app: al cerrarla deja de recibir avisos',
  `token_push` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Token de Firebase del teléfono',
  `plataforma` enum('android','ios') COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dispositivos_token_push_unique` (`token_push`),
  KEY `dispositivos_token_acceso_id_foreign` (`token_acceso_id`),
  KEY `dispositivos_user_id_index` (`user_id`),
  CONSTRAINT `dispositivos_token_acceso_id_foreign` FOREIGN KEY (`token_acceso_id`) REFERENCES `personal_access_tokens` (`id`) ON DELETE CASCADE,
  CONSTRAINT `dispositivos_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21.2 Verificación (esperado: 1)
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'dispositivos';

-- 21.3 Reversión (los teléfonos registrados se pierden; vuelven a registrarse al ingresar en la app)
-- DROP TABLE dispositivos;

-- =====================================================================================
-- 22. F2-3 Almacén: inspección, Kardex, ajustes y reversos (P-53, P-54, P-47; flujo 3.4) (11/12/2026)
--     Migraciones: 2026_12_19_100000_crear_almacen_f2_3 y 2026_12_19_100100_datos_iniciales_f2_3.
--     - puntos_control: lista configurable de la inspección (Configuración). No se borran: se desactivan.
--     - inspecciones / inspeccion_puntos: una inspección por recepción, con unidades recibidas y resultado por punto.
--       Con diferencia o un punto no conforme queda «Con observaciones», abre un reclamo de JCB y, si faltan unidades,
--       propone un ajuste al fabricante (ajustes_fabricante, origen «Inspección»).
--     - recepciones.lote: cada recepción es un lote del Kardex (LT-0001).
--     - almacen_movimientos: variante (color, talla), lote, signo (+1/−1), estado (Aplicado, Por aprobar, Rechazado),
--       motivo y reverso. Saldo = suma de signo × cantidad de los aplicados. Nada se borra.
--     - Menú: «Recepción e inspección» y «Almacén e inventario».
-- =====================================================================================

-- 22.1 Cambio
SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;

CREATE TABLE IF NOT EXISTS `puntos_control` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Qué se revisa',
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
  `estado` enum('Conforme','Con observaciones') COLLATE utf8mb4_unicode_ci NOT NULL,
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
  `nombre` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Nombre del punto al momento de inspeccionar',
  `conforme` tinyint(1) NOT NULL,
  `nota` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `inspeccion_puntos_inspeccion_id_foreign` (`inspeccion_id`),
  KEY `inspeccion_puntos_punto_control_id_foreign` (`punto_control_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `recepciones`
  ADD COLUMN `lote` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'P-54: lote del Kardex (LT-0001)' AFTER `orden_id`,
  ADD UNIQUE KEY `recepciones_lote_unique` (`lote`);

ALTER TABLE `almacen_movimientos`
  MODIFY `tipo` enum('Ingreso','Salida a despacho','Ajuste','Reverso') COLLATE utf8mb4_unicode_ci NOT NULL,
  ADD COLUMN `color` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'P-54: variante' AFTER `tipo`,
  ADD COLUMN `talla` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `color`,
  ADD COLUMN `recepcion_id` bigint unsigned DEFAULT NULL COMMENT 'P-54: lote' AFTER `talla`,
  ADD COLUMN `signo` tinyint NOT NULL DEFAULT '1' COMMENT '+1 entra, −1 sale' AFTER `cantidad`,
  ADD COLUMN `estado` enum('Aplicado','Por aprobar','Rechazado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aplicado' COMMENT 'Ajustes y reversos esperan la aprobación; solo los aplicados cuentan en el saldo' AFTER `signo`,
  ADD COLUMN `motivo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Ajustes y reversos' AFTER `detalle`,
  ADD COLUMN `revierte_id` bigint unsigned DEFAULT NULL COMMENT 'Movimiento que este reverso anula' AFTER `motivo`,
  ADD COLUMN `decidido_por` bigint unsigned DEFAULT NULL AFTER `registrado_por`,
  ADD COLUMN `decidido_at` timestamp NULL DEFAULT NULL AFTER `decidido_por`,
  ADD COLUMN `motivo_rechazo` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `decidido_at`,
  ADD INDEX `almacen_movimientos_orden_id_color_talla_index` (`orden_id`, `color`, `talla`),
  ADD CONSTRAINT `almacen_movimientos_recepcion_id_foreign` FOREIGN KEY (`recepcion_id`) REFERENCES `recepciones` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `almacen_movimientos_revierte_id_foreign` FOREIGN KEY (`revierte_id`) REFERENCES `almacen_movimientos` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `almacen_movimientos_decidido_por_foreign` FOREIGN KEY (`decidido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL;

ALTER TABLE `inspecciones`
  ADD CONSTRAINT `inspecciones_ajuste_fabricante_id_foreign` FOREIGN KEY (`ajuste_fabricante_id`) REFERENCES `ajustes_fabricante` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `inspecciones_caso_id_foreign` FOREIGN KEY (`caso_id`) REFERENCES `casos` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `inspecciones_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`),
  ADD CONSTRAINT `inspecciones_recepcion_id_foreign` FOREIGN KEY (`recepcion_id`) REFERENCES `recepciones` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `inspecciones_responsable_id_foreign` FOREIGN KEY (`responsable_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;
ALTER TABLE `inspeccion_puntos`
  ADD CONSTRAINT `inspeccion_puntos_inspeccion_id_foreign` FOREIGN KEY (`inspeccion_id`) REFERENCES `inspecciones` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `inspeccion_puntos_punto_control_id_foreign` FOREIGN KEY (`punto_control_id`) REFERENCES `puntos_control` (`id`) ON DELETE SET NULL;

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

-- Movimientos anteriores: las salidas restan () y cada movimiento va al lote de la recepción de su orden.
UPDATE `almacen_movimientos` SET `signo` = -1 WHERE `tipo` = 'Salida a despacho' AND `signo` = 1;
UPDATE `almacen_movimientos` m JOIN `recepciones` r ON r.`orden_id` = m.`orden_id` SET m.`recepcion_id` = r.`id` WHERE m.`recepcion_id` IS NULL;

-- Nombres de menú del prototipo ().
UPDATE `modulos` SET `nombre` = 'Recepción e inspección', `updated_at` = NOW() WHERE `clave` = 'recepcion';
UPDATE `modulos` SET `nombre` = 'Almacén e inventario', `updated_at` = NOW() WHERE `clave` = 'almacen';

SET SQL_SAFE_UPDATES = @safe_updates_previo;
-- Después de aplicarlo a mano: php artisan cache:clear (el menú de cada rol está en caché).

-- 22.2 Verificación (esperado: 3 tablas, 4 puntos de control activos, ninguna recepción sin lote, ninguna salida con signo +1)
SELECT COUNT(*) AS tablas FROM information_schema.tables
 WHERE table_schema = DATABASE() AND table_name IN ('puntos_control','inspecciones','inspeccion_puntos');
SELECT COUNT(*) AS puntos_activos FROM puntos_control WHERE activo = 1;
SELECT COUNT(*) AS recepciones_sin_lote FROM recepciones WHERE lote IS NULL;
SELECT COUNT(*) AS salidas_mal_signo FROM almacen_movimientos WHERE tipo = 'Salida a despacho' AND signo = 1;

-- 22.3 Reversión (las inspecciones, ajustes y reversos registrados después se pierden: respaldar antes)
-- SET @safe_updates_previo = @@SQL_SAFE_UPDATES; SET SQL_SAFE_UPDATES = 0;
-- UPDATE modulos SET nombre = 'Recepción y logística' WHERE clave = 'recepcion';
-- UPDATE modulos SET nombre = 'Almacén' WHERE clave = 'almacen';
-- DELETE FROM almacen_movimientos WHERE tipo IN ('Ajuste','Reverso');
-- ALTER TABLE almacen_movimientos DROP FOREIGN KEY almacen_movimientos_recepcion_id_foreign, DROP FOREIGN KEY almacen_movimientos_revierte_id_foreign,
--   DROP FOREIGN KEY almacen_movimientos_decidido_por_foreign, DROP INDEX almacen_movimientos_orden_id_color_talla_index,
--   DROP COLUMN color, DROP COLUMN talla, DROP COLUMN recepcion_id, DROP COLUMN signo, DROP COLUMN estado, DROP COLUMN motivo,
--   DROP COLUMN revierte_id, DROP COLUMN decidido_por, DROP COLUMN decidido_at, DROP COLUMN motivo_rechazo,
--   MODIFY tipo enum('Ingreso','Salida a despacho') NOT NULL;
-- DROP TABLE inspeccion_puntos; DROP TABLE inspecciones; ALTER TABLE recepciones DROP COLUMN lote; DROP TABLE puntos_control;
-- DELETE FROM secuencias WHERE clave = 'LT';
-- SET SQL_SAFE_UPDATES = @safe_updates_previo;

-- =====================================================================================
-- 23. F2-4 Exportación: consolidados, documentos y tramos (P-55, P-56; flujo 3.5) (11/12/2026)
--     Migraciones: 2026_12_20_100000_crear_exportacion_f2_4 y 2026_12_20_100100_datos_iniciales_f2_4.
--     - tramos_exportacion: tramos de cada vía, configurables en Configuración. «Entregado al comprador» es fijo
--       y no se guarda; cada consolidado copia sus tramos al crearse (consolidados.tramos).
--     - consolidados / consolidado_orden: expedición con órdenes recibidas en JCB del mismo destino y vía.
--       La salida completa la ficha de envío de cada orden y despacha su saldo del almacén; «Entregado al comprador»
--       registra la entrega (hito 6) de cada orden.
--     - consolidado_tramos: historial del tracking. documentos_exportacion: archivos privados (el packing list se genera).
--     - Módulos: «Consolidación y exportación» (JCB) y «Seguimiento de exportación» (comprador).
--     También en esta entrega (sin cambios de esquema): la Papelera muestra compradores y fabricantes eliminados.
-- =====================================================================================

-- 23.1 Cambio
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

ALTER TABLE `consolidados` ADD CONSTRAINT `consolidados_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;
ALTER TABLE `consolidados` ADD CONSTRAINT `consolidados_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;
ALTER TABLE `consolidado_orden` ADD CONSTRAINT `consolidado_orden_consolidado_id_foreign` FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE;
ALTER TABLE `consolidado_orden` ADD CONSTRAINT `consolidado_orden_orden_id_foreign` FOREIGN KEY (`orden_id`) REFERENCES `ordenes` (`id`);
ALTER TABLE `consolidado_tramos` ADD CONSTRAINT `consolidado_tramos_consolidado_id_foreign` FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE;
ALTER TABLE `consolidado_tramos` ADD CONSTRAINT `consolidado_tramos_registrado_por_foreign` FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL;
ALTER TABLE `documentos_exportacion` ADD CONSTRAINT `documentos_exportacion_consolidado_id_foreign` FOREIGN KEY (`consolidado_id`) REFERENCES `consolidados` (`id`) ON DELETE CASCADE;
ALTER TABLE `documentos_exportacion` ADD CONSTRAINT `documentos_exportacion_subido_por_foreign` FOREIGN KEY (`subido_por`) REFERENCES `users` (`id`) ON DELETE SET NULL;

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
-- Después de aplicarlo a mano: php artisan cache:clear (el menú de cada rol está en caché).

-- 23.2 Verificación (esperado: 5 tablas, 12 tramos, 2 módulos, 5 permisos)
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema = DATABASE()
  AND table_name IN ('tramos_exportacion','consolidados','consolidado_orden','consolidado_tramos','documentos_exportacion');
SELECT COUNT(*) AS tramos FROM tramos_exportacion;
SELECT COUNT(*) AS modulos FROM modulos WHERE clave IN ('exportacion','seguimiento');
SELECT COUNT(*) AS permisos FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('exportacion','seguimiento'));

-- 23.3 Reversión (los consolidados, su tracking y sus documentos se pierden: respaldar antes; las fichas de envío
--      y las salidas de almacén que hizo cada consolidado se conservan)
-- DELETE FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('exportacion','seguimiento'));
-- DELETE FROM modulos WHERE clave IN ('exportacion','seguimiento');
-- DROP TABLE documentos_exportacion; DROP TABLE consolidado_tramos; DROP TABLE consolidado_orden; DROP TABLE consolidados; DROP TABLE tramos_exportacion;
-- DELETE FROM secuencias WHERE clave = 'C';

-- =====================================================================================
-- 24. F2-5 Membresías y publicidad: cobros, cupones, tipo de cambio y espacios (P-43 a P-46, P-48; flujo 3.1) (11/12/2026)
--     Migraciones: 2026_12_21_100000_crear_membresias_publicidad_f2_5 y 2026_12_21_100100_datos_iniciales_f2_5.
--     - cobros: pago por transferencia con voucher, de membresía o de publicidad (CB-0001). Montos en US$ sin
--       impuesto; si se paga en soles guarda el tipo de cambio y el monto en soles. Reemplaza a solicitudes_plan:
--       las solicitudes de la Fase 1 se copian (solicitud_plan_id) y la tabla queda como respaldo.
--     - cupones: descuento de membresía con vigencia, usos máximos (empresas distintas), a quién aplica y «todos los cobros».
--     - tipos_cambio: soles por 1 US$ que registra Finanzas; el pago en soles usa el último.
--     - compradores.plan_hasta y fabricantes.plan_hasta: vencimiento del plan pagado (nulo = no vence). La tarea diaria
--       membresias:vencer devuelve al plan inicial y avisa 7 días y 1 día antes.
--     - espacios_publicidad (banner, categoría, búsqueda) y contrataciones_publicidad (PB-0001): el fabricante contrata
--       7, 15 o 30 días; JCB aprueba y vence sola.
--     - Módulos: «Publicidad» (JCB) y «Mi publicidad» (fabricante). Finanzas pasa a «Aprobar» en Membresías (una vez).
--     La tarjeta y la renovación automática (tabla suscripciones) se agregan cuando JCB contrate la pasarela.
-- =====================================================================================

-- 24.1 Cambio
CREATE TABLE IF NOT EXISTS `tipos_cambio` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `fecha` date NOT NULL,
  `valor` decimal(8,4) NOT NULL COMMENT 'Soles por 1 US$',
  `registrado_por` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tipos_cambio_fecha_unique` (`fecha`),
  KEY `tipos_cambio_registrado_por_foreign` (`registrado_por`),
  CONSTRAINT `tipos_cambio_registrado_por_foreign` FOREIGN KEY (`registrado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `cupones_updated_by_foreign` (`updated_by`),
  CONSTRAINT `cupones_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `cupones_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `cobros_estado_index` (`estado`),
  CONSTRAINT `cobros_cupon_id_foreign` FOREIGN KEY (`cupon_id`) REFERENCES `cupones` (`id`),
  CONSTRAINT `cobros_plan_actual_id_foreign` FOREIGN KEY (`plan_actual_id`) REFERENCES `planes` (`id`),
  CONSTRAINT `cobros_plan_id_foreign` FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`),
  CONSTRAINT `cobros_resuelto_por_foreign` FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `cobros_solicitado_por_foreign` FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `cobros_solicitud_plan_id_foreign` FOREIGN KEY (`solicitud_plan_id`) REFERENCES `solicitudes_plan` (`id`)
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
  KEY `espacios_publicidad_updated_by_foreign` (`updated_by`),
  CONSTRAINT `espacios_publicidad_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `contrataciones_publicidad_estado_index` (`estado`),
  CONSTRAINT `contrataciones_publicidad_categoria_id_foreign` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`),
  CONSTRAINT `contrataciones_publicidad_cobro_id_foreign` FOREIGN KEY (`cobro_id`) REFERENCES `cobros` (`id`),
  CONSTRAINT `contrataciones_publicidad_espacio_id_foreign` FOREIGN KEY (`espacio_id`) REFERENCES `espacios_publicidad` (`id`),
  CONSTRAINT `contrataciones_publicidad_fabricante_id_foreign` FOREIGN KEY (`fabricante_id`) REFERENCES `fabricantes` (`id`),
  CONSTRAINT `contrataciones_publicidad_resuelto_por_foreign` FOREIGN KEY (`resuelto_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `contrataciones_publicidad_solicitado_por_foreign` FOREIGN KEY (`solicitado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `compradores` ADD COLUMN `plan_hasta` date DEFAULT NULL COMMENT 'Vence el plan pagado; nulo = no vence' AFTER `plan_base_id`;
ALTER TABLE `fabricantes` ADD COLUMN `plan_hasta` date DEFAULT NULL COMMENT 'Vence el plan pagado; nulo = no vence' AFTER `plan_base_id`;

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
-- Después de aplicarlo a mano: php artisan cache:clear (el menú de cada rol está en caché).

-- 24.2 Verificación (esperado: 5 tablas, 2 columnas, 3 espacios, 2 módulos, 5 permisos, tantos cobros copiados como solicitudes)
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema = DATABASE()
  AND table_name IN ('cobros','cupones','tipos_cambio','espacios_publicidad','contrataciones_publicidad');
SELECT COUNT(*) AS columnas FROM information_schema.columns WHERE table_schema = DATABASE()
  AND table_name IN ('compradores','fabricantes') AND column_name = 'plan_hasta';
SELECT COUNT(*) AS espacios FROM espacios_publicidad;
SELECT COUNT(*) AS modulos FROM modulos WHERE clave IN ('publicidad','mi_publicidad');
SELECT COUNT(*) AS permisos FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('publicidad','mi_publicidad'));
SELECT (SELECT COUNT(*) FROM solicitudes_plan) AS solicitudes, (SELECT COUNT(*) FROM cobros WHERE solicitud_plan_id IS NOT NULL) AS copiadas;

-- 24.3 Reversión (los cobros, cupones, tipos de cambio y contrataciones se pierden: respaldar antes; los planes
--      ya aplicados se conservan y dejan de vencer)
-- DELETE FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('publicidad','mi_publicidad'));
-- DELETE FROM modulos WHERE clave IN ('publicidad','mi_publicidad');
-- UPDATE rol_modulo rm JOIN roles r ON r.id = rm.rol_id JOIN modulos m ON m.id = rm.modulo_id SET rm.nivel = 'editar'
--   WHERE r.clave = 'finanzas' AND m.clave = 'membresias';
-- ALTER TABLE compradores DROP COLUMN plan_hasta; ALTER TABLE fabricantes DROP COLUMN plan_hasta;
-- DROP TABLE contrataciones_publicidad; DROP TABLE espacios_publicidad; DROP TABLE cobros; DROP TABLE cupones; DROP TABLE tipos_cambio;
-- DELETE FROM secuencias WHERE clave IN ('CB','PB','F2-5-niveles');

-- =====================================================================================
-- 25. F2-6 Atención y comunicación: asistente de ayuda y WhatsApp Business (P-49, P-50; D-15 a D-22) (12/12/2026)
--     Migraciones: 2026_12_22_100000_crear_atencion_whatsapp_f2_6 y 2026_12_22_100100_datos_iniciales_f2_6.
--     - conocimiento: base del asistente (pregunta, palabras clave, respuesta, a quién aplica). Viene con 14 respuestas.
--     - consultas_asistente: cada pregunta, la respuesta dada, si sirvió y el ticket si se derivó a un asesor.
--     - plantillas_whatsapp: una por evento de aviso (texto con {nombre} y {aviso}, nombre de la plantilla en Meta).
--     - mensajes_whatsapp: historial (Simulado en modo prueba, Enviado o Fallido).
--     - users.whatsapp y users.whatsapp_aceptado_at: número y aceptación (opt-in); consentimientos admite «whatsapp».
--     - preferencias_notificacion.whatsapp: canal por evento, apagado por defecto.
--     - Módulos: «Asistente de ayuda» y «WhatsApp Business» (JCB). Las empresas usan el asistente dentro de «Ayuda y soporte».
--     Los indicadores de la Fase 2 en Reportes y en el Centro de control no cambian la base.
-- =====================================================================================

-- 25.1 Cambio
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
  KEY `conocimiento_updated_by_foreign` (`updated_by`),
  CONSTRAINT `conocimiento_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `conocimiento_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `consultas_asistente_created_at_index` (`created_at`),
  CONSTRAINT `consultas_asistente_conocimiento_id_foreign` FOREIGN KEY (`conocimiento_id`) REFERENCES `conocimiento` (`id`) ON DELETE SET NULL,
  CONSTRAINT `consultas_asistente_ticket_id_foreign` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `consultas_asistente_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `plantillas_whatsapp_updated_by_foreign` (`updated_by`),
  CONSTRAINT `plantillas_whatsapp_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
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
  KEY `mensajes_whatsapp_estado_index` (`estado`),
  CONSTRAINT `mensajes_whatsapp_enviado_por_foreign` FOREIGN KEY (`enviado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `mensajes_whatsapp_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `users` ADD COLUMN `whatsapp` varchar(20) DEFAULT NULL COMMENT 'Número en formato internacional (+58...)' AFTER `email`,
  ADD COLUMN `whatsapp_aceptado_at` timestamp NULL DEFAULT NULL COMMENT 'Aceptó recibir WhatsApp; nulo = no recibe' AFTER `whatsapp`;
ALTER TABLE `preferencias_notificacion` ADD COLUMN `whatsapp` tinyint(1) NOT NULL DEFAULT '0' AFTER `correo`;
ALTER TABLE `consentimientos` MODIFY `documento` enum('terminos','privacidad','whatsapp') NOT NULL;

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
-- Después de aplicarlo a mano: php artisan cache:clear (el menú de cada rol está en caché).

-- 25.2 Verificación (esperado: 4 tablas, 3 columnas, 14 respuestas, 7 plantillas, 2 módulos, 6 permisos)
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema = DATABASE()
  AND table_name IN ('conocimiento','consultas_asistente','plantillas_whatsapp','mensajes_whatsapp');
SELECT COUNT(*) AS columnas FROM information_schema.columns WHERE table_schema = DATABASE()
  AND ((table_name = 'users' AND column_name IN ('whatsapp','whatsapp_aceptado_at')) OR (table_name = 'preferencias_notificacion' AND column_name = 'whatsapp'));
SELECT COUNT(*) AS respuestas FROM conocimiento;
SELECT COUNT(*) AS plantillas FROM plantillas_whatsapp;
SELECT COUNT(*) AS modulos FROM modulos WHERE clave IN ('asistente','whatsapp');
SELECT COUNT(*) AS permisos FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('asistente','whatsapp'));

-- 25.3 Reversión (la base del asistente, las consultas, las plantillas y el historial se pierden: respaldar antes)
-- DELETE FROM rol_modulo WHERE modulo_id IN (SELECT id FROM modulos WHERE clave IN ('asistente','whatsapp'));
-- DELETE FROM modulos WHERE clave IN ('asistente','whatsapp');
-- DELETE FROM consentimientos WHERE documento = 'whatsapp';
-- ALTER TABLE consentimientos MODIFY documento enum('terminos','privacidad') NOT NULL;
-- ALTER TABLE preferencias_notificacion DROP COLUMN whatsapp;
-- ALTER TABLE users DROP COLUMN whatsapp_aceptado_at, DROP COLUMN whatsapp;
-- DROP TABLE mensajes_whatsapp; DROP TABLE plantillas_whatsapp; DROP TABLE consultas_asistente; DROP TABLE conocimiento;

-- =====================================================================================
-- 26. E37 Palabras clave del asistente (13/12/2026)
--     Migración: 2026_12_23_100000_ajuste_asistente_e37.
--     - conocimiento: el tema «¿Cómo pago o renuevo mi plan?» suma la palabra «pago», para que «¿cómo pago mi plan?»
--       no empate con el anticipo. Solo si JCB no cambió esas palabras desde la pantalla Asistente.
--     No cambia la estructura de la base.
-- =====================================================================================

SELECT palabras_clave FROM conocimiento WHERE pregunta = '¿Cómo pago o renuevo mi plan?';

-- 26.1 Reversión
-- UPDATE conocimiento SET palabras_clave = 'membresia plan pagar renovar premium business pro vencimiento'
--   WHERE pregunta = '¿Cómo pago o renuevo mi plan?' AND palabras_clave = 'membresia plan pago pagar renovar premium business pro vencimiento';

-- =====================================================================================
-- 27. E44 Anular cotizaciones (D-25) (17/12/2026)
--     Migración: 2026_12_24_100000_anular_cotizaciones.
--     - cotizaciones.estado admite «Anulada»: JCB la anula, con nivel «Aprobar», solo si está Solicitada o Respondida y sin orden.
--     - cotizaciones.motivo_anulacion y cotizaciones.anulada_por: por qué y quién. La cotización no se borra ni se edita.
--     - Una cotización anulada no cuenta en el límite mensual del plan del comprador.
-- =====================================================================================

SELECT estado, COUNT(*) FROM cotizaciones GROUP BY estado;

-- 27.1 Reversión (las anuladas vuelven a «Rechazada»)
-- UPDATE cotizaciones SET estado = 'Rechazada' WHERE estado = 'Anulada';
-- ALTER TABLE cotizaciones DROP FOREIGN KEY cotizaciones_anulada_por_foreign;
-- ALTER TABLE cotizaciones DROP COLUMN anulada_por, DROP COLUMN motivo_anulacion;
-- ALTER TABLE cotizaciones MODIFY estado enum('Solicitada','Respondida','Aceptada','Rechazada','Vencida') NOT NULL DEFAULT 'Solicitada';

-- =====================================================================================
-- 28. V1 y V3: registro, reclamos y tickets (D-26 y D-27) (23/12/2026)
--     Migración: 2026_12_26_100000_registro_reclamos_y_tickets_v1_v3.
--     - compradores.contacto_cargo y fabricantes.contacto_cargo: cargo de la persona de contacto (opcional).
--     - fabricantes: banco, cuenta_titular, cuenta_numero, cuenta_cci, cuenta_moneda (PEN o USD) y cuenta_detracciones.
--       Dato sensible: solo lo ven el propio fabricante y JCB; el modelo lo oculta al serializarse.
--     - tipos_documento: la foto del local pasa a ser obligatoria al registrarse; se agregan carta de responsabilidad
--       (obligatoria), constancia de cuenta, constancia de detracciones, registro de marca y logo (opcionales).
--     - casos: asunto, prioridad (Baja, Media, Alta) y cantidad_afectada.
--     - tickets: area, prioridad y orden_id.
--     El historial de la orden (V4) sale de los datos existentes: no cambia la base.
-- =====================================================================================

SELECT clave, nombre, obligatorio_registro, orden FROM tipos_documento WHERE aplica_a = 'fabricante' ORDER BY orden;

-- 28.1 Reversión (se pierden las cuentas, las prioridades y los documentos de los tipos nuevos: respaldar antes)
-- php artisan migrate:rollback --step=1, o a mano:
-- ALTER TABLE tickets DROP FOREIGN KEY tickets_orden_id_foreign;
-- ALTER TABLE tickets DROP COLUMN orden_id, DROP COLUMN prioridad, DROP COLUMN area;
-- ALTER TABLE casos DROP COLUMN asunto, DROP COLUMN prioridad, DROP COLUMN cantidad_afectada;
-- ALTER TABLE fabricantes DROP COLUMN banco, DROP COLUMN cuenta_titular, DROP COLUMN cuenta_numero, DROP COLUMN cuenta_cci,
--   DROP COLUMN cuenta_detracciones, DROP COLUMN cuenta_moneda, DROP COLUMN contacto_cargo;
-- ALTER TABLE compradores DROP COLUMN contacto_cargo;

-- =====================================================================================
-- 29. V5: ver como otro usuario (D-29) (23/12/2026)
--     Migración: 2026_12_27_100000_ver_como_otro_usuario_v5.
--     - personal_access_tokens.visto_por: administrador que mira la plataforma como el dueño del token. NULL en una
--       sesión normal. Con valor, la API solo permite consultar y el token vence en 60 minutos.
--     - Si se borra el usuario administrador, se borran sus vistas.
--     V6 (menú del usuario) y V8 (tarjetas con enlaces) no cambian la base.
-- =====================================================================================

SELECT id, name, tokenable_id, visto_por, expires_at FROM personal_access_tokens WHERE visto_por IS NOT NULL;

-- 29.1 Reversión (borrar primero esas vistas: sin la columna serían accesos completos)
-- DELETE FROM personal_access_tokens WHERE visto_por IS NOT NULL;
-- ALTER TABLE personal_access_tokens DROP FOREIGN KEY personal_access_tokens_visto_por_foreign;
-- ALTER TABLE personal_access_tokens DROP COLUMN visto_por;

-- =====================================================================================
-- 30. Pagos seguros y registro de empresas (E52 a E61; D-31, D-32 y D-33) (25/12/2026)
--     Migración: 2026_12_28_100000_pagos_seguros_y_registro_de_empresas.
--     - anticipos: referencia_clave (número de operación sin signos, con índice), motivo_observacion, y quién y cuándo
--       verificó, confirmó y vinculó. Estado nuevo: Observado.
--     - ordenes: saldo_monto (monto recibido del saldo) y saldo_referencia_clave. Los saldos ya pagados se rellenan.
--     - rol_modulo: en ADVANCE CONTROL, Finanzas pasa de aprobar a editar y Compras de aprobar a ver.
--     - compradores y fabricantes: contacto_nombres, contacto_apellidos, contacto_pais, contacto_tipo_documento y
--       contacto_documento. Dato personal: solo lo ven la propia empresa y JCB. compradores: rubro y direccion.
--     - consentimientos.documento: valor nuevo veracidad.
--     - tipos_documento: carta_comprador (obligatorio) y foto_local (opcional); nombres nuevos de la carta y la foto.
--     - plantillas_whatsapp: solicitud_cotizacion y muestra, apagadas.
--     - password_creation_tokens: enlaces de primer acceso, con vigencia de 72 horas.
-- =====================================================================================

SELECT codigo, referencia, estado, verificado_por, confirmado_por, vinculado_por FROM anticipos ORDER BY id DESC LIMIT 20;
-- Números de operación repetidos antes de esta versión (también: php artisan pagos:repetidos)
SELECT referencia_clave, COUNT(*) AS veces FROM anticipos WHERE estado <> 'Observado' GROUP BY referencia_clave HAVING COUNT(*) > 1;

-- 30.1 Reversión: php artisan migrate:rollback --step=1
--      Se pierden los datos personales, quién verificó cada pago y los documentos de los tipos nuevos: respaldar antes.

-- =====================================================================================
-- 31. Carrito, impuestos, enlace de pago y doble control del saldo (D-34 a D-37) (25/12/2026)
--     Migración: 2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo.
--     - ordenes: saldo_registrado_at, saldo_registrado_por y saldo_confirmado_por. El saldo cuenta como cobrado desde
--       saldo_pagado_at, que ahora se llena al confirmarlo otra persona. Los ya pagados siguen confirmados.
--     - carrito_items (tabla nueva): un producto por comprador; al enviarse pasa a cotización y se borra del carrito.
--     - tributos (tabla nueva): impuestos de Perú y Venezuela. Se crean 4 sin tasa y sin activar: JCB las define.
--     - enlaces_pago (tabla nueva): enlaces de un solo uso para pagar la membresía. Solo se guarda la huella del token.
--     - configuracion: enlace_pago_dias (7). modulos: carrito, para el rol comprador.
-- =====================================================================================

SELECT pais, nombre, tasa, base, activo FROM tributos ORDER BY pais, orden;
SELECT codigo, saldo_monto, saldo_registrado_por, saldo_confirmado_por, saldo_pagado_at FROM ordenes WHERE saldo_registrado_at IS NOT NULL;

-- 31.1 Reversión: php artisan migrate:rollback --step=1
--      Se pierden los carritos, las tasas, los enlaces y quién registró y confirmó cada saldo: respaldar antes. Un saldo
--      registrado y sin confirmar queda como no pagado.
