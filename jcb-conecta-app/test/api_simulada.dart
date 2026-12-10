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
