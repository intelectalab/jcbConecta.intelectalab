import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

/// API simulada para las pruebas: responde según «MÉTODO /ruta» y guarda los pedidos recibidos.
class ApiSimulada implements HttpClientAdapter {
  ApiSimulada(this.respuestas);

  /// 'POST /auth/login' → (estado, cuerpo). El cuerpo puede ser una función del pedido.
  final Map<String, (int, Object?)> respuestas;
  final pedidos = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(RequestOptions opciones, Stream<Uint8List>? cuerpo, Future<void>? cancelar) async {
    pedidos.add(opciones);
    final clave = '${opciones.method} ${opciones.path}';
    final r = respuestas[clave] ?? (404, {'message': 'No existe $clave'});
    final datos = r.$2 is Function ? (r.$2 as Function)(opciones) : r.$2;
    return ResponseBody.fromString(jsonEncode(datos), r.$1, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}

  bool recibio(String clave) => pedidos.any((p) => '${p.method} ${p.path}' == clave);
}

const usuarioComprador = {
  'id': 7,
  'nombre': 'Ana Pérez',
  'correo': 'ana@comercial.test',
  'rol': {'clave': 'comprador', 'nombre': 'Comprador', 'tipo': 'comprador'},
  'empresa': {'tipo': 'comprador', 'id': 1, 'razon_social': 'Comercial Uno C.A.', 'estado': 'Activo'},
  'dos_pasos_activo': false,
  'inactividad_minutos': 30,
};

const usuarioInterno = {
  'id': 8,
  'nombre': 'Luis Gómez',
  'correo': 'luis@jcb.test',
  'rol': {'clave': 'finanzas', 'nombre': 'Finanzas', 'tipo': 'interno'},
  'empresa': null,
  'dos_pasos_activo': true,
  'inactividad_minutos': 30,
};

const menuComprador = {
  'secciones': [
    {
      'seccion': 'Mi cuenta',
      'items': [
        {'clave': 'inicio', 'titulo': 'Inicio', 'ruta': '/inicio', 'icono': 'Home'},
        {'clave': 'catalogo', 'titulo': 'Catálogo', 'ruta': '/catalogo', 'icono': 'Package'},
      ],
    },
    {
      'seccion': 'Mis compras',
      'items': [
        {'clave': 'mis_cotizaciones', 'titulo': 'Mis cotizaciones', 'ruta': '/mis-cotizaciones', 'icono': 'FileText'},
        {'clave': 'mis_ordenes', 'titulo': 'Mis órdenes', 'ruta': '/mis-ordenes', 'icono': 'ShieldCheck'},
        {'clave': 'carrito', 'titulo': 'Mi carrito', 'ruta': '/carrito', 'icono': 'ShoppingCart'},
        {'clave': 'muestras', 'titulo': 'Muestras', 'ruta': '/muestras', 'icono': 'PackageCheck'},
        {'clave': 'mis_anticipos', 'titulo': 'Mis anticipos', 'ruta': '/mis-anticipos', 'icono': 'Wallet'},
        {'clave': 'estado_cuenta', 'titulo': 'Estado de cuenta', 'ruta': '/estado-cuenta', 'icono': 'Receipt'},
        {'clave': 'mis_casos', 'titulo': 'Reclamos y devoluciones', 'ruta': '/mis-casos', 'icono': 'AlertCircle'},
        {'clave': 'mis_proveedores', 'titulo': 'Mis proveedores', 'ruta': '/mis-proveedores', 'icono': 'Factory'},
      ],
    },
    {
      'seccion': 'Cuenta',
      'items': [
        {'clave': 'ayuda', 'titulo': 'Ayuda y soporte', 'ruta': '/ayuda', 'icono': 'LifeBuoy'},
      ],
    },
  ],
  'inicio': '/inicio',
};

const inicioComprador = {
  'tipo': 'comprador',
  'empresa': {'razon_social': 'Comercial Uno C.A.', 'ciudad': 'Caracas', 'contacto': 'Ana Pérez'},
  'indicadores': {'cotizaciones_mes': 3, 'limite': 5, 'plan': 'Business', 'ordenes_en_curso': 1, 'ordenes': 2, 'por_aceptar': 1, 'anticipos_activos': 1250.5},
  'compras_por_mes': [
    {'mes': '2026-11', 'valor': 0},
    {'mes': '2026-12', 'valor': 6023.52},
  ],
  'favoritos': [],
  'recomendados': [],
  'ordenes': [
    {'id': 2, 'codigo': 'OC-2612-002', 'producto': 'Polo pique', 'logistica': 'En producción', 'hito': 3},
  ],
  'por_aceptar': [
    {'id': 4, 'codigo': 'CT-0004', 'producto': 'Polo pique', 'precio': 5.1, 'plazo_dias': 20},
  ],
  'referidos': {
    'puntos': 0,
    'nivel': {'nivel': 'Aliado', 'calificados': 1, 'siguiente': 3},
    'proximo': null,
    'premio_hasta': null,
    'plan': 'Business',
    'plan_base': null,
  },
};

/// Respuestas de una sesión de comprador ya iniciada.
Map<String, (int, Object?)> apiComprador() => {
      'POST /auth/login': (200, {'token': 't-1', 'usuario': usuarioComprador}),
      'GET /auth/yo': (200, usuarioComprador),
      'GET /menu': (200, menuComprador),
      'GET /inicio': (200, inicioComprador),
      'GET /menu/contadores': (200, {'mis_cotizaciones': 1}),
      'GET /notificaciones': (200, {
        'no_leidas': 1,
        'items': [
          {'id': 1, 'texto': 'CT-0004 respondida', 'enlace': '/mis-cotizaciones', 'leida_at': null, 'created_at': '2026-12-10T10:00:00Z'},
        ],
      }),
      'POST /auth/logout': (200, {'message': 'Sesión cerrada.'}),
    };

// ---------- APP-2: parte comercial del comprador ----------

Map<String, dynamic> productoLista({int id = 1, String nombre = 'Polo pique', int video = 0, bool favorito = false, num precio = 4.8, int minimo = 120}) => {
      'id': id,
      'nombre': nombre,
      'categoria': 'Polos',
      'fabricante': {'id': 1, 'razon_social': 'Confecciones Prueba SAC', 'plan': 'Básico'},
      'precio': precio,
      'pedido_minimo': minimo,
      'imagen': null,
      'video_segundos': video,
      'favorito': favorito,
      'puntaje': 74,
      'estado': 'Publicado',
    };

final catalogo = {
  'productos': [productoLista(video: 30), productoLista(id: 2, nombre: 'Casaca denim', precio: 12.5, minimo: 40)],
  'categorias': [{'id': 1, 'nombre': 'Polos'}],
  'fabricantes': [{'id': 1, 'razon_social': 'Confecciones Prueba SAC'}],
};

const ficha = {
  'id': 1,
  'nombre': 'Polo pique',
  'categoria': 'Polos',
  'estado': 'Publicado',
  'precio': 4.8,
  'pedido_minimo': 120,
  'tallas': 'S–L',
  'imagenes': [],
  'video': null,
  'video_max_plan': 60,
  'plan_fabricante': 'Básico',
  'favorito': false,
  'fabricante': {'id': 1, 'razon_social': 'Confecciones Prueba SAC', 'rubro': 'Polos', 'plan': 'Básico', 'calificacion': {'promedio': 5, 'opiniones': 1, 'entregados': 2}},
  'variantes': {'colores': ['Negro'], 'tallas': ['S', 'M'], 'stock': {'Negro|S': 120, 'Negro|M': 0}},
  'escalas': [{'desde': 120, 'hasta': 359, 'precio': 4.8}, {'desde': 360, 'hasta': null, 'precio': 4.61}],
  'especificaciones': {'Composición': 'Algodón 100 %'},
  'similares': [],
};

Map<String, dynamic> cotizacion({String estado = 'Respondida', bool detalle = true}) => {
      'id': 4,
      'codigo': 'CT-0004',
      'fecha': '2026-12-08T10:00:00Z',
      'estado': estado,
      'fabricante': 'Confecciones Prueba SAC',
      'fabricante_id': 1,
      'producto': 'Polo pique',
      'imagen': null,
      'cantidad': 600,
      'precio': 5.1,
      'total': 3060,
      'plazo_dias': 20,
      'solicita_muestra': false,
      'muestra': null,
      'orden': null,
      'orden_id': null,
      'contraoferta_pendiente': false,
      if (detalle) ...{
        'indicaciones': 'Logo bordado',
        'variantes': [],
        'escalas': [{'desde': 120, 'precio': 5.3}, {'desde': 500, 'precio': 5.1}],
        'validez_dias': 15,
        'vence_el': '2026-12-23',
        'condicion_pago': '50 % anticipo · 50 % contra despacho',
        'contraoferta': null,
        'motivo_no_aceptable': null,
        'modalidades': {
          'A': {'porcentaje': 6, 'monto_jcb': 183.6, 'total_comprador': 3243.6},
          'B': {'porcentaje': null, 'monto_jcb': null, 'total_comprador': 3300},
        },
        'precio_sugerido_contraoferta': 4.85,
      },
    };

/// Respuestas de un comprador con datos comerciales.
Map<String, (int, Object?)> apiComercial() => apiComprador()
  ..addAll({
    'GET /catalogo': (200, catalogo),
    'GET /catalogo/1': (200, ficha),
    'POST /favoritos/1': (200, {'favorito': true, 'message': 'Guardado en favoritos.'}),
    'GET /cotizaciones/uso': (200, {'plan': 'Business', 'usadas': 3, 'limite': 5, 'incoterms': ['FOB Callao']}),
    'POST /cotizaciones': (201, {'message': 'Solicitud CT-0005 enviada al fabricante.'}),
    'GET /cotizaciones': (200, {'estados': ['Solicitada', 'Respondida', 'Aceptada'], 'cotizaciones': [cotizacion(detalle: false)]}),
    'GET /cotizaciones/4': (200, cotizacion()),
    'GET /carrito': (200, {
      'plan': 'Business', 'usadas': 3, 'limite': 5, 'disponibles': 2, 'incoterms': ['FOB Callao'],
      'items': [
        {'id': 11, 'producto_id': 1, 'producto': 'Polo pique', 'categoria': 'Polos', 'imagen': null, 'fabricante': 'Confecciones Prueba SAC', 'pedido_minimo': 120, 'cantidad': 200, 'variantes': [], 'indicaciones': 'Azul marino', 'solicita_muestra': true, 'precio': 4.8, 'estimado': 960, 'motivo': null},
        {'id': 12, 'producto_id': 2, 'producto': 'Casaca denim', 'categoria': 'Casacas', 'imagen': null, 'fabricante': 'Textiles Dos SAC', 'pedido_minimo': 60, 'cantidad': 40, 'variantes': [], 'indicaciones': null, 'solicita_muestra': false, 'precio': null, 'estimado': null, 'motivo': 'El pedido mínimo ahora es de 60 unidades.'},
      ],
    }),
    'POST /carrito': (201, {'message': 'Producto agregado al carrito.'}),
    'PATCH /carrito/12': (200, {'message': 'Carrito actualizado.'}),
    'DELETE /carrito/12': (200, {'message': 'Producto quitado del carrito.'}),
    'POST /carrito/enviar': (201, {'message': 'Cotización CT-0005 enviada al fabricante.'}),
    'POST /cotizaciones/4/aceptar': (200, {'message': 'Cotización aceptada: se creó la orden OC-2612-009.'}),
    'POST /cotizaciones/4/contraoferta': (200, {'message': 'Contraoferta enviada.'}),
    'GET /muestras': (200, {
      'muestras': [
        {'id': 1, 'codigo': 'MU-0001', 'estado': 'Enviada', 'guia': 'Olva 123', 'cotizacion': 'CT-0001', 'producto': 'Polo pique', 'comprador': 'Comercial Uno C.A.', 'fabricante': 'Confecciones Prueba SAC'},
      ],
    }),
    'POST /muestras/1/accion': (200, {'message': 'Muestra recibida.'}),
    'GET /chat/hilos': (200, [
      {'id': 1, 'referencia': 'CT-0004', 'contraparte': 'Confecciones Prueba SAC', 'ultimo': 'Hola', 'fecha': '2026-12-08T10:00:00Z'},
    ]),
    'GET /chat/hilos/1': (200, {
      'id': 1,
      'referencia': 'CT-0004',
      'contraparte': 'Confecciones Prueba SAC',
      'mensajes': [
        {'id': 1, 'emisor': 'comprador', 'propio': true, 'texto': 'Hola', 'estado': 'Publicado', 'motivo': null, 'apelacion': null, 'fecha': '2026-12-08T10:00:00Z'},
        {'id': 2, 'emisor': 'comprador', 'propio': true, 'texto': 'Mi número es 999', 'estado': 'Pendiente', 'motivo': 'Número de teléfono', 'apelacion': null, 'fecha': '2026-12-08T10:01:00Z'},
      ],
    }),
    'GET /buscar': (200, {
      'productos': [{'id': 1, 'titulo': 'Polo pique', 'detalle': 'Confecciones Prueba SAC · Publicado'}],
      'fabricantes': [],
      'ordenes': [{'id': 4, 'titulo': 'OC-2612-004 · Polo pique', 'detalle': 'Pendiente de anticipo', 'ruta': '/mis-ordenes/4'}],
      'cotizaciones': [{'id': 4, 'titulo': 'CT-0004 · Polo pique', 'detalle': 'Respondida', 'ruta': '/mis-cotizaciones?abrir=4'}],
    }),
    'POST /chat/hilos/1/mensajes': (200, {'retenido': true, 'message': 'Tu mensaje tiene datos de contacto y pasó a revisión.'}),
  });

// ---------- APP-3: parte comercial del fabricante ----------

const usuarioFabricante = {
  'id': 9,
  'nombre': 'Rosa Quispe',
  'correo': 'rosa@confecciones.test',
  'rol': {'clave': 'fabricante', 'nombre': 'Fabricante', 'tipo': 'fabricante'},
  'empresa': {'tipo': 'fabricante', 'id': 1, 'razon_social': 'Confecciones Prueba SAC', 'estado': 'Aprobado'},
  'dos_pasos_activo': false,
  'inactividad_minutos': 30,
};

const menuFabricante = {
  'secciones': [
    {
      'seccion': 'Mi negocio',
      'items': [
        {'clave': 'inicio', 'titulo': 'Inicio', 'ruta': '/inicio', 'icono': 'Home'},
        {'clave': 'mis_productos', 'titulo': 'Mis productos', 'ruta': '/mis-productos', 'icono': 'Shirt'},
        {'clave': 'solicitudes', 'titulo': 'Solicitudes', 'ruta': '/solicitudes', 'icono': 'FileText'},
        {'clave': 'muestras', 'titulo': 'Muestras', 'ruta': '/muestras', 'icono': 'PackageCheck'},
        {'clave': 'perfil_fabricante', 'titulo': 'Perfil del fabricante', 'ruta': '/perfil-fabricante', 'icono': 'Factory'},
        {'clave': 'mis_pagos', 'titulo': 'Mis pagos y saldos', 'ruta': '/mis-pagos', 'icono': 'Wallet'},
        {'clave': 'mis_casos', 'titulo': 'Reclamos y devoluciones', 'ruta': '/mis-casos', 'icono': 'AlertCircle'},
        {'clave': 'planificacion', 'titulo': 'Planificación y capacidad', 'ruta': '/planificacion', 'icono': 'Calendar'},
        {'clave': 'mis_clientes', 'titulo': 'Mis clientes', 'ruta': '/mis-clientes', 'icono': 'Users'},
      ],
    },
  ],
  'inicio': '/inicio',
};

const inicioFabricante = {
  'tipo': 'fabricante',
  'empresa': {'razon_social': 'Confecciones Prueba SAC', 'rubro': 'Polos', 'punto_produccion': 'Lima'},
  'plan': {'nombre': 'Básico', 'nivel_recomendacion': 1, 'video_max_segundos': 60, 'limite_productos': 3},
  'indicadores': {
    'solicitudes': 1,
    'ordenes_activas': 0,
    'ordenes': 0,
    'productos': 2,
    'limite_productos': 3,
    'plan': 'Básico',
    'calificacion': {'promedio': null, 'opiniones': 0, 'entregados': 0},
  },
  'ventas_por_mes': [],
  'mas_vistos': [],
  'solicitudes': [],
  'referidos': {
    'puntos': 0,
    'nivel': {'nivel': 'Aliado', 'calificados': 0, 'siguiente': 3},
    'proximo': null,
    'premio_hasta': null,
    'plan': 'Básico',
    'plan_base': null,
  },
};

Map<String, dynamic> miProducto({int id = 1, String nombre = 'Polo pique', String estado = 'Publicado', String? motivo}) => {
      'id': id,
      'nombre': nombre,
      'categoria': 'Polos',
      'precio': 4.8,
      'pedido_minimo': 120,
      'video_segundos': 30,
      'estado': estado,
      'motivo_rechazo': motivo,
      'imagen': null,
    };

Map<String, dynamic> misProductos({int limite = 3}) => {
      'uso': {'plan': 'Básico', 'productos': 2, 'limite_productos': limite, 'video_max_segundos': 60},
      'categorias': [{'id': 1, 'nombre': 'Polos'}, {'id': 2, 'nombre': 'Casacas'}],
      'productos': [miProducto(), miProducto(id: 2, nombre: 'Casaca denim', estado: 'Rechazado', motivo: 'La foto principal está borrosa.')],
    };

const productoEditable = {
  'id': 2,
  'nombre': 'Casaca denim',
  'categoria_id': 2,
  'precio_unitario': '12.50',
  'precio_incluye_impuesto': false,
  'pedido_minimo': 40,
  'tallas': 'S–XL',
  'composicion': 'Denim 12 oz',
  'gramaje': null,
  'tejido': null,
  'cuidado': null,
  'capacidad_mensual': 2000,
  'dias_produccion': 25,
  'estado': 'Rechazado',
  'motivo_rechazo': 'La foto principal está borrosa.',
  'video_duracion_segundos': null,
  'imagenes': [],
  'video': null,
  'variantes': [
    {'color': 'Azul', 'talla': 'M', 'stock': 50},
    {'color': 'Azul', 'talla': 'L', 'stock': 0},
  ],
};

Map<String, dynamic> solicitud({String estado = 'Solicitada', bool contraoferta = false}) => {
      ...cotizacion(estado: estado),
      'comprador': 'Comercial Uno C.A.',
      'ciudad': 'Caracas',
      'precio': estado == 'Solicitada' ? null : 5.1,
      'total': estado == 'Solicitada' ? null : 3060,
      'escalas': estado == 'Solicitada' ? [] : [{'desde': 120, 'precio': 5.3}],
      'modalidades': null,
      'contraoferta_pendiente': contraoferta,
      'contraoferta': contraoferta ? {'precio': 4.85, 'precio_incluye_impuesto': false, 'comentario': 'Recompra mensual', 'estado': 'Pendiente'} : null,
      'pedido_minimo': 120,
      'escalas_sugeridas': estado == 'Solicitada'
          ? [{'desde': 120, 'hasta': 359, 'precio': 4.8}, {'desde': 360, 'hasta': 959, 'precio': 4.61}, {'desde': 960, 'hasta': null, 'precio': 4.42}]
          : null,
      'condiciones_pago': ['50 % anticipo · 50 % contra despacho', '70 % anticipo · 30 % contra despacho', '100 % anticipo'],
      'validez_por_defecto': 15,
    };

/// Respuestas de un fabricante con productos y solicitudes.
Map<String, (int, Object?)> apiFabricante({Map<String, dynamic>? detalleSolicitud}) => {
      'GET /auth/yo': (200, usuarioFabricante),
      'GET /menu': (200, menuFabricante),
      'GET /inicio': (200, inicioFabricante),
      'GET /menu/contadores': (200, {'solicitudes': 1}),
      'GET /notificaciones': (200, {'no_leidas': 0, 'items': []}),
      'GET /mis-productos': (200, misProductos()),
      'GET /mis-productos/2': (200, productoEditable),
      'POST /mis-productos': (201, {'message': 'Producto enviado a revisión de JCB.'}),
      'POST /mis-productos/2': (200, {'message': 'Producto actualizado y enviado a revisión.'}),
      'PATCH /mis-productos/1/pausa': (200, {'message': 'Producto pausado.', 'estado': 'Pausado'}),
      'DELETE /mis-productos/1': (200, {'message': 'Producto eliminado. Puede restaurarse desde la papelera de JCB.'}),
      'GET /catalogo/1': (200, {...ficha, 'es_propio': true}),
      'GET /cotizaciones': (200, {
        'estados': ['Solicitada', 'Respondida', 'Aceptada', 'Rechazada', 'Vencida'],
        'cotizaciones': [
          {...solicitud(), 'id': 4},
          {...solicitud(estado: 'Respondida', contraoferta: true), 'id': 5, 'codigo': 'CT-0005'},
        ],
      }),
      'GET /cotizaciones/4': (200, detalleSolicitud ?? solicitud()),
      'GET /cotizaciones/5': (200, {...solicitud(estado: 'Respondida', contraoferta: true), 'id': 5, 'codigo': 'CT-0005'}),
      'POST /cotizaciones/4/responder': (200, {'message': 'Cotización enviada: US\$ 4.80 por unidad para 600 u.'}),
      'POST /cotizaciones/5/contraoferta/resolver': (200, {'message': 'Precio actualizado.'}),
      'GET /mi-empresa': (200, {
        'tipo': 'fabricante',
        'razon_social': 'Confecciones Prueba SAC',
        'identificador': '20123456789',
        'etiqueta_identificador': 'RUC',
        'rubro': 'Polos',
        'punto_produccion': 'Lima, Ate',
        'ciudad': 'Lima',
        'estado': 'Aprobado',
        'fecha_alta': '2026-01-15',
        'plan': {'nombre': 'Básico', 'limite_productos': 3, 'video_max_segundos': 60},
        'documentos': [],
      }),
    };

// ---------- APP-4: operación ----------

Map<String, dynamic> filaOrden({int id = 1, String codigo = 'OC-2612-001', int hito = 2, String riesgo = 'en_plazo', num total = 3060, int casos = 0}) => {
      'id': id,
      'codigo': codigo,
      'fecha': '2026-12-01T10:00:00Z',
      'comprador': 'Comercial Uno C.A.',
      'fabricante': 'Confecciones Prueba SAC',
      'producto': 'Polo pique',
      'imagen': null,
      'cantidad': 600,
      'total': total,
      'modalidad': 'A',
      'hito': hito,
      'etapa': ['Pendiente de anticipo', 'Anticipo confirmado', 'Producción iniciada', 'Control de calidad', 'Despachado desde Gamarra', 'Recibido en JCB', 'Entregado al comprador'][hito],
      'entrega_prometida': '2026-12-24',
      'riesgo': {'tipo': riesgo, 'etiqueta': riesgo == 'atrasada' ? 'Atrasada 5 d' : 'En plazo', 'dias': 0},
      'casos_en_curso': casos,
      'cancelada': false,
    };

Map<String, dynamic> expediente({String parte = 'comprador', int hito = 0, bool terminos = true, Map<String, dynamic>? permisos}) => {
      'id': 1,
      'codigo': 'OC-2612-001',
      'fecha': '2026-12-01T10:00:00Z',
      'parte': parte,
      'cotizacion': 'CT-0001',
      'cotizacion_id': 1,
      'producto': {'nombre': 'Polo pique', 'categoria': 'Polos', 'tallas': 'S–L', 'imagen': null},
      'comprador': {'razon_social': 'Comercial Uno C.A.', 'ciudad': 'Caracas', 'plan': 'Business'},
      'fabricante': {'razon_social': 'Confecciones Prueba SAC', 'rubro': 'Polos', 'calificacion': {'promedio': 5, 'opiniones': 1, 'entregados': 2}},
      'cantidad': 600,
      'incoterm': 'FOB Callao',
      'condicion_pago': '50 % anticipo · 50 % contra despacho',
      'plazo_dias': 24,
      'modalidad': {'clave': 'A', 'nombre': 'A · Intermediación', 'porcentaje': parte == 'comprador' ? 6 : null, 'monto_jcb': parte == 'comprador' ? 183.6 : null},
      'montos': {'precio_unitario': 5.1, 'valor_mercaderia': parte == 'fabricante' ? 3060 : null, 'total_comprador': parte == 'comprador' ? 3243.6 : null},
      'hito': hito,
      'etapa': hito == 0 ? 'Pendiente de anticipo' : 'Producción iniciada',
      'logistica': 'En fabricante',
      'riesgo': {'tipo': hito == 0 ? 'anticipo' : 'en_plazo', 'etiqueta': hito == 0 ? 'Pendiente de anticipo' : 'En plazo', 'dias': 0},
      'entrega_prometida': '2026-12-24',
      'anticipo': null,
      'anticipo_sugerido': parte == 'comprador' ? 1621.8 : null,
      'porcentaje_anticipo': 50,
      'hitos': [
        for (var n = 1; n <= 6; n++)
          {'numero': n, 'nombre': 'Hito $n', 'responsable': n >= 2 && n <= 4 ? 'Fabricante' : 'JCB', 'plan': '2026-12-${(n * 4).toString().padLeft(2, '0')}', 'real': n <= hito ? '2026-12-0$n' : null, 'desvio': null, 'estado': n <= hito ? 'Completado' : (n == hito + 1 ? 'En curso' : 'Pendiente')},
      ],
      'evidencias': [],
      'casos': [],
      'cancelada_at': null,
      'recepcion': null,
      'calificacion': null,
      'terminos': {
        'textos': ['El precio, la cantidad y el plazo acordados quedan fijos desde la aceptación.', 'La modalidad comercial (A o B) queda bloqueada y no puede cambiarse.'],
        'horas_incidencia': 48,
        'aceptaciones': {'comprador': terminos ? null : {'fecha': '2026-12-01T10:00:00Z'}, 'fabricante': null},
      },
      'pagos': parte == 'fabricante'
          ? null
          : {
              'filas': [
                {'concepto': 'Anticipo (50 %)', 'vence': '2026-12-03', 'monto': 1621.8, 'estado': 'Pendiente', 'detalle': null},
                {'concepto': 'Saldo contra despacho (50 %)', 'vence': '2026-12-15', 'monto': 1621.8, 'estado': 'Programado', 'detalle': null},
              ],
              'cubierto': 0,
              'pendiente': 3243.6,
            },
      'historial': [
        {'fecha': '2026-12-01T10:00:00-05:00', 'texto': 'Orden creada al aceptar la cotización CT-0001', 'quien': 'Comprador', 'tipo': 'orden'},
      ],
      'documentos': [
        {'clave': 'proforma', 'nombre': 'Proforma de la cotización CT-0001', 'disponible': true, 'tipo': 'pdf'},
        {'clave': 'guia_remision', 'nombre': 'Guía de remisión Gamarra', 'disponible': false, 'tipo': 'pdf'},
      ],
      'permisos': {
        'hito_siguiente': null,
        'aceptar_terminos': terminos,
        'subir_evidencia': false,
        'casos': {'Reclamo': null, 'Devolución': 'Disponible desde el despacho.', 'Cancelación': null},
        'registrar_anticipo': parte == 'comprador' && hito == 0,
        'registrar_saldo': false,
        'calificar': false,
        'chat': true,
        ...?permisos,
      },
    };

Map<String, dynamic> anticipo({int id = 1, String estado = 'En verificación', num monto = 1621.8, String? orden}) => {
      'id': id,
      'codigo': 'AN-000$id',
      'comprador': 'Comercial Uno C.A.',
      'monto': monto,
      'moneda': 'USD',
      'referencia': 'TRX-$id',
      'fecha_pago': '2026-12-02',
      'estado': estado,
      'orden': orden,
      'orden_id': null,
      'orden_sugerida': 'OC-2612-001',
      'orden_sugerida_id': 1,
      'comprobante': id == 1,
      'comprobante_nombre': 'transferencia.pdf',
      'acciones': [],
      'fecha': '2026-12-02T10:00:00Z',
    };

Map<String, dynamic> filaCaso({int id = 1, String estado = 'Abierto', String tipo = 'Reclamo'}) => {
      'id': id,
      'codigo': 'CS-000$id',
      'tipo': tipo,
      'estado': estado,
      'orden': {'id': 1, 'codigo': 'OC-2612-001', 'cancelada': false},
      'comprador': 'Comercial Uno C.A.',
      'fabricante': 'Confecciones Prueba SAC',
      'area': 'Comercial',
      'plazo': '2026-12-20',
      'vencido': false,
      'fecha': '2026-12-05T10:00:00Z',
    };

/// Respuestas de la operación, para el comprador o el fabricante.
Map<String, (int, Object?)> apiOperacion({bool fabricante = false, Map<String, dynamic>? detalle}) => {
      ...(fabricante ? apiFabricante() : apiComercial()),
      'GET /ordenes': (200, {
        'parte': fabricante ? 'fabricante' : 'comprador',
        'etapas': [],
        'indicadores': {},
        'ordenes': [filaOrden(), filaOrden(id: 2, codigo: 'OC-2612-002', hito: 3, riesgo: 'atrasada', total: 1000, casos: 1), filaOrden(id: 3, codigo: 'OC-2612-003', hito: 6, total: 500)],
      }),
      'GET /ordenes/1': (200, detalle ?? expediente(parte: fabricante ? 'fabricante' : 'comprador')),
      'POST /ordenes/1/terminos': (200, {'message': 'Términos aceptados.'}),
      'POST /ordenes/1/hitos': (200, {'message': 'Hito registrado: Control de calidad.'}),
      'POST /ordenes/1/casos': (201, {'message': 'Caso CS-0009 registrado. Plazo de respuesta: 18/12/2026.', 'id': 9}),
      'GET /ordenes/1/documentos/proforma': (200, '%PDF-simulado'),
      'GET /anticipos': (200, {
        'estados': ['Pendiente', 'En verificación', 'Confirmado', 'Comprometido', 'Aplicado', 'Reembolsado', 'Cerrado'],
        'indicadores': {},
        'anticipos': [anticipo(), anticipo(id: 2, estado: 'Aplicado', monto: 500, orden: 'OC-2612-003')],
        'ordenes_pendientes': [
          {'id': 1, 'codigo': 'OC-2612-001', 'producto': 'Polo pique', 'total': 3243.6, 'sugerido': 1621.8, 'porcentaje': 50},
        ],
      }),
      'POST /anticipos': (201, {'message': 'Anticipo AN-0003 registrado. JCB verificará el pago.', 'id': 3}),
      'GET /estado-cuenta': (200, {
        'comprador': 'Comercial Uno C.A.',
        'indicadores': {'anticipos_confirmados': 500, 'ordenes': 3743.6, 'cantidad_ordenes': 2, 'saldo_por_pagar': 3243.6, 'saldo_a_favor': 0},
        'movimientos': [
          {'fecha': '2026-12-01', 'concepto': 'Orden OC-2612-001 · Polo pique', 'estado': 'Pendiente de anticipo', 'cargo': 3243.6, 'abono': 0, 'saldo': 3243.6, 'no_suma': false},
          {'fecha': '2026-12-02', 'concepto': 'Anticipo AN-0001 · TRX-1', 'estado': 'En verificación', 'cargo': 0, 'abono': 0, 'saldo': 3243.6, 'no_suma': true},
        ],
      }),
      'GET /mis-pagos': (200, {
        'indicadores': {'por_cobrar': 2000, 'cobrado': 1060, 'ajustes': -50, 'en_camino': 0},
        'ordenes': [
          {
            'id': 1,
            'codigo': 'OC-2612-001',
            'etapa': 'Producción iniciada',
            'modalidad': 'A',
            'orden_nacional': null,
            'valor': 3060,
            'ajustes': -50,
            'total': 3010,
            'pagado': 1060,
            'saldo': 1950,
            'estado': 'Por pagar',
            'pagos': [
              {'id': 7, 'fecha': '2026-12-04', 'monto': 1060, 'referencia': 'BCP-77', 'concepto': 'Adelanto', 'comprobante': true, 'comprobante_nombre': 'pago.pdf'},
            ],
            'detalle_ajustes': [
              {'codigo': 'AJ-0001', 'monto': -50, 'motivo': 'Diferencia de calidad', 'detalle': '10 prendas', 'fecha': '2026-12-05'},
            ],
          },
        ],
      }),
      'GET /pagos-fabricante/comprobantes/7': (200, '%PDF-simulado'),
      'GET /casos': (200, {'data': [filaCaso(), filaCaso(id: 2, estado: 'Resuelto', tipo: 'Devolución')], 'resumen': {}, 'tipos': [], 'estados': []}),
      'GET /casos/opciones': (200, [
        {'id': 1, 'codigo': 'OC-2612-001', 'producto': 'Polo pique', 'etapa': 'Producción iniciada', 'tipos': {'Reclamo': null, 'Devolución': 'Disponible desde el despacho.', 'Cancelación': null}},
      ]),
      'GET /casos/1': (200, {
        ...filaCaso(tipo: fabricante ? 'Cancelación' : 'Reclamo'),
        'motivo': 'Faltan 10 prendas en la talla M.',
        'abierto_por': 'comprador',
        'autor': null,
        'resolucion': null,
        'resuelto_at': null,
        'monto_reembolso': null,
        'requiere_fabricante': fabricante,
        'fabricante_acepta': null,
        'reembolso': null,
        'mensajes': [
          {'id': 1, 'parte': 'jcb', 'texto': 'Revisamos el caso.', 'fecha': '2026-12-06T10:00:00Z', 'autor': null, 'adjunto': null},
        ],
        'areas': [],
        'acciones': {'responder': true, 'responder_cancelacion': fabricante},
      }),
      'POST /casos/1/mensajes': (201, {'message': 'Mensaje enviado.'}),
      'POST /casos/1/cancelacion/responder': (200, {'message': 'Respuesta registrada. JCB decidirá la cancelación.'}),
      'GET /planificacion': (200, {
        'parte': 'fabricante',
        'etapas': [],
        'cronograma': [
          {
            'id': 1,
            'codigo': 'OC-2612-001',
            'producto': 'Polo pique',
            'cantidad': 600,
            'comprador': null,
            'fabricante': 'Confecciones Prueba SAC',
            'hito': 2,
            'riesgo': {'tipo': 'atrasada', 'etiqueta': 'Atrasada 5 d', 'dias': 5},
            'hitos': [
              {'numero': 1, 'plan': '2026-12-02', 'real': '2026-12-02'},
              {'numero': 2, 'plan': '2026-12-05', 'real': null},
            ],
          },
        ],
        'capacidad': [
          {'fabricante': 'Confecciones Prueba SAC', 'plan': 'Básico', 'en_produccion': 600, 'capacidad': 2000, 'uso': 30, 'nivel': 'normal'},
        ],
        'entregas': [
          {'id': 1, 'codigo': 'OC-2612-001', 'producto': 'Polo pique', 'fecha': '2026-12-24', 'etapa': 'Producción iniciada', 'riesgo': {'tipo': 'atrasada', 'etiqueta': 'Atrasada 5 d', 'dias': 5}},
        ],
      }),
      'GET /mis-proveedores': (200, [
        {
          'id': 1,
          'razon_social': 'Confecciones Prueba SAC',
          'rubro': 'Polos',
          'plan': 'Básico',
          'calificacion': {'promedio': 4.5, 'opiniones': 2, 'entregados': 2},
          'ordenes': 1,
          'total': 3243.6,
          'detalle': [
            {'id': 1, 'codigo': 'OC-2612-001', 'producto': 'Polo pique', 'cantidad': 600, 'precio': 5.41, 'puede_recomprar': true},
          ],
        },
      ]),
      'POST /mis-proveedores/recompra/1': (201, {'message': 'Cotización CT-0010 enviada con la misma cantidad.', 'id': 10}),
      'GET /mis-clientes': (200, [
        {'id': 1, 'razon_social': 'Comercial Uno C.A.', 'ciudad': 'Caracas', 'ordenes': 2, 'valor': 4060, 'ultima_orden': '2026-12-01'},
      ]),
    };

// ---------- APP-5: cuenta y red ----------

const miEmpresaComprador = {
  'tipo': 'comprador',
  'razon_social': 'Comercial Uno C.A.',
  'contacto': 'Ana Pérez',
  'correo': 'compras@comercial.test',
  'telefono': '0212-555',
  'ciudad': 'Caracas',
  'estado': 'Activo',
  'fecha_alta': '2026-01-10',
  'plan': {'id': 2, 'nombre': 'Business', 'descripcion': 'Para importadores frecuentes'},
  'identificador': 'J-12345678-9',
  'etiqueta_identificador': 'RIF',
  'pais': 'Venezuela',
  'documentos': [
    {'tipo_id': 1, 'tipo': 'RIF', 'clave': 'rif', 'documento': {'id': 5, 'nombre': 'rif.pdf', 'estado': 'Verificado', 'subido_at': '2026-01-10T10:00:00Z'}},
  ],
};

/// GET /publico/privacidad (config/privacidad.php, resumida).
const politicaPublica = {
  'borrador': true,
  'titulo': 'Política de privacidad de JCB CONECTA',
  'actualizada': '2026-12-11',
  'responsable': {'nombre': 'JCB Export & Import Corporation S.A.C.', 'ruc': '[RUC]', 'direccion': '[dirección]', 'correo': '[correo de privacidad]'},
  'secciones': [
    {'titulo': '1. Quién trata tus datos', 'parrafos': ['JCB es responsable de los datos personales que se registran en la web y en la app.']},
    {'titulo': '8. Cómo eliminar tu cuenta', 'parrafos': ['En la app o en la web: Mi cuenta, pestaña Seguridad, «Eliminar mi cuenta».']},
  ],
};

Map<String, (int, Object?)> apiCuenta({bool fabricante = false}) => {
      ...(fabricante ? apiFabricante() : apiComercial()),
      'GET /menu': (200, {
        ...(fabricante ? menuFabricante : menuComprador),
        'secciones': [
          ...((fabricante ? menuFabricante : menuComprador)['secciones'] as List),
          {
            'seccion': 'Cuenta y red',
            'items': [
              {'clave': 'cuenta', 'titulo': 'Mi cuenta y seguridad', 'ruta': '/mi-cuenta', 'icono': 'UserCog'},
              {'clave': 'membresia', 'titulo': 'Mi membresía', 'ruta': '/mi-membresia', 'icono': 'Award'},
              {'clave': 'recomienda', 'titulo': 'Recomienda y gana', 'ruta': '/recomienda', 'icono': 'Gift'},
              if (fabricante) {'clave': 'mi_publicidad', 'titulo': 'Mi publicidad', 'ruta': '/mi-publicidad', 'icono': 'Megaphone'},
              if (fabricante) {'clave': 'verificacion', 'titulo': 'Mi verificación', 'ruta': '/mi-verificacion', 'icono': 'BadgeCheck'},
              // El comprador ya tiene «Ayuda y soporte» en su menú.
              if (fabricante) {'clave': 'ayuda', 'titulo': 'Ayuda y soporte', 'ruta': '/ayuda', 'icono': 'LifeBuoy'},
            ],
          },
        ],
      }),
      if (!fabricante) 'GET /mi-empresa': (200, miEmpresaComprador),
      'PUT /mi-empresa': (200, {'message': 'Datos guardados.'}),
      'PUT /cuenta/perfil': (200, {'message': 'Datos guardados.'}),
      'GET /cuenta/preferencias': (200, [
        {'evento': 'cotizacion_respondida', 'etiqueta': 'Cotización respondida', 'app': true, 'correo': true},
        {'evento': 'hito', 'etiqueta': 'Avance de una orden', 'app': true, 'correo': false},
      ]),
      'PUT /cuenta/preferencias': (200, {'message': 'Preferencias guardadas.'}),
      'GET /cuenta/whatsapp': (200, {'numero': null, 'aceptado_at': null, 'activo': true, 'prueba': true}),
      'PUT /cuenta/whatsapp': (200, {'message': 'Listo: recibirás por WhatsApp los avisos que elijas.'}),
      'PUT /cuenta/password': (200, {'message': 'Contraseña actualizada. Se cerraron tus otras sesiones.'}),
      'GET /cuenta/sesiones': (200, [
        {'id': 1, 'dispositivo': 'Android · app', 'ip': '10.0.0.2', 'actividad_at': '2026-12-11T10:00:00Z', 'actual': true},
        {'id': 2, 'dispositivo': 'Chrome · Windows', 'ip': '10.0.0.3', 'actividad_at': '2026-12-10T10:00:00Z', 'actual': false},
      ]),
      'DELETE /cuenta/sesiones/2': (200, {'message': 'Sesión cerrada.'}),
      'POST /cuenta/dos-pasos': (200, {'secreto': 'ABCDEF1234567890', 'otpauth': 'otpauth://totp/JCB:ana?secret=ABCDEF1234567890'}),
      'POST /cuenta/dos-pasos/confirmar': (200, {'message': 'Verificación en dos pasos activada.'}),
      'GET /cuenta/privacidad': (200, {'version': '1', 'texto': 'Tratamos tus datos para operar la plataforma.', 'aceptado_at': null}),
      'POST /cuenta/privacidad': (200, {'message': 'Política de privacidad aceptada.', 'aceptado_at': '2026-12-11T10:00:00Z'}),
      'GET /publico/privacidad': (200, politicaPublica),
      'GET /cuenta/eliminar': (200, {'puede': true, 'pendientes': <Object>[]}),
      'DELETE /cuenta': (200, {'message': 'Tu cuenta fue eliminada. Se cerraron todas tus sesiones.'}),
      'GET /mi-empresa/direcciones': (200, [
        {'id': 1, 'nombre': 'Almacén Caracas', 'direccion': 'Av. Principal 10, Caracas', 'principal': true},
      ]),
      'POST /mi-empresa/direcciones': (201, {'message': 'Dirección agregada.'}),
      'GET /mi-membresia': (200, {
        'plan_actual_id': 2,
        'plan_pagado_id': 2,
        'plan_hasta': '2027-01-10',
        'plan_inicial': 'Básico',
        'premio_hasta': null,
        'plan_base': null,
        'planes': [
          {'id': 1, 'nombre': 'Básico', 'precio_sin_impuesto': 0, 'descripcion': 'Para empezar', 'recomendaciones': 'Básicas'},
          {'id': 2, 'nombre': 'Business', 'precio_sin_impuesto': 49, 'descripcion': 'Para importadores frecuentes', 'recomendaciones': 'Avanzadas'},
          {'id': 3, 'nombre': 'Premium', 'precio_sin_impuesto': 99, 'descripcion': 'Sin límites', 'recomendaciones': 'Prioritarias'},
        ],
        'cobro_pendiente': null,
        'cobros': [
          {'id': 7, 'codigo': 'CB-0007', 'concepto': 'membresia', 'plan': 'Business', 'meses': 1, 'precio': 49, 'descuento': 0, 'monto': 49, 'moneda': 'PEN',
            'tipo_cambio': 3.75, 'monto_moneda': 183.75, 'estado': 'Aprobado', 'referencia': 'BCP-1', 'comprobante': true,
            'vigente_desde': '2026-12-11', 'vigente_hasta': '2027-01-10', 'fecha': '2026-12-11T10:00:00Z'},
        ],
        'meses': [1, 3, 6, 12],
        'tipo_cambio': {'valor': 3.75, 'fecha': '2026-12-11'},
        'pago': 'BCP US\$ 191-0000000-1-00 · JCB SAC.',
      }),
      'POST /mi-membresia/calcular': (200, {
        'precio': 99, 'descuento': 0, 'monto': 99, 'moneda': 'USD', 'tipo_cambio': null, 'monto_moneda': 99, 'cupon': null, 'periodo': {'desde': '2026-12-11', 'hasta': '2027-01-10'},
      }),
      'GET /mi-publicidad': (200, {
        'contrataciones': [
          {'id': 1, 'codigo': 'PB-0001', 'espacio': 'Banner del catálogo', 'ubicacion': 'banner', 'categoria': null, 'desde': '2026-12-11', 'hasta': '2026-12-17',
            'dias': 7, 'estado': 'Activo', 'cobro': {'id': 9, 'codigo': 'CB-0009', 'monto': 70, 'moneda': 'USD', 'monto_moneda': 70, 'estado': 'Aprobado', 'comprobante': true}},
          {'id': 2, 'codigo': 'PB-0002', 'espacio': 'Primeros resultados de búsqueda', 'ubicacion': 'busqueda', 'categoria': null, 'desde': '2026-12-20', 'hasta': '2026-12-26',
            'dias': 7, 'estado': 'Solicitado', 'cobro': {'id': 10, 'codigo': 'CB-0010', 'monto': 35, 'moneda': 'USD', 'monto_moneda': 35, 'estado': 'Pendiente', 'comprobante': true}},
        ],
        'espacios': [
          {'id': 1, 'ubicacion': 'banner', 'nombre': 'Banner del catálogo', 'descripcion': 'Arriba del catálogo.', 'cupos': 3, 'precio_dia': 10, 'ocupados_hoy': 1},
          {'id': 2, 'ubicacion': 'categoria', 'nombre': 'Destacado por categoría', 'descripcion': 'Primera marca de la categoría.', 'cupos': 1, 'precio_dia': 8, 'ocupados_hoy': 0},
        ],
        'categorias': [{'id': 1, 'nombre': 'Polos'}],
        'dias': [7, 15, 30],
        'dias_adelante': 60,
        'aprobado': true,
        'tipo_cambio': null,
        'pago': null,
      }),
      'POST /mi-publicidad/calcular': (200, {'precio': 56, 'descuento': 0, 'monto': 56, 'moneda': 'USD', 'tipo_cambio': null, 'monto_moneda': 56, 'cupon': null}),
      'POST /mi-publicidad/2/cancelar': (200, {'message': 'Publicidad PB-0002 cancelada.'}),
      'GET /recomienda': (200, {
        'codigo': 'JCB7K2',
        'enlace': 'https://jcbconecta.test/registro?ref=JCB7K2',
        'puntos': 350,
        'nivel': {'nivel': 'Aliado', 'calificados': 1, 'siguiente': 3},
        'puntos_comprador': 300,
        'puntos_fabricante': 200,
        'vencimiento_meses': 12,
        'plan': 'Business',
        'plan_base': null,
        'premio_hasta': null,
        'referidos': [
          {'id': 1, 'nombre': 'Textiles Andes', 'tipo': 'Fabricante', 'contacto': null, 'estado': 'Calificado', 'puntos': 200, 'fecha': '2026-11-02'},
          {'id': 2, 'nombre': 'Moda Oriente', 'tipo': 'Comprador', 'contacto': null, 'estado': 'Registrado', 'puntos': 0, 'fecha': '2026-12-01'},
        ],
        'premios': [
          {'id': 1, 'nombre': '1 mes del plan superior', 'puntos': 300, 'tipo': 'upgrade', 'meses': 1, 'dias': null},
          {'id': 2, 'nombre': '3 meses del plan superior', 'puntos': 800, 'tipo': 'upgrade', 'meses': 3, 'dias': null},
        ],
        'canjes': [],
      }),
      'POST /recomienda': (201, {'message': 'Recomendación enviada. Te avisaremos cuando avance.'}),
      'POST /recomienda/canje': (200, {'message': 'Listo: ahora tienes el plan Premium hasta el 11/01/2027.'}),
      'GET /mi-empresa/verificacion': (200, {
        'estado': 'Aprobado',
        'documentos': [
          {'tipo_id': 1, 'tipo': 'RUC', 'clave': 'ruc', 'documento': {'id': 7, 'nombre': 'ruc.pdf', 'estado': 'Verificado', 'subido_at': '2026-01-10T10:00:00Z'}},
          {'tipo_id': 2, 'tipo': 'Licencia municipal', 'clave': 'licencia', 'documento': null, 'indicaciones': ['Vigente y a nombre de la empresa.'], 'modelo': '/registro/plantillas/licencia', 'modelo_nombre': 'Formato de licencia'},
        ],
        'documentos_verificados': 1,
        'criterios': [
          {'nombre': 'Calidad de confección', 'puntaje': 4},
          {'nombre': 'Capacidad', 'puntaje': null},
        ],
      }),
      'GET /registro/plantillas/licencia': (200, 'pdf'),
      'POST /mi-empresa/documentos': (201, {'message': 'Documento enviado a revisión.'}),
      'GET /ayuda': (200, {
        'soporte': false,
        'faq': [
          {'pregunta': '¿Qué es TRADE PROTECT?', 'respuesta': 'Tu anticipo se libera por hitos.'},
          {'pregunta': '¿Cómo cambio mi plan?', 'respuesta': 'Desde Mi membresía.'},
        ],
        'primeros_pasos': [
          {'paso': 1, 'texto': 'Completa los datos de tu empresa', 'completado': true},
          {'paso': 2, 'texto': 'Explora el catálogo y guarda favoritos', 'completado': false},
        ],
        'tickets': [
          {
            'id': 3,
            'codigo': 'TK-0003',
            'asunto': 'No veo mi orden',
            'estado': 'Respondido',
            'fecha': '2026-12-09T10:00:00Z',
            'autor': 'Ana Pérez',
            'empresa': 'Comercial Uno C.A.',
            'mensajes': [
              {'id': 1, 'de_jcb': false, 'mensaje': 'No veo la orden OC-2612-001.', 'autor': 'Ana Pérez', 'fecha': '2026-12-09T10:00:00Z'},
              {'id': 2, 'de_jcb': true, 'mensaje': 'Ya está visible.', 'autor': 'Soporte JCB', 'fecha': '2026-12-09T11:00:00Z'},
            ],
          },
        ],
      }),
      'POST /ayuda/pasos/2': (200, {'message': 'Primeros pasos actualizados.'}),
      'GET /asistente/temas': (200, {'temas': [{'id': 1, 'pregunta': '¿Cómo funciona el anticipo?'}, {'id': 7, 'pregunta': '¿Cómo pago o renuevo mi plan?'}]}),
      'POST /asistente/preguntar': (200, {'consulta_id': 40, 'encontrada': false, 'pregunta': null,
        'respuesta': 'No encontré una respuesta para eso. Prueba con otras palabras o habla con un asesor de JCB.'}),
      'POST /asistente/consultas/40/derivar': (201, {'message': 'Listo: abrimos el ticket TK-0009. Un asesor de JCB te responderá en «Ayuda y soporte».', 'ticket_id': 9}),
      'POST /asistente/consultas/41/valorar': (200, {'message': 'Gracias por tu respuesta.'}),
      'POST /ayuda/tickets/3/mensajes': (200, {'message': 'Respuesta enviada.'}),
    };

/// Respuestas sin sesión para crear una cuenta.
Map<String, (int, Object?)> apiRegistro() => {
      'GET /publico/privacidad': (200, politicaPublica),
      'GET /registro/opciones': (200, {
        'comprador': {
          'pais': 'Venezuela',
          'identificador': 'RIF',
          'documentos_persona': {
            'Perú': ['DNI', 'Pasaporte'],
            'Venezuela': ['Cédula', 'Pasaporte'],
          },
          'ayuda_documento': {'Cédula': 'Escribe la cédula con V o E, por ejemplo V-12345678.'},
          'documentos': [
            {'clave': 'carta_comprador', 'nombre': 'Carta de responsabilidad de servicios', 'obligatorio': true, 'modelo': '/registro/plantillas/carta_comprador', 'modelo_nombre': 'Carta de responsabilidad', 'indicaciones': ['Firmada por el representante legal.']},
            {'clave': 'foto_local', 'nombre': 'Foto de la tienda o local', 'obligatorio': false},
          ],
        },
        'fabricante': {
          'pais': 'Perú',
          'identificador': 'RUC',
          'documentos': [
            {'clave': 'ficha_ruc', 'nombre': 'Ficha RUC', 'obligatorio': true},
          ],
        },
      }),
      'POST /registro/carta': (200, 'pdf'),
      'GET /registro/terminos': (200, 'pdf'),
      'POST /registro': (201, {'message': 'Solicitud enviada. JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.'}),
    };
