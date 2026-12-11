import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../datos/cuenta.dart';
import '../datos/fabricante.dart';
import 'auth.dart';
import 'datos.dart';
import 'fabricante.dart';

/// Proveedores de cuenta y red (APP-5). Equivalen a useMiCuenta, useMiMembresia, useRecomienda, useMiVerificacion,
/// useSoporte y useRegistro de la web.

final sesionesProvider = FutureProvider.autoDispose<List<SesionActiva>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/cuenta/sesiones');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(SesionActiva.desdeJson).toList();
});

final preferenciasProvider = FutureProvider.autoDispose<List<PreferenciaAviso>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/cuenta/preferencias');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(PreferenciaAviso.desdeJson).toList();
});

final direccionesProvider = FutureProvider.autoDispose<List<Direccion>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/mi-empresa/direcciones');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(Direccion.desdeJson).toList();
});

final privacidadProvider = FutureProvider.autoDispose<Privacidad>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/cuenta/privacidad');
  return Privacidad.desdeJson(r.data!);
});

final eliminacionProvider = FutureProvider.autoDispose<EstadoEliminacion>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/cuenta/eliminar');
  return EstadoEliminacion.desdeJson(r.data!);
});

/// Pública: se ve también sin sesión (desde Ingresar y Crear cuenta).
final politicaProvider = FutureProvider.autoDispose<PoliticaPrivacidad>((ref) async {
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/publico/privacidad');
  return PoliticaPrivacidad.desdeJson(r.data!);
});

final membresiaProvider = FutureProvider.autoDispose<Membresia>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mi-membresia');
  return Membresia.desdeJson(r.data!);
});

final recomiendaProvider = FutureProvider.autoDispose<Recomienda>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/recomienda');
  return Recomienda.desdeJson(r.data!);
});

final verificacionProvider = FutureProvider.autoDispose<Verificacion>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mi-empresa/verificacion');
  return Verificacion.desdeJson(r.data!);
});

/// Documentos de la empresa (GET /mi-empresa: el comprador no tiene «Mi verificación»).
final documentosEmpresaProvider = FutureProvider.autoDispose<List<DocumentoEmpresa>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mi-empresa');
  return (r.data?['documentos'] as List? ?? const []).whereType<Map<String, dynamic>>().map(DocumentoEmpresa.desdeJson).toList();
});

final ayudaSoporteProvider = FutureProvider.autoDispose<Ayuda>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/ayuda');
  return Ayuda.desdeJson(r.data!);
});

/// Opciones públicas del registro (sin sesión): país, identificador y documentos de cada tipo de empresa.
final opcionesRegistroProvider = FutureProvider.autoDispose<Map<String, OpcionesRegistro>>((ref) async {
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/registro/opciones');
  return (r.data ?? const {}).map((k, v) => MapEntry(k, OpcionesRegistro.desdeJson(v as Map<String, dynamic>)));
});

// ---------- Acciones ----------

final cuentaProvider = Provider<AccionesCuenta>((ref) => AccionesCuenta(ref));

/// Acciones de cuenta y red. Cada una devuelve el mensaje de la API; los errores se relanzan para que la pantalla
/// muestre el mensaje y los errores por campo.
class AccionesCuenta {
  AccionesCuenta(this._ref);
  final Ref _ref;

  Dio get _dio => _ref.read(dioProvider);
  String _m(Response<dynamic> r, String porDefecto) => (r.data is Map ? (r.data as Map)['message'] as String? : null) ?? porDefecto;

  Future<String> guardarNombre(String nombre) async {
    final r = await _dio.put<Map<String, dynamic>>('/cuenta/perfil', data: {'nombre': nombre});
    await _ref.read(sesionProvider.notifier).recargarUsuario();
    return _m(r, 'Datos guardados.');
  }

  /// Datos de contacto de la empresa (PUT /mi-empresa). El fabricante también envía el punto de producción.
  Future<String> guardarEmpresa(Map<String, dynamic> datos) async {
    final r = await _dio.put<Map<String, dynamic>>('/mi-empresa', data: datos);
    _ref.invalidate(miEmpresaProvider);
    return _m(r, 'Datos guardados.');
  }

  Future<String> cambiarPassword({required String actual, required String nueva, required String confirmacion}) async {
    final r = await _dio.put<Map<String, dynamic>>('/cuenta/password', data: {'password_actual': actual, 'password': nueva, 'password_confirmation': confirmacion});
    _ref.invalidate(sesionesProvider);
    return _m(r, 'Contraseña actualizada.');
  }

  Future<String> cerrarSesion(int id) async {
    final r = await _dio.delete<Map<String, dynamic>>('/cuenta/sesiones/$id');
    _ref.invalidate(sesionesProvider);
    return _m(r, 'Sesión cerrada.');
  }

  Future<ConfigDosPasos> iniciarDosPasos() async {
    final r = await _dio.post<Map<String, dynamic>>('/cuenta/dos-pasos');
    return ConfigDosPasos.desdeJson(r.data!);
  }

  Future<String> confirmarDosPasos(String codigo) async {
    final r = await _dio.post<Map<String, dynamic>>('/cuenta/dos-pasos/confirmar', data: {'codigo': codigo});
    await _ref.read(sesionProvider.notifier).recargarUsuario();
    return _m(r, 'Verificación en dos pasos activada.');
  }

  Future<String> desactivarDosPasos(String password) async {
    final r = await _dio.delete<Map<String, dynamic>>('/cuenta/dos-pasos', data: {'password': password});
    await _ref.read(sesionProvider.notifier).recargarUsuario();
    return _m(r, 'Verificación en dos pasos desactivada.');
  }

  Future<String> guardarPreferencias(List<PreferenciaAviso> preferencias) async {
    final r = await _dio.put<Map<String, dynamic>>('/cuenta/preferencias', data: {'preferencias': [for (final p in preferencias) p.json]});
    _ref.invalidate(preferenciasProvider);
    return _m(r, 'Preferencias guardadas.');
  }

  Future<String> aceptarPrivacidad() async {
    final r = await _dio.post<Map<String, dynamic>>('/cuenta/privacidad');
    _ref.invalidate(privacidadProvider);
    return _m(r, 'Política de privacidad aceptada.');
  }

  /// P-79: elimina la cuenta. La API ya cerró todas las sesiones: aquí solo se borra la sesión guardada.
  Future<String> eliminarCuenta(String password, String confirmacion) async {
    final r = await _dio.delete<Map<String, dynamic>>('/cuenta', data: {'password': password, 'confirmacion': confirmacion});
    final mensaje = _m(r, 'Tu cuenta fue eliminada.');
    await _ref.read(sesionProvider.notifier).olvidar(mensaje);
    return mensaje;
  }

  Future<String> agregarDireccion(String nombre, String? direccion) async {
    final r = await _dio.post<Map<String, dynamic>>('/mi-empresa/direcciones', data: {'nombre': nombre, 'direccion': direccion});
    _ref.invalidate(direccionesProvider);
    return _m(r, 'Dirección agregada.');
  }

  Future<String> hacerPrincipal(int id) async {
    final r = await _dio.patch<Map<String, dynamic>>('/mi-empresa/direcciones/$id/principal');
    _ref.invalidate(direccionesProvider);
    return _m(r, 'Dirección principal actualizada.');
  }

  Future<String> solicitarPlan(int planId) async {
    final r = await _dio.post<Map<String, dynamic>>('/mi-membresia/solicitud', data: {'plan_id': planId});
    _ref.invalidate(membresiaProvider);
    return _m(r, 'Solicitud enviada.');
  }

  Future<String> recomendar({required String nombre, required String tipo, String? contacto}) async {
    final r = await _dio.post<Map<String, dynamic>>('/recomienda', data: {'nombre': nombre, 'tipo': tipo, 'contacto': contacto});
    _ref.invalidate(recomiendaProvider);
    return _m(r, 'Recomendación enviada.');
  }

  Future<String> canjear(int premioId) async {
    final r = await _dio.post<Map<String, dynamic>>('/recomienda/canje', data: {'premio_id': premioId});
    _ref.invalidate(recomiendaProvider);
    _ref.invalidate(membresiaProvider);
    _ref.invalidate(inicioProvider);
    return _m(r, 'Premio aplicado.');
  }

  /// Sube (o reemplaza) un documento de la empresa para que JCB lo revise.
  Future<String> subirDocumento(String tipo, ArchivoElegido archivo) async {
    final datos = FormData.fromMap({'tipo': tipo, 'archivo': await MultipartFile.fromFile(archivo.ruta, filename: archivo.nombre)});
    final r = await _dio.post<Map<String, dynamic>>('/mi-empresa/documentos', data: datos);
    _ref.invalidate(verificacionProvider);
    _ref.invalidate(documentosEmpresaProvider);
    return _m(r, 'Documento enviado a revisión.');
  }

  Future<String> abrirTicket(String asunto, String mensaje) async {
    final r = await _dio.post<Map<String, dynamic>>('/ayuda/tickets', data: {'asunto': asunto, 'mensaje': mensaje});
    _ref.invalidate(ayudaSoporteProvider);
    return _m(r, 'Ticket creado.');
  }

  Future<String> responderTicket(int id, String mensaje) async {
    final r = await _dio.post<Map<String, dynamic>>('/ayuda/tickets/$id/mensajes', data: {'mensaje': mensaje});
    _ref.invalidate(ayudaSoporteProvider);
    return _m(r, 'Respuesta enviada.');
  }

  Future<void> alternarPaso(int paso) async {
    await _dio.post<Map<String, dynamic>>('/ayuda/pasos/$paso');
    _ref.invalidate(ayudaSoporteProvider);
  }

  /// Crear cuenta (sin sesión). [campos] con los nombres de la API; [documentos] por clave de tipo de documento.
  Future<String> registrar(Map<String, String> campos, Map<String, ArchivoElegido> documentos) async {
    final datos = FormData();
    campos.forEach((k, v) => datos.fields.add(MapEntry(k, v)));
    for (final e in documentos.entries) {
      datos.files.add(MapEntry('documentos[${e.key}]', await MultipartFile.fromFile(e.value.ruta, filename: e.value.nombre)));
    }
    final r = await _dio.post<Map<String, dynamic>>('/registro', data: datos, options: Options(sendTimeout: const Duration(minutes: 5)));
    return _m(r, 'Solicitud enviada.');
  }
}
