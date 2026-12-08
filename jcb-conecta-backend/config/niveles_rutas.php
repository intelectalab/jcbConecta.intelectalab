<?php

/*
| P-47: nivel que exige cada ruta en el módulo que la permite (config/permisos_rutas.php).
| Por defecto: las consultas (GET) piden "ver" y el resto de las acciones piden "editar".
| Aquí se declaran las rutas que piden "aprobar" (autorizar dinero o decisiones de JCB).
| Las rutas del comprador y del fabricante nunca van aquí: sus roles tienen nivel "editar".
| Si una ruta mezcla acciones (por ejemplo, anticipos.accion), el servicio exige el nivel de cada acción.
*/

return [
    'aprobar' => [
        'casos.cancelacion.aprobar',
        'casos.cancelacion.rechazar',
    ],
];
