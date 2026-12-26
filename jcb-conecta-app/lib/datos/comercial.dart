import 'impuestos.dart';

// Modelos de la parte comercial (APP-2 comprador; APP-3 agrega lo del fabricante): catálogo, ficha, fabricantes, cotizaciones,
// muestras y chat. Los nombres de campo son los del backend.

num? _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) : null);
int _int(Object? v, [int porDefecto = 0]) => _num(v)?.toInt() ?? porDefecto;
List<Map<String, dynamic>> _lista(Object? v) => v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];

/// Estados que devuelve la API (utils/estados.js de la web).
class EstadoCotizacion {
  static const solicitada = 'Solicitada';
  static const respondida = 'Respondida';
  static const aceptada = 'Aceptada';
  static const rechazada = 'Rechazada';
  static const vencida = 'Vencida';
  static const anulada = 'Anulada'; // E44: JCB la anuló antes de ser orden.
}

class EstadoMuestra {
  static const solicitada = 'Solicitada';
  static const enviada = 'Enviada';
  static const recibida = 'Recibida';
  static const aprobada = 'Aprobada';
  static const rechazada = 'Rechazada';
}

class EstadoMensaje {
  static const publicado = 'Publicado';
  static const pendiente = 'Pendiente';
  static const aprobado = 'Aprobado';
  static const bloqueado = 'Bloqueado';
}

const productoPublicado = 'Publicado';
const contraofertaPendiente = 'Pendiente';

/// Calificación del fabricante: promedio, opiniones y pedidos entregados.
class Calificacion {
  const Calificacion({this.promedio, this.opiniones = 0, this.entregados = 0});

  factory Calificacion.desdeJson(Object? j) {
    if (j is! Map) return const Calificacion();
    return Calificacion(promedio: _num(j['promedio'])?.toDouble(), opiniones: _int(j['opiniones']), entregados: _int(j['entregados']));
  }

  final double? promedio;
  final int opiniones;
  final int entregados;
}

/// Producto en una lista (catálogo, recomendados, favoritos, perfil del fabricante, similares).
class Producto {
  const Producto({
    required this.id,
    required this.nombre,
    required this.categoria,
    required this.fabricanteId,
    required this.fabricante,
    required this.precio,
    required this.pedidoMinimo,
    this.imagen,
    this.videoSegundos = 0,
    this.favorito = false,
    this.puntaje,
    this.publicidad = false,
  });

  factory Producto.desdeJson(Map<String, dynamic> j) {
    final f = j['fabricante'] as Map<String, dynamic>? ?? const {};
    return Producto(
      id: j['id'] as int,
      nombre: j['nombre'] as String? ?? '',
      categoria: j['categoria'] as String? ?? '',
      fabricanteId: _int(f['id']),
      fabricante: f['razon_social'] as String? ?? '',
      precio: _num(j['precio']) ?? 0,
      pedidoMinimo: _int(j['pedido_minimo']),
      imagen: j['imagen'] as String?,
      videoSegundos: _int(j['video_segundos']),
      favorito: j['favorito'] == true,
      puntaje: _num(j['puntaje'])?.toInt(),
      publicidad: j['publicidad'] == true,
    );
  }

  static List<Producto> lista(Object? j) => _lista(j).map(Producto.desdeJson).toList();

  final int id;
  final String nombre;
  final String categoria;
  final int fabricanteId;
  final String fabricante;
  final num precio;
  final int pedidoMinimo;
  final String? imagen;
  final int videoSegundos;
  final bool favorito;
  final int? puntaje; // afinidad de la recomendación, 0 a 100
  final bool publicidad; // F2-5: marca con «Primeros resultados de búsqueda»

  Producto conFavorito(bool valor) => Producto(
        id: id, nombre: nombre, categoria: categoria, fabricanteId: fabricanteId, fabricante: fabricante, precio: precio,
        pedidoMinimo: pedidoMinimo, imagen: imagen, videoSegundos: videoSegundos, favorito: valor, puntaje: puntaje, publicidad: publicidad,
      );
}

class Opcion {
  const Opcion(this.id, this.nombre);
  final int id;
  final String nombre;
}

/// Respuesta de GET /catalogo: productos y opciones de los filtros.
class Catalogo {
  const Catalogo({this.productos = const [], this.categorias = const [], this.fabricantes = const [], this.publicidad = const []});

  factory Catalogo.desdeJson(Map<String, dynamic> j) {
    final p = j['publicidad'] as Map<String, dynamic>? ?? const {};
    final categoria = p['categoria'];
    return Catalogo(
      productos: Producto.lista(j['productos']),
      categorias: _lista(j['categorias']).map((c) => Opcion(_int(c['id']), c['nombre'] as String? ?? '')).toList(),
      fabricantes: _lista(j['fabricantes']).map((c) => Opcion(_int(c['id']), c['razon_social'] as String? ?? '')).toList(),
      // F2-5 (D-13): la marca destacada de la categoría filtrada reemplaza al banner.
      publicidad: categoria is Map<String, dynamic> ? [MarcaPublicidad.desdeJson(categoria)] : _lista(p['banner']).map(MarcaPublicidad.desdeJson).toList(),
    );
  }

  final List<Producto> productos;
  final List<Opcion> categorias;
  final List<Opcion> fabricantes;
  final List<MarcaPublicidad> publicidad;
}

/// Marca con publicidad vigente en el catálogo (F2-5): siempre con la etiqueta «Publicidad».
class MarcaPublicidad {
  const MarcaPublicidad({required this.id, required this.razonSocial, this.rubro, this.ciudad, this.imagen, this.productos = 0});

  factory MarcaPublicidad.desdeJson(Map<String, dynamic> j) => MarcaPublicidad(
        id: _int(j['id']),
        razonSocial: j['razon_social'] as String? ?? '',
        rubro: j['rubro'] as String?,
        ciudad: j['ciudad'] as String?,
        imagen: j['imagen'] as String?,
        productos: _int(j['productos']),
      );

  final int id;
  final String razonSocial;
  final String? rubro;
  final String? ciudad;
  final String? imagen;
  final int productos;
}

class Escala {
  const Escala({required this.desde, this.hasta, required this.precio});

  factory Escala.desdeJson(Map<String, dynamic> j) => Escala(desde: _int(j['desde']), hasta: _num(j['hasta'])?.toInt(), precio: _num(j['precio']) ?? 0);

  final int desde;
  final int? hasta;
  final num precio;
}

/// Colores, tallas y stock declarado por el fabricante («Color|Talla» → unidades).
class Variantes {
  const Variantes({this.colores = const [], this.tallas = const [], this.stock = const {}});

  factory Variantes.desdeJson(Map<String, dynamic> j) => Variantes(
        colores: (j['colores'] as List? ?? const []).map((e) => e.toString()).toList(),
        tallas: (j['tallas'] as List? ?? const []).map((e) => e.toString()).toList(),
        stock: (j['stock'] as Map? ?? const {}).map((k, v) => MapEntry(k.toString(), _int(v))),
      );

  final List<String> colores;
  final List<String> tallas;
  final Map<String, int> stock;
}

/// Ficha del producto (GET /catalogo/{id}).
class Ficha {
  const Ficha({
    required this.id,
    required this.nombre,
    required this.categoria,
    required this.estado,
    required this.precio,
    required this.pedidoMinimo,
    this.tallas,
    this.imagenes = const [],
    this.videoUrl,
    this.videoSegundos = 0,
    this.videoMaxPlan = 0,
    this.planFabricante = '',
    this.favorito = false,
    this.esPropio = false,
    required this.fabricanteId,
    required this.fabricante,
    this.rubro = '',
    this.plan = '',
    this.calificacion = const Calificacion(),
    this.variantes,
    this.escalas = const [],
    this.especificaciones = const {},
    this.similares = const [],
  });

  factory Ficha.desdeJson(Map<String, dynamic> j) {
    final f = j['fabricante'] as Map<String, dynamic>? ?? const {};
    final video = j['video'] as Map<String, dynamic>?;
    final variantes = j['variantes'];
    final especificaciones = j['especificaciones'];
    return Ficha(
      id: j['id'] as int,
      nombre: j['nombre'] as String? ?? '',
      categoria: j['categoria'] as String? ?? '',
      estado: j['estado'] as String? ?? '',
      precio: _num(j['precio']) ?? 0,
      pedidoMinimo: _int(j['pedido_minimo']),
      tallas: j['tallas'] as String?,
      imagenes: _lista(j['imagenes']).map((i) => i['url'] as String).toList(),
      videoUrl: video?['url'] as String?,
      videoSegundos: _int(video?['segundos']),
      videoMaxPlan: _int(j['video_max_plan']),
      planFabricante: j['plan_fabricante'] as String? ?? '',
      favorito: j['favorito'] == true,
      esPropio: j['es_propio'] == true,
      fabricanteId: _int(f['id']),
      fabricante: f['razon_social'] as String? ?? '',
      rubro: f['rubro'] as String? ?? '',
      plan: f['plan'] as String? ?? '',
      calificacion: Calificacion.desdeJson(f['calificacion']),
      variantes: variantes is Map<String, dynamic> ? Variantes.desdeJson(variantes) : null,
      escalas: _lista(j['escalas']).map(Escala.desdeJson).toList(),
      especificaciones: especificaciones is Map ? especificaciones.map((k, v) => MapEntry(k.toString(), v.toString())) : const {},
      similares: Producto.lista(j['similares']),
    );
  }

  final int id;
  final String nombre;
  final String categoria;
  final String estado;
  final num precio;
  final int pedidoMinimo;
  final String? tallas;
  final List<String> imagenes;
  final String? videoUrl;
  final int videoSegundos;
  final int videoMaxPlan;
  final String planFabricante;
  final bool favorito;
  final bool esPropio; // producto del fabricante que la ve
  final int fabricanteId;
  final String fabricante;
  final String rubro;
  final String plan;
  final Calificacion calificacion;
  final Variantes? variantes;
  final List<Escala> escalas;
  final Map<String, String> especificaciones;
  final List<Producto> similares;

  bool get publicado => estado == productoPublicado;
}

/// Fabricante verificado (lista).
class Fabricante {
  const Fabricante({required this.id, required this.razonSocial, this.rubro = '', this.plan = '', this.productosPublicados = 0, this.calificacion = const Calificacion()});

  factory Fabricante.desdeJson(Map<String, dynamic> j) => Fabricante(
        id: j['id'] as int,
        razonSocial: j['razon_social'] as String? ?? '',
        rubro: j['rubro'] as String? ?? '',
        plan: j['plan'] as String? ?? '',
        productosPublicados: _int(j['productos_publicados']),
        calificacion: Calificacion.desdeJson(j['calificacion']),
      );

  static List<Fabricante> lista(Object? j) => _lista(j).map(Fabricante.desdeJson).toList();

  final int id;
  final String razonSocial;
  final String rubro;
  final String plan;
  final int productosPublicados;
  final Calificacion calificacion;
}

class Opinion {
  const Opinion({required this.estrellas, this.comentario, this.ciudad, this.fecha});
  final int estrellas;
  final String? comentario;
  final String? ciudad;
  final String? fecha;
}

/// Perfil público del fabricante (sin dirección ni contacto directo).
class PerfilFabricante {
  const PerfilFabricante({required this.fabricante, this.miembroDesde, this.opiniones = const [], this.productos = const []});

  factory PerfilFabricante.desdeJson(Map<String, dynamic> j) => PerfilFabricante(
        fabricante: Fabricante.desdeJson(j),
        miembroDesde: j['miembro_desde'] as String?,
        opiniones: _lista(j['opiniones'])
            .map((o) => Opinion(estrellas: _int(o['estrellas']), comentario: o['comentario'] as String?, ciudad: o['ciudad'] as String?, fecha: o['fecha'] as String?))
            .toList(),
        productos: Producto.lista(j['productos']),
      );

  final Fabricante fabricante;
  final String? miembroDesde;
  final List<Opinion> opiniones;
  final List<Producto> productos;
}

/// Cotización: los campos de la lista y, en el detalle, los de la negociación.
class Cotizacion {
  const Cotizacion({
    required this.id,
    required this.codigo,
    this.fecha,
    required this.estado,
    this.fabricante = '',
    this.fabricanteId = 0,
    this.comprador = '',
    this.ciudad,
    this.producto = '',
    this.imagen,
    this.cantidad = 0,
    this.precio,
    this.total,
    this.plazoDias,
    this.solicitaMuestra = false,
    this.muestra,
    this.orden,
    this.ordenId,
    this.contraofertaPendiente = false,
    this.indicaciones,
    this.especificaciones,
    this.incoterm,
    this.fechaRequerida,
    this.validezDias,
    this.venceEl,
    this.condicionPago,
    this.variantes = const [],
    this.escalas = const [],
    this.contraoferta,
    this.motivoNoAceptable,
    this.motivoAnulacion,
    this.modalidades = const {},
    this.precioSugeridoContraoferta,
    this.pedidoMinimo,
    this.escalasSugeridas = const [],
    this.condicionesPago = const [],
    this.validezPorDefecto,
  });

  factory Cotizacion.desdeJson(Map<String, dynamic> j) {
    final m = j['muestra'];
    final c = j['contraoferta'];
    final mods = j['modalidades'];
    return Cotizacion(
      id: j['id'] as int,
      codigo: j['codigo'] as String? ?? '',
      fecha: j['fecha'] as String?,
      estado: j['estado'] as String? ?? '',
      fabricante: j['fabricante'] as String? ?? '',
      fabricanteId: _int(j['fabricante_id']),
      comprador: j['comprador'] as String? ?? '',
      ciudad: j['ciudad'] as String?,
      producto: j['producto'] as String? ?? '',
      imagen: j['imagen'] as String?,
      cantidad: _int(j['cantidad']),
      precio: _num(j['precio']),
      total: _num(j['total']),
      plazoDias: _num(j['plazo_dias'])?.toInt(),
      solicitaMuestra: j['solicita_muestra'] == true,
      muestra: m is Map ? '${m['codigo']}: ${m['estado']}' : null,
      orden: j['orden'] as String?,
      ordenId: _num(j['orden_id'])?.toInt(),
      contraofertaPendiente: j['contraoferta_pendiente'] == true,
      indicaciones: j['indicaciones'] as String?,
      especificaciones: j['especificaciones'] as String?,
      incoterm: j['incoterm'] as String?,
      fechaRequerida: j['fecha_requerida'] as String?,
      validezDias: _num(j['validez_dias'])?.toInt(),
      venceEl: j['vence_el'] as String?,
      condicionPago: j['condicion_pago'] as String?,
      variantes: _lista(j['variantes']).map((v) => (color: v['color'].toString(), talla: v['talla'].toString(), cantidad: _int(v['cantidad']))).toList(),
      escalas: _lista(j['escalas']).map(Escala.desdeJson).toList(),
      contraoferta: c is Map<String, dynamic>
          ? Contraoferta(precio: _num(c['precio']) ?? 0, estado: c['estado'] as String? ?? '', comentario: c['comentario'] as String?)
          : null,
      motivoNoAceptable: j['motivo_no_aceptable'] as String?,
      motivoAnulacion: j['motivo_anulacion'] as String?,
      modalidades: mods is Map
          ? mods.map((k, v) => MapEntry(k.toString(), Modalidad(
                porcentaje: _num((v as Map)['porcentaje']),
                montoJcb: _num(v['monto_jcb']),
                totalComprador: _num(v['total_comprador']) ?? 0,
                impuestos: EstimadoImpuestos.desdeJson(v['impuestos']),
              )))
          : const {},
      precioSugeridoContraoferta: _num(j['precio_sugerido_contraoferta']),
      pedidoMinimo: _num(j['pedido_minimo'])?.toInt(),
      escalasSugeridas: _lista(j['escalas_sugeridas']).map(Escala.desdeJson).toList(),
      condicionesPago: (j['condiciones_pago'] as List? ?? const []).map((e) => e.toString()).toList(),
      validezPorDefecto: _num(j['validez_por_defecto'])?.toInt(),
    );
  }

  final int id;
  final String codigo;
  final String? fecha;
  final String estado;
  final String fabricante;
  final int fabricanteId;
  final String comprador;
  final String? ciudad;
  final String producto;
  final String? imagen;
  final int cantidad;
  final num? precio;
  final num? total;
  final int? plazoDias;
  final bool solicitaMuestra;
  final String? muestra; // «MU-0001: Enviada»
  final String? orden;
  final int? ordenId;
  final bool contraofertaPendiente;
  final String? indicaciones;
  final String? especificaciones;
  final String? incoterm;
  final String? fechaRequerida;
  final int? validezDias;
  final String? venceEl;
  final String? condicionPago;
  final List<({String color, String talla, int cantidad})> variantes;
  final List<Escala> escalas;
  final Contraoferta? contraoferta;
  final String? motivoNoAceptable;

  /// E44: por qué JCB la anuló.
  final String? motivoAnulacion;
  final Map<String, Modalidad> modalidades; // 'A' intermediación, 'B' trading
  final num? precioSugeridoContraoferta;
  final int? pedidoMinimo;
  // Solo para el fabricante:
  final List<Escala> escalasSugeridas; // escalas del catálogo, para responder una solicitud
  final List<String> condicionesPago;
  final int? validezPorDefecto;

  /// El fabricante ya respondió y la decisión es del comprador.
  bool get porDecidir => estado == EstadoCotizacion.respondida && !contraofertaPendiente;
  bool get esperandoFabricante => estado == EstadoCotizacion.solicitada || (estado == EstadoCotizacion.respondida && contraofertaPendiente);
  bool get cerrada => estado == EstadoCotizacion.rechazada || estado == EstadoCotizacion.vencida || estado == EstadoCotizacion.anulada;

  /// Para el fabricante: el comprador propuso otro precio y falta resolverlo.
  bool get contraofertaPorResolver => estado == EstadoCotizacion.respondida && contraofertaPendiente;
  bool get esperandoComprador => estado == EstadoCotizacion.respondida && !contraofertaPendiente;
}

class Contraoferta {
  const Contraoferta({required this.precio, required this.estado, this.comentario});
  final num precio;
  final String estado;
  final String? comentario;
}

class Modalidad {
  const Modalidad({this.porcentaje, this.montoJcb, required this.totalComprador, this.impuestos});
  final num? porcentaje;
  final num? montoJcb;
  final num totalComprador;
  final EstimadoImpuestos? impuestos; // informativo (V9)
}

/// Uso de cotizaciones del mes según el plan.
class UsoCotizaciones {
  const UsoCotizaciones({required this.plan, required this.usadas, this.limite, this.incoterms = const []});

  factory UsoCotizaciones.desdeJson(Map<String, dynamic> j) => UsoCotizaciones(
        plan: j['plan'] as String? ?? '',
        usadas: _int(j['usadas']),
        limite: _num(j['limite'])?.toInt(),
        incoterms: (j['incoterms'] as List? ?? const []).map((e) => e.toString()).toList(),
      );

  final String plan;
  final int usadas;
  final int? limite;
  final List<String> incoterms;

  bool get agotado => limite != null && usadas >= limite!;
  String get texto => 'Cotizaciones del mes: $usadas${limite != null ? ' / $limite' : ''} · plan $plan${agotado ? '. Alcanzaste el límite de tu plan.' : ''}';
}

class Muestra {
  const Muestra({required this.id, required this.codigo, required this.estado, this.guia, this.cotizacion, this.producto = '', this.comprador = '', this.fabricante = ''});

  factory Muestra.desdeJson(Map<String, dynamic> j) => Muestra(
        id: j['id'] as int,
        codigo: j['codigo'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        guia: j['guia'] as String?,
        cotizacion: j['cotizacion'] as String?,
        producto: j['producto'] as String? ?? '',
        comprador: j['comprador'] as String? ?? '',
        fabricante: j['fabricante'] as String? ?? '',
      );

  final int id;
  final String codigo;
  final String estado;
  final String? guia;
  final String? cotizacion;
  final String producto;
  final String comprador;
  final String fabricante;
}

/// Conversación en la lista del chat.
class Hilo {
  const Hilo({required this.id, this.referencia, required this.contraparte, this.ultimo, this.fecha});

  factory Hilo.desdeJson(Map<String, dynamic> j) => Hilo(
        id: j['id'] as int,
        referencia: j['referencia'] as String?,
        contraparte: j['contraparte'] as String? ?? '',
        ultimo: j['ultimo'] as String?,
        fecha: j['fecha'] as String?,
      );

  final int id;
  final String? referencia; // CT- cotización, OC- orden, «Consulta» sin referencia
  final String contraparte;
  final String? ultimo;
  final String? fecha;

  /// La API no envía el tipo: se toma del código, como en la web.
  String get tema => (referencia ?? '').startsWith('CT-')
      ? 'Cotización'
      : (referencia ?? '').startsWith('OC-')
          ? 'Orden'
          : 'Consulta general';
}

class Mensaje {
  const Mensaje({required this.id, required this.emisor, required this.propio, required this.texto, required this.estado, this.motivo, this.apelacion, this.fecha});

  factory Mensaje.desdeJson(Map<String, dynamic> j) => Mensaje(
        id: j['id'] as int,
        emisor: j['emisor'] as String? ?? '',
        propio: j['propio'] == true,
        texto: j['texto'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        motivo: j['motivo'] as String?,
        apelacion: j['apelacion'] as String?,
        fecha: j['fecha'] as String?,
      );

  final int id;
  final String emisor; // 'comprador' | 'fabricante'
  final bool propio;
  final String texto;
  final String estado;
  final String? motivo;
  final String? apelacion;
  final String? fecha;

  bool get retenido => estado == EstadoMensaje.pendiente || estado == EstadoMensaje.bloqueado;
}

/// Conversación abierta con sus mensajes.
class Conversacion {
  const Conversacion({required this.id, this.referencia, required this.contraparte, this.mensajes = const []});

  factory Conversacion.desdeJson(Map<String, dynamic> j) => Conversacion(
        id: j['id'] as int,
        referencia: j['referencia'] as String?,
        contraparte: j['contraparte'] as String? ?? '',
        mensajes: _lista(j['mensajes']).map(Mensaje.desdeJson).toList(),
      );

  final int id;
  final String? referencia;
  final String contraparte;
  final List<Mensaje> mensajes;
}
