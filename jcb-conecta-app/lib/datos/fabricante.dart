// Modelos de la parte comercial del fabricante (APP-3): Mis productos, el formulario de producto y el
// perfil de la empresa. Los nombres de campo son los del backend (MisProductosController y MiEmpresaController).

import 'comercial.dart';

num? _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) : null);
int _int(Object? v, [int porDefecto = 0]) => _num(v)?.toInt() ?? porDefecto;
List<Map<String, dynamic>> _lista(Object? v) => v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];

/// Estados de un producto (Producto::ESTADOS).
class EstadoProducto {
  static const publicado = 'Publicado';
  static const enRevision = 'En revisión';
  static const rechazado = 'Rechazado';
  static const pausado = 'Pausado';
  static const todos = [publicado, enRevision, pausado, rechazado];
}

/// Límites del plan del fabricante.
class UsoProductos {
  const UsoProductos({required this.plan, required this.productos, this.limiteProductos, this.videoMaxSegundos});

  factory UsoProductos.desdeJson(Map<String, dynamic> j) => UsoProductos(
    plan: j['plan'] as String? ?? '',
    productos: _int(j['productos']),
    limiteProductos: _num(j['limite_productos'])?.toInt(),
    videoMaxSegundos: _num(j['video_max_segundos'])?.toInt(),
  );

  final String plan;
  final int productos;
  final int? limiteProductos; // null: sin límite
  final int? videoMaxSegundos; // null: sin límite

  bool get lleno => limiteProductos != null && productos >= limiteProductos!;
}

/// Fila de Mis productos.
class MiProducto {
  const MiProducto({
    required this.id,
    required this.nombre,
    this.categoria = '',
    this.precio,
    this.pedidoMinimo = 0,
    this.videoSegundos,
    required this.estado,
    this.motivoRechazo,
    this.imagen,
  });

  factory MiProducto.desdeJson(Map<String, dynamic> j) => MiProducto(
    id: j['id'] as int,
    nombre: j['nombre'] as String? ?? '',
    categoria: j['categoria'] as String? ?? '',
    precio: _num(j['precio']),
    pedidoMinimo: _int(j['pedido_minimo']),
    videoSegundos: _num(j['video_segundos'])?.toInt(),
    estado: j['estado'] as String? ?? '',
    motivoRechazo: j['motivo_rechazo'] as String?,
    imagen: j['imagen'] as String?,
  );

  final int id;
  final String nombre;
  final String categoria;
  final num? precio;
  final int pedidoMinimo;
  final int? videoSegundos;
  final String estado;
  final String? motivoRechazo;
  final String? imagen;

  bool get pausado => estado == EstadoProducto.pausado;
  bool get rechazado => estado == EstadoProducto.rechazado;
}

/// Respuesta de GET /mis-productos.
class MisProductos {
  const MisProductos({required this.uso, this.categorias = const [], this.productos = const []});

  factory MisProductos.desdeJson(Map<String, dynamic> j) => MisProductos(
    uso: UsoProductos.desdeJson(j['uso'] as Map<String, dynamic>? ?? const {}),
    categorias: _lista(j['categorias']).map((c) => Opcion(_int(c['id']), c['nombre'] as String? ?? '')).toList(),
    productos: _lista(j['productos']).map(MiProducto.desdeJson).toList(),
  );

  final UsoProductos uso;
  final List<Opcion> categorias;
  final List<MiProducto> productos;
}

typedef Variante = ({String color, String talla, int stock});

/// Producto para editar (GET /mis-productos/{id}).
class ProductoEditable {
  const ProductoEditable({
    required this.id,
    required this.campos,
    this.imagenes = const [],
    this.video,
    this.videoSegundos,
    this.variantes = const [],
    this.estado = '',
    this.motivoRechazo,
  });

  /// Campos de texto del formulario, con las mismas claves que la API.
  static const clavesCampos = [
    'nombre',
    'categoria_id',
    'precio_unitario',
    'pedido_minimo',
    'tallas',
    'composicion',
    'gramaje',
    'tejido',
    'cuidado',
    'capacidad_mensual',
    'dias_produccion',
  ];

  factory ProductoEditable.desdeJson(Map<String, dynamic> j) => ProductoEditable(
    id: j['id'] as int,
    campos: {
      for (final k in clavesCampos) k: j[k] == null ? '' : _texto(j[k]),
      'precio_incluye_impuesto': j['precio_incluye_impuesto'] == true || j['precio_incluye_impuesto'] == 1 ? '1' : '0',
    },
    imagenes: _lista(j['imagenes']).map((i) => (id: _int(i['id']), url: i['url'] as String? ?? '')).toList(),
    video: j['video'] as String?,
    videoSegundos: _num(j['video_duracion_segundos'])?.toInt(),
    variantes: _lista(j['variantes']).map((v) => (color: v['color'].toString(), talla: v['talla'].toString(), stock: _int(v['stock']))).toList(),
    estado: j['estado'] as String? ?? '',
    motivoRechazo: j['motivo_rechazo'] as String?,
  );

  final int id;
  final Map<String, String> campos;
  final List<({int id, String url})> imagenes;
  final String? video;
  final int? videoSegundos;
  final List<Variante> variantes;
  final String estado;
  final String? motivoRechazo;
}

/// Los decimales sin ceros de sobra (12.50 → «12.5», 60.0 → «60»).
String _texto(Object v) {
  final n = _num(v);
  if (n == null) return v.toString();
  return n == n.roundToDouble() ? n.toInt().toString() : n.toString();
}

/// Archivo elegido en el teléfono (foto o video).
class ArchivoElegido {
  const ArchivoElegido({required this.ruta, required this.nombre});
  final String ruta;
  final String nombre;
}

/// Lo que el formulario envía al guardar un producto (POST /mis-productos o /mis-productos/{id}).
class DatosProducto {
  const DatosProducto({
    required this.campos,
    this.fotosNuevas = const [],
    this.quitarFotos = const [],
    this.video,
    this.videoSegundos,
    this.quitarVideo = false,
    this.variantes = const [],
  });

  final Map<String, String> campos;
  final List<ArchivoElegido> fotosNuevas;
  final List<int> quitarFotos;
  final ArchivoElegido? video;
  final int? videoSegundos;
  final bool quitarVideo;
  final List<Variante> variantes;
}

/// Datos de la empresa del usuario (GET /mi-empresa).
class MiEmpresa {
  const MiEmpresa({
    required this.tipo,
    required this.razonSocial,
    this.identificador,
    this.etiquetaIdentificador = 'RUC',
    this.rubro,
    this.puntoProduccion,
    this.ciudad,
    this.contacto,
    this.contactoCargo,
    this.cuenta = const {},
    this.telefono,
    this.correo,
    this.estado = '',
    this.fechaAlta,
    this.plan,
    this.limiteProductos,
    this.videoMaxSegundos,
  });

  factory MiEmpresa.desdeJson(Map<String, dynamic> j) {
    final plan = j['plan'] is Map<String, dynamic> ? j['plan'] as Map<String, dynamic> : const <String, dynamic>{};
    return MiEmpresa(
      tipo: j['tipo'] as String? ?? '',
      razonSocial: j['razon_social'] as String? ?? '',
      identificador: j['identificador'] as String?,
      etiquetaIdentificador: j['etiqueta_identificador'] as String? ?? 'RUC',
      rubro: j['rubro'] as String?,
      puntoProduccion: j['punto_produccion'] as String?,
      ciudad: j['ciudad'] as String?,
      contacto: j['contacto'] as String?,
      contactoCargo: j['contacto_cargo'] as String?,
      cuenta: j['cuenta'] is Map ? (j['cuenta'] as Map).map((k, v) => MapEntry('$k', v as String?)) : const {},
      telefono: j['telefono'] as String?,
      correo: j['correo'] as String?,
      estado: j['estado'] as String? ?? '',
      fechaAlta: j['fecha_alta'] as String?,
      plan: plan['nombre'] as String?,
      limiteProductos: _num(plan['limite_productos'])?.toInt(),
      videoMaxSegundos: _num(plan['video_max_segundos'])?.toInt(),
    );
  }

  final String tipo;
  final String razonSocial;
  final String? identificador;
  final String etiquetaIdentificador;
  final String? rubro;
  final String? puntoProduccion;
  final String? ciudad;
  final String? contacto;
  final String? contactoCargo;

  /// Cuenta bancaria del fabricante (D-26), con los nombres de la API.
  final Map<String, String?> cuenta;
  final String? telefono;
  final String? correo;
  final String estado;
  final String? fechaAlta;
  final String? plan;
  final int? limiteProductos;
  final int? videoMaxSegundos;
}
