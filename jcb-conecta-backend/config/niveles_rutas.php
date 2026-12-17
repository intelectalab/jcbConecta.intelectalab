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
        // F2-2: pagos y ajustes al fabricante (3.2).
        'pagos-fabricante.aprobar',
        'pagos-fabricante.rechazar',
        'pagos-fabricante.ajuste.aprobar',
        'pagos-fabricante.ajuste.rechazar',
        // F2-3: ajustes y reversos del Kardex (3.4).
        'almacen.aprobar',
        'almacen.rechazar',
        // F2-5: cobros de membresía y publicidad (D-10).
        'membresias.cobros.aprobar',
        'membresias.cobros.rechazar',
        'publicidad.aprobar',
        'publicidad.rechazar',
        // E44 (D-25): anular una cotización.
        'cotizaciones.anular',
    ],
];
