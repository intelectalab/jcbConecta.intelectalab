import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/carrito.dart';
import '../../estado/comercial.dart';
import '../../widgets/filtros.dart';

const _tallasBase = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const _coloresBase = ['Negro', 'Blanco', 'Azul'];

/// Solicitud detallada: cantidades por color y talla, entrega, fecha requerida, muestra y especificaciones
/// (ModalCotizacionTallas.jsx). Al enviarse se cierra devolviendo el mensaje de la API.
class PantallaCotizacionTallas extends ConsumerStatefulWidget {
  const PantallaCotizacionTallas({super.key, required this.f, required this.incoterms});
  final Ficha f;
  final List<String> incoterms;

  @override
  ConsumerState<PantallaCotizacionTallas> createState() => _Estado();
}

class _Estado extends ConsumerState<PantallaCotizacionTallas> {
  late final List<String> _colores = widget.f.variantes?.colores.isNotEmpty == true ? widget.f.variantes!.colores : _coloresBase;
  late final List<String> _tallas = widget.f.variantes?.tallas.isNotEmpty == true ? widget.f.variantes!.tallas : _tallasBase;
  final Map<String, TextEditingController> _celdas = {};
  late String? _incoterm = widget.incoterms.firstOrNull;
  DateTime? _fechaRequerida;
  bool _muestra = false;
  final _especificaciones = TextEditingController();
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  TextEditingController _celda(String c, String t) => _celdas.putIfAbsent('$c|$t', () => TextEditingController()..addListener(() => setState(() {})));
  int _valor(String c, String t) => int.tryParse(_celdas['$c|$t']?.text ?? '') ?? 0;
  int _totalColor(String c) => _tallas.fold(0, (s, t) => s + _valor(c, t));
  int get _total => _colores.fold(0, (s, c) => s + _totalColor(c));

  @override
  void dispose() {
    for (final c in _celdas.values) {
      c.dispose();
    }
    _especificaciones.dispose();
    super.dispose();
  }

  /// Envía la cotización o, con [alCarrito], la guarda en el carrito (V7) para mandarla junto con otras.
  Future<void> _enviar({bool alCarrito = false}) async {
    if (_total < widget.f.pedidoMinimo) {
      setState(() => _mensaje = 'El pedido mínimo es ${entero(widget.f.pedidoMinimo)} unidades (tienes ${entero(_total)}).');
      return;
    }
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final especificaciones = _especificaciones.text.trim().isEmpty ? null : _especificaciones.text.trim();
      final variantes = [
        for (final c in _colores)
          for (final t in _tallas)
            if (_valor(c, t) > 0) {'color': c, 'talla': t, 'cantidad': _valor(c, t)},
      ];
      if (alCarrito) {
        final mensaje = await ref.read(accionesCarritoProvider).agregar({'producto_id': widget.f.id, 'variantes': variantes, 'indicaciones': especificaciones, 'solicita_muestra': _muestra});
        if (mounted) Navigator.of(context).pop((mensaje: mensaje, alCarrito: true));
        return;
      }
      final mensaje = await ref.read(comercialProvider).solicitarCotizacion({
        'producto_id': widget.f.id,
        'variantes': variantes,
        'incoterm': _incoterm,
        'fecha_requerida': _fechaRequerida == null ? null : DateFormat('yyyy-MM-dd').format(_fechaRequerida!),
        'solicita_muestra': _muestra,
        'especificaciones': especificaciones,
      });
      // La ficha avisa y lleva a Mis cotizaciones: este formulario solo se cierra.
      if (mounted) Navigator.of(context).pop((mensaje: mensaje, alCarrito: false));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errores = erroresCampos(e);
        _mensaje = mensajeError(e);
      });
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  Future<void> _elegirFecha() async {
    final hoy = DateTime.now();
    final f = await showDatePicker(
      context: context,
      initialDate: _fechaRequerida ?? hoy.add(const Duration(days: 30)),
      firstDate: hoy,
      lastDate: hoy.add(const Duration(days: 730)),
      helpText: 'Fecha requerida',
    );
    if (f != null) setState(() => _fechaRequerida = f);
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final f = widget.f;
    return Scaffold(
      appBar: AppBar(title: const Text('Cotización por tallas y colores')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          Text('${f.nombre} · ${f.fabricante} · pedido mínimo ${entero(f.pedidoMinimo)} u.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 16),
          Text('Cantidades por color y talla', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Table(
              defaultColumnWidth: const FixedColumnWidth(64),
              columnWidths: const {0: IntrinsicColumnWidth()},
              defaultVerticalAlignment: TableCellVerticalAlignment.middle,
              children: [
                TableRow(children: [
                  const Padding(padding: EdgeInsets.all(6), child: Text('Color', style: TextStyle(fontWeight: FontWeight.w600))),
                  for (final ta in _tallas) Padding(padding: const EdgeInsets.all(6), child: Text(ta, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600))),
                  const Padding(padding: EdgeInsets.all(6), child: Text('Total', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w600))),
                ]),
                for (final c in _colores)
                  TableRow(children: [
                    Padding(padding: const EdgeInsets.only(right: 8), child: Text(c)),
                    for (final ta in _tallas)
                      Padding(
                        padding: const EdgeInsets.all(3),
                        child: TextField(
                          controller: _celda(c, ta),
                          keyboardType: TextInputType.number,
                          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                          textAlign: TextAlign.center,
                          decoration: InputDecoration(isDense: true, hintText: '0', semanticCounterText: 'Cantidad $c $ta', contentPadding: const EdgeInsets.symmetric(vertical: 10)),
                        ),
                      ),
                    Text(entero(_totalColor(c)), textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600)),
                  ]),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Text.rich(TextSpan(children: [
            TextSpan(text: entero(_total), style: const TextStyle(fontWeight: FontWeight.w700)),
            TextSpan(text: ' unidades · pedido mínimo ${entero(f.pedidoMinimo)} en total'),
          ])),
          const SizedBox(height: 20),
          if (widget.incoterms.isNotEmpty)
            Desplegable<String>(
              etiqueta: 'Incoterm / entrega',
              valor: _incoterm,
              opciones: {for (final i in widget.incoterms) i: i},
              alCambiar: (v) => setState(() => _incoterm = v),
            ),
          if (_errores['incoterm'] != null) Text(_errores['incoterm']!, style: const TextStyle(color: Colores.peligro)),
          const SizedBox(height: 12),
          InkWell(
            onTap: _elegirFecha,
            child: InputDecorator(
              decoration: InputDecoration(labelText: 'Fecha requerida', errorText: _errores['fecha_requerida'], suffixIcon: const Icon(Icons.event_outlined)),
              child: Text(_fechaRequerida == null ? 'Sin fecha' : fecha(DateFormat('yyyy-MM-dd').format(_fechaRequerida!))),
            ),
          ),
          CheckboxListTile(
            value: _muestra,
            onChanged: (v) => setState(() => _muestra = v ?? false),
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: const Text('Solicitar muestra'),
          ),
          TextField(
            controller: _especificaciones,
            minLines: 3,
            maxLines: 6,
            decoration: InputDecoration(
              labelText: 'Especificaciones',
              hintText: 'Ej.: etiqueta con marca propia, empaque individual, lavado…',
              errorText: _errores['especificaciones'],
              alignLabelWithHint: true,
            ),
          ),
          if (_mensaje != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Semantics(liveRegion: true, child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
            ),
          const SizedBox(height: 20),
          FilledButton.icon(
            icon: _enviando ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.send_outlined),
            label: const Text('Enviar solicitud'),
            onPressed: _enviando ? null : _enviar,
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            icon: const Icon(Icons.add_shopping_cart_outlined),
            label: const Text('Agregar al carrito'),
            onPressed: _enviando ? null : () => _enviar(alCarrito: true),
          ),
          const SizedBox(height: 4),
          Text('En el carrito se guardan las cantidades, la muestra y las especificaciones; la entrega y la fecha se eligen al enviarlo.',
              style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        ],
      ),
    );
  }
}
