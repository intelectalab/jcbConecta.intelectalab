import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/fabricante.dart';
import '../../estado/fabricante.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';

/// Perfil del fabricante (PerfilFabricante.jsx): los datos con que JCB y los compradores lo conocen, el plan
/// y sus productos. Los datos de contacto se cambian en Mi cuenta y seguridad.
class PantallaPerfilEmpresa extends ConsumerWidget {
  const PantallaPerfilEmpresa({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(miEmpresaProvider);
    final productos = ref.watch(misProductosProvider).value;
    return Pantalla(
      titulo: 'Perfil del fabricante',
      clave: 'perfil_fabricante',
      alActualizar: () {
        ref.invalidate(misProductosProvider);
        return ref.refresh(miEmpresaProvider.future);
      },
      cuerpo: switch (datos) {
        AsyncData(:final value) => _Contenido(e: value, productos: productos),
        AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(miEmpresaProvider)),
        _ => const Cargando(),
      },
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({required this.e, required this.productos});
  final MiEmpresa e;
  final MisProductos? productos;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final publicados = productos?.productos.where((p) => p.estado == EstadoProducto.publicado).length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Text(e.razonSocial, style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            Insignia(e.estado),
            if (e.plan != null) Insignia('Plan ${e.plan}', tono: Tono.neutro),
          ],
        ),
        const SizedBox(height: 16),
        Card(
          margin: EdgeInsets.zero,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                _Dato(e.etiquetaIdentificador, e.identificador),
                _Dato('Rubro', e.rubro),
                _Dato('Punto de producción', e.puntoProduccion),
                _Dato('Ciudad', e.ciudad),
                _Dato('Miembro desde', e.fechaAlta == null ? null : fecha(e.fechaAlta)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          margin: EdgeInsets.zero,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Tu plan', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 8),
                _Dato(
                  'Productos',
                  productos == null
                      ? null
                      : '${productos!.uso.productos}${e.limiteProductos != null ? ' de ${e.limiteProductos}' : ' (sin límite)'} · $publicados ${publicados == 1 ? 'publicado' : 'publicados'}',
                ),
                _Dato('Video por producto', 'hasta ${duracion(e.videoMaxSegundos)}'),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        OutlinedButton.icon(icon: const Icon(Icons.checkroom_outlined), label: const Text('Ver mis productos'), onPressed: () => context.go(Rutas.segunda)),
        const SizedBox(height: 8),
        Text('El contacto, el teléfono, la ciudad y el punto de producción se cambian en Mi cuenta y seguridad.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
      ],
    );
  }
}

class _Dato extends StatelessWidget {
  const _Dato(this.etiqueta, this.valor);
  final String etiqueta;
  final String? valor;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 140,
            child: Text(etiqueta, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          Expanded(child: Text(valor?.isNotEmpty == true ? valor! : '—')),
        ],
      ),
    );
  }
}
