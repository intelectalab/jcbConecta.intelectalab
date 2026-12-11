import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';
import 'dart:io';

import '../core/api.dart';
import '../datos/fabricante.dart';
import 'comercial.dart';
import 'datos.dart';

/// Proveedores de la parte comercial del fabricante (APP-3). Equivalen a useMisProductos, useMiEmpresa y a la
/// parte del fabricante de useCotizaciones en la web.

final misProductosProvider = FutureProvider.autoDispose<MisProductos>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mis-productos');
  return MisProductos.desdeJson(r.data!);
});

final miProductoProvider = FutureProvider.autoDispose.family<ProductoEditable, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mis-productos/$id');
  return ProductoEditable.desdeJson(r.data!);
});

final miEmpresaProvider = FutureProvider.autoDispose<MiEmpresa>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/mi-empresa');
  return MiEmpresa.desdeJson(r.data!);
});

// ---------- Fotos y videos del teléfono ----------

/// Elige fotos y videos de la galería o la cámara. Las pruebas lo reemplazan por uno simulado.
final selectorArchivosProvider = Provider<SelectorArchivos>((ref) => SelectorDelTelefono());

abstract class SelectorArchivos {
  /// Fotos de la galería (hasta [maximo]).
  Future<List<ArchivoElegido>> fotosDeGaleria(int maximo);

  /// Una foto tomada con la cámara.
  Future<ArchivoElegido?> fotoDeCamara();

  /// Un video de la galería.
  Future<ArchivoElegido?> video();

  /// Duración del video en segundos (null si no se pudo leer; el servidor la vuelve a medir).
  Future<int?> duracion(ArchivoElegido video);
}

class SelectorDelTelefono implements SelectorArchivos {
  final _picker = ImagePicker();

  // Las fotos se reducen antes de subirlas: el límite del servidor es 5 MB por foto.
  static const _ladoMaximo = 2400.0;
  static const _calidad = 85;

  /// El selector entrega las fotos reducidas como «scaled_36.jpg»: se nombran con la fecha para reconocerlas.
  ArchivoElegido _de(XFile f) {
    if (!f.name.startsWith('scaled_') && !f.name.startsWith('image_picker')) return ArchivoElegido(ruta: f.path, nombre: f.name);
    final ext = f.name.contains('.') ? f.name.substring(f.name.lastIndexOf('.')) : '.jpg';
    final a = DateTime.now();
    String dos(int n) => n.toString().padLeft(2, '0');
    return ArchivoElegido(ruta: f.path, nombre: 'foto_${a.year}${dos(a.month)}${dos(a.day)}_${dos(a.hour)}${dos(a.minute)}${dos(a.second)}$ext');
  }

  @override
  Future<List<ArchivoElegido>> fotosDeGaleria(int maximo) async {
    if (maximo <= 0) return const [];
    final fotos = maximo == 1
        ? [?await _picker.pickImage(source: ImageSource.gallery, maxWidth: _ladoMaximo, maxHeight: _ladoMaximo, imageQuality: _calidad)]
        : await _picker.pickMultiImage(limit: maximo, maxWidth: _ladoMaximo, maxHeight: _ladoMaximo, imageQuality: _calidad);
    return fotos.take(maximo).map(_de).toList();
  }

  @override
  Future<ArchivoElegido?> fotoDeCamara() async {
    final f = await _picker.pickImage(source: ImageSource.camera, maxWidth: _ladoMaximo, maxHeight: _ladoMaximo, imageQuality: _calidad);
    return f == null ? null : _de(f);
  }

  @override
  Future<ArchivoElegido?> video() async {
    final f = await _picker.pickVideo(source: ImageSource.gallery);
    return f == null ? null : _de(f);
  }

  @override
  Future<int?> duracion(ArchivoElegido video) async {
    final c = VideoPlayerController.file(File(video.ruta));
    try {
      await c.initialize().timeout(const Duration(seconds: 15));
      return c.value.duration.inSeconds;
    } catch (_) {
      return null;
    } finally {
      await c.dispose();
    }
  }
}

// ---------- Acciones ----------

final fabricanteProvider = Provider<AccionesFabricante>((ref) => AccionesFabricante(ref));

/// Acciones del fabricante. Cada una devuelve el mensaje de la API y actualiza lo que cambió; los errores se
/// relanzan para que la pantalla muestre el mensaje y los errores por campo.
class AccionesFabricante {
  AccionesFabricante(this._ref);
  final Ref _ref;

  Dio get _dio => _ref.read(dioProvider);

  String _mensaje(Response<Map<String, dynamic>> r, String porDefecto) => r.data?['message'] as String? ?? porDefecto;

  void _productosCambiaron([int? id]) {
    _ref.invalidate(misProductosProvider);
    if (id != null) {
      _ref.invalidate(miProductoProvider(id));
      _ref.invalidate(fichaProvider(id));
    }
    _ref.invalidate(contadoresProvider);
  }

  /// Sube un producto (id null) o guarda los cambios. Va como formulario con archivos, igual que la web (E19:
  /// los campos vacíos se envían para poder borrar un dato opcional; los booleanos como 1/0).
  Future<String> guardarProducto(int? id, DatosProducto d) async {
    final datos = FormData();
    d.campos.forEach((k, v) => datos.fields.add(MapEntry(k, v)));
    for (final f in d.fotosNuevas) {
      datos.files.add(MapEntry('imagenes[]', await MultipartFile.fromFile(f.ruta, filename: f.nombre)));
    }
    for (final q in d.quitarFotos) {
      datos.fields.add(MapEntry('quitar_imagenes[]', '$q'));
    }
    if (d.video != null) {
      datos.files.add(MapEntry('video', await MultipartFile.fromFile(d.video!.ruta, filename: d.video!.nombre)));
      if (d.videoSegundos != null) datos.fields.add(MapEntry('video_duracion_segundos', '${d.videoSegundos}'));
    }
    if (id != null && d.quitarVideo && d.video == null) datos.fields.add(const MapEntry('quitar_video', '1'));
    for (final (i, v) in d.variantes.indexed) {
      datos.fields
        ..add(MapEntry('variantes[$i][color]', v.color))
        ..add(MapEntry('variantes[$i][talla]', v.talla))
        ..add(MapEntry('variantes[$i][stock]', '${v.stock}'));
    }
    final r = await _dio.post<Map<String, dynamic>>(
      id == null ? '/mis-productos' : '/mis-productos/$id',
      data: datos,
      // Un video de hasta 100 MB puede tardar con una conexión móvil.
      options: Options(sendTimeout: const Duration(minutes: 10), receiveTimeout: const Duration(minutes: 2)),
    );
    _productosCambiaron(id);
    return _mensaje(r, id == null ? 'Producto enviado a revisión de JCB.' : 'Producto actualizado.');
  }

  Future<String> alternarPausa(int id) async {
    final r = await _dio.patch<Map<String, dynamic>>('/mis-productos/$id/pausa');
    _productosCambiaron(id);
    return _mensaje(r, 'Listo.');
  }

  Future<String> eliminarProducto(int id) async {
    final r = await _dio.delete<Map<String, dynamic>>('/mis-productos/$id');
    _productosCambiaron();
    return _mensaje(r, 'Producto eliminado.');
  }

  Future<String> _sobreCotizacion(int id, String accion, Object datos) async {
    final r = await _dio.post<Map<String, dynamic>>('/cotizaciones/$id/$accion', data: datos);
    _ref.invalidate(cotizacionProvider(id));
    _ref.invalidate(cotizacionesProvider);
    _ref.invalidate(contadoresProvider);
    return _mensaje(r, 'Listo.');
  }

  /// Responde una solicitud con precios por escala de volumen, plazo, validez y condición de pago.
  Future<String> responderCotizacion(int id, Map<String, dynamic> datos) => _sobreCotizacion(id, 'responder', datos);

  /// Acepta la contraoferta del comprador (el precio cambia) o mantiene el precio.
  Future<String> resolverContraoferta(int id, {required bool aceptar}) => _sobreCotizacion(id, 'contraoferta/resolver', {'aceptar': aceptar});
}
