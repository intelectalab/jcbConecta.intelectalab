import 'package:dio/dio.dart';

/// Mensaje legible de un error de la API (mismo criterio que utils/errores.js de la web):
/// primer error de validación, si no el mensaje general, si no un texto por defecto.
String mensajeError(Object error, [String porDefecto = 'Ocurrió un error. Inténtalo de nuevo.']) {
  if (error is DioException) {
    final datos = error.response?.data;
    if (datos is Map) {
      final errores = datos['errors'];
      if (errores is Map && errores.isNotEmpty) {
        final primero = errores.values.first;
        if (primero is List && primero.isNotEmpty) return primero.first.toString();
      }
      if (datos['message'] is String && (datos['message'] as String).isNotEmpty) return datos['message'] as String;
    }
    if (error.response == null) return 'No hay conexión con el servidor.';
  }
  return porDefecto;
}

/// Errores de validación por campo: {campo: mensaje}.
Map<String, String> erroresCampos(Object error) {
  if (error is DioException) {
    final datos = error.response?.data;
    if (datos is Map && datos['errors'] is Map) {
      return (datos['errors'] as Map).map((k, v) => MapEntry(k.toString(), v is List && v.isNotEmpty ? v.first.toString() : v.toString()));
    }
  }
  return const {};
}
