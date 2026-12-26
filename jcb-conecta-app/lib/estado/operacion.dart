import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../core/api.dart';
import '../datos/fabricante.dart';
import '../datos/operacion.dart';
import 'comercial.dart';
import 'datos.dart';

/// Proveedores de la operación (APP-4). Equivalen a useOrdenes, useAnticipos, useEstadoCuenta, useMisPagos,
/// useCasos, usePlanificacion y useCuentaComercial de la web.

final ordenesProvider = FutureProvider.autoDispose<ListaOrdenes>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/ordenes');
  return ListaOrdenes.desdeJson(r.data!);
});

final expedienteProvider = FutureProvider.autoDispose.family<Expediente, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/ordenes/$id');
  return Expediente.desdeJson(r.data!);
});

final misAnticiposProvider = FutureProvider.autoDispose<MisAnticipos>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/anticipos');
  return MisAnticipos.desdeJson(r.data!);
});

final estadoCuentaProvider = FutureProvider.autoDispose<EstadoCuenta>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/estado-cuenta');
  return EstadoCuenta.desdeJson(r.data!);
});

final misPagosProvider = FutureProvider.autoDispose<MisPagos>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mis-pagos');
  return MisPagos.desdeJson(r.data!);
});

final casosProvider = FutureProvider.autoDispose<ListaCasos>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/casos');
  return ListaCasos.desdeJson(r.data!);
});

final casoProvider = FutureProvider.autoDispose.family<DetalleCaso, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/casos/$id');
  return DetalleCaso.desdeJson(r.data!);
});

/// Órdenes donde el usuario puede abrir un caso, con los tipos disponibles en cada una.
final opcionesCasoProvider = FutureProvider.autoDispose<List<({int id, String codigo, String producto, Map<String, String?> tipos})>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/casos/opciones');
  return (r.data ?? const [])
      .whereType<Map<String, dynamic>>()
      .map((o) => (
            id: o['id'] as int,
            codigo: o['codigo'] as String? ?? '',
            producto: o['producto'] as String? ?? '',
            tipos: (o['tipos'] as Map? ?? const {}).map((k, v) => MapEntry(k.toString(), v as String?)),
          ))
      .toList();
});

final planificacionProvider = FutureProvider.autoDispose<Planificacion>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/planificacion');
  return Planificacion.desdeJson(r.data!);
});

final proveedoresProvider = FutureProvider.autoDispose<List<Proveedor>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/mis-proveedores');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(Proveedor.desdeJson).toList();
});

final clientesProvider = FutureProvider.autoDispose<List<Cliente>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/mis-clientes');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(Cliente.desdeJson).toList();
});

// ---------- Archivos: elegir documentos y abrir los que envía la API ----------

/// Elige un PDF o una imagen del teléfono (comprobantes, informe de calidad, adjuntos de un caso).
final selectorDocumentoProvider = Provider<Future<ArchivoElegido?> Function()>((ref) => () async {
      final r = await FilePicker.pickFiles(type: FileType.custom, allowedExtensions: const ['pdf', 'jpg', 'jpeg', 'png', 'webp']);
      final f = r.firstOrNull;
      return f?.path == null ? null : ArchivoElegido(ruta: f!.path!, nombre: f.name);
    });

/// Guarda el archivo descargado en la carpeta temporal y abre el menú del teléfono para verlo, guardarlo o
/// enviarlo. Las pruebas lo reemplazan.
final compartirArchivoProvider = Provider<Future<void> Function(List<int> bytes, String nombre)>((ref) => (bytes, nombre) async {
      final dir = await getTemporaryDirectory();
      final ruta = '${dir.path}${Platform.pathSeparator}${nombre.replaceAll(RegExp(r'[\\/:*?"<>|]'), '_')}';
      await File(ruta).writeAsBytes(bytes);
      await SharePlus.instance.share(ShareParams(files: [XFile(ruta)], title: nombre));
    });

/// Mensaje de un error cuyo cuerpo llegó como bytes (descargas): lo convierte para que lo lea mensajeError.
Object _errorLegible(Object e) {
  if (e is DioException && e.response?.data is List<int>) {
    try {
      final datos = jsonDecode(utf8.decode(e.response!.data as List<int>));
      return DioException(requestOptions: e.requestOptions, response: Response(requestOptions: e.requestOptions, statusCode: e.response!.statusCode, data: datos));
    } catch (_) {}
  }
  return e;
}

// ---------- Acciones ----------

final operacionProvider = Provider<AccionesOperacion>((ref) => AccionesOperacion(ref));

/// Acciones de la operación. Cada una devuelve el mensaje de la API y actualiza lo que cambió; los errores se
/// relanzan para que la pantalla muestre el mensaje y los errores por campo.
class AccionesOperacion {
  AccionesOperacion(this._ref);
  final Ref _ref;

  Dio get _dio => _ref.read(dioProvider);
  String _mensaje(Response<Map<String, dynamic>> r, String porDefecto) => r.data?['message'] as String? ?? porDefecto;

  void _ordenCambio(int id) {
    _ref.invalidate(expedienteProvider(id));
    _ref.invalidate(ordenesProvider);
    _ref.invalidate(contadoresProvider);
  }

  /// Descarga un archivo de la API (documento de la orden, comprobante, adjunto, estado de cuenta) y lo abre con el
  /// menú del teléfono. [nombre] incluye la extensión.
  /// Con [datos] la descarga se pide por POST (carta del registro con los datos ya escritos).
  Future<void> abrirArchivo(String ruta, String nombre, {Map<String, String>? datos}) async {
    try {
      final opciones = Options(responseType: ResponseType.bytes, receiveTimeout: const Duration(minutes: 2));
      final r = datos == null ? await _dio.get<List<int>>(ruta, options: opciones) : await _dio.post<List<int>>(ruta, data: datos, options: opciones);
      await _ref.read(compartirArchivoProvider)(r.data ?? const [], nombre);
    } catch (e) {
      throw _errorLegible(e);
    }
  }

  /// Registra el siguiente hito (fabricante: producción, control de calidad y despacho).
  Future<String> avanzarHito(int ordenId, int numero) async {
    final r = await _dio.post<Map<String, dynamic>>('/ordenes/$ordenId/hitos', data: {'numero': numero});
    _ordenCambio(ordenId);
    _ref.invalidate(planificacionProvider);
    return _mensaje(r, 'Hito registrado.');
  }

  Future<String> aceptarTerminos(int ordenId) async {
    final r = await _dio.post<Map<String, dynamic>>('/ordenes/$ordenId/terminos', data: {'acepto': true});
    _ordenCambio(ordenId);
    return _mensaje(r, 'Términos aceptados.');
  }

  /// Foto, video o informe en PDF de la producción (fabricante).
  Future<String> subirEvidencia(int ordenId, ArchivoElegido archivo) async {
    final datos = FormData.fromMap({'archivo': await MultipartFile.fromFile(archivo.ruta, filename: archivo.nombre)});
    final r = await _dio.post<Map<String, dynamic>>('/ordenes/$ordenId/evidencias', data: datos,
        options: Options(sendTimeout: const Duration(minutes: 10), receiveTimeout: const Duration(minutes: 2)));
    _ordenCambio(ordenId);
    return _mensaje(r, 'Evidencia cargada.');
  }

  Future<String> calificar(int ordenId, int estrellas, String? comentario) async {
    final r = await _dio.post<Map<String, dynamic>>('/ordenes/$ordenId/calificacion', data: {'estrellas': estrellas, 'comentario': comentario});
    _ordenCambio(ordenId);
    return _mensaje(r, 'Gracias por calificar al fabricante.');
  }

  /// Anticipo del comprador (transferencia ya hecha): monto, referencia, fecha, orden y comprobante opcional.
  Future<String> registrarAnticipo({required num monto, required String referencia, required String fechaPago, int? ordenId, ArchivoElegido? comprobante}) async {
    final datos = FormData.fromMap({
      'monto': '$monto',
      'referencia': referencia,
      'fecha_pago': fechaPago,
      'orden_id': ?ordenId?.toString(),
      if (comprobante != null) 'comprobante': await MultipartFile.fromFile(comprobante.ruta, filename: comprobante.nombre),
    });
    final r = await _dio.post<Map<String, dynamic>>('/anticipos', data: datos);
    _ref.invalidate(misAnticiposProvider);
    _ref.invalidate(estadoCuentaProvider);
    if (ordenId != null) _ordenCambio(ordenId);
    return _mensaje(r, 'Anticipo registrado. JCB verificará el pago.');
  }

  /// Abre un reclamo, una devolución o una cancelación sobre la orden.
  Future<String> abrirCaso(int ordenId, {required String tipo, required String motivo, String? asunto, String? prioridad, int? cantidadAfectada, ArchivoElegido? evidencia}) async {
    final datos = FormData.fromMap({
      'tipo': tipo,
      'motivo': motivo,
      'asunto': ?asunto,
      'prioridad': ?prioridad,
      'cantidad_afectada': ?cantidadAfectada?.toString(),
      if (evidencia != null) 'evidencia': await MultipartFile.fromFile(evidencia.ruta, filename: evidencia.nombre),
    });
    final r = await _dio.post<Map<String, dynamic>>('/ordenes/$ordenId/casos', data: datos);
    _ref.invalidate(casosProvider);
    _ref.invalidate(opcionesCasoProvider);
    _ordenCambio(ordenId);
    return _mensaje(r, 'Caso registrado.');
  }

  Future<String> responderCaso(int casoId, String texto, {ArchivoElegido? adjunto}) async {
    final datos = FormData.fromMap({
      'texto': texto,
      if (adjunto != null) 'adjunto': await MultipartFile.fromFile(adjunto.ruta, filename: adjunto.nombre),
    });
    final r = await _dio.post<Map<String, dynamic>>('/casos/$casoId/mensajes', data: datos);
    _ref.invalidate(casoProvider(casoId));
    return _mensaje(r, 'Mensaje enviado.');
  }

  /// El fabricante acepta o no la cancelación que pidió el comprador; JCB decide después.
  Future<String> responderCancelacion(int casoId, {required bool acepta, String? comentario}) async {
    final r = await _dio.post<Map<String, dynamic>>('/casos/$casoId/cancelacion/responder', data: {'acepta': acepta, 'comentario': comentario});
    _ref.invalidate(casoProvider(casoId));
    _ref.invalidate(casosProvider);
    return _mensaje(r, 'Respuesta registrada.');
  }

  /// Recompra: nueva cotización al mismo fabricante con la misma cantidad.
  Future<String> recomprar(int ordenId) async {
    final r = await _dio.post<Map<String, dynamic>>('/mis-proveedores/recompra/$ordenId');
    _ref.invalidate(cotizacionesProvider);
    _ref.invalidate(usoCotizacionesProvider);
    return _mensaje(r, 'Cotización enviada.');
  }
}

/// Seguimiento de exportación del comprador (F2-4): sus órdenes con el tracking de su consolidado.
final seguimientoProvider = FutureProvider.autoDispose<List<OrdenSeguimiento>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/seguimiento-exportacion');
  return (r.data?['ordenes'] as List? ?? const []).whereType<Map<String, dynamic>>().map(OrdenSeguimiento.desdeJson).toList();
});
