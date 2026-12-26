import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/errores.dart';
import '../core/formato.dart';
import '../core/tema.dart';
import '../datos/comercial.dart';
import '../estado/comercial.dart';
import '../rutas.dart';
import 'comunes.dart';

/// Piezas comunes de las pantallas comerciales: insignias de estado, calificación, tarjeta de producto
/// y la forma de abrir fichas, perfiles y conversaciones.

enum Tono { neutro, info, exito, aviso, peligro }

/// Tono de un estado, como Insignia de la web.
Tono tonoDe(String estado) => switch (estado) {
      'Aceptada' || 'Aprobada' || 'Publicado' || 'Recibida' || 'Aprobado' || 'Activo' || 'Verificado' || 'Calificado' || 'Resuelto' || 'Pagado' || 'Aplicado' || 'Completado' || 'Entregado al comprador' => Tono.exito,
      'Respondida' || 'Enviada' || 'En análisis' || 'Confirmado' || 'Comprometido' || 'Solicitado' || 'En curso' || 'Por confirmar' => Tono.info,
      'Solicitada' || 'Pendiente' || 'En revisión' || 'Abierto' || 'En verificación' || 'Por pagar' || 'Por cobrar' || 'Pendiente de anticipo' => Tono.aviso,
      'Rechazada' || 'Observado' || 'Vencida' || 'Anulada' || 'Bloqueado' || 'Rechazado' || 'Cancelada' => Tono.peligro,
      _ => Tono.neutro,
    };

class Insignia extends StatelessWidget {
  const Insignia(this.texto, {super.key, this.tono});
  final String texto;
  final Tono? tono;

  @override
  Widget build(BuildContext context) {
    final (fondo, color) = switch (tono ?? tonoDe(texto)) {
      Tono.exito => (Colores.exitoFondo, Colores.exito),
      Tono.info => (Colores.infoFondo, Colores.info),
      Tono.aviso => (Colores.avisoFondo, Colores.aviso),
      Tono.peligro => (Colores.peligroFondo, Colores.peligro),
      Tono.neutro => (Colores.superficieAlt, Colores.textoSuave),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(color: fondo, borderRadius: BorderRadius.circular(20)),
      child: Text(texto, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600)),
    );
  }
}

/// Promedio de estrellas, opiniones y pedidos entregados del fabricante.
class TextoCalificacion extends StatelessWidget {
  const TextoCalificacion(this.c, {super.key, this.compacta = false});
  final Calificacion c;
  final bool compacta;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    if (c.promedio == null || c.promedio == 0) return Text('Sin calificaciones', style: t.bodySmall?.copyWith(color: Colores.textoSuave));
    return Row(mainAxisSize: MainAxisSize.min, children: [
      const Icon(Icons.star_rounded, size: 18, color: Colores.dorado),
      const SizedBox(width: 2),
      Text(c.promedio!.toStringAsFixed(1).replaceAll('.', ','), style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
      if (!compacta) ...[
        const SizedBox(width: 4),
        Flexible(
          child: Text('(${c.opiniones} ${c.opiniones == 1 ? 'opinión' : 'opiniones'} · ${c.entregados} entregados)',
              style: t.bodySmall?.copyWith(color: Colores.textoSuave), overflow: TextOverflow.ellipsis),
        ),
      ],
    ]);
  }
}

class Estrellas extends StatelessWidget {
  const Estrellas(this.valor, {super.key, this.tamano = 16});
  final int valor;
  final double tamano;

  @override
  Widget build(BuildContext context) => Semantics(
        label: '$valor de 5 estrellas',
        excludeSemantics: true,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          for (var i = 1; i <= 5; i++) Icon(i <= valor ? Icons.star_rounded : Icons.star_outline_rounded, size: tamano, color: i <= valor ? Colores.dorado : Colores.borde),
        ]),
      );
}

/// Valor de favorito vigente: el último cambio de esta sesión o el que trajo la API.
bool esFavorito(WidgetRef ref, Producto p) => ref.watch(favoritosCambiadosProvider)[p.id] ?? p.favorito;

/// Tarjeta de producto de las grillas. Con [conFavorito] muestra el corazón.
class TarjetaProducto extends ConsumerWidget {
  const TarjetaProducto(this.p, {super.key, this.conFavorito = true});
  final Producto p;
  final bool conFavorito;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final favorito = esFavorito(ref, p);
    return Card(
      clipBehavior: Clip.antiAlias,
      margin: EdgeInsets.zero,
      child: InkWell(
        onTap: () => abrirProducto(context, p.id),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          AspectRatio(
            aspectRatio: 4 / 3,
            child: Stack(fit: StackFit.expand, children: [
              _Imagen(p.imagen, nombre: p.nombre),
              if (p.publicidad) const Positioned(left: 6, top: 6, child: Insignia('Publicidad', tono: Tono.aviso)),
              if (p.videoSegundos > 0)
                Positioned(
                  left: 6,
                  bottom: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(4)),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.play_arrow_rounded, size: 14, color: Colors.white),
                      Text(duracion(p.videoSegundos).replaceAll(' min', ''), style: t.labelSmall?.copyWith(color: Colors.white)),
                    ]),
                  ),
                ),
              if (conFavorito)
                Positioned(
                  right: 4,
                  top: 4,
                  child: IconButton.filledTonal(
                    style: IconButton.styleFrom(backgroundColor: Colors.white.withValues(alpha: 0.9), minimumSize: const Size(36, 36)),
                    tooltip: favorito ? 'Quitar de favoritos' : 'Añadir a favoritos',
                    isSelected: favorito,
                    icon: const Icon(Icons.favorite_border, size: 20, color: Colores.textoSuave),
                    selectedIcon: const Icon(Icons.favorite, size: 20, color: Colores.peligro),
                    onPressed: () => alternarFavorito(context, ref, p.id),
                  ),
                ),
            ]),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.nombre, maxLines: 2, overflow: TextOverflow.ellipsis, style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600, height: 1.2)),
                const SizedBox(height: 2),
                Text(p.fabricante, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                const Spacer(),
                Row(children: [
                  Expanded(child: Text('${monto(p.precio)} / ud', style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w700))),
                  if (p.puntaje != null)
                    Tooltip(
                      message: 'Afinidad de la recomendación',
                      child: Text('${p.puntaje}%', style: t.labelSmall?.copyWith(color: Colores.doradoTexto, fontWeight: FontWeight.w700)),
                    ),
                ]),
                Text('Pedido mín. ${entero(p.pedidoMinimo)} uds', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}

class _Imagen extends StatelessWidget {
  const _Imagen(this.url, {required this.nombre});
  final String? url;
  final String nombre;

  @override
  Widget build(BuildContext context) {
    const vacio = ColoredBox(color: Colores.superficieAlt, child: Center(child: Icon(Icons.image_not_supported_outlined, color: Colores.textoSuave)));
    if (url == null) return vacio;
    return Image.network(url!, fit: BoxFit.cover, semanticLabel: nombre, errorBuilder: (_, _, _) => vacio);
  }
}

/// Grilla de productos de dos columnas, como fragmento desplazable (sliver).
class GrillaProductos extends StatelessWidget {
  const GrillaProductos({super.key, required this.productos, required this.vacio, this.conFavorito = true});
  final List<Producto> productos;
  final String vacio;
  final bool conFavorito;

  @override
  Widget build(BuildContext context) {
    if (productos.isEmpty) return SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 24), child: EstadoVacio(vacio)));
    final ancho = MediaQuery.sizeOf(context).width;
    return SliverPadding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      sliver: SliverGrid.builder(
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: ancho >= 600 ? 3 : 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          mainAxisExtent: (ancho >= 600 ? (ancho - 56) / 3 : (ancho - 44) / 2) * 3 / 4 + 112,
        ),
        itemCount: productos.length,
        itemBuilder: (_, i) => TarjetaProducto(productos[i], conFavorito: conFavorito),
      ),
    );
  }
}

void abrirProducto(BuildContext context, int id) => context.push(Rutas.producto(id));

void abrirFabricante(BuildContext context, int id) => context.push(Rutas.fabricante(id));

/// Añade o quita de favoritos y avisa con el mensaje de la API.
Future<void> alternarFavorito(BuildContext context, WidgetRef ref, int id) async {
  try {
    final r = await ref.read(comercialProvider).alternarFavorito(id);
    if (context.mounted) avisar(context, r.mensaje);
  } catch (e) {
    if (context.mounted) avisar(context, mensajeError(e), error: true);
  }
}

/// Abre (o reutiliza) la conversación con el fabricante o sobre la cotización y la muestra.
Future<void> abrirConversacion(BuildContext context, WidgetRef ref, {int? fabricanteId, int? cotizacionId}) async {
  try {
    final id = await ref.read(comercialProvider).abrirConversacion(fabricanteId: fabricanteId, cotizacionId: cotizacionId);
    if (context.mounted) context.push(Rutas.conversacion(id));
  } catch (e) {
    if (context.mounted) avisar(context, mensajeError(e), error: true);
  }
}

/// Ejecuta una acción que devuelve el mensaje de la API y lo muestra. Devuelve true si salió bien.
Future<bool> ejecutar(BuildContext context, Future<String> Function() accion) async {
  try {
    final mensaje = await accion();
    if (context.mounted) avisar(context, mensaje);
    return true;
  } catch (e) {
    if (context.mounted) avisar(context, mensajeError(e), error: true);
    return false;
  }
}

/// Pide confirmación antes de una acción que no se puede deshacer.
Future<bool> confirmar(BuildContext context, {required String titulo, required String mensaje, required String accion, bool peligro = false}) async {
  final r = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(titulo),
      content: Text(mensaje),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(accion.toLowerCase().startsWith('cancelar') ? 'Volver' : 'Cancelar')),
        FilledButton(
          style: peligro ? FilledButton.styleFrom(backgroundColor: Colores.peligro) : null,
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(accion),
        ),
      ],
    ),
  );
  return r ?? false;
}

/// Lista con estado de carga y error que se desliza para actualizar: cabecera fija y contenido en slivers.
class ListaConCarga<T> extends StatelessWidget {
  const ListaConCarga({super.key, required this.datos, required this.alActualizar, required this.cabecera, required this.contenido});

  final AsyncValue<T> datos;
  final Future<void> Function() alActualizar;
  final Widget cabecera;
  final List<Widget> Function(T) contenido;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: Colores.dorado,
      onRefresh: alActualizar,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(child: cabecera),
          ...switch (datos) {
            AsyncData(:final value) => contenido(value),
            AsyncError(:final error) when !datos.hasValue => [
                SliverToBoxAdapter(child: MensajeError(mensaje: mensajeError(error), alReintentar: alActualizar)),
              ],
            _ when datos.hasValue => contenido(datos.requireValue),
            _ => [const SliverFillRemaining(hasScrollBody: false, child: Cargando())],
          },
        ],
      ),
    );
  }
}

/// Marcas con publicidad vigente arriba del catálogo (F2-5, D-13): siempre con la etiqueta «Publicidad».
class BannerPublicidad extends StatelessWidget {
  const BannerPublicidad({super.key, required this.marcas, required this.alVer});
  final List<MarcaPublicidad> marcas;
  final ValueChanged<int> alVer;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final ancho = MediaQuery.sizeOf(context).width - 32;
    return SizedBox(
      height: 92,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 2),
        itemCount: marcas.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, i) {
          final m = marcas[i];
          return SizedBox(
            width: marcas.length == 1 ? ancho : ancho * 0.85,
            child: Card(
              margin: EdgeInsets.zero,
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => alVer(m.id),
                child: Row(children: [
                  SizedBox(width: 80, height: double.infinity, child: _Imagen(m.imagen, nombre: m.razonSocial)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Insignia('Publicidad', tono: Tono.aviso),
                      const SizedBox(height: 4),
                      Text(m.razonSocial, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                      Text([m.rubro, m.ciudad, m.productos == 1 ? '1 producto' : '${m.productos} productos'].whereType<String>().join(' · '),
                          maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    ]),
                  ),
                  const Icon(Icons.chevron_right, color: Colores.textoSuave),
                  const SizedBox(width: 8),
                ]),
              ),
            ),
          );
        },
      ),
    );
  }
}
