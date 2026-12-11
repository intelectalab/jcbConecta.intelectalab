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
        {'clave': 'muestras', 'titulo': 'Muestras', 'ruta': '/muestras', 'icono': 'PackageCheck'},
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
