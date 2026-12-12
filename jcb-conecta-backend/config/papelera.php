<?php

// Entidades que aparecen en la Papelera. Cada entrega agrega las suyas.
// 'modelo' debe usar el rasgo BorradoLogicoEnCascada; 'titulo' es la columna que se muestra;
// 'modulo' es el módulo cuyo permiso se exige para restaurar. 'titulo' y 'detalle' pueden ser columnas o atributos;
// 'buscar' es la columna (o relación.columna) donde busca el texto (por defecto, 'titulo').
// 'con' son las relaciones que se cargan de una vez para el título y el detalle (evita una consulta por fila).
// Si el modelo define motivoNoRestaurable(), la restauración se impide con ese mensaje (E33).
return [
    // Cuentas eliminadas por la empresa (P-79): al restaurarlas vuelven sus usuarios y documentos (cascada).
    'compradores' => [
        'modelo' => App\Models\Comprador::class,
        'etiqueta' => 'Compradores',
        'titulo' => 'razon_social',
        'detalle' => 'rif',
        'modulo' => 'compradores',
    ],
    'fabricantes' => [
        'modelo' => App\Models\Fabricante::class,
        'etiqueta' => 'Fabricantes',
        'titulo' => 'razon_social',
        'detalle' => 'ruc',
        'modulo' => 'fabricantes',
    ],
    // F2-5: un cupón sin usos se puede eliminar; con usos se desactiva (D-9).
    'cupones' => [
        'modelo' => App\Models\Cupon::class,
        'etiqueta' => 'Cupones',
        'titulo' => 'codigo',
        'detalle' => 'descripcion',
        'modulo' => 'membresias',
    ],
    // F2-6: respuestas del asistente de ayuda.
    'conocimiento' => [
        'modelo' => App\Models\Conocimiento::class,
        'etiqueta' => 'Respuestas del asistente',
        'titulo' => 'pregunta',
        'modulo' => 'asistente',
    ],
    'usuarios' => [
        'modelo' => App\Models\User::class,
        'etiqueta' => 'Usuarios',
        'titulo' => 'name',
        'detalle' => 'email',
        'modulo' => 'equipo',
    ],
    'productos' => [
        'modelo' => App\Models\Producto::class,
        'etiqueta' => 'Productos',
        'titulo' => 'nombre',
        'modulo' => 'catalogo_moderacion',
    ],
    'fotos_producto' => [
        'modelo' => App\Models\ProductoImagen::class,
        'etiqueta' => 'Fotos de productos',
        'titulo' => 'titulo_papelera',
        'buscar' => 'producto.nombre',
        'con' => ['producto:id,nombre,deleted_at'],
        'modulo' => 'catalogo_moderacion',
    ],
    'variantes_producto' => [
        'modelo' => App\Models\ProductoVariante::class,
        'etiqueta' => 'Variantes de productos',
        'titulo' => 'titulo_papelera',
        'buscar' => 'producto.nombre',
        'con' => ['producto:id,nombre,deleted_at'],
        'modulo' => 'catalogo_moderacion',
    ],
    'documentos_empresa' => [
        'modelo' => App\Models\EmpresaDocumento::class,
        'etiqueta' => 'Documentos de empresas',
        'titulo' => 'titulo_papelera',
        'detalle' => 'empresa_papelera',
        'buscar' => 'nombre_original',
        'con' => ['tipo:id,nombre', 'documentable'],
        'modulo' => 'fabricantes',
    ],
    'feriados' => [
        'modelo' => App\Models\Feriado::class,
        'etiqueta' => 'Feriados',
        'titulo' => 'titulo_papelera',
        'buscar' => 'descripcion',
        'modulo' => 'configuracion',
    ],
];
