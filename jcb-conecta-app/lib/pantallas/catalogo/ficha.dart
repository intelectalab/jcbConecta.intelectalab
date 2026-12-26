import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:video_player/video_player.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/auth.dart';
import '../../estado/carrito.dart';
import '../../estado/comercial.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';
import '../cotizaciones/cotizacion_tallas.dart';
import '../fabricante/mis_productos.dart';

/// Ficha del producto (FichaProducto.jsx y SolicitarCotizacion.jsx). El comprador guarda favoritos, cotiza y
/// consulta por chat; el fabricante ve su propio producto como lo verán los compradores y puede editarlo.
class PantallaFicha extends ConsumerWidget {
  const PantallaFicha({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(fichaProvider(id));
    final comprador = ref.watch(sesionProvider).usuario?.esComprador ?? false;
    return Pantalla(
      titulo: datos.value?.nombre ?? 'Producto',
      clave: comprador ? 'catalogo' : 'mis_productos',
      alActualizar: () => ref.refresh(fichaProvider(id).future),
      cuerpo: switch (datos) {
        AsyncData(:final value) => _Contenido(f: value, comprador: comprador),
        AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(fichaProvider(id))),
        _ => const Cargando(),
      },
      accionesExtra: [
        if (datos.value case final f? when f.esPropio)
          IconButton(tooltip: 'Editar producto', icon: const Icon(Icons.edit_outlined), onPressed: () => abrirFormularioProducto(context, id: f.id)),
        if (datos.value case final f? when comprador)
          Consumer(builder: (context, ref, _) {
            final favorito = ref.watch(favoritosCambiadosProvider)[f.id] ?? f.favorito;
            return IconButton(
              tooltip: favorito ? 'Quitar de favoritos' : 'Añadir a favoritos',
              icon: Icon(favorito ? Icons.favorite : Icons.favorite_border, color: favorito ? Colores.peligro : null),
              onPressed: () => alternarFavorito(context, ref, f.id),
            );
          }),
      ],
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({required this.f, required this.comprador});
  final Ficha f;
  final bool comprador;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        _Galeria(imagenes: f.imagenes, nombre: f.nombre),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Wrap(spacing: 6, runSpacing: 6, children: [
              Insignia(f.categoria, tono: Tono.neutro),
              if (!f.publicado) Insignia(f.estado),
            ]),
            const SizedBox(height: 8),
            Text(f.nombre, style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Text.rich(TextSpan(children: [
              TextSpan(text: monto(f.precio), style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
              TextSpan(text: '  por unidad, sin impuesto', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ])),
            const SizedBox(height: 10),
            _Dato('Pedido mínimo', '${entero(f.pedidoMinimo)} unidades'),
            _Dato('Tallas', f.tallas?.isNotEmpty == true ? f.tallas! : '—'),
            if (f.variantes != null && f.variantes!.colores.isNotEmpty) _Dato('Colores', f.variantes!.colores.join(', ')),
          ]),
        ),
        if (f.videoUrl != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: OutlinedButton.icon(
              icon: const Icon(Icons.play_circle_outline),
              label: Text('Ver video (${duracion(f.videoSegundos).replaceAll(' min', '')})'),
              onPressed: () => _verVideo(context, f.videoUrl!, f.nombre),
            ),
          ),
        _TarjetaFabricante(f: f, comprador: comprador),
        if (f.variantes != null && f.variantes!.colores.isNotEmpty) _Seccion(
          titulo: 'Variantes y disponibilidad',
          nota: 'Stock declarado por el fabricante (unidades).',
          hijo: _MatrizStock(v: f.variantes!),
        ),
        if (f.escalas.isNotEmpty) _Seccion(
          titulo: 'Precios por volumen',
          nota: 'Escalas referenciales; el fabricante confirma en su cotización.',
          hijo: Column(children: [
            for (final e in f.escalas)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(children: [
                  Expanded(child: Text(e.hasta != null ? '${entero(e.desde)} a ${entero(e.hasta)} u.' : '${entero(e.desde)} u. o más')),
                  Text('${monto(e.precio)} / ud', style: const TextStyle(fontWeight: FontWeight.w600)),
                ]),
              ),
          ]),
        ),
        if (f.especificaciones.isNotEmpty) _Seccion(
          titulo: 'Especificaciones técnicas',
          hijo: Column(children: [for (final e in f.especificaciones.entries) _Dato(e.key, e.value)]),
        ),
        if (comprador && f.publicado) _SolicitarCotizacion(f: f),
        if (comprador && f.similares.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
            child: Text('Productos similares', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          ),
          SizedBox(
            height: 250,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: f.similares.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, i) => SizedBox(width: 170, child: TarjetaProducto(f.similares[i])),
            ),
          ),
        ],
      ],
    );
  }
}

class _Dato extends StatelessWidget {
  const _Dato(this.etiqueta, this.valor);
  final String etiqueta;
  final String valor;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 130, child: Text(etiqueta, style: const TextStyle(color: Colores.textoSuave))),
          Expanded(child: Text(valor, style: const TextStyle(fontWeight: FontWeight.w500))),
        ]),
      );
}

class _Seccion extends StatelessWidget {
  const _Seccion({required this.titulo, required this.hijo, this.nota});
  final String titulo;
  final Widget hijo;
  final String? nota;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
        if (nota != null) Text(nota!, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 6),
        hijo,
      ]),
    );
  }
}

/// Fotos del producto deslizables, con indicador de posición.
class _Galeria extends StatefulWidget {
  const _Galeria({required this.imagenes, required this.nombre});
  final List<String> imagenes;
  final String nombre;

  @override
  State<_Galeria> createState() => _GaleriaState();
}

class _GaleriaState extends State<_Galeria> {
  int _actual = 0;

  @override
  Widget build(BuildContext context) {
    const vacio = ColoredBox(color: Colores.superficieAlt, child: Center(child: Icon(Icons.image_not_supported_outlined, size: 40, color: Colores.textoSuave)));
    return AspectRatio(
      aspectRatio: 4 / 3,
      child: widget.imagenes.isEmpty
          ? vacio
          : Stack(children: [
              PageView.builder(
                itemCount: widget.imagenes.length,
                onPageChanged: (i) => setState(() => _actual = i),
                itemBuilder: (_, i) => Image.network(
                  widget.imagenes[i],
                  fit: BoxFit.cover,
                  semanticLabel: '${widget.nombre}, foto ${i + 1} de ${widget.imagenes.length}',
                  errorBuilder: (_, _, _) => vacio,
                ),
              ),
              if (widget.imagenes.length > 1)
                Positioned(
                  bottom: 8,
                  left: 0,
                  right: 0,
                  child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    for (var i = 0; i < widget.imagenes.length; i++)
                      Container(
                        width: 8,
                        height: 8,
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        decoration: BoxDecoration(shape: BoxShape.circle, color: i == _actual ? Colors.white : Colors.white54),
                      ),
                  ]),
                ),
            ]),
    );
  }
}

class _TarjetaFabricante extends ConsumerWidget {
  const _TarjetaFabricante({required this.f, required this.comprador});
  final Ficha f;
  final bool comprador;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 8, 4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(f.fabricante, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
              Insignia(f.plan, tono: Tono.info),
              const SizedBox(width: 6),
            ]),
            if (f.rubro.isNotEmpty) Text(f.rubro, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 4),
            TextoCalificacion(f.calificacion),
            const SizedBox(height: 4),
            Row(children: [
              const Icon(Icons.lock_outline, size: 14, color: Colores.textoSuave),
              const SizedBox(width: 4),
              Text('Dirección y contacto protegidos por JCB', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ]),
            if (comprador) Wrap(spacing: 4, children: [
              TextButton(onPressed: () => abrirFabricante(context, f.fabricanteId), child: const Text('Ver perfil del fabricante')),
              TextButton.icon(
                icon: const Icon(Icons.chat_bubble_outline, size: 18),
                label: const Text('Consultar por chat'),
                onPressed: () => abrirConversacion(context, ref, fabricanteId: f.fabricanteId),
              ),
            ]),
          ]),
        ),
      ),
    );
  }
}

class _MatrizStock extends StatelessWidget {
  const _MatrizStock({required this.v});
  final Variantes v;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    Widget celda(String texto, {bool cabecera = false, Color? color, TextAlign alineacion = TextAlign.center}) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          child: Text(texto, textAlign: alineacion, style: t.bodyMedium?.copyWith(fontWeight: cabecera ? FontWeight.w600 : null, color: color)),
        );
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Table(
        defaultColumnWidth: const IntrinsicColumnWidth(),
        border: const TableBorder(horizontalInside: BorderSide(color: Colores.borde)),
        children: [
          TableRow(children: [celda('Color', cabecera: true, alineacion: TextAlign.left), for (final ta in v.tallas) celda(ta, cabecera: true)]),
          for (final c in v.colores)
            TableRow(children: [
              celda(c, alineacion: TextAlign.left),
              for (final ta in v.tallas)
                switch (v.stock['$c|$ta']) {
                  null => celda('—'),
                  0 => celda('Agotado', color: Colores.peligro),
                  final s => celda(entero(s)),
                },
            ]),
        ],
      ),
    );
  }
}

/// Bloque para pedir cotización: simple (cantidad e indicaciones) o por tallas y colores.
class _SolicitarCotizacion extends ConsumerStatefulWidget {
  const _SolicitarCotizacion({required this.f});
  final Ficha f;

  @override
  ConsumerState<_SolicitarCotizacion> createState() => _SolicitarCotizacionState();
}

class _SolicitarCotizacionState extends ConsumerState<_SolicitarCotizacion> {
  late final _cantidad = TextEditingController(text: '${widget.f.pedidoMinimo}');
  final _indicaciones = TextEditingController();
  bool _muestra = false;
  bool _enviando = false;
  Map<String, String> _errores = const {};

  @override
  void dispose() {
    _cantidad.dispose();
    _indicaciones.dispose();
    super.dispose();
  }

  /// Pide la cotización o, con [alCarrito], guarda el producto en el carrito (V7).
  Future<void> _enviar({bool alCarrito = false}) async {
    setState(() {
      _enviando = true;
      _errores = const {};
    });
    try {
      final datos = {
        'producto_id': widget.f.id,
        'cantidad': int.tryParse(_cantidad.text.trim()) ?? _cantidad.text.trim(),
        'indicaciones': _indicaciones.text.trim().isEmpty ? null : _indicaciones.text.trim(),
        'solicita_muestra': _muestra,
      };
      final mensaje = alCarrito ? await ref.read(accionesCarritoProvider).agregar(datos) : await ref.read(comercialProvider).solicitarCotizacion(datos);
      if (!mounted) return;
      if (alCarrito) return _avisarCarrito(mensaje);
      avisar(context, mensaje);
      context.push(Rutas.modulo('mis_cotizaciones'));
    } catch (e) {
      if (!mounted) return;
      setState(() => _errores = erroresCampos(e));
      avisar(context, mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  /// Se queda en la ficha para seguir eligiendo; el aviso lleva al carrito.
  void _avisarCarrito(String mensaje) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(mensaje),
      backgroundColor: Colores.noche,
      persist: false,
      action: SnackBarAction(label: 'Ver carrito', textColor: Colores.dorado, onPressed: () => context.push(Rutas.modulo('carrito'))),
    ));

  /// Formulario por tallas y colores: al enviarse devuelve el mensaje de la API.
  Future<void> _porTallas(List<String> incoterms) async {
    final r = await Navigator.of(context).push<({String mensaje, bool alCarrito})>(MaterialPageRoute(
      fullscreenDialog: true,
      builder: (_) => PantallaCotizacionTallas(f: widget.f, incoterms: incoterms),
    ));
    if (r == null || !mounted) return;
    if (r.alCarrito) return _avisarCarrito(r.mensaje);
    avisar(context, r.mensaje);
    context.push(Rutas.modulo('mis_cotizaciones'));
  }

  @override
  Widget build(BuildContext context) {
    final uso = ref.watch(usoCotizacionesProvider).value;
    final agotado = uso?.agotado ?? false;
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
      child: Card(
        margin: EdgeInsets.zero,
        color: Colores.superficie,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('Solicitar cotización', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            TextField(
              controller: _cantidad,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              decoration: InputDecoration(labelText: 'Cantidad', helperText: 'Mínimo ${entero(widget.f.pedidoMinimo)} unidades', errorText: _errores['cantidad']),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _indicaciones,
              maxLines: 3,
              minLines: 1,
              decoration: InputDecoration(labelText: 'Indicaciones', hintText: 'Colores, tallas, estampado, plazo deseado…', errorText: _errores['indicaciones']),
            ),
            CheckboxListTile(
              value: _muestra,
              onChanged: (v) => setState(() => _muestra = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('Quiero una muestra antes de producir'),
              subtitle: const Text('Se coordina con el fabricante'),
            ),
            if (uso != null) Text(uso.texto, style: t.bodySmall?.copyWith(color: agotado ? Colores.aviso : Colores.textoSuave)),
            const SizedBox(height: 12),
            FilledButton.icon(
              icon: _enviando ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.send_outlined),
              label: const Text('Solicitar cotización'),
              onPressed: agotado || _enviando ? null : _enviar,
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              icon: const Icon(Icons.add_shopping_cart_outlined),
              label: const Text('Agregar al carrito'),
              onPressed: _enviando ? null : () => _enviar(alCarrito: true),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              icon: const Icon(Icons.grid_on_outlined),
              label: const Text('Cotización por tallas y colores'),
              onPressed: agotado || uso == null ? null : () => _porTallas(uso.incoterms),
            ),
          ]),
        ),
      ),
    );
  }
}

Future<void> _verVideo(BuildContext context, String url, String nombre) => showDialog<void>(
      context: context,
      barrierColor: Colors.black87,
      builder: (_) => _Video(url: url, nombre: nombre),
    );

class _Video extends StatefulWidget {
  const _Video({required this.url, required this.nombre});
  final String url;
  final String nombre;

  @override
  State<_Video> createState() => _VideoState();
}

class _VideoState extends State<_Video> {
  late final VideoPlayerController _c = VideoPlayerController.networkUrl(Uri.parse(widget.url));
  String? _error;

  @override
  void initState() {
    super.initState();
    _c.initialize().then((_) {
      if (mounted) setState(() {});
      _c.play();
    }).catchError((Object _) {
      if (mounted) setState(() => _error = 'No se pudo reproducir el video. Revisa tu conexión.');
    });
    _c.addListener(() {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Dialog.fullscreen(
      backgroundColor: Colors.black,
      child: SafeArea(
        child: Stack(children: [
          Center(
            child: _error != null
                ? Padding(padding: const EdgeInsets.all(24), child: Text(_error!, style: const TextStyle(color: Colors.white), textAlign: TextAlign.center))
                : !_c.value.isInitialized
                    ? const CircularProgressIndicator(color: Colores.dorado)
                    : GestureDetector(
                        onTap: () => _c.value.isPlaying ? _c.pause() : _c.play(),
                        child: Semantics(
                          label: 'Video de ${widget.nombre}',
                          child: AspectRatio(aspectRatio: _c.value.aspectRatio, child: VideoPlayer(_c)),
                        ),
                      ),
          ),
          Positioned(
            top: 4,
            right: 4,
            child: IconButton(tooltip: 'Cerrar', icon: const Icon(Icons.close, color: Colors.white), onPressed: () => Navigator.of(context).pop()),
          ),
          if (_c.value.isInitialized)
            Positioned(
              left: 8,
              right: 8,
              bottom: 8,
              child: Row(children: [
                IconButton(
                  tooltip: _c.value.isPlaying ? 'Pausar' : 'Reproducir',
                  icon: Icon(_c.value.isPlaying ? Icons.pause : Icons.play_arrow, color: Colors.white),
                  onPressed: () => _c.value.isPlaying ? _c.pause() : _c.play(),
                ),
                Expanded(child: VideoProgressIndicator(_c, allowScrubbing: true, colors: const VideoProgressColors(playedColor: Colores.dorado))),
              ]),
            ),
        ]),
      ),
    );
  }
}
