import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/operacion.dart';
import '../../estado/operacion.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Seguimiento de exportación (comprador, F2-4; SeguimientoExportacion.jsx): dónde está su mercadería, tramo por tramo.
/// Solo ve sus órdenes, nunca las de otros compradores del mismo consolidado.
class PantallaSeguimiento extends ConsumerStatefulWidget {
  const PantallaSeguimiento({super.key});

  @override
  ConsumerState<PantallaSeguimiento> createState() => _PantallaSeguimientoState();
}

class _PantallaSeguimientoState extends ConsumerState<PantallaSeguimiento> {
  final _control = ControlFiltros<OrdenSeguimiento>(
    filtros: [
      Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (o) => o.estadoVisible),
      Filtro(clave: 'via', etiqueta: 'Vía', todos: 'Todas las vías', valor: (o) => o.via ?? o.envioPropio?['via'] as String? ?? 'Sin vía'),
    ],
    tarjetas: [
      Tarjeta(clave: 'sin_consolidar', etiqueta: 'Por consolidar', icono: Icons.schedule, detalle: 'Se consolidan al llegar a JCB', prueba: (o) => o.estadoGeneral == OrdenSeguimiento.porConsolidar),
      Tarjeta(clave: 'preparacion', etiqueta: 'En preparación', icono: Icons.inventory_2_outlined, detalle: 'En el almacén de JCB', prueba: (o) => o.estadoGeneral == 'En preparación'),
      Tarjeta(clave: 'transito', etiqueta: 'En tránsito', icono: Icons.local_shipping_outlined, detalle: 'Camino a su destino', prueba: (o) => o.estadoGeneral == 'En tránsito'),
      Tarjeta(clave: 'entregadas', etiqueta: 'Entregadas', icono: Icons.check_circle_outline, detalle: 'Ya en tus manos', prueba: (o) => o.estadoGeneral == 'Entregado'),
    ],
    texto: (o) => [o.codigo, o.producto, o.codigoConsolidado],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(seguimientoProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Seguimiento de exportación',
      clave: 'seguimiento',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(seguimientoProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Dónde está tu mercadería, tramo por tramo, desde el almacén de JCB en Lima hasta la entrega.',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<OrdenSeguimiento>(control: _control, datos: datos.value, placeholder: 'Buscar orden, producto o consolidado'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(lista);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(
                    child: EstadoVacio(_control.activos > 0 ? 'Ninguna orden coincide con los filtros.' : 'Aún no tienes órdenes despachadas desde Gamarra.'));
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) => _TarjetaOrden(orden: filas[i]),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _TarjetaOrden extends StatelessWidget {
  const _TarjetaOrden({required this.orden});
  final OrdenSeguimiento orden;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final o = orden;
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text.rich(TextSpan(children: [
                TextSpan(text: o.codigo, style: const TextStyle(fontWeight: FontWeight.w700)),
                TextSpan(text: ' · ${o.producto}'),
              ])),
            ),
            Insignia(o.estadoVisible),
          ]),
          const SizedBox(height: 6),
          if (o.codigoConsolidado == null && o.envioPropio != null)
            Text(_envioDirecto(o.envioPropio!), style: t.bodySmall?.copyWith(color: Colores.textoSuave))
          else if (o.codigoConsolidado == null)
            Text(o.estadoGeneral == OrdenSeguimiento.porConsolidar ? '${o.etapa}. Se consolidará cuando llegue a JCB.' : '${o.etapa}.',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave))
          else ...[
            Text('Consolidado ${o.codigoConsolidado} · ${o.via} a ${o.destino}${o.bultos != null ? ' · ${o.bultos} bultos' : ''}',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 10),
            for (var i = 0; i < o.tramos.length; i++) _Tramo(tramo: o.tramos[i], estado: i < o.tramoActual ? 1 : (i == o.tramoActual ? 2 : 0), ultimo: i == o.tramos.length - 1),
          ],
        ]),
      ),
    );
  }
}

/// Un tramo de la línea de tiempo. estado: 0 pendiente, 1 alcanzado, 2 actual.
class _Tramo extends StatelessWidget {
  const _Tramo({required this.tramo, required this.estado, required this.ultimo});
  final TramoSeguimiento tramo;
  final int estado;
  final bool ultimo;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final color = estado == 2 ? Colores.dorado : (estado == 1 ? Colores.noche : Colores.borde);
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SizedBox(
          width: 20,
          child: Column(children: [
            const SizedBox(height: 4),
            Container(width: 12, height: 12, decoration: BoxDecoration(shape: BoxShape.circle, color: estado == 0 ? Colores.superficie : color, border: Border.all(color: color, width: 2))),
            if (!ultimo) Expanded(child: Container(width: 2, color: Colores.borde)),
          ]),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(tramo.nombre,
                  semanticsLabel: estado == 2 ? '${tramo.nombre}, tramo actual' : null,
                  style: t.bodyMedium?.copyWith(fontWeight: estado == 2 ? FontWeight.w700 : FontWeight.w400, color: estado == 0 ? Colores.textoSuave : Colores.texto)),
              if (estado > 0 && tramo.fecha != null)
                Text('${fecha(tramo.fecha)}${tramo.nota != null ? ' · ${tramo.nota}' : ''}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ]),
          ),
        ),
      ]),
    );
  }
}

/// Orden que viajó sola, con su propia ficha de envío (antes de F2-4 o sin consolidado).
String _envioDirecto(Map<String, dynamic> e) {
  final partes = [
    'Envío directo',
    if (e['via'] != null) e['via'] as String,
    if (e['transportista'] != null) e['transportista'] as String,
    'salió el ${fecha(e['salida'] as String?)}',
    if (e['entrega'] != null) 'entregada el ${fecha(e['entrega'] as String?)}',
  ];
  return '${partes.join(' · ')}.';
}
