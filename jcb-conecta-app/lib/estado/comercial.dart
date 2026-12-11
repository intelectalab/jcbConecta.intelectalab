import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../datos/comercial.dart';
import 'datos.dart';

/// Proveedores de la parte comercial (APP-2). Equivalen a los hooks useCatalogo, useFicha, useCotizaciones,
/// useMuestras y useChat de la web: las pantallas leen estos proveedores y llaman a [ComercialAcciones].

// ---------- Catálogo ----------

/// Filtros que aplica la API al catálogo: texto, categoría, fabricante, precio máximo y orden.
class FiltrosCatalogo {
  const FiltrosCatalogo({this.texto = '', this.categoriaId, this.fabricanteId, this.precioMax, this.orden = 'recomendados'});

  final String texto;
  final int? categoriaId;
  final int? fabricanteId;
  final int? precioMax;
  final String orden; // recomendados | precio_asc | precio_desc

  /// Filtros en uso (el orden no cuenta como filtro).
  int get activos => [texto.trim().isNotEmpty, categoriaId != null, fabricanteId != null, precioMax != null].where((x) => x).length;

  Map<String, dynamic> get parametros => {
        if (texto.trim().isNotEmpty) 'q': texto.trim(),
        'categoria_id': ?categoriaId,
        'fabricante_id': ?fabricanteId,
        'precio_max': ?precioMax,
        'orden': orden,
      };

  FiltrosCatalogo copiar({String? texto, int? Function()? categoriaId, int? Function()? fabricanteId, int? Function()? precioMax, String? orden}) => FiltrosCatalogo(
        texto: texto ?? this.texto,
        categoriaId: categoriaId != null ? categoriaId() : this.categoriaId,
        fabricanteId: fabricanteId != null ? fabricanteId() : this.fabricanteId,
        precioMax: precioMax != null ? precioMax() : this.precioMax,
        orden: orden ?? this.orden,
      );

  /// Limpia los filtros y conserva el orden.
  FiltrosCatalogo limpio() => FiltrosCatalogo(orden: orden);
}

final filtrosCatalogoProvider = NotifierProvider<FiltrosCatalogoNotifier, FiltrosCatalogo>(FiltrosCatalogoNotifier.new);

class FiltrosCatalogoNotifier extends Notifier<FiltrosCatalogo> {
  @override
  FiltrosCatalogo build() {
    ref.watch(usuarioIdProvider);
    return const FiltrosCatalogo();
  }

  void cambiar(FiltrosCatalogo f) => state = f;
}

final catalogoProvider = FutureProvider.autoDispose<Catalogo>((ref) async {
  ref.watch(usuarioIdProvider);
  final filtros = ref.watch(filtrosCatalogoProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/catalogo', queryParameters: filtros.parametros);
  return Catalogo.desdeJson(r.data!);
});

final recomendadosProvider = FutureProvider.autoDispose<List<Producto>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/recomendados');
  return Producto.lista(r.data);
});

final favoritosProvider = FutureProvider.autoDispose<List<Producto>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/favoritos');
  return Producto.lista(r.data);
});

final fabricantesProvider = FutureProvider.autoDispose<List<Fabricante>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/fabricantes-verificados');
  return Fabricante.lista(r.data);
});

final fichaProvider = FutureProvider.autoDispose.family<Ficha, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/catalogo/$id');
  return Ficha.desdeJson(r.data!);
});

final perfilFabricanteProvider = FutureProvider.autoDispose.family<PerfilFabricante, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/fabricantes-verificados/$id');
  return PerfilFabricante.desdeJson(r.data!);
});

/// Favoritos cambiados en esta sesión (id → valor). Las listas ya cargadas los muestran sin volver a pedirse.
final favoritosCambiadosProvider = NotifierProvider<FavoritosCambiados, Map<int, bool>>(FavoritosCambiados.new);

class FavoritosCambiados extends Notifier<Map<int, bool>> {
  @override
  Map<int, bool> build() {
    ref.watch(usuarioIdProvider);
    return const {};
  }

  void marcar(int id, bool valor) => state = {...state, id: valor};
}

// ---------- Cotizaciones y muestras ----------

final cotizacionesProvider = FutureProvider.autoDispose<({List<Cotizacion> cotizaciones, List<String> estados})>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/cotizaciones');
  final d = r.data!;
  return (
    cotizaciones: (d['cotizaciones'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Cotizacion.desdeJson).toList(),
    estados: (d['estados'] as List? ?? const []).map((e) => e.toString()).toList(),
  );
});

final cotizacionProvider = FutureProvider.autoDispose.family<Cotizacion, int>((ref, id) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/cotizaciones/$id');
  return Cotizacion.desdeJson(r.data!);
});

final usoCotizacionesProvider = FutureProvider.autoDispose<UsoCotizaciones>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/cotizaciones/uso');
  return UsoCotizaciones.desdeJson(r.data!);
});

final muestrasProvider = FutureProvider.autoDispose<List<Muestra>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/muestras');
  return (r.data!['muestras'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Muestra.desdeJson).toList();
});

// ---------- Chat ----------

final hilosProvider = FutureProvider.autoDispose<List<Hilo>>((ref) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<List<dynamic>>('/chat/hilos');
  return (r.data ?? const []).whereType<Map<String, dynamic>>().map(Hilo.desdeJson).toList();
});

/// Cada cuánto se actualiza la conversación abierta (igual que la web).
const intervaloChat = Duration(seconds: 10);

final conversacionProvider = AsyncNotifierProvider.autoDispose.family<ConversacionNotifier, Conversacion, int>(ConversacionNotifier.new);

/// Conversación abierta. Se actualiza cada 10 s; un error al actualizar conserva lo que ya se veía.
class ConversacionNotifier extends AsyncNotifier<Conversacion> {
  ConversacionNotifier(this.id);
  final int id;

  @override
  Future<Conversacion> build() async {
    ref.watch(usuarioIdProvider);
    final reloj = Timer.periodic(intervaloChat, (_) => actualizar());
    ref.onDispose(reloj.cancel);
    return _cargar();
  }

  Future<Conversacion> _cargar() async {
    final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/chat/hilos/$id');
    return Conversacion.desdeJson(r.data!);
  }

  Future<void> actualizar() async {
    try {
      final c = await _cargar();
      if (ref.mounted) state = AsyncData(c);
    } catch (e, pila) {
      if (ref.mounted && !state.hasValue) state = AsyncError(e, pila);
    }
  }

  /// Envía el mensaje y devuelve el aviso si JCB lo retuvo (null si se publicó). Si falla, relanza el error
  /// para que la pantalla conserve el texto.
  Future<String?> enviar(String texto) async {
    final r = await ref.read(dioProvider).post<Map<String, dynamic>>('/chat/hilos/$id/mensajes', data: {'texto': texto});
    await actualizar();
    ref.invalidate(hilosProvider);
    return r.data?['retenido'] == true ? (r.data?['message'] as String? ?? 'Mensaje retenido para revisión.') : null;
  }

  Future<String> apelar(int mensajeId, String motivo) async {
    final r = await ref.read(dioProvider).post<Map<String, dynamic>>('/chat/mensajes/$mensajeId/apelar', data: {'motivo': motivo});
    await actualizar();
    return _mensaje(r.data, 'Enviamos tu apelación.');
  }
}

String _mensaje(Map<String, dynamic>? datos, String porDefecto) => datos?['message'] as String? ?? porDefecto;

// ---------- Acciones ----------

final comercialProvider = Provider<ComercialAcciones>((ref) => ComercialAcciones(ref));

/// Acciones de la parte comercial. Cada una devuelve el mensaje de la API y actualiza lo que cambió.
/// Los errores se relanzan: la pantalla muestra el mensaje (y los errores por campo de los formularios).
class ComercialAcciones {
  ComercialAcciones(this._ref);
  final Ref _ref;

  Future<Map<String, dynamic>?> _post(String ruta, [Object? datos]) async =>
      (await _ref.read(dioProvider).post<Map<String, dynamic>>(ruta, data: datos)).data;

  /// Añade o quita el producto de favoritos. Devuelve el nuevo valor y el mensaje.
  Future<({bool favorito, String mensaje})> alternarFavorito(int productoId) async {
    final r = await _post('/favoritos/$productoId');
    final valor = r?['favorito'] == true;
    _ref.read(favoritosCambiadosProvider.notifier).marcar(productoId, valor);
    _ref.invalidate(favoritosProvider);
    return (favorito: valor, mensaje: _mensaje(r, valor ? 'Guardado en favoritos.' : 'Quitado de favoritos.'));
  }

  /// Solicitud de cotización, simple o por tallas y colores.
  Future<String> solicitarCotizacion(Map<String, dynamic> datos) async {
    final r = await _post('/cotizaciones', datos);
    _ref.invalidate(cotizacionesProvider);
    _ref.invalidate(usoCotizacionesProvider);
    _ref.invalidate(contadoresProvider);
    return _mensaje(r, 'Solicitud enviada.');
  }

  Future<String> _sobreCotizacion(int id, String accion, [Object? datos]) async {
    final r = await _post('/cotizaciones/$id/$accion', datos);
    _ref.invalidate(cotizacionProvider(id));
    _ref.invalidate(cotizacionesProvider);
    _ref.invalidate(contadoresProvider);
    return _mensaje(r, 'Listo.');
  }

  /// Acepta la cotización con la modalidad comercial ('A' intermediación, 'B' trading). Crea la orden.
  Future<String> aceptarCotizacion(int id, String modalidad) => _sobreCotizacion(id, 'aceptar', {'modalidad': modalidad});

  Future<String> rechazarCotizacion(int id) => _sobreCotizacion(id, 'rechazar');

  Future<String> contraofertar(int id, num precio, String? comentario) =>
      _sobreCotizacion(id, 'contraoferta', {'precio': precio, 'comentario': comentario});

  /// Acciones sobre una muestra: enviar (fabricante, con guía), recibir, aprobar o rechazar (comprador).
  Future<String> accionMuestra(int id, String accion, {String? guia}) async {
    final r = await _post('/muestras/$id/accion', {'accion': accion, 'guia': ?guia});
    _ref.invalidate(muestrasProvider);
    _ref.invalidate(contadoresProvider);
    return _mensaje(r, 'Listo.');
  }

  /// Abre (o reutiliza) una conversación con el fabricante o sobre una cotización. Devuelve su id.
  Future<int> abrirConversacion({int? fabricanteId, int? cotizacionId}) async {
    final r = await _post('/chat/hilos', {'fabricante_id': ?fabricanteId, 'cotizacion_id': ?cotizacionId});
    _ref.invalidate(hilosProvider);
    return r!['id'] as int;
  }
}

// ---------- Búsqueda global ----------

/// Resultado de la búsqueda global (GET /buscar): cada sección trae solo lo que el usuario puede ver.
typedef Encontrado = ({int id, String titulo, String? detalle, String? ruta});

final busquedaProvider = FutureProvider.autoDispose.family<Map<String, List<Encontrado>>, String>((ref, texto) async {
  ref.watch(usuarioIdProvider);
  final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/buscar', queryParameters: {'q': texto});
  return (r.data ?? const {}).map((seccion, items) => MapEntry(
        seccion,
        (items as List? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map((i) => (id: i['id'] as int, titulo: i['titulo'] as String? ?? '', detalle: i['detalle'] as String?, ruta: i['ruta'] as String?))
            .toList(),
      ));
});
