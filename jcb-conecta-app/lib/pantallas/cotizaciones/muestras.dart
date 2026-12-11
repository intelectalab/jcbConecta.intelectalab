import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/auth.dart';
import '../../estado/comercial.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Muestras previas a la compra (Muestras.jsx). El comprador confirma la recepción y aprueba o rechaza;
/// el fabricante marca el envío con la guía.
class PantallaMuestras extends ConsumerStatefulWidget {
  const PantallaMuestras({super.key});

  @override
  ConsumerState<PantallaMuestras> createState() => _PantallaMuestrasState();
}

const _detalle = {
  EstadoMuestra.solicitada: (Icons.schedule, 'Falta el envío del fabricante'),
  EstadoMuestra.enviada: (Icons.local_shipping_outlined, 'En camino al comprador'),
  EstadoMuestra.recibida: (Icons.inventory_outlined, 'Falta la aprobación del comprador'),
  EstadoMuestra.aprobada: (Icons.check_circle_outline, 'Listas para la compra'),
};

class _PantallaMuestrasState extends ConsumerState<PantallaMuestras> {
  ControlFiltros<Muestra>? _control;

  ControlFiltros<Muestra> _controlPara(bool comprador) => _control ??= ControlFiltros<Muestra>(
        filtros: [
          Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado),
          // Cada parte filtra por su contraparte.
          comprador
              ? Filtro(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (m) => m.fabricante)
              : Filtro(clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (m) => m.comprador),
        ],
        tarjetas: [
          for (final e in _detalle.entries)
            Tarjeta(clave: e.key, etiqueta: '${e.key}s', icono: e.value.$1, detalle: e.value.$2, prueba: (m) => m.estado == e.key),
        ],
        texto: (m) => [m.codigo, m.producto, m.cotizacion, m.comprador, m.fabricante, m.guia],
      );

  @override
  void dispose() {
    _control?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final comprador = ref.watch(sesionProvider).usuario?.esComprador ?? true;
    final datos = ref.watch(muestrasProvider);
    final control = _controlPara(comprador);
    return Pantalla(
      titulo: 'Muestras',
      clave: 'muestras',
      cuerpo: ListaConCarga<List<Muestra>>(
        datos: datos,
        alActualizar: () => ref.refresh(muestrasProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Seguimiento de las muestras previas a la compra.', style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<Muestra>(control: control, datos: datos.value, placeholder: 'Buscar muestra, producto, cotización o guía'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: control,
            builder: (context, _) {
              final filas = control.aplicar(lista);
              if (filas.isEmpty) return SliverToBoxAdapter(child: EstadoVacio(control.activos > 0 ? 'Ninguna muestra coincide con los filtros.' : 'Sin muestras'));
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => _TarjetaMuestra(m: filas[i], comprador: comprador),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _TarjetaMuestra extends ConsumerWidget {
  const _TarjetaMuestra({required this.m, required this.comprador});
  final Muestra m;
  final bool comprador;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final acciones = ref.read(comercialProvider);
    Future<void> hacer(String accion, {String? guia}) => ejecutar(context, () => acciones.accionMuestra(m.id, accion, guia: guia));

    final botones = <Widget>[
      if (!comprador && m.estado == EstadoMuestra.solicitada)
        FilledButton(
          onPressed: () async {
            final guia = await _pedirGuia(context, m.codigo);
            if (guia != null) await hacer('enviar', guia: guia);
          },
          child: const Text('Marcar enviada'),
        ),
      if (comprador && m.estado == EstadoMuestra.enviada) FilledButton(onPressed: () => hacer('recibir'), child: const Text('Recibí la muestra')),
      if (comprador && m.estado == EstadoMuestra.recibida) ...[
        FilledButton(onPressed: () => hacer('aprobar'), child: const Text('Aprobar')),
        OutlinedButton(
          onPressed: () async {
            if (await confirmar(context, titulo: 'Rechazar muestra ${m.codigo}', mensaje: 'El fabricante verá que la muestra no fue aprobada.', accion: 'Rechazar', peligro: true)) {
              await hacer('rechazar');
            }
          },
          child: const Text('Rechazar'),
        ),
      ],
    ];

    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text(m.codigo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
            const Spacer(),
            Insignia(m.estado),
          ]),
          const SizedBox(height: 4),
          Text(m.producto, style: t.bodyMedium),
          Text(comprador ? m.fabricante : m.comprador, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 4),
          Text('Cotización ${m.cotizacion ?? '—'} · Guía ${m.guia?.isNotEmpty == true ? m.guia : '—'}', style: t.bodySmall),
          if (botones.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 8, children: botones),
          ],
        ]),
      ),
    );
  }
}

/// El controlador no se libera al cerrar: el diálogo aún lo usa durante la animación de salida.
Future<String?> _pedirGuia(BuildContext context, String codigo) {
  final texto = TextEditingController();
  return showDialog<String>(
    context: context,
    builder: (context) => StatefulBuilder(
      builder: (context, setState) => AlertDialog(
        title: Text('Enviar muestra $codigo'),
        content: TextField(
          controller: texto,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Courier y guía de seguimiento', hintText: 'Ej.: Olva · 4471288'),
          onChanged: (_) => setState(() {}),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancelar')),
          FilledButton(onPressed: texto.text.trim().isEmpty ? null : () => Navigator.of(context).pop(texto.text.trim()), child: const Text('Marcar enviada')),
        ],
      ),
    ),
  );
}
