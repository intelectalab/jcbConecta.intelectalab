num? _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) : null);
int _int(Object? v) => _num(v)?.toInt() ?? 0;
String? _texto(Object? v) => v?.toString();
List<Map<String, dynamic>> _lista(Object? v) => (v as List? ?? const []).whereType<Map<String, dynamic>>().toList();

/// Carrito del comprador (GET /carrito, V7). Al enviarlo, cada producto se convierte en una solicitud de cotización.
class Carrito {
  const Carrito({this.items = const [], this.plan = '', this.usadas = 0, this.limite, this.disponibles, this.incoterms = const []});

  factory Carrito.desdeJson(Map<String, dynamic> j) => Carrito(
        items: _lista(j['items']).map(ItemCarrito.desdeJson).toList(),
        plan: _texto(j['plan']) ?? '',
        usadas: _int(j['usadas']),
        limite: _num(j['limite'])?.toInt(),
        disponibles: _num(j['disponibles'])?.toInt(),
        incoterms: (j['incoterms'] as List? ?? const []).map((e) => e.toString()).toList(),
      );

  final List<ItemCarrito> items;
  final String plan;
  final int usadas;
  final int? limite; // null: sin límite
  final int? disponibles;
  final List<String> incoterms;
}

class ItemCarrito {
  const ItemCarrito({
    required this.id,
    required this.productoId,
    this.producto = '',
    this.categoria,
    this.imagen,
    this.fabricante = '',
    this.pedidoMinimo = 1,
    this.cantidad = 0,
    this.variantes = const [],
    this.indicaciones,
    this.muestra = false,
    this.precio,
    this.estimado,
    this.motivo,
  });

  factory ItemCarrito.desdeJson(Map<String, dynamic> j) => ItemCarrito(
        id: _int(j['id']),
        productoId: _int(j['producto_id']),
        producto: _texto(j['producto']) ?? '',
        categoria: _texto(j['categoria']),
        imagen: _texto(j['imagen']),
        fabricante: _texto(j['fabricante']) ?? '',
        pedidoMinimo: _int(j['pedido_minimo']),
        cantidad: _int(j['cantidad']),
        variantes: _lista(j['variantes']).map((v) => (color: '${v['color']}', talla: '${v['talla']}', cantidad: _int(v['cantidad']))).toList(),
        indicaciones: _texto(j['indicaciones']),
        muestra: j['solicita_muestra'] == true,
        precio: _num(j['precio']),
        estimado: _num(j['estimado']),
        motivo: _texto(j['motivo']),
      );

  final int id;
  final int productoId;
  final String producto;
  final String? categoria;
  final String? imagen;
  final String fabricante;
  final int pedidoMinimo;
  final int cantidad;
  final List<({String color, String talla, int cantidad})> variantes;
  final String? indicaciones;
  final bool muestra;
  final num? precio;
  final num? estimado;
  final String? motivo; // por qué no se puede enviar; null si está listo

  bool get listo => motivo == null;
}
