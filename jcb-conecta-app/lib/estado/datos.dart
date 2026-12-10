import 'dart:async';
import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../datos/modelos.dart';
import 'auth.dart';

/// Proveedores de datos de la base (APP-1). Las pantallas leen estos proveedores, nunca la API directo
/// (misma regla E35 de la web: pantallas → hooks → servicios).

/// Se recalcula al cambiar de usuario, así nada de una sesión anterior queda a la vista.
final _usuarioIdProvider = Provider<int?>((ref) => ref.watch(sesionProvider.select((s) => s.usuario?.id)));

final menuProvider = FutureProvider<Menu>((ref) async {
  ref.watch(_usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/menu');
  return Menu.desdeJson(r.data!);
});

/// Inicio del comprador o del fabricante (GET /inicio). Se deja como Map: cada tarjeta lee sus campos.
final inicioProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  ref.watch(_usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/inicio');
  return r.data!;
});

/// Pendientes por módulo (GET /menu/contadores), para los puntos de las pestañas y del menú.
final contadoresProvider = FutureProvider<Map<String, int>>((ref) async {
  ref.watch(_usuarioIdProvider);
  final r = await ref.read(dioProvider).get<dynamic>('/menu/contadores');
  final d = r.data;
  if (d is! Map) return const {};
  return d.map((k, v) => MapEntry(k.toString(), (v as num).toInt()));
});

/// Notificaciones de la campana. Se actualizan cada minuto mientras hay sesión.
final notificacionesProvider = AsyncNotifierProvider<NotificacionesNotifier, Notificaciones>(NotificacionesNotifier.new);

class NotificacionesNotifier extends AsyncNotifier<Notificaciones> {
  Timer? _reloj;

  @override
  Future<Notificaciones> build() async {
    final id = ref.watch(_usuarioIdProvider);
    _reloj?.cancel();
    ref.onDispose(() => _reloj?.cancel());
    if (id == null) return const Notificaciones();
    _reloj = Timer.periodic(const Duration(minutes: 1), (_) => actualizar());
    return _cargar();
  }

  Future<Notificaciones> _cargar() async {
    final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/notificaciones');
    return Notificaciones.desdeJson(r.data!);
  }

  Future<void> actualizar() async {
    try {
      state = AsyncData(await _cargar());
      ref.invalidate(contadoresProvider);
    } catch (_) {
      // se reintenta en el siguiente minuto
    }
  }

  Future<void> marcarLeidas() async {
    await ref.read(dioProvider).post('/notificaciones/leer-todas');
    await actualizar();
  }
}

/// Autoayuda de las pantallas de empresas. Es el mismo contenido de la web
/// (src/ayuda/contenido/empresas.js), exportado con tool/exportar_ayuda.mjs.
final ayudaProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final texto = await rootBundle.loadString('assets/ayuda/empresas.json');
  return jsonDecode(texto) as Map<String, dynamic>;
});

/// Ayuda de un módulo para el tipo de empresa; null si la pantalla aún no tiene.
Ayuda? ayudaDe(Map<String, dynamic> contenido, String clave, String? tipo) {
  final c = contenido[clave];
  if (c is! Map<String, dynamic>) return null;
  if (c['proposito'] != null) return Ayuda.desdeJson(c);
  final variante = c[tipo] ?? c['comprador'] ?? c['fabricante'];
  return variante is Map<String, dynamic> ? Ayuda.desdeJson(variante) : null;
}

/// Acciones que no son lecturas: se exponen como funciones del proveedor.
final accionesProvider = Provider<Acciones>((ref) => Acciones(ref));

class Acciones {
  Acciones(this._ref);
  final Ref _ref;

  /// «Escribir a soporte» desde la ayuda de una pantalla. Devuelve el mensaje de la API.
  Future<String> abrirTicket(String asunto, String mensaje) async {
    final r = await _ref.read(dioProvider).post<Map<String, dynamic>>('/ayuda/tickets', data: {'asunto': asunto, 'mensaje': mensaje});
    return r.data?['message'] as String? ?? 'Enviamos tu consulta a soporte.';
  }
}
