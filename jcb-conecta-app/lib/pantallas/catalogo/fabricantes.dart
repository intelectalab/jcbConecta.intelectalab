import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/comercial.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Fabricantes verificados (FabricantesVerificados.jsx) y perfil público del fabricante (PerfilFabricantePublico.jsx).

const _bienCalificado = 4;

class PantallaFabricantes extends ConsumerStatefulWidget {
  const PantallaFabricantes({super.key});

  @override
  ConsumerState<PantallaFabricantes> createState() => _PantallaFabricantesState();
}

class _PantallaFabricantesState extends ConsumerState<PantallaFabricantes> {
  final _control = ControlFiltros<Fabricante>(
    filtros: [
      Filtro(clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (x) => x.rubro),
      Filtro(clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (x) => x.plan),
    ],
    tarjetas: [
      Tarjeta(clave: 'bien_calificados', etiqueta: 'Bien calificados', icono: Icons.star_outline, detalle: '$_bienCalificado estrellas o más', prueba: (x) => (x.calificacion.promedio ?? 0) >= _bienCalificado),
      Tarjeta(clave: 'con_entregas', etiqueta: 'Con pedidos entregados', icono: Icons.local_shipping_outlined, detalle: 'Ya cumplieron con otros compradores', prueba: (x) => x.calificacion.entregados > 0),
      Tarjeta(clave: 'con_productos', etiqueta: 'Con productos publicados', icono: Icons.inventory_2_outlined, detalle: 'Puedes cotizar hoy', prueba: (x) => x.productosPublicados > 0),
      Tarjeta(clave: 'sin_opiniones', etiqueta: 'Sin opiniones aún', icono: Icons.auto_awesome_outlined, detalle: 'Recién llegados a la plataforma', prueba: (x) => (x.calificacion.promedio ?? 0) == 0),
    ],
    texto: (x) => [x.razonSocial, x.rubro],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(fabricantesProvider);
    return Pantalla(
      titulo: 'Fabricantes verificados',
      clave: 'fabricantes_verificados',
      cuerpo: ListaConCarga<List<Fabricante>>(
        datos: datos,
        alActualizar: () => ref.refresh(fabricantesProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Todos fueron revisados y aprobados por JCB. Los datos de contacto directo no se muestran.',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<Fabricante>(control: _control, datos: datos.value, placeholder: 'Buscar fabricante o rubro'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(lista);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(child: EstadoVacio(_control.activos > 0 ? 'Ningún fabricante coincide con los filtros.' : 'Aún no hay fabricantes verificados.'));
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => _TarjetaFabricante(filas[i]),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _TarjetaFabricante extends ConsumerWidget {
  const _TarjetaFabricante(this.x);
  final Fabricante x;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Card(
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => abrirFabricante(context, x.id),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 8, 4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(x.razonSocial, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
              Insignia(x.plan, tono: Tono.info),
              const SizedBox(width: 6),
            ]),
            if (x.rubro.isNotEmpty) Text(x.rubro, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 4),
            Text('${entero(x.productosPublicados)} productos publicados', style: t.bodyMedium),
            const SizedBox(height: 2),
            TextoCalificacion(x.calificacion),
            Row(children: [
              TextButton(onPressed: () => abrirFabricante(context, x.id), child: const Text('Ver perfil')),
              TextButton.icon(
                icon: const Icon(Icons.chat_bubble_outline, size: 18),
                label: const Text('Chat'),
                onPressed: () => abrirConversacion(context, ref, fabricanteId: x.id),
              ),
            ]),
          ]),
        ),
      ),
    );
  }
}

/// Perfil público del fabricante: plan, calificación, opiniones y productos publicados.
class PantallaPerfilFabricante extends ConsumerWidget {
  const PantallaPerfilFabricante({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(perfilFabricanteProvider(id));
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: datos.value?.fabricante.razonSocial ?? 'Fabricante',
      clave: 'fabricantes_verificados',
      boton: datos.hasValue
          ? FloatingActionButton.extended(
              icon: const Icon(Icons.chat_bubble_outline),
              label: const Text('Chat'),
              onPressed: () => abrirConversacion(context, ref, fabricanteId: id),
            )
          : null,
      cuerpo: switch (datos) {
        AsyncData(:final value) => RefreshIndicator(
            color: Colores.dorado,
            onRefresh: () => ref.refresh(perfilFabricanteProvider(id).future),
            child: CustomScrollView(slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                sliver: SliverList.list(children: [
                  if (value.fabricante.rubro.isNotEmpty) Text(value.fabricante.rubro, style: t.bodyLarge),
                  Text('Gamarra, Lima · miembro desde ${fecha(value.miembroDesde)}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                  const SizedBox(height: 10),
                  Wrap(spacing: 8, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
                    Insignia(value.fabricante.plan, tono: Tono.info),
                    const Insignia('Verificado por JCB', tono: Tono.exito),
                    TextoCalificacion(value.fabricante.calificacion),
                  ]),
                  if (value.opiniones.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    Text('Opiniones de compradores', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                    for (final o in value.opiniones)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Row(children: [
                            Estrellas(o.estrellas),
                            const SizedBox(width: 8),
                            Text('${o.ciudad ?? ''} · ${fecha(o.fecha)}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                          ]),
                          if (o.comentario?.isNotEmpty == true) Padding(padding: const EdgeInsets.only(top: 2), child: Text(o.comentario!)),
                        ]),
                      ),
                  ],
                  const SizedBox(height: 16),
                  Text('Productos publicados (${value.productos.length})', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                ]),
              ),
              GrillaProductos(productos: value.productos, vacio: 'Aún no tiene productos publicados.'),
              const SliverToBoxAdapter(child: SizedBox(height: 64)),
            ]),
          ),
        AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(perfilFabricanteProvider(id))),
        _ => const Cargando(),
      },
    );
  }
}
