import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../estado/cuenta.dart';
import '../../widgets/comunes.dart';

/// Política de privacidad completa (P-68 y P-80). Es pública: se abre desde Ingresar, Crear cuenta y Mi cuenta.
class PantallaPolitica extends ConsumerWidget {
  const PantallaPolitica({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final politica = ref.watch(politicaProvider);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Política de privacidad')),
      body: switch (politica) {
        AsyncData(:final value) => ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 32), children: [
            Text(value.titulo, style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            Text('Actualizada el ${fecha(value.actualizada)}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            if (value.borrador) ...[
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(8)),
                child: Text('Borrador en revisión por JCB.', style: t.bodySmall),
              ),
            ],
            for (final s in value.secciones) ...[
              const SizedBox(height: 16),
              Text(s.titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
              for (final p in s.parrafos) Padding(padding: const EdgeInsets.only(top: 6), child: Text(p, style: t.bodyMedium?.copyWith(color: Colores.textoSuave, height: 1.4))),
            ],
            const SizedBox(height: 16),
            Text('Contacto', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
            for (final c in value.contacto) Padding(padding: const EdgeInsets.only(top: 6), child: Text(c, style: t.bodyMedium?.copyWith(color: Colores.textoSuave))),
          ]),
        AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(politicaProvider)),
        _ => const Cargando(),
      },
    );
  }
}
