<?php

/*
| Política de privacidad pública de JCB CONECTA (P-68 y P-80).
| La leen la página /privacidad de la web y la app, y es la dirección que se declara en Google Play y App Store.
| BORRADOR: redactado según la Ley 29733 (Perú) y su reglamento; JCB o su abogado deben revisarlo y aprobarlo.
| Al aprobarlo: cambiar 'borrador' a false, completar los datos de JCB marcados con [ ] y subir 'version' en config/jcb.php
| si cambia lo que el usuario aceptó.
*/

return [
    'borrador' => true,
    'titulo' => 'Política de privacidad de JCB CONECTA',
    'actualizada' => '2026-12-11',
    'responsable' => [
        'nombre' => 'JCB Export & Import Corporation S.A.C.',
        'ruc' => '[RUC]',
        'direccion' => '[dirección]',
        'correo' => '[correo de privacidad]',
    ],
    'secciones' => [
        [
            'titulo' => '1. Quién trata tus datos',
            'parrafos' => [
                'JCB CONECTA es la plataforma de JCB que conecta a compradores del extranjero con fabricantes de confecciones del Perú. JCB es responsable de los datos personales que se registran en la web y en la app JCB CONECTA. Los datos de contacto de JCB están al final de esta política.',
            ],
        ],
        [
            'titulo' => '2. Qué datos recogemos',
            'parrafos' => [
                'Datos de la empresa y de su contacto: razón social, RUC o RIF, rubro, país, ciudad, punto de producción, nombre del contacto, correo y teléfono.',
                'Documentos de la empresa que subes para verificarla (por ejemplo, ficha RUC o registro mercantil) y las fotos y videos de tus productos.',
                'La información de tu trabajo en la plataforma: cotizaciones, muestras, órdenes, anticipos, pagos, envíos, reclamos, calificaciones, tickets de soporte y los mensajes del chat protegido.',
                'Datos de acceso y seguridad: contraseña (guardada cifrada, nunca la vemos), verificación en dos pasos, sesiones abiertas con la dirección IP y el tipo de dispositivo o navegador, y la bitácora de acciones.',
                'La app no usa tu ubicación, tus contactos, tu micrófono ni publicidad, y no rastrea tu actividad en otras apps o sitios.',
            ],
        ],
        [
            'titulo' => '3. Para qué los usamos',
            'parrafos' => [
                'Para crear y verificar tu cuenta, mostrar tu empresa y productos a las empresas con las que trabajas, gestionar cotizaciones, órdenes, pagos y entregas, avisarte de lo que pasa en tu cuenta (en la app, por correo y, si lo activas, por notificaciones del teléfono), darte soporte, proteger la plataforma contra fraudes y cumplir obligaciones legales y tributarias.',
                'No vendemos tus datos ni los usamos para publicidad.',
            ],
        ],
        [
            'titulo' => '4. Permisos de la app',
            'parrafos' => [
                'Cámara y fotos: solo cuando eliges tomar o adjuntar una foto o un video (productos, evidencias, documentos o comprobantes de pago).',
                'Archivos: solo cuando eliges adjuntar un documento o guardar un PDF o Excel que descargas de la app.',
                'Notificaciones: para avisarte de cotizaciones, órdenes, pagos y mensajes. Puedes desactivarlas en el teléfono o en Mi cuenta.',
            ],
        ],
        [
            'titulo' => '5. Con quién los compartimos',
            'parrafos' => [
                'Con la otra empresa de cada operación, solo lo necesario para trabajar juntos. El chat protegido oculta los datos de contacto.',
                'Con proveedores que nos prestan servicios (alojamiento del servidor, envío de correos y notificaciones, transporte y bancos para cobros y pagos), que solo pueden usarlos para ese servicio.',
                'Con autoridades, cuando la ley lo exige.',
                'Algunos de estos proveedores pueden estar fuera del Perú (transferencia internacional); en ese caso exigimos el mismo nivel de protección.',
            ],
        ],
        [
            'titulo' => '6. Conversaciones del chat',
            'parrafos' => [
                'El personal de JCB no lee tus conversaciones de forma rutinaria. Solo puede revisarlas cuando hay una incidencia o un reclamo, cada lectura queda registrada en la bitácora y puedes apelar la decisión que se tome.',
            ],
        ],
        [
            'titulo' => '7. Cuánto tiempo los conservamos',
            'parrafos' => [
                'Mientras tu cuenta esté activa.',
                'Si eliminas tu cuenta, ya no podrás ingresar y tu empresa deja de mostrarse en la plataforma, pero conservamos la información de las operaciones que hiciste (órdenes, pagos, expedientes, comprobantes y conversaciones ligadas a ellas) por al menos 5 años, porque la ley tributaria y comercial nos obliga a guardarla y la otra empresa de cada operación tiene derecho a su historial.',
            ],
        ],
        [
            'titulo' => '8. Cómo eliminar tu cuenta',
            'parrafos' => [
                'En la app o en la web: Mi cuenta, pestaña Seguridad, «Eliminar mi cuenta». Te pediremos tu contraseña y que escribas ELIMINAR.',
                'Si tienes órdenes en curso, anticipos, pagos por cobrar o reclamos abiertos, primero debes cerrarlos; la pantalla te dice cuáles son.',
                'Si ya no tienes la app, entra a la página «Eliminar cuenta» de la web de JCB CONECTA (dirección /eliminar-cuenta).',
            ],
        ],
        [
            'titulo' => '9. Tus derechos',
            'parrafos' => [
                'Puedes pedir acceso, rectificación, cancelación u oposición al tratamiento de tus datos (derechos ARCO) escribiendo al correo de privacidad. Te responderemos en los plazos de la Ley 29733. Si no estás conforme, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia del Perú.',
            ],
        ],
        [
            'titulo' => '10. Seguridad',
            'parrafos' => [
                'Usamos conexiones cifradas, contraseñas cifradas, verificación en dos pasos opcional, cierre de sesión por inactividad y almacenamiento seguro del teléfono para tu sesión en la app.',
            ],
        ],
        [
            'titulo' => '11. Menores de edad',
            'parrafos' => [
                'JCB CONECTA es una plataforma para empresas. No está dirigida a menores de 18 años.',
            ],
        ],
        [
            'titulo' => '12. Cambios a esta política',
            'parrafos' => [
                'Si cambiamos esta política te avisaremos en la plataforma y, si el cambio lo requiere, te pediremos aceptarla de nuevo.',
            ],
        ],
    ],
];
