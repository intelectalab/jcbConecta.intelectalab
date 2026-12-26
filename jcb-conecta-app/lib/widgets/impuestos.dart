import 'package:flutter/material.dart';

import '../core/formato.dart';
import '../core/tema.dart';
import '../datos/impuestos.dart';

/// Detalle del estimado de impuestos por país (EstimadoImpuestos.jsx).
class DetalleImpuestos extends StatelessWidget {
  const DetalleImpuestos(this.d, {super.key});
  final EstimadoImpuestos d;

  @override
  Widget build(BuildContext context) {
    final suave = Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave);
    Widget fila(String titulo, String? detalle, num valor, {bool fuerte = false}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(titulo, style: fuerte ? const TextStyle(fontWeight: FontWeight.w600) : null),
                if (detalle != null) Text(detalle, style: suave),
              ]),
            ),
            const SizedBox(width: 12),
            Text(monto(valor), style: fuerte ? const TextStyle(fontWeight: FontWeight.w600) : null),
          ]),
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      fila('Valor en aduana', 'Mercadería ${monto(d.mercaderia)} + flete ${monto(d.flete)} + seguro ${monto(d.seguro)}', d.valorAduana),
      for (final l in d.lineas) fila('${l.nombre} (${l.tasa} %)', '${l.pais} · sobre ${monto(l.base)}', l.monto),
      const Divider(height: 8),
      fila('Impuestos estimados', null, d.total, fuerte: true),
      Text('Es un estimado: no forma parte de lo que se paga a JCB. El monto final lo determina la aduana de cada país.', style: suave),
    ]);
  }
}
