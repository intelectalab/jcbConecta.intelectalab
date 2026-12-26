<?php

return [
    // Dirección del frontend (enlaces de correo y CORS). Puede llevar varias separadas por coma.
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'seguridad' => [
        'login_max_intentos' => (int) env('LOGIN_MAX_INTENTOS', 5),
        'login_bloqueo_segundos' => 60,
        // E10: límite por IP (cualquier correo) y por correo (cualquier IP), con bloqueo más largo y aviso por correo.
        'login_max_por_ip' => (int) env('LOGIN_MAX_POR_IP', 20),
        'login_max_por_correo' => (int) env('LOGIN_MAX_POR_CORREO', 10),
        'login_bloqueo_correo_minutos' => (int) env('LOGIN_BLOQUEO_CORREO_MINUTOS', 15),
        // E11: intentos fallidos del código de dos pasos antes de bloquear.
        'dos_pasos_max_intentos' => 5,
        'dos_pasos_bloqueo_minutos' => 15,
        'inactividad_minutos' => (int) env('SESION_INACTIVIDAD_MINUTOS', 30),
        'token_temporal_minutos' => 10,
        'emisor_dos_pasos' => env('APP_NAME', 'JCB CONECTA'),
        // D-24: correos de cuentas de prueba compartidas que no usan verificación en dos pasos, separados por coma.
        // Vacío por defecto: en producción todo el personal de JCB la usa.
        'dos_pasos_exceptuados' => array_values(array_filter(array_map(fn ($c) => mb_strtolower(trim($c)), explode(',', (string) env('DOS_PASOS_EXCEPTUADOS', ''))))),
    ],

    // Datos de JCB que aparecen en los documentos PDF (proforma, orden de compra, actas).
    'empresa' => [
        'razon_social' => env('JCB_RAZON_SOCIAL', 'JCB CONECTA'),
        'ruc' => env('JCB_RUC'),
        'direccion' => env('JCB_DIRECCION'),
        'almacen' => env('JCB_ALMACEN', 'Almacén JCB Lima'),
    ],

    // D-32: versión del documento de términos que se acepta al registrarse (pdf/terminos). Subirla si cambia el texto.
    'terminos' => ['version' => '2'],

    'privacidad' => [
        'version' => '1',
        'texto' => 'Política de tratamiento de datos personales de JCB CONECTA: finalidad, conservación de la información (expedientes por 5 años) y acceso a conversaciones solo por revisión de incidencias, con derecho de apelación.',
    ],
];
