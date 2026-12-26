<?php

/*
| Permisos de la API por ruta (nombre de ruta => módulos que la permiten).
| Valores especiales:
|   'publica'     sin sesión.
|   'autenticado' cualquier usuario con sesión (funciones comunes a todos los roles).
| Toda ruta de la API debe estar aquí; tests/Feature/RutasDeclaradasTest.php falla si falta alguna.
*/

return [
    // Acceso
    'auth.login' => 'publica',
    'auth.recuperar' => 'publica',
    'auth.restablecer' => 'publica',
    'auth.dos-pasos' => 'publica',
    'auth.logout' => 'autenticado',
    'auth.yo' => 'autenticado',
    'ver-como.index' => ['equipo'],
    'ver-como.iniciar' => ['equipo'],
    'ver-como.terminar' => 'autenticado',
    'menu' => 'autenticado',

    // Notificaciones (campana)
    'notificaciones.index' => 'autenticado',
    'notificaciones.leer-todas' => 'autenticado',
    'notificaciones.dispositivo' => 'autenticado',

    // Mi cuenta y seguridad
    'cuenta.perfil' => ['cuenta'],
    'cuenta.preferencias' => ['cuenta'],
    'cuenta.preferencias.guardar' => ['cuenta'],
    'cuenta.whatsapp' => ['cuenta'],
    'cuenta.whatsapp.aceptar' => ['cuenta'],
    'cuenta.whatsapp.retirar' => ['cuenta'],
    'cuenta.password' => ['cuenta'],
    'cuenta.sesiones' => ['cuenta'],
    'cuenta.sesiones.cerrar' => ['cuenta'],
    'cuenta.dos-pasos.iniciar' => ['cuenta'],
    'cuenta.dos-pasos.confirmar' => ['cuenta'],
    'cuenta.dos-pasos.desactivar' => ['cuenta'],
    'cuenta.privacidad' => ['cuenta'],
    'cuenta.privacidad.aceptar' => ['cuenta'],
    'cuenta.eliminar.estado' => ['cuenta'],
    'cuenta.eliminar' => ['cuenta'],

    // Equipo y permisos
    'equipo.index' => ['equipo'],
    'equipo.store' => ['equipo'],
    'equipo.update' => ['equipo'],
    'equipo.reenviar-acceso' => ['equipo'],
    'equipo.permisos' => ['equipo'],
    'equipo.permisos.guardar' => ['equipo'],

    // Bitácora de auditoría
    'bitacora.index' => ['bitacora'],

    // Configuración
    'configuracion.index' => ['configuracion'],
    'configuracion.update' => ['configuracion'],
    'feriados.index' => ['configuracion'],
    'feriados.store' => ['configuracion'],
    'feriados.destroy' => ['configuracion'],
    'tributos.index' => ['configuracion'],
    'tributos.store' => ['configuracion'],
    'tributos.update' => ['configuracion'],
    'puntos-control.index' => ['configuracion'],
    'puntos-control.store' => ['configuracion'],
    'puntos-control.update' => ['configuracion'],
    'tramos-exportacion.index' => ['configuracion'],
    'tramos-exportacion.store' => ['configuracion'],
    'tramos-exportacion.update' => ['configuracion'],

    // Papelera
    'papelera.entidades' => ['papelera'],
    'papelera.index' => ['papelera'],
    'papelera.restaurar' => ['papelera'],

    // Registro (Crear cuenta)
    'registro.opciones' => 'publica',
    'registro.invitacion' => 'publica',
    'registro.carta' => 'publica',
    'registro.plantilla' => 'publica',
    'registro.terminos' => 'publica',
    'registro.carta.llena' => 'publica',
    'registro.store' => 'publica',
    'pagar.show' => 'publica',
    'pagar.store' => 'publica',
    'publico.privacidad' => 'publica',

    // Fabricantes
    'fabricantes.index' => ['fabricantes'],
    'fabricantes.invitar' => ['fabricantes'],
    'fabricantes.estado' => ['fabricantes'],
    'fabricantes.plan' => ['fabricantes'],

    // Evaluación de fabricantes
    'evaluacion.index' => ['evaluacion'],
    'evaluacion.show' => ['evaluacion'],
    'evaluacion.documento' => ['evaluacion'],
    'evaluacion.puntajes' => ['evaluacion'],
    'evaluacion.decision' => ['evaluacion'],

    // Compradores
    'compradores.index' => ['compradores'],
    'compradores.documentos' => ['compradores'],
    'compradores.documentos.subir' => ['compradores'],
    'compradores.documentos.verificar' => ['compradores'],
    'compradores.estado' => ['compradores'],
    'compradores.plan' => ['compradores'],

    // Membresías (JCB). Configuración muestra los límites de video de los planes.
    'membresias.planes' => ['membresias', 'configuracion'],
    'membresias.planes.update' => ['membresias'],
    'membresias.cobros' => ['membresias'],
    'membresias.cobros.aprobar' => ['membresias'],
    'membresias.cobros.rechazar' => ['membresias'],
    'membresias.empresas' => ['membresias'],
    'membresias.enlaces' => ['membresias'],
    'membresias.cupones' => ['membresias'],
    'membresias.cupones.store' => ['membresias'],
    'membresias.cupones.update' => ['membresias'],
    'membresias.cupones.destroy' => ['membresias'],
    'membresias.tipos-cambio' => ['membresias'],
    'membresias.tipos-cambio.store' => ['membresias'],

    // Publicidad (JCB, F2-5)
    'publicidad.index' => ['publicidad'],
    'publicidad.espacios.update' => ['publicidad'],
    'publicidad.aprobar' => ['publicidad'],
    'publicidad.rechazar' => ['publicidad'],
    'publicidad.orden' => ['publicidad'],

    // Asistente de ayuda (F2-6): preguntan quienes usan «Ayuda y soporte»; la base y las consultas son de JCB.
    'asistente.temas' => ['ayuda'],
    'asistente.preguntar' => ['ayuda'],
    'asistente.valorar' => ['ayuda'],
    'asistente.derivar' => ['ayuda'],
    'asistente.base' => ['asistente'],
    'asistente.base.store' => ['asistente'],
    'asistente.base.update' => ['asistente'],
    'asistente.base.destroy' => ['asistente'],
    'asistente.probar' => ['asistente'],
    'asistente.consultas' => ['asistente'],

    // WhatsApp Business (JCB, F2-6)
    'whatsapp.index' => ['whatsapp'],
    'whatsapp.plantillas.update' => ['whatsapp'],
    'whatsapp.prueba' => ['whatsapp'],

    // Voucher de un cobro: el permiso se verifica sobre cada cobro (CobroService::puedeVer).
    'cobros.comprobante' => 'autenticado',

    // Portal de la empresa
    'mi-empresa.show' => ['cuenta', 'perfil_fabricante'],
    'mi-empresa.update' => ['cuenta'],
    'mi-empresa.documentos' => ['verificacion', 'cuenta'],
    'mi-empresa.verificacion' => ['verificacion'],
    'mi-empresa.direcciones' => ['cuenta'],
    'mi-empresa.direcciones.store' => ['cuenta'],
    'mi-empresa.direcciones.principal' => ['cuenta'],
    'mi-membresia.show' => ['membresia'],
    'mi-membresia.calcular' => ['membresia'],
    'mi-membresia.enlace' => ['membresia'],
    'mi-membresia.pagar' => ['membresia'],
    'mi-membresia.anular' => ['membresia'],
    'mi-publicidad.index' => ['mi_publicidad'],
    'mi-publicidad.calcular' => ['mi_publicidad'],
    'mi-publicidad.store' => ['mi_publicidad'],
    'mi-publicidad.cancelar' => ['mi_publicidad'],

    // Archivos privados: el permiso se verifica sobre cada archivo (DocumentoService::puedeVer).
    'archivos.documento' => 'autenticado',

    // Fotos y videos de productos: la firma temporal es el permiso (solo la genera la API para quien puede ver el producto).
    'media.imagen' => 'publica',
    'media.video' => 'publica',
    'media.evidencia' => 'publica',

    // Búsqueda global: cada sección se filtra según los módulos del usuario (BusquedaService).
    'buscar' => 'autenticado',

    // Mis productos (fabricante)
    'mis-productos.index' => ['mis_productos'],
    'mis-productos.store' => ['mis_productos'],
    'mis-productos.show' => ['mis_productos'],
    'mis-productos.update' => ['mis_productos'],
    'mis-productos.pausa' => ['mis_productos'],
    'mis-productos.destroy' => ['mis_productos'],

    // Catálogo y videos (JCB)
    'catalogo-admin.index' => ['catalogo_moderacion'],
    'catalogo-admin.show' => ['catalogo_moderacion'],
    'catalogo-admin.moderar' => ['catalogo_moderacion'],

    // Recomendaciones (JCB)
    'recomendaciones.index' => ['recomendaciones'],
    'recomendaciones.update' => ['recomendaciones'],

    // Catálogo del comprador. La ficha también la ve el fabricante (sus productos y los publicados).
    'catalogo.index' => ['catalogo'],
    'catalogo.producto' => ['catalogo', 'mis_productos'],
    'favoritos.alternar' => ['catalogo', 'favoritos'],
    'favoritos.index' => ['favoritos'],
    'recomendados' => ['recomendados'],
    'fabricantes-verificados.index' => ['fabricantes_verificados'],
    'fabricantes-verificados.show' => ['fabricantes_verificados', 'catalogo'],

    // Mi carrito (D-35)
    'carrito.index' => ['carrito'],
    'carrito.store' => ['carrito'],
    'carrito.update' => ['carrito'],
    'carrito.destroy' => ['carrito'],
    'carrito.enviar' => ['carrito'],

    // Cotizaciones: la consulta se filtra por empresa (CotizacionService::visiblesPara).
    'empresas.show' => 'autenticado', // el servicio limita lo que ve cada parte
    'cotizaciones.index' => ['cotizaciones', 'mis_cotizaciones', 'solicitudes'],
    'cotizaciones.show' => ['cotizaciones', 'mis_cotizaciones', 'solicitudes'],
    'cotizaciones.pdf' => ['cotizaciones', 'mis_cotizaciones', 'solicitudes'],
    'cotizaciones.anular' => ['cotizaciones'],
    'cotizaciones.uso' => ['catalogo', 'mis_cotizaciones'],
    'cotizaciones.store' => ['catalogo'],
    'cotizaciones.responder' => ['solicitudes'],
    'cotizaciones.contraoferta.resolver' => ['solicitudes'],
    'cotizaciones.rechazar' => ['mis_cotizaciones'],
    'cotizaciones.contraoferta' => ['mis_cotizaciones'],
    'cotizaciones.aceptar' => ['mis_cotizaciones'],

    // Muestras
    'muestras.index' => ['muestras'],
    'muestras.accion' => ['muestras'],

    // Chat protegido
    'chat.index' => ['chat'],
    'chat.abrir' => ['chat'],
    'chat.show' => ['chat'],
    'chat.enviar' => ['chat'],
    'chat.apelar' => ['chat'],

    // Chat · revisión (JCB)
    'chat-revision.index' => ['chat_revision'],
    'chat-revision.hilo' => ['chat_revision'],
    'chat-revision.revisar' => ['chat_revision'],
    'chat-revision.apelacion' => ['chat_revision'],

    // Órdenes TRADE PROTECT: la consulta se filtra por empresa (OrdenService::visiblesPara) y cada acción valida la parte.
    'ordenes.index' => ['ordenes', 'mis_ordenes'],
    'ordenes.show' => ['ordenes', 'mis_ordenes', 'advance', 'recepcion', 'planificacion'],
    'ordenes.hito' => ['ordenes', 'mis_ordenes'],
    'ordenes.terminos' => ['mis_ordenes'],
    'ordenes.evidencias' => ['mis_ordenes'],
    'ordenes.calificar' => ['mis_ordenes'],
    'ordenes.saldo' => ['advance'],
    'ordenes.saldo.decision' => ['advance'],
    'ordenes.documento' => ['ordenes', 'mis_ordenes'],

    // Reclamos, devoluciones y cancelaciones (P-57, P-58): la consulta se filtra por empresa (CasoService::visiblesPara)
    // y cada acción valida la parte y el nivel. Aprobar o rechazar una cancelación exige «Aprobar» (config/niveles_rutas.php).
    'casos.index' => ['casos', 'mis_casos'],
    'casos.opciones' => ['casos', 'mis_casos'],
    'casos.show' => ['casos', 'mis_casos', 'ordenes', 'mis_ordenes'],
    'casos.store' => ['casos', 'mis_casos', 'ordenes', 'mis_ordenes'],
    'casos.mensajes' => ['casos', 'mis_casos', 'ordenes', 'mis_ordenes'],
    'casos.adjunto' => ['casos', 'mis_casos', 'ordenes', 'mis_ordenes'],
    'casos.analizar' => ['casos'],
    'casos.cerrar' => ['casos'],
    'casos.cancelacion.responder' => ['mis_casos', 'mis_ordenes'],
    'casos.cancelacion.aprobar' => ['casos'],
    'casos.cancelacion.rechazar' => ['casos'],

    // ADVANCE CONTROL y Mis anticipos
    'anticipos.index' => ['advance', 'mis_anticipos'],
    'anticipos.store' => ['mis_anticipos'],
    'anticipos.accion' => ['advance'],
    'anticipos.vinculables' => ['advance'],
    'anticipos.comprobante' => ['advance', 'mis_anticipos', 'ordenes'],

    // Recepción y logística
    'recepcion.index' => ['recepcion'],
    'recepcion.store' => ['recepcion'],

    // Planificación
    'planificacion.index' => ['planificacion'],

    // Almacén
    'almacen.index' => ['almacen'],
    'almacen.ingreso' => ['almacen'],
    'almacen.salida' => ['almacen'],
    'almacen.ajuste' => ['almacen'],
    'almacen.revertir' => ['almacen'],
    'almacen.aprobar' => ['almacen'],
    'almacen.rechazar' => ['almacen'],

    // F2-4 Consolidación y exportación (JCB) y seguimiento del comprador
    'exportacion.index' => ['exportacion'],
    'exportacion.store' => ['exportacion'],
    'exportacion.update' => ['exportacion'],
    'exportacion.destroy' => ['exportacion'],
    'exportacion.avanzar' => ['exportacion'],
    'exportacion.documento.subir' => ['exportacion'],
    'exportacion.documento' => ['exportacion'],
    'seguimiento.index' => ['seguimiento'],

    // Embalaje y envío
    'envios.index' => ['envios'],
    'envios.guardar' => ['envios'],
    'envios.foto' => ['envios'],

    // Pagos al fabricante y registro económico
    'pagos-fabricante.index' => ['pagos_fabricante'],
    'pagos-fabricante.show' => ['pagos_fabricante'],
    // F2-2: Compras solicita y Finanzas registra el pago (Editar); aprobar o rechazar exige «Aprobar» (config/niveles_rutas.php).
    'pagos-fabricante.solicitar' => ['pagos_fabricante'],
    'pagos-fabricante.aprobar' => ['pagos_fabricante'],
    'pagos-fabricante.rechazar' => ['pagos_fabricante'],
    'pagos-fabricante.pagar' => ['pagos_fabricante'],
    'pagos-fabricante.ajuste' => ['pagos_fabricante'],
    'pagos-fabricante.ajuste.aprobar' => ['pagos_fabricante'],
    'pagos-fabricante.ajuste.rechazar' => ['pagos_fabricante'],
    // El comprobante lo ve también el fabricante de la orden (OrdenService::propia).
    'pagos-fabricante.comprobante' => ['pagos_fabricante', 'mis_pagos'],
    'mis-pagos.index' => ['mis_pagos'],

    // Compras y trading (modalidad B, F2-2)
    'trading.index' => ['trading'],
    'trading.emitir' => ['trading'],
    'trading.factura-fabricante' => ['trading'],
    'trading.propiedad' => ['trading'],
    'trading.inventario' => ['trading'],
    'trading.factura-exportacion' => ['trading'],
    'trading.documento' => ['trading'],

    // Portal de la empresa: la consulta usa la empresa del usuario.
    'estado-cuenta.index' => ['estado_cuenta'],
    'estado-cuenta.pdf' => ['estado_cuenta'],
    'mis-proveedores.index' => ['mis_proveedores'],
    'mis-proveedores.recompra' => ['mis_proveedores'],
    'mis-clientes.index' => ['mis_clientes'],

    // Paneles. Los contadores se filtran por los módulos del usuario (ContadoresService).
    'menu.contadores' => 'autenticado',
    'centro-control' => ['panel'],
    'reportes' => ['reportes'],
    'inicio' => ['inicio'],

    // Referidos
    'referidos.index' => ['referidos'],
    'referidos.avanzar' => ['referidos'],
    'referidos.configurar' => ['referidos'],
    'recomienda.index' => ['recomienda'],
    'recomienda.invitar' => ['recomienda'],
    'recomienda.canjear' => ['recomienda'],

    // Ayuda y soporte: la consulta se filtra por usuario o empresa; JCB ve todos (SoporteService).
    'ayuda.index' => ['ayuda'],
    'ayuda.tickets.abrir' => ['ayuda'],
    'ayuda.tickets.responder' => ['ayuda'],
    'ayuda.tickets.cerrar' => ['ayuda'],
    'ayuda.paso' => ['ayuda'],
    'comunicados.index' => ['comunicados'],
    'comunicados.store' => ['comunicados'],
];
