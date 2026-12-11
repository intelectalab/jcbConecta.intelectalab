import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../estado/comercial.dart';
import '../../estado/datos.dart';
import '../../rutas.dart';
import '../../widgets/comunes.dart';

/// Búsqueda global (BuscadorGlobal.jsx): órdenes, cotizaciones, productos y fabricantes que el usuario puede ver.
class PantallaBuscar extends ConsumerStatefulWidget {
  const PantallaBuscar({super.key});

  @override
  ConsumerState<PantallaBuscar> createState() => _PantallaBuscarState();
}

const _secciones = {'ordenes': 'Órdenes', 'cotizaciones': 'Cotizaciones', 'productos': 'Productos', 'fabricantes': 'Fabricantes', 'compradores': 'Compradores'};
const _minimo = 2;

class _PantallaBuscarState extends ConsumerState<PantallaBuscar> {
  final _texto = TextEditingController();
  String _aplicado = '';
  Timer? _espera;

  @override
  void dispose() {
    _espera?.cancel();
    _texto.dispose();
    super.dispose();
  }

  /// Espera 300 ms sin escribir antes de buscar, como la web.
  void _cambio(String v) {
    _espera?.cancel();
    _espera = Timer(const Duration(milliseconds: 300), () {
      if (mounted) setState(() => _aplicado = v.trim());
    });
  }

  void _elegir(String seccion, Encontrado x) {
    final comprador = ref.read(sesionProvider).usuario?.esComprador ?? false;
    final ruta = Uri.tryParse(x.ruta ?? '');
    final abrir = int.tryParse(ruta?.queryParameters['abrir'] ?? '');
    // El fabricante encuentra sus propios productos: abre su ficha, como el comprador.
    if (seccion == 'productos') {
      context.pushReplacement(Rutas.producto(x.id));
    } else if (seccion == 'fabricantes' && comprador) {
      context.pushReplacement(Rutas.fabricante(x.id));
    } else if (seccion == 'ordenes') {
      context.pushReplacement(Rutas.orden(x.id));
    } else if (seccion == 'cotizaciones' && abrir != null) {
      context.pushReplacement(Rutas.cotizacion(abrir));
    } else {
      // El resto abre su módulo (o el aviso de la entrega en que llega).
      final item = ruta == null ? null : ref.read(menuProvider).value?.itemDeRuta(ruta.path);
      if (item == null) return avisar(context, 'Ábrelo en la versión web.');
      final destino = rutaDeModulo(item.clave);
      esPestana(item.clave) ? context.go(destino) : context.pushReplacement(destino);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: TextField(
          controller: _texto,
          autofocus: true,
          textInputAction: TextInputAction.search,
          decoration: const InputDecoration(
            hintText: 'Orden, cotización, producto, fabricante…',
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            filled: false,
          ),
          onChanged: _cambio,
          onSubmitted: (v) => setState(() => _aplicado = v.trim()),
        ),
        actions: [
          if (_texto.text.isNotEmpty)
            IconButton(
              tooltip: 'Borrar búsqueda',
              icon: const Icon(Icons.close),
              onPressed: () => setState(() {
                _texto.clear();
                _aplicado = '';
              }),
            ),
        ],
      ),
      body: _aplicado.length < _minimo
          ? const Padding(padding: EdgeInsets.all(24), child: EstadoVacio('Escribe al menos $_minimo letras.'))
          : switch (ref.watch(busquedaProvider(_aplicado))) {
              AsyncData(:final value) when value.values.every((l) => l.isEmpty) => const Padding(padding: EdgeInsets.all(24), child: EstadoVacio('Sin resultados')),
              AsyncData(:final value) => ListView(children: [
                  for (final e in value.entries.where((e) => e.value.isNotEmpty)) ...[
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
                      child: Text(_secciones[e.key] ?? e.key, style: t.labelLarge?.copyWith(color: Colores.textoSuave, fontWeight: FontWeight.w600)),
                    ),
                    for (final x in e.value)
                      ListTile(
                        title: Text(x.titulo),
                        subtitle: x.detalle == null ? null : Text(x.detalle!),
                        onTap: () => _elegir(e.key, x),
                      ),
                  ],
                ]),
              AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(busquedaProvider(_aplicado))),
              _ => const Cargando(),
            },
    );
  }
}
