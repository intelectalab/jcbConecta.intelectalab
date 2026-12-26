import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../datos/carrito.dart';
import 'comercial.dart';
import 'datos.dart';

/// Carrito que termina en cotización (V7). Equivale al hook useCarrito de la web.
final carritoProvider = FutureProvider.autoDispose<Carrito>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/carrito');
  return Carrito.desdeJson(r.data ?? const {});
});

final accionesCarritoProvider = Provider<AccionesCarrito>((ref) => AccionesCarrito(ref));

/// Cada acción devuelve el mensaje de la API y actualiza el carrito. Los errores se relanzan a la pantalla.
class AccionesCarrito {
  AccionesCarrito(this._ref);
  final Ref _ref;

  Dio get _dio => _ref.read(dioProvider);

  String _listo(Response<Map<String, dynamic>> r, String porDefecto) {
    _ref.invalidate(carritoProvider);
    _ref.invalidate(contadoresProvider);
    return r.data?['message'] as String? ?? porDefecto;
  }

  Future<String> agregar(Map<String, dynamic> datos) async => _listo(await _dio.post('/carrito', data: datos), 'Producto agregado al carrito.');

  Future<String> actualizar(int id, Map<String, dynamic> datos) async => _listo(await _dio.patch('/carrito/$id', data: datos), 'Carrito actualizado.');

  Future<String> quitar(int id) async => _listo(await _dio.delete('/carrito/$id'), 'Producto quitado del carrito.');

  Future<String> enviar(Map<String, dynamic> datos) async {
    final mensaje = _listo(await _dio.post('/carrito/enviar', data: datos), 'Enviamos tus cotizaciones.');
    _ref.invalidate(usoCotizacionesProvider);
    _ref.invalidate(cotizacionesProvider);
    return mensaje;
  }
}
