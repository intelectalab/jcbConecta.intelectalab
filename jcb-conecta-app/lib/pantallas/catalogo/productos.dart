import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/comercial.dart';
import '../../estado/datos.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Catálogo, recomendados y favoritos del comprador (Catalogo.jsx, Recomendados.jsx y Favoritos.jsx).

const pedidoBajo = 50;
const muyAfin = 70;
const precioBajo = 5;

final _tarjetas = <String, Tarjeta<Producto>>{
  'afines': Tarjeta(clave: 'afines', etiqueta: 'Muy afines a ti', icono: Icons.auto_awesome_outlined, detalle: 'Recomendación de $muyAfin% o más', prueba: (p) => (p.puntaje ?? 0) >= muyAfin),
  'favoritos': Tarjeta(clave: 'favoritos', etiqueta: 'Tus favoritos', icono: Icons.favorite_border, detalle: 'Guardados para cotizar', prueba: (p) => p.favorito),
  'video': Tarjeta(clave: 'video', etiqueta: 'Con video', icono: Icons.videocam_outlined, detalle: 'Míralos antes de cotizar', prueba: (p) => p.videoSegundos > 0),
  'pedido_bajo': Tarjeta(clave: 'pedido_bajo', etiqueta: 'Pedido mínimo bajo', icono: Icons.inventory_2_outlined, detalle: 'Hasta $pedidoBajo unidades', prueba: (p) => p.pedidoMinimo <= pedidoBajo),
  'economicos': Tarjeta(clave: 'economicos', etiqueta: 'Hasta US\$ $precioBajo', icono: Icons.sell_outlined, detalle: 'Por unidad, sin impuesto', prueba: (p) => p.precio <= precioBajo),
};

List<Tarjeta<Producto>> _elegir(List<String> claves) => [for (final c in claves) _tarjetas[c]!];

final _filtroCategoria = Filtro<Producto>(clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (p) => p.categoria);
final _filtroFabricante = Filtro<Producto>(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (p) => p.fabricante);
List<String?> _textoProducto(Producto p) => [p.nombre, p.categoria, p.fabricante];

/// Aplica a la lista los favoritos que cambiaron en esta sesión.
List<Producto> _conFavoritos(WidgetRef ref, List<Producto> lista) {
  final cambios = ref.watch(favoritosCambiadosProvider);
  if (cambios.isEmpty) return lista;
  return [for (final p in lista) cambios.containsKey(p.id) ? p.conFavorito(cambios[p.id]!) : p];
}

/// Pestaña Catálogo. Categoría, fabricante, precio y orden los aplica la API; búsqueda y tarjetas, el teléfono.
class PantallaCatalogo extends ConsumerStatefulWidget {
  const PantallaCatalogo({super.key});

  @override
  ConsumerState<PantallaCatalogo> createState() => _PantallaCatalogoState();
}

class _PantallaCatalogoState extends ConsumerState<PantallaCatalogo> {
  final _control = ControlFiltros<Producto>(tarjetas: _elegir(['afines', 'favoritos', 'video', 'pedido_bajo']), texto: _textoProducto);

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(catalogoProvider);
    final filtros = ref.watch(filtrosCatalogoProvider);
    final notificador = ref.read(filtrosCatalogoProvider.notifier);
    final menu = ref.watch(menuProvider).value;
    final productos = datos.value == null ? null : _conFavoritos(ref, datos.value!.productos);
    final opciones = datos.value;
    final atajos = [
      for (final clave in ['recomendados', 'favoritos', 'fabricantes_verificados'])
        ?menu?.item(clave),
    ];

    return Pantalla(
      titulo: 'Catálogo',
      clave: 'catalogo',
      cuerpo: ListaConCarga<Catalogo>(
        datos: datos,
        alActualizar: () => ref.refresh(catalogoProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (atajos.isNotEmpty)
            SizedBox(
              height: 48,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                children: [
                  for (final item in atajos) ...[
                    ActionChip(avatar: Icon(iconoDe(item.icono), size: 18), label: Text(item.titulo), onPressed: () => abrirModulo(context, item)),
                    const SizedBox(width: 8),
                  ],
                ],
              ),
            ),
          if (opciones?.publicidad.isNotEmpty ?? false) BannerPublicidad(marcas: opciones!.publicidad, alVer: (id) => context.push(Rutas.fabricante(id))),
          BarraFiltros<Producto>(
            control: _control,
            datos: productos,
            placeholder: 'Buscar producto o fabricante',
            extraActivos: filtros.activos - (filtros.texto.trim().isNotEmpty ? 1 : 0),
            alLimpiarExtra: () => notificador.cambiar(filtros.limpio()),
            extra: (context) {
              // El panel se dibuja aparte: lee los filtros vigentes cada vez.
              final f = ref.read(filtrosCatalogoProvider);
              return [
                Desplegable<int>(
                  etiqueta: 'Categoría',
                  todos: 'Todas las categorías',
                  valor: f.categoriaId,
                  opciones: {for (final c in opciones?.categorias ?? const <Opcion>[]) c.id: c.nombre},
                  alCambiar: (v) => notificador.cambiar(ref.read(filtrosCatalogoProvider).copiar(categoriaId: () => v)),
                ),
                const SizedBox(height: 12),
                Desplegable<int>(
                  etiqueta: 'Fabricante',
                  todos: 'Todos los fabricantes',
                  valor: f.fabricanteId,
                  opciones: {for (final c in opciones?.fabricantes ?? const <Opcion>[]) c.id: c.nombre},
                  alCambiar: (v) => notificador.cambiar(ref.read(filtrosCatalogoProvider).copiar(fabricanteId: () => v)),
                ),
                const SizedBox(height: 12),
                Desplegable<int>(
                  etiqueta: 'Precio máximo',
                  todos: 'Cualquier precio',
                  valor: f.precioMax,
                  opciones: const {5: 'Hasta US\$ 5', 10: 'Hasta US\$ 10', 15: 'Hasta US\$ 15'},
                  alCambiar: (v) => notificador.cambiar(ref.read(filtrosCatalogoProvider).copiar(precioMax: () => v)),
                ),
                const SizedBox(height: 12),
                Desplegable<String>(
                  etiqueta: 'Ordenar',
                  valor: f.orden,
                  opciones: const {'recomendados': 'Más recomendados', 'precio_asc': 'Menor precio', 'precio_desc': 'Mayor precio'},
                  alCambiar: (v) => notificador.cambiar(ref.read(filtrosCatalogoProvider).copiar(orden: v ?? 'recomendados')),
                ),
                const SizedBox(height: 12),
              ];
            },
          ),
          if (datos.isLoading && datos.hasValue) const LinearProgressIndicator(color: Colores.dorado, minHeight: 2),
        ]),
        contenido: (_) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) => GrillaProductos(
              productos: _control.aplicar(productos ?? const []),
              vacio: _control.activos + filtros.activos > 0 ? 'Ningún producto coincide con los filtros.' : 'Aún no hay productos publicados.',
            ),
          ),
        ],
      ),
    );
  }
}

/// Recomendados y favoritos: la API envía toda la lista y se filtra en el teléfono.
class PantallaListaProductos extends ConsumerStatefulWidget {
  const PantallaListaProductos.recomendados({super.key})
      : clave = 'recomendados',
        titulo = 'Recomendados para ti',
        descripcion = 'Ordenados según tus compras previas, la calificación del fabricante y el nivel de su plan.',
        vacio = 'Aún no hay productos publicados.';

  const PantallaListaProductos.favoritos({super.key})
      : clave = 'favoritos',
        titulo = 'Mis favoritos',
        descripcion = 'Productos que guardaste para cotizar más adelante.',
        vacio = 'Aún no guardaste favoritos. Toca el corazón en cualquier producto del catálogo.';

  final String clave;
  final String titulo;
  final String descripcion;
  final String vacio;

  @override
  ConsumerState<PantallaListaProductos> createState() => _PantallaListaProductosState();
}

class _PantallaListaProductosState extends ConsumerState<PantallaListaProductos> {
  late final _control = ControlFiltros<Producto>(
    filtros: [_filtroCategoria, _filtroFabricante],
    tarjetas: _elegir(widget.clave == 'favoritos' ? ['video', 'pedido_bajo', 'economicos'] : ['afines', 'favoritos', 'video', 'pedido_bajo']),
    texto: _textoProducto,
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final proveedor = widget.clave == 'favoritos' ? favoritosProvider : recomendadosProvider;
    final datos = ref.watch(proveedor);
    var productos = datos.value == null ? null : _conFavoritos(ref, datos.value!);
    // En Mis favoritos, lo que se quitó desaparece de la lista sin recargarla.
    if (widget.clave == 'favoritos') productos = productos?.where((p) => p.favorito).toList();

    return Pantalla(
      titulo: widget.titulo,
      clave: widget.clave,
      cuerpo: ListaConCarga<List<Producto>>(
        datos: datos,
        alActualizar: () => ref.refresh(proveedor.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          BarraFiltros<Producto>(control: _control, datos: productos, placeholder: 'Buscar producto o fabricante'),
        ]),
        contenido: (_) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) => GrillaProductos(
              productos: _control.aplicar(productos ?? const []),
              vacio: _control.activos > 0 ? 'Ningún producto coincide con los filtros.' : widget.vacio,
            ),
          ),
        ],
      ),
    );
  }
}
