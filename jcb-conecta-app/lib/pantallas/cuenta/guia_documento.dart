import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../datos/cuenta.dart';
import '../../core/tema.dart';
import '../ordenes/formularios.dart';

/// Qué debe tener un documento y, si lo redacta la empresa, el formato para llenarlo (GuiaDocumento.jsx, D-30).
class GuiaDocumento extends ConsumerWidget {
  const GuiaDocumento({super.key, required this.guia, this.conFormato = true});
  final GuiaDeDocumento guia;
  final bool conFormato;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final formato = conFormato ? guia.formato : null;
    if (guia.indicaciones.isEmpty && formato == null) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (formato != null)
        TextButton.icon(
          style: TextButton.styleFrom(padding: EdgeInsets.zero, visualDensity: VisualDensity.compact, alignment: Alignment.centerLeft),
          icon: const Icon(Icons.download_outlined, size: 18),
          label: Text('Descargar formato: ${guia.nombreFormato}'),
          onPressed: () => verArchivo(context, ref, formato, '${guia.nombreFormato}.pdf'),
        ),
      if (guia.indicaciones.isNotEmpty)
        Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            tilePadding: EdgeInsets.zero,
            childrenPadding: const EdgeInsets.only(bottom: 8),
            dense: true,
            visualDensity: VisualDensity.compact,
            expandedCrossAxisAlignment: CrossAxisAlignment.start,
            title: Text('Qué debe tener', style: t.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
            children: [
              for (final i in guia.indicaciones)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('•  ', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    Expanded(child: Text(i, style: t.bodySmall?.copyWith(color: Colores.textoSuave))),
                  ]),
                ),
            ],
          ),
        ),
    ]);
  }
}
