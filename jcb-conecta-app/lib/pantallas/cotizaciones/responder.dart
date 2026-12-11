import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/fabricante.dart';
import '../../widgets/comunes.dart';

/// Hasta 5 escalas por respuesta (CotizacionController::responder).
const _maxEscalas = 5;

/// Respuesta del fabricante (ModalResponder.jsx): precios por escala de volumen, plazo, validez y condición de
/// pago. Parte de las escalas sugeridas del catálogo. Al enviarse se cierra devolviendo el mensaje de la API.
class PantallaResponder extends ConsumerStatefulWidget {
  const PantallaResponder({super.key, required this.q});
  final Cotizacion q;

  @override
  ConsumerState<PantallaResponder> createState() => _Estado();
}

class _Estado extends ConsumerState<PantallaResponder> {
  late final List<({TextEditingController desde, TextEditingController precio})> _escalas = [
    for (final e in widget.q.escalasSugeridas.isEmpty ? [Escala(desde: widget.q.pedidoMinimo ?? 1, precio: 0)] : widget.q.escalasSugeridas)
      _fila(e.desde.toString(), e.precio == 0 ? '' : e.precio.toStringAsFixed(2)),
  ];
  final _plazo = TextEditingController(text: '18');
  late final _validez = TextEditingController(text: '${widget.q.validezPorDefecto ?? 15}');
  late String? _condicion = widget.q.condicionesPago.firstOrNull;
  bool _incluyeImpuesto = false;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  ({TextEditingController desde, TextEditingController precio}) _fila(String desde, String precio) =>
      (desde: TextEditingController(text: desde), precio: TextEditingController(text: precio));

  @override
  void dispose() {
    for (final e in _escalas) {
      e.desde.dispose();
      e.precio.dispose();
    }
    _plazo.dispose();
    _validez.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final mensaje = await ref.read(fabricanteProvider).responderCotizacion(widget.q.id, {
        'escalas': [
          for (final e in _escalas) {'desde': int.tryParse(e.desde.text.trim()), 'precio': num.tryParse(e.precio.text.trim().replaceAll(',', '.'))},
        ],
        'plazo_dias': int.tryParse(_plazo.text.trim()),
        'validez_dias': int.tryParse(_validez.text.trim()),
        'condicion_pago': _condicion,
        'precio_incluye_impuesto': _incluyeImpuesto,
      });
      if (mounted) Navigator.of(context).pop(mensaje);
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

  @override
  Widget build(BuildContext context) {
    final q = widget.q;
    final t = Theme.of(context).textTheme;
    final numero = [FilteringTextInputFormatter.digitsOnly];
    final decimal = [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))];
    return Scaffold(
      appBar: AppBar(title: Text('Responder ${q.codigo}')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: q.producto,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                // Sin doble punto cuando la razón social ya termina en punto («C.A.»).
                TextSpan(text: ' · ${entero(q.cantidad)} uds solicitadas por ${q.comprador}${q.comprador.endsWith('.') ? '' : '.'}'),
              ],
            ),
          ),
          const SizedBox(height: 4),
          Text(
            [
              if (q.incoterm != null) q.incoterm!,
              if (q.fechaRequerida != null) 'requerido para ${fecha(q.fechaRequerida)}',
              q.indicaciones?.isNotEmpty == true ? q.indicaciones! : 'Sin indicaciones adicionales.',
            ].join(' · '),
            style: t.bodySmall?.copyWith(color: Colores.textoSuave),
          ),
          const SizedBox(height: 20),
          Text('Precios por escala de volumen (US\$ por unidad)', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          Text(
            'Se parte de las escalas de tu catálogo. El precio de la cotización es el de la escala que alcanza la cantidad pedida.',
            style: t.bodySmall?.copyWith(color: Colores.textoSuave),
          ),
          for (final (i, e) in _escalas.indexed)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextField(
                      controller: e.desde,
                      keyboardType: TextInputType.number,
                      inputFormatters: numero,
                      decoration: InputDecoration(labelText: 'Desde (u.)', errorText: _errores['escalas.$i.desde'], errorMaxLines: 3),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: e.precio,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: decimal,
                      decoration: InputDecoration(labelText: 'Precio', errorText: _errores['escalas.$i.precio'], errorMaxLines: 3),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Quitar escala ${i + 1}',
                    icon: const Icon(Icons.remove_circle_outline),
                    onPressed: _escalas.length == 1
                        ? null
                        : () => setState(() {
                            final quitada = _escalas.removeAt(i);
                            quitada.desde.dispose();
                            quitada.precio.dispose();
                          }),
                  ),
                ],
              ),
            ),
          if (_escalas.length < _maxEscalas)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                icon: const Icon(Icons.add),
                label: const Text('Agregar escala'),
                onPressed: () => setState(() => _escalas.add(_fila('', ''))),
              ),
            ),
          if (_errores['escalas'] != null) Text(_errores['escalas']!, style: const TextStyle(color: Colores.peligro)),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Los precios incluyen impuesto'),
            subtitle: const Text('El comprador siempre ve el precio sin impuesto; si incluyes el impuesto, JCB lo descuenta con la tasa configurada.'),
            value: _incluyeImpuesto,
            onChanged: (v) => setState(() => _incluyeImpuesto = v),
          ),
          const SizedBox(height: 8),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: TextField(
                  controller: _plazo,
                  keyboardType: TextInputType.number,
                  inputFormatters: numero,
                  decoration: InputDecoration(labelText: 'Plazo de entrega (días)', errorText: _errores['plazo_dias'], errorMaxLines: 3),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _validez,
                  keyboardType: TextInputType.number,
                  inputFormatters: numero,
                  decoration: InputDecoration(labelText: 'Validez de la oferta (días)', errorText: _errores['validez_dias'], errorMaxLines: 3),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _condicion,
            isExpanded: true,
            decoration: InputDecoration(labelText: 'Condición de pago', errorText: _errores['condicion_pago']),
            items: [
              for (final c in q.condicionesPago)
                DropdownMenuItem(
                  value: c,
                  child: Text(c, overflow: TextOverflow.ellipsis),
                ),
            ],
            onChanged: (v) => setState(() => _condicion = v),
          ),
          if (_mensaje != null)
            Padding(
              padding: const EdgeInsets.only(top: 16),
              child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro)),
            ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _enviando ? null : _enviar,
            child: _enviando
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('Enviar cotización'),
          ),
        ],
      ),
    );
  }
}

/// Abre la respuesta y, si se envió, avisa con el mensaje de la API.
Future<void> abrirResponder(BuildContext context, Cotizacion q) async {
  final mensaje = await Navigator.of(context).push<String>(MaterialPageRoute(builder: (_) => PantallaResponder(q: q)));
  if (mensaje != null && context.mounted) avisar(context, mensaje);
}
