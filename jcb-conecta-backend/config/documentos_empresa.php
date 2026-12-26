<?php

/*
| D-30: qué debe tener cada documento de verificación y, si lo redacta la propia empresa, su formato para llenar.
| Clave: la de tipos_documento. Los que emite otra entidad (SUNAT, bancos, Indecopi) solo llevan indicaciones.
| «formato»: nombre visible y del archivo; «vista»: plantilla del PDF; «subtitulo»: línea bajo el título.
*/
return [
    // Fabricante
    'ficha_ruc' => ['indicaciones' => [
        'Es la ficha RUC en PDF que se descarga de SUNAT con tu Clave SOL. No envíes una captura de pantalla.',
        'La razón social y el RUC son los mismos que escribiste en el registro.',
        'Figura como contribuyente «Activo» y «Habido».',
    ]],
    'documento_representante' => ['indicaciones' => [
        'DNI o carné de extranjería vigente del representante legal que firma la carta.',
        'Los dos lados en un solo archivo.',
        'Se leen el nombre, el número y la fecha de vencimiento, sin reflejos ni bordes cortados.',
    ]],
    'fotos_taller' => ['indicaciones' => [
        'Foto actual y propia de tu fábrica, taller o tienda. No uses imágenes de internet.',
        'Se ve la fachada con el letrero o el número, o el área de trabajo.',
        'Si tienes varias fotos, júntalas en un solo PDF.',
    ]],
    'carta_responsabilidad' => [
        'formato' => 'Carta de responsabilidad', 'vista' => 'pdf.carta_responsabilidad', 'subtitulo' => 'Modelo para firmar', 'titulo' => 'Carta de responsabilidad de servicios',
        'indicaciones' => [
            'Descárgala con tus datos ya escritos, fírmala y adjúntala. No cambies el texto.',
            'Lleva la ciudad, la fecha y la firma del representante legal.',
            'La misma persona del documento de identidad que adjuntas.',
        ],
    ],
    'constancia_cuenta' => ['indicaciones' => [
        'Constancia o estado de cuenta emitido por el banco, no una captura de la app.',
        'Se leen el banco, el titular, el número de cuenta, el CCI y la moneda.',
        'El titular es la empresa registrada. Puedes tapar el saldo y los movimientos.',
    ]],
    'constancia_detracciones' => ['indicaciones' => [
        'Constancia del Banco de la Nación con el número de la cuenta de detracciones.',
        'El titular y el RUC son los de la empresa registrada.',
    ]],
    'registro_marca' => [
        'formato' => 'Autorización de uso de marca', 'vista' => 'pdf.plantillas.autorizacion_marca', 'subtitulo' => 'Formato para el titular de la marca',
        'indicaciones' => [
            'Si la marca es tuya: el certificado de registro de Indecopi, completo y vigente.',
            'Si es de otra persona o empresa: el formato de autorización firmado por el titular y su certificado, en un solo PDF.',
        ],
    ],
    'logo_marca' => ['indicaciones' => [
        'Imagen original del logo, de preferencia PNG con fondo transparente.',
        'De 1000 píxeles de ancho o más. No envíes la foto de una etiqueta ni una captura.',
    ]],
    'muestras_producto' => [
        'formato' => 'Ficha de muestras de producto', 'vista' => 'pdf.plantillas.muestras_producto', 'subtitulo' => 'Formato para el fabricante',
        'indicaciones' => [
            'Llena el formato con hasta 5 productos representativos.',
            'Agrega fotos propias de cada producto: de frente, de espalda y de la etiqueta.',
            'Junta el formato y las fotos en un solo PDF.',
        ],
    ],
    'referencias_fabricante' => [
        'formato' => 'Referencias comerciales', 'vista' => 'pdf.plantillas.referencias', 'subtitulo' => 'Formato para el fabricante',
        'indicaciones' => [
            'Llena el formato con clientes o proveedores con los que ya trabajaste.',
            'Pídeles permiso antes de dar sus datos: JCB puede llamarlos.',
        ],
    ],
    'declaracion_cumplimiento' => [
        'formato' => 'Declaración de cumplimiento', 'vista' => 'pdf.plantillas.declaracion_cumplimiento', 'subtitulo' => 'Formato para firmar',
        'indicaciones' => [
            'Usa el formato de JCB, sin cambiar el texto.',
            'Todos los espacios llenos y la firma del representante legal.',
        ],
    ],

    // Comprador
    'carta_comprador' => [
        'formato' => 'Carta de responsabilidad', 'vista' => 'pdf.carta_responsabilidad', 'subtitulo' => 'Modelo para firmar', 'titulo' => 'Carta de responsabilidad de servicios',
        'indicaciones' => [
            'Descárgala con tus datos ya escritos, fírmala y adjúntala. No cambies el texto.',
            'Lleva la ciudad, la fecha y la firma del representante legal.',
            'La misma persona del documento de identidad que adjuntas.',
        ],
    ],
    'foto_local' => ['indicaciones' => [
        'Foto actual y propia de tu tienda, depósito u oficina.',
        'Se ve la fachada con el letrero o el número.',
    ]],
    'registro_mercantil' => ['indicaciones' => [
        'Registro mercantil completo, con sus sellos, y el RIF vigente, en un solo PDF.',
        'La razón social y el RIF son los mismos que escribiste en el registro.',
        'Todas las páginas derechas y legibles.',
    ]],
    'cedula_representante' => ['indicaciones' => [
        'Cédula o pasaporte vigente del representante legal de la empresa.',
        'Se leen el nombre, el número y la fecha de vencimiento, sin reflejos ni bordes cortados.',
    ]],
    'referencias_comprador' => [
        'formato' => 'Referencias comerciales', 'vista' => 'pdf.plantillas.referencias', 'subtitulo' => 'Formato para el comprador',
        'indicaciones' => [
            'Llena el formato con proveedores o clientes con los que ya trabajaste.',
            'Pídeles permiso antes de dar sus datos: JCB puede llamarlos.',
        ],
    ],
];
