num _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) ?? 0 : 0);

/// Estimado de impuestos de Perú y Venezuela con las tasas que define JCB (V9). Es informativo: no forma parte de lo que
/// se paga a JCB. La API manda null mientras no haya tasas activas.
class EstimadoImpuestos {
  const EstimadoImpuestos({required this.mercaderia, required this.flete, required this.seguro, required this.valorAduana, required this.lineas, required this.total});

  static EstimadoImpuestos? desdeJson(Object? j) => j is! Map
      ? null
      : EstimadoImpuestos(
          mercaderia: _num(j['mercaderia']),
          flete: _num(j['flete']),
          seguro: _num(j['seguro']),
          valorAduana: _num(j['valor_aduana']),
          total: _num(j['total']),
          lineas: [
            for (final l in (j['lineas'] as List? ?? const []).whereType<Map>())
              (pais: l['pais']?.toString() ?? '', nombre: l['nombre']?.toString() ?? '', tasa: _num(l['tasa']), base: _num(l['base']), monto: _num(l['monto'])),
          ],
        );

  final num mercaderia;
  final num flete;
  final num seguro;
  final num valorAduana;
  final num total;
  final List<({String pais, String nombre, num tasa, num base, num monto})> lineas;
}
