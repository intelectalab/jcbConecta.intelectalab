import 'dart:io';
import 'package:dio/dio.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../datos/fabricante.dart';
import '../../estado/fabricante.dart';
import '../../widgets/comunes.dart';

/// Hasta 4 fotos por producto (Producto::MAX_IMAGENES).
const maxFotos = 4;

/// Subir un producto (sin [id]) o editarlo (ModalProducto.jsx). Al guardar se cierra devolviendo el mensaje de la API.
class PantallaFormularioProducto extends ConsumerWidget {
  const PantallaFormularioProducto({super.key, this.id});
  final int? id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lista = ref.watch(misProductosProvider);
    final producto = id == null ? null : ref.watch(miProductoProvider(id!));
    final titulo = id == null ? 'Subir producto' : 'Editar producto';
    final error = lista.error ?? producto?.error;
    Widget cuerpo;
    if (error != null) {
      cuerpo = MensajeError(
        mensaje: mensajeError(error),
        alReintentar: () {
          ref.invalidate(misProductosProvider);
          if (id != null) ref.invalidate(miProductoProvider(id!));
        },
      );
    } else if (lista.value == null || (producto != null && producto.value == null)) {
      cuerpo = const Cargando();
    } else {
      return _Formulario(titulo: titulo, inicial: producto?.value, categorias: lista.value!.categorias, uso: lista.value!.uso);
    }
    return Scaffold(
      appBar: AppBar(title: Text(titulo)),
      body: cuerpo,
    );
  }
}

class _Formulario extends ConsumerStatefulWidget {
  const _Formulario({required this.titulo, required this.inicial, required this.categorias, required this.uso});
  final String titulo;
  final ProductoEditable? inicial;
  final List<Opcion> categorias;
  final UsoProductos uso;

  @override
  ConsumerState<_Formulario> createState() => _FormularioState();
}

class _FormularioState extends ConsumerState<_Formulario> {
  late final Map<String, TextEditingController> _campos = {
    for (final k in ProductoEditable.clavesCampos)
      if (k != 'categoria_id') k: TextEditingController(text: widget.inicial?.campos[k] ?? (k == 'pedido_minimo' ? '60' : ''))..addListener(_cambio),
  };
  late int? _categoria = int.tryParse(widget.inicial?.campos['categoria_id'] ?? '');
  late bool _incluyeImpuesto = widget.inicial?.campos['precio_incluye_impuesto'] == '1';

  late final List<({int id, String url})> _existentes = [...?widget.inicial?.imagenes];
  final List<int> _quitar = [];
  final List<ArchivoElegido> _nuevas = [];

  ArchivoElegido? _video;
  int? _videoSegundos;
  bool _quitarVideo = false;

  late final _colores = TextEditingController(text: _unicos(widget.inicial?.variantes.map((v) => v.color)))..addListener(_cambio);
  late final _tallasMatriz = TextEditingController(text: _unicos(widget.inicial?.variantes.map((v) => v.talla)))..addListener(_cambio);
  late final Map<String, int> _stock = {
    for (final v in [...?widget.inicial?.variantes]) '${v.color}|${v.talla}': v.stock,
  };

  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _guardando = false;
  bool _cambiado = false;

  static String _unicos(Iterable<String>? valores) => (valores ?? const <String>[]).toSet().join(', ');
  static List<String> _separar(String texto) => texto.split(',').map((x) => x.trim()).where((x) => x.isNotEmpty).toSet().toList();

  bool get _editando => widget.inicial != null;
  int get _fotosTotales => _existentes.where((i) => !_quitar.contains(i.id)).length + _nuevas.length;
  bool get _hayVideoActual => widget.inicial?.video != null && !_quitarVideo;

  void _cambio() => _cambiado = true;

  void _marcar(VoidCallback cambio) => setState(() {
    cambio();
    _cambiado = true;
  });

  @override
  void dispose() {
    for (final c in _campos.values) {
      c.dispose();
    }
    _colores.dispose();
    _tallasMatriz.dispose();
    super.dispose();
  }

  // ---------- Fotos y video ----------

  Future<void> _agregarFotos() async {
    final selector = ref.read(selectorArchivosProvider);
    final origen = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const Text('Elegir de la galería'),
              onTap: () => Navigator.of(context).pop('galeria'),
            ),
            ListTile(leading: const Icon(Icons.photo_camera_outlined), title: const Text('Tomar foto'), onTap: () => Navigator.of(context).pop('camara')),
          ],
        ),
      ),
    );
    if (origen == null) return;
    try {
      final libres = maxFotos - _fotosTotales;
      final elegidas = origen == 'camara' ? [?await selector.fotoDeCamara()] : await selector.fotosDeGaleria(libres);
      if (elegidas.isNotEmpty && mounted) _marcar(() => _nuevas.addAll(elegidas.take(libres)));
    } catch (_) {
      if (mounted) avisar(context, 'No se pudo abrir la galería o la cámara. Revisa los permisos de la app.', error: true);
    }
  }

  Future<void> _elegirVideo() async {
    final selector = ref.read(selectorArchivosProvider);
    try {
      final v = await selector.video();
      if (v == null) return;
      final segundos = await selector.duracion(v);
      final max = widget.uso.videoMaxSegundos;
      if (segundos != null && max != null && segundos > max) {
        setState(
          () => _errores = {..._errores, 'video': 'Tu plan ${widget.uso.plan} permite videos de hasta ${duracion(max)}. Tu video dura ${duracion(segundos)}.'},
        );
        return;
      }
      if (mounted) {
        _marcar(() {
          _video = v;
          _videoSegundos = segundos;
          _errores = {..._errores}..remove('video');
        });
      }
    } catch (_) {
      if (mounted) avisar(context, 'No se pudo abrir la galería. Revisa los permisos de la app.', error: true);
    }
  }

  // ---------- Guardar ----------

  Future<void> _guardar() async {
    setState(() {
      _guardando = true;
      _errores = const {};
      _mensaje = null;
    });
    final colores = _separar(_colores.text);
    final tallas = _separar(_tallasMatriz.text);
    final datos = DatosProducto(
      campos: {
        for (final e in _campos.entries) e.key: e.value.text.trim(),
        'categoria_id': _categoria?.toString() ?? '',
        'precio_unitario': _campos['precio_unitario']!.text.trim().replaceAll(',', '.'),
        'precio_incluye_impuesto': _incluyeImpuesto ? '1' : '0',
      },
      fotosNuevas: _nuevas,
      quitarFotos: _quitar,
      video: _video,
      videoSegundos: _videoSegundos,
      quitarVideo: _quitarVideo,
      variantes: [
        for (final c in colores)
          for (final t in tallas) (color: c, talla: t, stock: _stock['$c|$t'] ?? 0),
      ],
    );
    try {
      final mensaje = await ref.read(fabricanteProvider).guardarProducto(widget.inicial?.id, datos);
      if (mounted) context.pop(mensaje);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errores = erroresCampos(e);
        // Un error que no viene de la API es de lectura del archivo elegido (p. ej. la galería lo borró de su caché).
        _mensaje = e is DioException ? mensajeError(e) : 'No se pudo leer una de las fotos o el video. Quítalo y elígelo de nuevo.';
      });
      avisar(context, _mensaje!, error: true);
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  Future<bool> _descartar() async {
    if (!_cambiado) return true;
    final r = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Salir sin guardar?'),
        content: const Text('Perderás los cambios de este producto.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Seguir editando')),
          FilledButton(onPressed: () => Navigator.of(context).pop(true), child: const Text('Salir')),
        ],
      ),
    );
    return r ?? false;
  }

  // ---------- Pantalla ----------

  Widget _texto(String clave, String etiqueta, {String? ayuda, bool numero = false, bool decimal = false}) => TextField(
    controller: _campos[clave],
    keyboardType: numero ? TextInputType.numberWithOptions(decimal: decimal) : TextInputType.text,
    inputFormatters: numero ? [FilteringTextInputFormatter.allow(decimal ? RegExp(r'[0-9.,]') : RegExp(r'[0-9]'))] : null,
    textCapitalization: numero ? TextCapitalization.none : TextCapitalization.sentences,
    decoration: InputDecoration(labelText: etiqueta, hintText: ayuda, errorText: _errores[clave], errorMaxLines: 3),
  );

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final errorFotos = _errores.entries.where((e) => e.key.startsWith('imagenes') || e.key.startsWith('quitar_imagenes')).firstOrNull?.value;
    final errorVariantes = _errores.entries.where((e) => e.key.startsWith('variantes')).firstOrNull?.value;
    Widget seccion(String titulo, {String? nota}) => Padding(
      padding: const EdgeInsets.only(top: 24, bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          if (nota != null) Text(nota, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        ],
      ),
    );
    const espacio = SizedBox(height: 12);

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (salio, _) async {
        if (salio) return;
        if (await _descartar() && context.mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        appBar: AppBar(title: Text(widget.titulo)),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
          children: [
            if (widget.inicial?.motivoRechazo?.isNotEmpty == true)
              _Nota(
                icono: Icons.cancel_outlined,
                color: Colores.peligro,
                fondo: Colores.peligroFondo,
                texto: 'JCB lo rechazó: ${widget.inicial!.motivoRechazo}. Corrígelo y guárdalo para enviarlo de nuevo a revisión.',
              ),
            if (_editando)
              const _Nota(
                icono: Icons.info_outline,
                color: Colores.info,
                fondo: Colores.infoFondo,
                texto:
                    'Si cambias el precio de un producto publicado, se mostrará de inmediato a los compradores. Si cambias fotos o video, vuelve a revisión de JCB.',
              )
            else
              const _Nota(
                icono: Icons.info_outline,
                color: Colores.info,
                fondo: Colores.infoFondo,
                texto: 'JCB revisa cada producto antes de publicarlo en el catálogo.',
              ),
            espacio,
            _texto('nombre', 'Nombre del producto'),
            espacio,
            DropdownButtonFormField<int>(
              key: ValueKey('categoria-$_categoria'),
              initialValue: widget.categorias.any((c) => c.id == _categoria) ? _categoria : null,
              isExpanded: true,
              decoration: InputDecoration(labelText: 'Categoría', errorText: _errores['categoria_id']),
              hint: const Text('Selecciona…'),
              items: [for (final c in widget.categorias) DropdownMenuItem(value: c.id, child: Text(c.nombre))],
              onChanged: (v) => _marcar(() => _categoria = v),
            ),
            espacio,
            _texto('precio_unitario', 'Precio por unidad (US\$)', numero: true, decimal: true),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('El precio incluye impuesto'),
              subtitle: const Text('El comprador siempre ve el precio sin impuesto; si lo incluyes, JCB lo descuenta con la tasa configurada.'),
              value: _incluyeImpuesto,
              onChanged: (v) => _marcar(() => _incluyeImpuesto = v),
            ),
            _texto('pedido_minimo', 'Pedido mínimo (uds)', numero: true),
            espacio,
            _texto('tallas', 'Tallas', ayuda: 'S–XL'),

            seccion('Fotos del producto (hasta $maxFotos)', nota: 'JPG, PNG o WebP de hasta 5 MB. La primera es la foto principal del catálogo.'),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final i in _existentes.where((i) => !_quitar.contains(i.id)))
                  _Foto(
                    imagen: Image.network(i.url, fit: BoxFit.cover, errorBuilder: (_, _, _) => const SizedBox()),
                    alQuitar: () => _marcar(() => _quitar.add(i.id)),
                  ),
                for (final f in _nuevas)
                  _Foto(
                    imagen: Image.file(File(f.ruta), fit: BoxFit.cover, errorBuilder: (_, _, _) => const SizedBox()),
                    alQuitar: () => _marcar(() => _nuevas.remove(f)),
                  ),
                if (_fotosTotales < maxFotos)
                  Semantics(
                    button: true,
                    label: 'Agregar foto',
                    child: InkWell(
                      onTap: _agregarFotos,
                      borderRadius: BorderRadius.circular(8),
                      child: Container(
                        width: 84,
                        height: 84,
                        decoration: BoxDecoration(
                          border: Border.all(color: Colores.borde),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.add_a_photo_outlined, color: Colores.textoSuave),
                            const SizedBox(height: 4),
                            ExcludeSemantics(
                              child: Text(_fotosTotales == 0 ? 'Principal' : 'Foto', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            if (errorFotos != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(errorFotos, style: const TextStyle(color: Colores.peligro)),
              ),

            seccion('Video', nota: 'MP4 o WebM de hasta 100 MB. Tu plan ${widget.uso.plan} permite hasta ${duracion(widget.uso.videoMaxSegundos)}.'),
            if (_video != null)
              _FilaVideo(
                texto: '${_video!.nombre} · ${duracion(_videoSegundos)}',
                alQuitar: () => _marcar(() {
                  _video = null;
                  _videoSegundos = null;
                }),
              )
            else if (_hayVideoActual)
              _FilaVideo(texto: 'Video actual · ${duracion(widget.inicial!.videoSegundos)}', alQuitar: () => _marcar(() => _quitarVideo = true)),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.video_library_outlined),
                label: Text(_video != null || _hayVideoActual ? 'Reemplazar video' : 'Elegir video'),
                onPressed: _elegirVideo,
              ),
            ),
            if (_errores['video'] != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(_errores['video']!, style: const TextStyle(color: Colores.peligro)),
              ),

            seccion('Variantes y disponibilidad', nota: 'Colores y tallas separados por coma, y el stock de cada combinación.'),
            TextField(
              controller: _colores,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(labelText: 'Colores', hintText: 'Negro, Blanco, Azul marino'),
            ),
            espacio,
            TextField(
              controller: _tallasMatriz,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(labelText: 'Tallas de la matriz', hintText: 'S, M, L, XL'),
            ),
            _MatrizStock(
              colores: _separar(_colores.text),
              tallas: _separar(_tallasMatriz.text),
              stock: _stock,
              alCambiar: (clave, valor) {
                _stock[clave] = valor;
                _cambiado = true;
              },
            ),
            if (errorVariantes != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(errorVariantes, style: const TextStyle(color: Colores.peligro)),
              ),

            seccion('Especificaciones técnicas'),
            _texto('composicion', 'Composición', ayuda: 'Algodón 100 %'),
            espacio,
            _texto('gramaje', 'Gramaje', ayuda: '180 g/m²'),
            espacio,
            _texto('tejido', 'Tejido'),
            espacio,
            _texto('cuidado', 'Cuidado'),
            espacio,
            _texto('capacidad_mensual', 'Capacidad mensual (u.)', numero: true),
            espacio,
            _texto('dias_produccion', 'Tiempo de producción (días)', numero: true),

            if (_mensaje != null)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro)),
              ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _guardando ? null : _guardar,
              child: _guardando
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : Text(_editando ? 'Guardar' : 'Enviar a revisión'),
            ),
          ],
        ),
      ),
    );
  }
}

class _Nota extends StatelessWidget {
  const _Nota({required this.icono, required this.color, required this.fondo, required this.texto});
  final IconData icono;
  final Color color;
  final Color fondo;
  final String texto;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 8),
    padding: const EdgeInsets.all(10),
    decoration: BoxDecoration(color: fondo, borderRadius: BorderRadius.circular(8)),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icono, size: 18, color: color),
        const SizedBox(width: 8),
        Expanded(
          child: Text(texto, style: TextStyle(color: color)),
        ),
      ],
    ),
  );
}

class _Foto extends StatelessWidget {
  const _Foto({required this.imagen, required this.alQuitar});
  final Widget imagen;
  final VoidCallback alQuitar;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 84,
    height: 84,
    child: Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned.fill(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: ColoredBox(color: Colores.superficieAlt, child: imagen),
          ),
        ),
        Positioned(
          right: -10,
          top: -10,
          child: IconButton(
            tooltip: 'Quitar foto',
            visualDensity: VisualDensity.compact,
            style: IconButton.styleFrom(
              backgroundColor: Colores.peligro,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.all(2),
              minimumSize: const Size(28, 28),
            ),
            icon: const Icon(Icons.close, size: 16),
            onPressed: alQuitar,
          ),
        ),
      ],
    ),
  );
}

class _FilaVideo extends StatelessWidget {
  const _FilaVideo({required this.texto, required this.alQuitar});
  final String texto;
  final VoidCallback alQuitar;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Row(
      children: [
        const Icon(Icons.movie_outlined, size: 20, color: Colores.textoSuave),
        const SizedBox(width: 8),
        Expanded(child: Text(texto, maxLines: 2, overflow: TextOverflow.ellipsis)),
        TextButton(onPressed: alQuitar, child: const Text('Quitar video')),
      ],
    ),
  );
}

/// Stock por color y talla. Cada celda guarda su valor en [stock] («Color|Talla» → unidades).
class _MatrizStock extends StatelessWidget {
  const _MatrizStock({required this.colores, required this.tallas, required this.stock, required this.alCambiar});
  final List<String> colores;
  final List<String> tallas;
  final Map<String, int> stock;
  final void Function(String clave, int valor) alCambiar;

  @override
  Widget build(BuildContext context) {
    if (colores.isEmpty || tallas.isEmpty) return const SizedBox.shrink();
    Widget titulo(String s) => Padding(
      padding: const EdgeInsets.all(8),
      child: Text(s, style: const TextStyle(fontWeight: FontWeight.w600)),
    );
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Table(
          defaultColumnWidth: const IntrinsicColumnWidth(),
          defaultVerticalAlignment: TableCellVerticalAlignment.middle,
          children: [
            TableRow(children: [titulo('Stock (u.)'), for (final t in tallas) titulo(t)]),
            for (final c in colores)
              TableRow(
                children: [
                  Padding(padding: const EdgeInsets.all(8), child: Text(c)),
                  for (final t in tallas)
                    Padding(
                      padding: const EdgeInsets.all(4),
                      child: SizedBox(
                        width: 72,
                        child: Semantics(
                          label: 'Stock $c $t',
                          child: TextFormField(
                            key: ValueKey('$c|$t'),
                            // Vacía si es 0, para escribir sin borrar antes el cero.
                            initialValue: (stock['$c|$t'] ?? 0) == 0 ? '' : '${stock['$c|$t']}',
                            keyboardType: TextInputType.number,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            textAlign: TextAlign.center,
                            decoration: const InputDecoration(isDense: true, hintText: '0', contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 10)),
                            onChanged: (v) => alCambiar('$c|$t', int.tryParse(v) ?? 0),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}
