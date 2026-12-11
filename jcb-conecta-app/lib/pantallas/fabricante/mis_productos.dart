import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/fabricante.dart';
import '../../estado/fabricante.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Mis productos del fabricante (MisProductos.jsx): pestaña «Productos». Los productos nuevos pasan por la
/// revisión de JCB antes de publicarse.
class PantallaMisProductos extends ConsumerStatefulWidget {
  const PantallaMisProductos({super.key});

  @override
  ConsumerState<PantallaMisProductos> createState() => _PantallaMisProductosState();
}

class _PantallaMisProductosState extends ConsumerState<PantallaMisProductos> {
  final _control = ControlFiltros<MiProducto>(
    filtros: [
      Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (p) => p.estado, opciones: EstadoProducto.todos),
      Filtro(clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (p) => p.categoria),
    ],
    tarjetas: [
      Tarjeta(
        clave: 'publicados',
        etiqueta: 'Publicados',
        icono: Icons.check_circle_outline,
        detalle: 'Los compradores ya los ven',
        prueba: (p) => p.estado == EstadoProducto.publicado,
      ),
      Tarjeta(
        clave: 'en_revision',
        etiqueta: 'En revisión',
        icono: Icons.schedule,
        detalle: 'JCB los revisa antes de publicarlos',
        prueba: (p) => p.estado == EstadoProducto.enRevision,
      ),
      Tarjeta(clave: 'rechazados', etiqueta: 'Rechazados', icono: Icons.cancel_outlined, detalle: 'Corrígelos y envíalos de nuevo', prueba: (p) => p.rechazado),
      Tarjeta(clave: 'pausados', etiqueta: 'Pausados', icono: Icons.pause_circle_outline, detalle: 'Ocultos del catálogo', prueba: (p) => p.pausado),
    ],
    texto: (p) => [p.nombre, p.categoria],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(misProductosProvider);
    final uso = datos.value?.uso;
    return Pantalla(
      titulo: 'Mis productos',
      clave: 'mis_productos',
      boton: uso == null
          ? null
          : FloatingActionButton.extended(
              icon: const Icon(Icons.add),
              label: const Text('Subir producto'),
              // Con el plan lleno el botón avisa en lugar de abrir el formulario.
              onPressed: uso.lleno
                  ? () => avisar(context, 'Llegaste al límite de ${uso.limiteProductos} productos de tu plan ${uso.plan}.', error: true)
                  : () => abrirFormularioProducto(context),
            ),
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(misProductosProvider.future),
        cabecera: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (uso != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Text(
                  'Plan ${uso.plan}: ${uso.productos}${uso.limiteProductos != null ? ' de ${uso.limiteProductos}' : ''} productos · '
                  'video hasta ${duracion(uso.videoMaxSegundos)}${uso.lleno ? ' · Llegaste al límite de tu plan.' : ''}',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(color: uso.lleno ? Colores.aviso : Colores.textoSuave),
                ),
              ),
            BarraFiltros<MiProducto>(control: _control, datos: datos.value?.productos, placeholder: 'Buscar producto o categoría'),
          ],
        ),
        contenido: (d) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(d.productos);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(
                  child: EstadoVacio(
                    _control.activos > 0 ? 'Ningún producto coincide con los filtros.' : 'Aún no subes productos. Sube el primero para que JCB lo revise.',
                  ),
                );
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 88),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => ElementoLista(child: _FilaProducto(filas[i])),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

/// Abre el formulario para subir (sin [id]) o editar un producto y avisa el resultado al volver.
Future<void> abrirFormularioProducto(BuildContext context, {int? id}) async {
  final mensaje = await context.push<String>(id == null ? Rutas.productoNuevo : Rutas.miProducto(id));
  if (mensaje != null && context.mounted) avisar(context, mensaje);
}

class _FilaProducto extends ConsumerWidget {
  const _FilaProducto(this.p);
  final MiProducto p;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return InkWell(
      onTap: () => context.push(Rutas.producto(p.id)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 4, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Miniatura(p.imagen, lado: 56),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    p.nombre,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  Text(p.categoria, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                  const SizedBox(height: 4),
                  Text('${monto(p.precio)} / ud · mín. ${entero(p.pedidoMinimo)} u. · ${duracion(p.videoSegundos)}', style: t.bodySmall),
                  const SizedBox(height: 6),
                  Insignia(p.estado),
                  if (p.motivoRechazo?.isNotEmpty == true)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(p.motivoRechazo!, style: t.bodySmall?.copyWith(color: Colores.peligro)),
                    ),
                ],
              ),
            ),
            _MenuProducto(p),
          ],
        ),
      ),
    );
  }
}

/// Acciones de la fila: editar, pausar o reactivar y eliminar.
class _MenuProducto extends ConsumerWidget {
  const _MenuProducto(this.p);
  final MiProducto p;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final acciones = ref.read(fabricanteProvider);
    return PopupMenuButton<String>(
      tooltip: 'Acciones de ${p.nombre}',
      onSelected: (accion) async {
        switch (accion) {
          case 'editar':
            await abrirFormularioProducto(context, id: p.id);
          case 'pausa':
            await ejecutar(context, () => acciones.alternarPausa(p.id));
          case 'eliminar':
            final si = await confirmar(
              context,
              titulo: 'Eliminar producto',
              mensaje: '¿Eliminar «${p.nombre}»? Dejará de verse en el catálogo. JCB puede restaurarlo desde la papelera.',
              accion: 'Eliminar',
              peligro: true,
            );
            if (si && context.mounted) await ejecutar(context, () => acciones.eliminarProducto(p.id));
        }
      },
      itemBuilder: (_) => [
        const PopupMenuItem(
          value: 'editar',
          child: ListTile(leading: Icon(Icons.edit_outlined), title: Text('Editar'), contentPadding: EdgeInsets.zero),
        ),
        // Un producto rechazado no se pausa: se edita para enviarlo de nuevo a revisión.
        if (!p.rechazado)
          PopupMenuItem(
            value: 'pausa',
            child: ListTile(
              leading: Icon(p.pausado ? Icons.play_circle_outline : Icons.pause_circle_outline),
              title: Text(p.pausado ? 'Reactivar' : 'Pausar'),
              contentPadding: EdgeInsets.zero,
            ),
          ),
        const PopupMenuItem(
          value: 'eliminar',
          child: ListTile(
            leading: Icon(Icons.delete_outline, color: Colores.peligro),
            title: Text('Eliminar'),
            contentPadding: EdgeInsets.zero,
          ),
        ),
      ],
    );
  }
}
