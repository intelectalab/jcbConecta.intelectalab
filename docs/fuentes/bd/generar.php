<?php
// Generador del script repetible. Lee el esquema final de una base migrada (JC_DB)
// y las constantes de las migraciones de datos. Uso:
//   JC_PWD=... JC_DB=zz_bd_a php generar.php > salida.sql
$backend = 'C:/xampp/htdocs/Conecta/jcb-conecta-backend';
require $backend.'/vendor/autoload.php';
$mig = $backend.'/database/migrations';

$pdo = new PDO('mysql:host=127.0.0.1;port=3307;dbname='.getenv('JC_DB').';charset=utf8mb4', 'root', getenv('JC_PWD'));
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

function q($v): string
{
    if ($v === null) return 'NULL';
    if (is_bool($v)) return $v ? '1' : '0';
    if (is_int($v) || is_float($v)) return (string) $v;
    return "'".str_replace(['\\', "'"], ['\\\\', "''"], (string) $v)."'";
}

// ---------------------------------------------------------------- esquema
$tablas = [];
foreach ($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $t) {
    $ddl = $pdo->query("SHOW CREATE TABLE `$t`")->fetch(PDO::FETCH_NUM)[1];
    $info = ['cols' => [], 'orden' => [], 'idx' => [], 'fk' => [], 'otras' => []];
    foreach (explode("\n", $ddl) as $l) {
        $l2 = rtrim(trim($l), ',');
        if (preg_match('/^`([^`]+)` (.*)$/', $l2, $m)) {
            $info['cols'][$m[1]] = str_replace(' COLLATE utf8mb4_unicode_ci', '', $m[2]);
            $info['orden'][] = $m[1];
        } elseif (preg_match('/^(UNIQUE KEY|KEY) `([^`]+)` \((.*)\)$/', $l2, $m)) {
            preg_match_all('/`([^`]+)`/', $m[3], $c);
            $info['idx'][$m[2]] = ['def' => $l2, 'cols' => $c[1]];
        } elseif (preg_match('/^CONSTRAINT `([^`]+)` (FOREIGN KEY \(`([^`]+)`\) REFERENCES `([^`]+)`.*)$/', $l2, $m)) {
            $info['fk'][$m[1]] = ['def' => $m[2], 'col' => $m[3], 'ref' => $m[4]];
        } elseif (str_starts_with($l2, 'PRIMARY KEY')) {
            $info['pk'] = $l2;
        } elseif (str_starts_with($l2, ') ENGINE')) {
            $info['motor'] = preg_replace('/ AUTO_INCREMENT=\d+/', '', $l2);
        }
    }
    $tablas[$t] = $info;
}

// Columnas agregadas despues de crear la tabla (Schema::table), por migracion.
$agregadas = [
    '2026_12_07_100100_ajustar_usuarios_y_tokens' => [
        'users' => ['rol_id', 'comprador_id', 'fabricante_id', 'activo', 'two_factor_secret', 'two_factor_confirmado_at', 'ultimo_acceso_at', 'created_by', 'updated_by', 'deleted_at'],
        'personal_access_tokens' => ['actividad_at', 'ip', 'dispositivo'],
    ],
    '2026_12_09_100000_crear_catalogo' => ['configuracion' => ['pantalla']],
    '2026_12_11_100000_crear_ordenes_seguimiento' => ['ordenes' => ['saldo_pagado_at', 'saldo_referencia']],
    '2026_12_12_100000_crear_logistica_finanzas' => ['cotizaciones' => ['orden_origen_id']],
    '2026_12_13_100000_crear_red_y_soporte' => ['compradores' => ['codigo_referido'], 'fabricantes' => ['codigo_referido']],
    '2026_12_14_100000_ajustes_revision_general' => [
        'users' => ['two_factor_ultimo_paso'], 'fabricante_evaluaciones' => ['deleted_at'], 'ordenes' => ['horas_incidencia'],
        'cotizacion_escalas' => ['precio_incluye_impuesto'], 'contraofertas' => ['precio_incluye_impuesto'],
    ],
    '2026_12_15_100000_crear_control_interno_postventa' => [
        'rol_modulo' => ['nivel'], 'ordenes' => ['cancelada_at'], 'anticipos' => ['monto_reembolsado'],
    ],
];
// Llaves foraneas que se agregan en una migracion distinta a la de su columna.
$fkEn = ['users_comprador_id_foreign' => '2026_12_08_100000_crear_planes_y_empresas', 'users_fabricante_id_foreign' => '2026_12_08_100000_crear_planes_y_empresas'];

// Migracion de cada tabla, columna agregada, indice y llave foranea.
$archivos = array_map(fn ($f) => basename($f, '.php'), glob($mig.'/*.php'));
sort($archivos);
$creaciones = [];
foreach ($archivos as $a) {
    preg_match_all("/Schema::create\('([a-z_]+)'/", file_get_contents("$mig/$a.php"), $m);
    $creaciones[$a] = $m[1];
}
$colMig = [];
foreach ($agregadas as $a => $porTabla) foreach ($porTabla as $t => $cols) foreach ($cols as $c) $colMig[$t][$c] = $a;

function migDeFk(string $t, string $nombre, array $fk, array $colMig, array $fkEn, array $creaciones): string
{
    if (isset($fkEn[$nombre])) return $fkEn[$nombre];
    if (isset($colMig[$t][$fk['col']])) return $colMig[$t][$fk['col']];
    foreach ($creaciones as $a => $ts) if (in_array($t, $ts, true)) return $a;
    throw new RuntimeException("sin migracion para $nombre");
}

function crearTabla(string $t, array $info): string
{
    $lineas = [];
    foreach ($info['orden'] as $c) $lineas[] = "    `$c` ".$info['cols'][$c];
    if (isset($info['pk'])) $lineas[] = '    '.$info['pk'];
    foreach ($info['idx'] as $i) $lineas[] = '    '.$i['def'];
    return "CREATE TABLE IF NOT EXISTS `$t` (\n".implode(",\n", $lineas)."\n".$info['motor'].";\n";
}

function esquemaDe(string $a, array $tablas, array $creaciones, array $agregadas, array $colMig, array $fkEn, array &$creadas): string
{
    $s = '';
    foreach ($creaciones[$a] as $t) {
        $s .= crearTabla($t, $tablas[$t])."\n";
        $creadas[] = $t;
    }
    foreach ($agregadas[$a] ?? [] as $t => $cols) {
        foreach ($cols as $c) {
            // Columna anterior que ya existe en este punto (se saltan las que agregan migraciones posteriores).
            $pos = array_search($c, $tablas[$t]['orden'], true);
            $despues = 'FIRST';
            for ($k = $pos - 1; $k >= 0; $k--) {
                $p = $tablas[$t]['orden'][$k];
                if (! isset($colMig[$t][$p]) || $colMig[$t][$p] <= $a) {
                    $despues = 'AFTER `'.$p.'`';
                    break;
                }
            }
            $s .= "CALL jc_agregar_columna('$t', '$c', ".q($tablas[$t]['cols'][$c].' '.$despues).");\n";
        }
    }
    // Indices de las columnas agregadas (despues de todas las columnas, para poder rellenar datos antes).
    foreach ($agregadas[$a] ?? [] as $t => $cols) {
        foreach ($tablas[$t]['idx'] as $n => $i) {
            if (! array_diff($i['cols'], $cols)) {
                $s .= "@@IDX:$t:$n@@CALL jc_agregar_indice('$t', '$n', ".q($i['def']).");\n";
            }
        }
    }
    // Llaves foraneas de esta migracion
    $fks = '';
    foreach ($tablas as $t => $info) {
        foreach ($info['fk'] as $n => $fk) {
            if (migDeFk($t, $n, $fk, $colMig, $fkEn, $creaciones) !== $a) continue;
            if (! in_array($fk['ref'], $creadas, true)) throw new RuntimeException("$n referencia una tabla aun no creada");
            $fks .= "CALL jc_agregar_fk('$t', '$n', ".q($fk['def']).");\n";
        }
    }
    if ($fks !== '') $s .= ($s !== '' ? "\n" : '')."-- Llaves foraneas\n".$fks;
    return $s;
}

// ---------------------------------------------------------------- datos
function constantes(string $archivo): array
{
    $obj = require $archivo;
    return (new ReflectionClass($obj))->getConstants();
}

$visto = []; // tabla => [llave => migracion]

function filasDerivadas(array $filas, array $cols): string
{
    $sel = [];
    foreach ($filas as $i => $f) {
        $vals = [($i + 1).($i === 0 ? ' AS `ord`' : '')];
        foreach ($cols as $c) $vals[] = q($f[$c] ?? null).($i === 0 ? " AS `$c`" : '');
        $sel[] = ($i === 0 ? '    SELECT ' : '    UNION ALL SELECT ').implode(', ', $vals);
    }
    return implode("\n", $sel);
}

/**
 * Inserta las filas que falten (por llave) y, solo si la migracion aun no estaba registrada,
 * actualiza las que ya existian (equivale a updateOrInsert). $sinActualizar: columnas que no se tocan al actualizar.
 */
function upsert(string $tabla, array $llave, array $filas, array $extraInsert, string $pend, bool $actualizar = true, array $sinActualizar = []): string
{
    $cols = [];
    foreach ($filas as $f) foreach (array_keys($f) as $c) if (! in_array($c, $cols, true)) $cols[] = $c;
    $der = filasDerivadas($filas, $cols);
    $todas = array_merge($cols, array_keys($extraInsert));
    $selCols = array_merge(array_map(fn ($c) => "v.`$c`", $cols), array_values($extraInsert));
    $cond = implode(' AND ', array_map(fn ($k) => "x.`$k` = v.`$k`", $llave));
    // Una sentencia por fila: asi los id quedan consecutivos, igual que con Laravel
    // (un INSERT ... SELECT de varias filas reserva id en bloques y deja huecos).
    $s = '';
    foreach ($filas as $f) {
        $vals = array_merge(array_map(fn ($c) => q($f[$c] ?? null), $cols), array_values($extraInsert));
        $w = implode(' AND ', array_map(fn ($k) => "`$k` = ".q($f[$k]), $llave));
        $s .= "INSERT INTO `$tabla` (".implode(', ', array_map(fn ($c) => "`$c`", $todas)).")\n"
            .'SELECT '.implode(', ', $vals)." FROM DUAL\nWHERE NOT EXISTS (SELECT 1 FROM `$tabla` WHERE $w);\n";
    }
    if ($actualizar) {
        $set = [];
        foreach ($cols as $c) if (! in_array($c, $llave, true) && ! in_array($c, $sinActualizar, true)) $set[] = "x.`$c` = v.`$c`";
        $set[] = 'x.`updated_at` = NOW()';
        $s .= "-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).\n"
            ."UPDATE `$tabla` x\nJOIN (\n$der\n) AS v ON $cond\nSET ".implode(', ', $set)."\nWHERE $pend = 1;\n";
    }
    return $s;
}

function permisos(array $permisos, string $pend, bool $conTitulo, bool $conNivel, bool $soloInsertar): string
{
    $filas = [];
    foreach ($permisos as $p) {
        $f = ['rol' => $p[0], 'modulo' => $p[1], 'seccion' => $p[2], 'orden_seccion' => $p[3], 'orden' => $p[4]];
        if ($conTitulo) $f['titulo'] = $p[5] ?? null;
        if ($conNivel) $f['nivel'] = $p[5];
        $filas[] = $f;
    }
    $cols = array_keys($filas[0]);
    $der = filasDerivadas($filas, $cols);
    $datos = array_values(array_diff($cols, ['rol', 'modulo']));
    $s = '';
    foreach ($filas as $f) {
        $s .= 'INSERT INTO `rol_modulo` (`rol_id`, `modulo_id`, '.implode(', ', array_map(fn ($c) => "`$c`", $datos)).", `created_at`, `updated_at`)\n"
            .'SELECT r.`id`, m.`id`, '.implode(', ', array_map(fn ($c) => q($f[$c]), $datos)).", NOW(), NOW()\n"
            .'FROM `roles` r JOIN `modulos` m ON m.`clave` = '.q($f['modulo']).' WHERE r.`clave` = '.q($f['rol'])."\n"
            ."  AND NOT EXISTS (SELECT 1 FROM `rol_modulo` x WHERE x.`rol_id` = r.`id` AND x.`modulo_id` = m.`id`);\n";
    }
    if (! $soloInsertar) {
        $set = implode(', ', array_map(fn ($c) => "x.`$c` = v.`$c`", $datos));
        $s .= "-- Si ya existian antes de este cambio, se actualizan solo una vez (mientras la migracion no este registrada).\n"
            ."UPDATE `rol_modulo` x\nJOIN `roles` r ON r.`id` = x.`rol_id`\nJOIN `modulos` m ON m.`id` = x.`modulo_id`\n"
            ."JOIN (\n$der\n) AS v ON v.`rol` = r.`clave` AND v.`modulo` = m.`clave`\nSET $set, x.`updated_at` = NOW()\nWHERE $pend = 1;\n";
    }
    return $s;
}

function modulos(array $m, string $pend): string
{
    return "-- Modulos\n".upsert('modulos', ['clave'], array_map(fn ($x) => $x + ['activo' => 1], $m), ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
}

function config(array $c, string $pend, array $extra = []): string
{
    $filas = array_map(fn ($x) => $x + $extra, $c);
    return "-- Parametros de configuracion (si ya existen se conserva el valor fijado por el administrador)\n"
        .upsert('configuracion', ['clave'], $filas, ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend, true, ['valor']);
}

// ---------------------------------------------------------------- secciones
$cambios = [
    ['001', 'BASE DE LARAVEL', 'Usuarios, sesiones, cache, colas y tokens de Sanctum.',
        ['0001_01_01_000000_create_users_table', '0001_01_01_000001_create_cache_table', '0001_01_01_000002_create_jobs_table', '2026_12_07_041131_create_personal_access_tokens_table']],
    ['002', 'E0: ROLES, MODULOS, USUARIOS, BITACORA Y CONFIGURACION', 'Roles y permisos por modulo, ajustes de usuarios y tokens, bitacora, configuracion,'."\n-- notificaciones, preferencias, consentimientos y sus datos de catalogo.",
        ['2026_12_07_100000_crear_roles_y_modulos', '2026_12_07_100100_ajustar_usuarios_y_tokens', '2026_12_07_100200_crear_bitacora_configuracion_notificaciones', '2026_12_07_100300_datos_iniciales_e0']],
    ['003', 'E1: PLANES, COMPRADORES Y FABRICANTES', 'Planes, compradores, fabricantes, invitaciones, documentos, evaluacion, direcciones'."\n-- y solicitudes de plan; planes, tipos de documento, criterios, modulos y permisos.",
        ['2026_12_08_100000_crear_planes_y_empresas', '2026_12_08_100100_datos_iniciales_e1']],
    ['004', 'E2: CATALOGO DE PRODUCTOS', 'Categorias, productos, imagenes, variantes, favoritos y vistas; parametros de'."\n-- recomendacion y de escalas de precio, modulos y permisos.",
        ['2026_12_09_100000_crear_catalogo', '2026_12_09_100100_datos_iniciales_e2']],
    ['005', 'E3: MOTOR COMERCIAL Y CHAT PROTEGIDO', 'Secuencias de codigos, cotizaciones, variantes, escalas, contraofertas, muestras,'."\n-- ordenes y chat; modulos y permisos.",
        ['2026_12_10_100000_crear_motor_comercial', '2026_12_10_100100_datos_iniciales_e3']],
    ['006', 'E4: SEGUIMIENTO DE ORDENES', 'Anticipos, hitos, evidencias, terminos, incidencias, recepciones y calificaciones;'."\n-- modulos, permisos y parametros de costeo.",
        ['2026_12_11_100000_crear_ordenes_seguimiento', '2026_12_11_100100_datos_iniciales_e4']],
    ['007', 'E5: LOGISTICA Y FINANZAS', 'Ubicaciones y movimientos de almacen, envios, pagos al fabricante y recompra;'."\n-- ubicaciones iniciales, modulos y permisos.",
        ['2026_12_12_100000_crear_logistica_finanzas', '2026_12_12_100100_datos_iniciales_e5']],
    ['008', 'E6: RED, REFERIDOS Y SOPORTE', 'Codigos de referido, premios, referidos, canjes, tickets, comunicados y primeros'."\n-- pasos; parametros, premios, modulos y permisos.",
        ['2026_12_13_100000_crear_red_y_soporte', '2026_12_13_100100_datos_iniciales_e6']],
    ['009', 'REVISION GENERAL (E7 A E35)', 'TOTP sin reutilizar codigos, borrado logico de evaluaciones, impuesto en escalas y'."\n-- contraofertas, primeros pasos desmarcables, plazo de incidencias por orden y reglas de operacion.",
        ['2026_12_14_100000_ajustes_revision_general']],
    ['010', 'F2-1: CONTROL INTERNO Y POSTVENTA', 'Niveles de permiso (ver, editar, aprobar), feriados, casos y sus mensajes,'."\n-- cancelacion de ordenes y reembolsos; paso de incidencias a casos.",
        ['2026_12_15_100000_crear_control_interno_postventa', '2026_12_15_100100_datos_iniciales_f2_1']],
    ['011', 'ETIQUETA DE LA VIGENCIA DE INVITACIONES', 'La vigencia de invitacion_dias es la del enlace enviado a un fabricante invitado.',
        ['2026_12_16_100000_etiqueta_invitacion_fabricante']],
    ['012', 'F2-2: PAGOS AL FABRICANTE Y TRADING', 'Solicitudes de pago al fabricante, ajustes y ordenes de compra nacionales;'."\n-- modulos, permisos y nivel Aprobar de Finanzas en pagos.",
        ['2026_12_17_100000_crear_pagos_fabricante_trading', '2026_12_17_100100_datos_iniciales_f2_2']],
];

$titulos = [
    '0001_01_01_000000_create_users_table' => 'Usuarios, recuperacion de contrasena y sesiones',
    '0001_01_01_000001_create_cache_table' => 'Cache',
    '0001_01_01_000002_create_jobs_table' => 'Colas de trabajo',
    '2026_12_07_041131_create_personal_access_tokens_table' => 'Tokens de sesion (Sanctum)',
    '2026_12_07_100000_crear_roles_y_modulos' => 'Roles, modulos y permisos por rol',
    '2026_12_07_100100_ajustar_usuarios_y_tokens' => 'Usuarios (rol, empresa, estado, dos pasos, borrado logico) y tokens (actividad, IP, dispositivo)',
    '2026_12_07_100200_crear_bitacora_configuracion_notificaciones' => 'Bitacora, configuracion, notificaciones, preferencias y consentimientos',
    '2026_12_07_100300_datos_iniciales_e0' => 'Datos iniciales: roles, modulos, permisos y parametros',
    '2026_12_08_100000_crear_planes_y_empresas' => 'Tablas de planes y empresas; llaves de users hacia compradores y fabricantes',
    '2026_12_08_100100_datos_iniciales_e1' => 'Datos iniciales: planes, tipos de documento, criterios, modulos y permisos',
    '2026_12_09_100000_crear_catalogo' => 'Tablas del catalogo; columna pantalla en configuracion',
    '2026_12_09_100100_datos_iniciales_e2' => 'Datos iniciales: categorias, parametros, modulos y permisos',
    '2026_12_10_100000_crear_motor_comercial' => 'Tablas del motor comercial y del chat',
    '2026_12_10_100100_datos_iniciales_e3' => 'Datos iniciales: modulos y permisos',
    '2026_12_11_100000_crear_ordenes_seguimiento' => 'Tablas de seguimiento; saldo en ordenes; hitos de ordenes anteriores',
    '2026_12_11_100100_datos_iniciales_e4' => 'Datos iniciales: modulos, parametros de costeo y permisos',
    '2026_12_12_100000_crear_logistica_finanzas' => 'Tablas de logistica y finanzas; recompra en cotizaciones',
    '2026_12_12_100100_datos_iniciales_e5' => 'Datos iniciales: ubicaciones, modulos y permisos',
    '2026_12_13_100000_crear_red_y_soporte' => 'Codigo de referido en empresas; tablas de red y soporte',
    '2026_12_13_100100_datos_iniciales_e6' => 'Datos iniciales: parametros, premios, modulos y permisos',
    '2026_12_14_100000_ajustes_revision_general' => 'Columnas nuevas, primeros pasos desmarcables y reglas de operacion',
    '2026_12_15_100000_crear_control_interno_postventa' => 'Nivel en permisos; feriados, casos y mensajes; cancelacion y reembolso',
    '2026_12_15_100100_datos_iniciales_f2_1' => 'Datos: niveles de permisos, modulos de casos, plazos, feriados e incidencias a casos',
    '2026_12_16_100000_etiqueta_invitacion_fabricante' => 'Etiqueta de invitacion_dias',
    '2026_12_17_100000_crear_pagos_fabricante_trading' => 'Tablas de pagos al fabricante y trading',
    '2026_12_17_100100_datos_iniciales_f2_2' => 'Datos: modulos, permisos y nivel de Finanzas en pagos',
];

$cuerpo = '';
$creadas = [];
foreach ($cambios as [$num, $titulo, $desc, $migs]) {
    $cuerpo .= "\n-- =============================================================================\n"
        ."-- CAMBIO $num - $titulo\n-- $desc\n"
        ."-- =============================================================================\n";
    $sub = 0;
    foreach ($migs as $a) {
        $sub++;
        $pend = '@jc_pendiente';
        $cuerpo .= "\n-- -----------------------------------------------------------------------------\n"
            ."-- $num.$sub ".$titulos[$a]."\n-- Migracion: $a\n"
            ."-- -----------------------------------------------------------------------------\n";
        $cuerpo .= "SET @jc_pendiente = (SELECT COUNT(*) = 0 FROM `migrations` WHERE `migration` = '$a');\n\n";
        $esq = esquemaDe($a, $tablas, $creaciones, $agregadas, $colMig, $fkEn, $creadas);
        $cuerpo .= extra($a, 'antes', $esq);
        $cuerpo .= datos($a, $mig, $pend);
        $cuerpo .= "\nINSERT INTO `migrations` (`migration`, `batch`)\nSELECT '$a', @jc_lote FROM DUAL\n"
            ."WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration` = '$a');\n";
    }
}

/** Pasos propios de algunas migraciones de esquema (relleno de datos de registros anteriores). */
function extra(string $a, string $cuando, string $esq): string
{
    // Quita las marcas de indice (se usan para intercalar pasos antes de un indice)
    $limpio = fn ($s) => preg_replace('/@@IDX:[^@]+@@/', '', $s);
    switch ($a) {
        case '2026_12_11_100000_crear_ordenes_seguimiento':
            return $limpio($esq)."\n-- Plan de 6 hitos para las ordenes creadas antes de existir la tabla orden_hitos\n"
                ."-- (desfases en dias: 0, 3, 10, 14, 17 y 24, escalados al plazo de la orden, mas 2 dias).\n"
                ."INSERT INTO `orden_hitos` (`orden_id`, `numero`, `fecha_plan`, `created_at`, `updated_at`)\n"
                ."SELECT o.`id`, d.`numero`, DATE(o.`created_at`) + INTERVAL (ROUND(d.`desfase` * IF(o.`plazo_dias` IS NULL OR o.`plazo_dias` = 0, 24, o.`plazo_dias`) / 24) + 2) DAY, NOW(), NOW()\n"
                ."FROM `ordenes` o\nCROSS JOIN (\n    SELECT 1 AS `numero`, 0 AS `desfase` UNION ALL SELECT 2, 3 UNION ALL SELECT 3, 10\n"
                ."    UNION ALL SELECT 4, 14 UNION ALL SELECT 5, 17 UNION ALL SELECT 6, 24\n) AS d\n"
                ."WHERE @jc_pendiente = 1\n  AND NOT EXISTS (SELECT 1 FROM `orden_hitos` h WHERE h.`orden_id` = o.`id`)\nORDER BY o.`id`, d.`numero`;\n";
        case '2026_12_13_100000_crear_red_y_soporte':
            // columna, relleno y luego indice unico
            $partes = preg_split('/(?=@@IDX:)/', $esq, 2);
            $relleno = "\n-- Codigo de referido para las empresas que ya existian (C o F mas 7 caracteres).\n";
            foreach (['compradores' => 'C', 'fabricantes' => 'F'] as $t => $p) {
                $relleno .= "UPDATE `$t` SET `codigo_referido` = CONCAT('$p', UPPER(SUBSTRING(MD5(CONCAT(`id`, RAND(), NOW(6))), 1, 7)))\n"
                    ."WHERE @jc_pendiente = 1 AND `codigo_referido` IS NULL;\n";
            }
            // El relleno debe ir despues de agregar las columnas y antes de los indices unicos.
            $pos = strpos($esq, '@@IDX:');
            return $limpio(substr($esq, 0, $pos)).$relleno."\n".$limpio(substr($esq, $pos));
        case '2026_12_14_100000_ajustes_revision_general':
            return $limpio($esq)."\n-- primeros_pasos.completado_at pasa a aceptar nulo (paso desmarcado).\n"
                ."CALL jc_permitir_nulo('primeros_pasos', 'completado_at', 'TIMESTAMP NULL DEFAULT NULL COMMENT ''Nulo = paso desmarcado''');\n";
    }
    return $limpio($esq);
}

function datos(string $a, string $mig, string $pend): string
{
    $s = '';
    switch ($a) {
        case '2026_12_07_100300_datos_iniciales_e0':
            $c = constantes("$mig/$a.php");
            $s .= "-- Roles\n".upsert('roles', ['clave'], $c['ROLES'], ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol: seccion del menu, orden de seccion y orden\n".permisos($c['PERMISOS'], $pend, false, false, false);
            $s .= "\n".config($c['CONFIGURACION'], $pend);
            break;
        case '2026_12_08_100100_datos_iniciales_e1':
            $c = constantes("$mig/$a.php");
            $planes = array_map(fn ($p) => [
                'tipo' => $p['tipo'], 'nombre' => $p['nombre'], 'precio_mensual' => $p['precio_mensual'],
                'limite_cotizaciones_mes' => $p['limite_cotizaciones_mes'] ?? null, 'limite_productos' => $p['limite_productos'] ?? null,
                'video_max_segundos' => $p['video_max_segundos'] ?? null, 'nivel_recomendacion' => $p['nivel_recomendacion'] ?? null,
                'recomendaciones' => $p['recomendaciones'] ?? null, 'capacidad_mensual' => $p['capacidad_mensual'] ?? null,
                'descripcion' => $p['descripcion'], 'orden' => $p['orden'],
            ], $c['PLANES']);
            $s .= "-- Planes (si ya existen se conservan precio y limites; solo se actualizan descripcion y orden)\n";
            $s .= upsert('planes', ['tipo', 'nombre'], $planes, ['moneda' => "'USD'", 'precio_incluye_impuesto' => '0', 'created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend,
                true, ['precio_mensual', 'limite_cotizaciones_mes', 'limite_productos', 'video_max_segundos', 'nivel_recomendacion', 'recomendaciones', 'capacidad_mensual']);
            $s .= "\n-- Tipos de documento\n".upsert('tipos_documento', ['clave'], array_map(fn ($t) => ['clave' => $t['clave'], 'aplica_a' => $t['aplica_a'], 'nombre' => $t['nombre'], 'obligatorio_registro' => $t['obligatorio_registro'] ? 1 : 0, 'orden' => $t['orden']], $c['TIPOS_DOCUMENTO']), ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
            $s .= "\n-- Criterios de evaluacion\n".upsert('evaluacion_criterios', ['clave'], $c['CRITERIOS'], ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol\n".permisos($c['PERMISOS'], $pend, false, false, false);
            break;
        case '2026_12_09_100100_datos_iniciales_e2':
            $c = constantes("$mig/$a.php");
            $cat = [];
            foreach ($c['CATEGORIAS'] as $i => $n) $cat[] = ['nombre' => $n, 'activa' => 1, 'orden' => $i + 1];
            $s .= "-- Categorias\n".upsert('categorias', ['nombre'], $cat, ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
            $s .= "\n".config($c['CONFIGURACION'], $pend);
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol\n".permisos($c['PERMISOS'], $pend, false, false, false);
            break;
        case '2026_12_10_100100_datos_iniciales_e3':
            $c = constantes("$mig/$a.php");
            $s .= modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol\n".permisos($c['PERMISOS'], $pend, false, false, false);
            break;
        case '2026_12_11_100100_datos_iniciales_e4':
            $c = constantes("$mig/$a.php");
            $s .= modulos($c['MODULOS'], $pend);
            $s .= "\n".config($c['CONFIGURACION'], $pend);
            $s .= "\n-- Permisos por rol (con titulo propio cuando difiere del nombre del modulo)\n".permisos($c['PERMISOS'], $pend, true, false, false);
            break;
        case '2026_12_12_100100_datos_iniciales_e5':
            $c = constantes("$mig/$a.php");
            $ub = [];
            foreach ($c['UBICACIONES'] as $i => [$cod, $desp]) $ub[] = ['codigo' => $cod, 'es_despacho' => $desp ? 1 : 0, 'activa' => 1, 'orden' => $i + 1];
            $s .= "-- Ubicaciones del almacen\n".upsert('ubicaciones', ['codigo'], $ub, ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend);
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol\n".permisos($c['PERMISOS'], $pend, false, false, false);
            break;
        case '2026_12_13_100100_datos_iniciales_e6':
            $c = constantes("$mig/$a.php");
            $s .= config($c['CONFIGURACION'], $pend);
            $s .= "\n-- Premios (si ya existe uno con el mismo nombre no se toca)\n".upsert('premios', ['nombre'], $c['PREMIOS'], ['activo' => '1', 'created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend, false);
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol (con titulo propio cuando difiere del nombre del modulo)\n".permisos($c['PERMISOS'], $pend, true, false, false);
            break;
        case '2026_12_14_100000_ajustes_revision_general':
            $c = constantes("$mig/$a.php");
            $s .= "\n".config($c['CONFIGURACION'], $pend, ['grupo' => $c['GRUPO'], 'pantalla' => 'configuracion']);
            $s .= "\n-- Las ordenes anteriores quedan con el plazo de incidencias vigente al aplicar este cambio.\n"
                ."SET @jc_horas = COALESCE((SELECT CAST(`valor` AS SIGNED) FROM `configuracion` WHERE `clave` = 'incidencia_horas'), 72);\n"
                ."UPDATE `ordenes` SET `horas_incidencia` = @jc_horas WHERE @jc_pendiente = 1 AND `horas_incidencia` IS NULL;\n";
            break;
        case '2026_12_15_100100_datos_iniciales_f2_1':
            $c = constantes("$mig/$a.php");
            $s .= "-- Niveles de los permisos existentes (solo la primera vez; despues los cambia JCB en Equipo y permisos):\n"
                ."-- todos Editar; Administrador y Gerencia Aprobar; los roles internos con ADVANCE CONTROL, Aprobar en ese modulo.\n"
                ."SET @jc_niveles = (SELECT COUNT(*) = 0 FROM `secuencias` WHERE `clave` = 'F2-1-niveles');\n"
                ."UPDATE `rol_modulo` SET `nivel` = 'editar' WHERE @jc_niveles = 1;\n"
                ."UPDATE `rol_modulo` SET `nivel` = 'aprobar'\nWHERE @jc_niveles = 1 AND `rol_id` IN (SELECT `id` FROM `roles` WHERE `clave` IN ('administrador', 'gerencia'));\n"
                ."UPDATE `rol_modulo` SET `nivel` = 'aprobar'\nWHERE @jc_niveles = 1\n  AND `rol_id` IN (SELECT `id` FROM `roles` WHERE `tipo` = 'interno')\n"
                ."  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'advance');\n"
                ."INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)\nSELECT 'F2-1-niveles', 1, NOW(), NOW() FROM DUAL WHERE @jc_niveles = 1;\n";
            $s .= "\n".modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol con su nivel (solo se insertan los que falten)\n".permisos($c['PERMISOS'], $pend, false, true, true);
            $s .= "\n".config($c['CONFIGURACION'], $pend, ['grupo' => $c['GRUPO'], 'pantalla' => 'configuracion']);
            $s .= "UPDATE `configuracion`\nSET `etiqueta` = 'Plazo para reportar reclamos tras la entrega (horas)',\n"
                ."    `descripcion` = 'Horas desde la entrega en las que el comprador puede abrir un reclamo de la orden.'\n"
                ."WHERE @jc_pendiente = 1 AND `clave` = 'incidencia_horas';\n";
            $fer = array_map(fn ($f) => ['fecha' => $f[0], 'descripcion' => $f[1]], $c['FERIADOS']);
            $s .= "\n-- Feriados nacionales de Peru 2026 y 2027 (JCB los revisa y completa en Configuracion)\n"
                .upsert('feriados', ['fecha'], $fer, ['created_at' => 'NOW()', 'updated_at' => 'NOW()'], $pend, false);
            $s .= "\n-- Preferencias de notificacion: el evento \"incidencia\" pasa a llamarse \"caso\".\n"
                ."UPDATE `preferencias_notificacion` SET `evento` = 'caso'\nWHERE @jc_pendiente = 1 AND `evento` = 'incidencia'\n"
                ."  AND `user_id` NOT IN (SELECT `user_id` FROM (SELECT `user_id` FROM `preferencias_notificacion` WHERE `evento` = 'caso') AS c);\n"
                ."-- Las que quedan en \"incidencia\" son de usuarios que ya tenian \"caso\" (duplicadas).\n"
                ."DELETE FROM `preferencias_notificacion` WHERE @jc_pendiente = 1 AND `evento` = 'incidencia';\n";
            $s .= "\n-- Cada incidencia de Fase 1 pasa a un caso de tipo Reclamo (P-57).\nCALL jc_migrar_incidencias(@jc_pendiente);\n";
            break;
        case '2026_12_16_100000_etiqueta_invitacion_fabricante':
            $s .= "UPDATE `configuracion` SET `etiqueta` = 'Vigencia de la invitación a un fabricante (días)'\n"
                ."WHERE @jc_pendiente = 1 AND `clave` = 'invitacion_dias';\n";
            break;
        case '2026_12_17_100100_datos_iniciales_f2_2':
            $c = constantes("$mig/$a.php");
            $s .= modulos($c['MODULOS'], $pend);
            $s .= "\n-- Permisos por rol con su nivel (solo se insertan los que falten)\n".permisos($c['PERMISOS'], $pend, false, true, true);
            $s .= "\n-- Finanzas aprueba los pagos al fabricante (solo la primera vez; despues lo cambia JCB).\n"
                ."SET @jc_niveles = (SELECT COUNT(*) = 0 FROM `secuencias` WHERE `clave` = 'F2-2-niveles');\n"
                ."UPDATE `rol_modulo` SET `nivel` = 'aprobar', `updated_at` = NOW()\nWHERE @jc_niveles = 1\n"
                ."  AND `rol_id` = (SELECT `id` FROM `roles` WHERE `clave` = 'finanzas')\n"
                ."  AND `modulo_id` = (SELECT `id` FROM `modulos` WHERE `clave` = 'pagos_fabricante');\n"
                ."INSERT INTO `secuencias` (`clave`, `ultimo`, `created_at`, `updated_at`)\nSELECT 'F2-2-niveles', 1, NOW(), NOW() FROM DUAL WHERE @jc_niveles = 1;\n";
            break;
    }
    return $s;
}

$migracionesCrea = crearTabla('migrations', $tablas['migrations']);
$tablasFinales = array_keys($tablas);
sort($tablasFinales);
$listaTablas = implode(",\n", array_map(fn ($c) => '    '.implode(', ', array_map(fn ($t) => "'$t'", $c)), array_chunk($tablasFinales, 6)));
$cabecera = file_get_contents(__DIR__.'/cabecera.sql');
$pie = file_get_contents(__DIR__.'/pie.sql');
$pie = str_replace(['@@LISTA_TABLAS@@', '@@N_TABLAS@@', '@@N_MIGRACIONES@@'], [$listaTablas, count($tablasFinales), count($archivos)], $pie);
$cabecera = str_replace('@@MIGRATIONS@@', $migracionesCrea, $cabecera);
echo $cabecera.$cuerpo.$pie;
