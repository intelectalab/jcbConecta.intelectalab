import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/auth.dart';
import '../../estado/comercial.dart';
import '../../estado/fabricante.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/impuestos.dart';
import '../../widgets/marco.dart';
import 'responder.dart';

/// Mis cotizaciones del comprador (MisCotizaciones.jsx), Solicitudes del fabricante (Solicitudes.jsx) y el
/// detalle de ambas (DetalleCotizacion.jsx, ModalAceptar.jsx y ModalResponder.jsx).

class PantallaCotizaciones extends ConsumerStatefulWidget {
  const PantallaCotizaciones({super.key}) : deFabricante = false;

  /// Solicitudes de cotización del fabricante.
  const PantallaCotizaciones.solicitudes({super.key}) : deFabricante = true;

  final bool deFabricante;

  @override
  ConsumerState<PantallaCotizaciones> createState() => _PantallaCotizacionesState();
}

class _PantallaCotizacionesState extends ConsumerState<PantallaCotizaciones> {
  ControlFiltros<Cotizacion>? _control;

  ControlFiltros<Cotizacion> _controlCon(List<String> estados) =>
      _control ??= widget.deFabricante ? _controlFabricante(estados) : _controlComprador(estados);

  ControlFiltros<Cotizacion> _controlFabricante(List<String> estados) => ControlFiltros<Cotizacion>(
        filtros: [
          Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (q) => q.estado, opciones: estados.isEmpty ? null : estados),
          Filtro(clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (q) => q.comprador),
          Filtro(clave: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', valor: (q) => q.ciudad),
        ],
        tarjetas: [
          Tarjeta(clave: 'por_responder', etiqueta: 'Por responder', icono: Icons.schedule, detalle: 'Envía tu precio y plazo', prueba: (q) => q.estado == EstadoCotizacion.solicitada),
          Tarjeta(clave: 'contraofertas', etiqueta: 'Contraofertas por resolver', icono: Icons.price_change_outlined, detalle: 'El comprador propone otro precio', prueba: (q) => q.contraofertaPorResolver),
          Tarjeta(clave: 'esperando', etiqueta: 'Esperando al comprador', icono: Icons.hourglass_empty, detalle: 'Ya respondiste', prueba: (q) => q.esperandoComprador),
          Tarjeta(clave: 'aceptadas', etiqueta: 'Aceptadas', icono: Icons.check_circle_outline, detalle: 'Ya son una orden', prueba: (q) => q.estado == EstadoCotizacion.aceptada),
        ],
        texto: (q) => [q.codigo, q.comprador, q.ciudad, q.producto, q.orden],
      );

  ControlFiltros<Cotizacion> _controlComprador(List<String> estados) => ControlFiltros<Cotizacion>(
        filtros: [
          Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (q) => q.estado, opciones: estados.isEmpty ? null : estados),
          Filtro(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (q) => q.fabricante),
        ],
        tarjetas: [
          Tarjeta(clave: 'por_decidir', etiqueta: 'Por decidir', icono: Icons.mark_chat_read_outlined, detalle: 'El fabricante ya respondió: acepta o rechaza', prueba: (q) => q.porDecidir),
          Tarjeta(clave: 'esperando', etiqueta: 'Esperando al fabricante', icono: Icons.schedule, detalle: 'Sin respuesta o con tu contraoferta', prueba: (q) => q.esperandoFabricante),
          Tarjeta(clave: 'aceptadas', etiqueta: 'Aceptadas', icono: Icons.check_circle_outline, detalle: 'Ya son una orden', prueba: (q) => q.estado == EstadoCotizacion.aceptada),
          Tarjeta(clave: 'cerradas', etiqueta: 'Cerradas', icono: Icons.cancel_outlined, detalle: 'Rechazadas, vencidas o anuladas', prueba: (q) => q.cerrada),
        ],
        texto: (q) => [q.codigo, q.fabricante, q.producto, q.orden],
      );

  @override
  void dispose() {
    _control?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fabricante = widget.deFabricante;
    final datos = ref.watch(cotizacionesProvider);
    // El uso del plan es del comprador; el fabricante no tiene límite de solicitudes.
    final uso = fabricante ? null : ref.watch(usoCotizacionesProvider).value;
    final control = _controlCon(datos.value?.estados ?? const []);
    return Pantalla(
      titulo: fabricante ? 'Solicitudes de cotización' : 'Mis cotizaciones',
      clave: fabricante ? 'solicitudes' : 'mis_cotizaciones',
      boton: fabricante
          ? null
          : FloatingActionButton.extended(
              icon: const Icon(Icons.add),
              label: const Text('Nueva cotización'),
              onPressed: () => context.go(Rutas.segunda),
            ),
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () {
          if (!fabricante) ref.invalidate(usoCotizacionesProvider);
          return ref.refresh(cotizacionesProvider.future);
        },
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (uso != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Text(uso.texto, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave)),
            ),
          BarraFiltros<Cotizacion>(
            control: control,
            datos: datos.value?.cotizaciones,
            placeholder: fabricante ? 'Buscar solicitud, comprador o producto' : 'Buscar cotización, producto u orden',
          ),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: control,
            builder: (context, _) {
              final filas = control.aplicar(d.cotizaciones);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(
                  child: EstadoVacio(control.activos > 0
                      ? (fabricante ? 'Ninguna solicitud coincide con los filtros.' : 'Ninguna cotización coincide con los filtros.')
                      : (fabricante ? 'No tienes solicitudes. Llegan cuando un comprador cotiza uno de tus productos publicados.' : 'Aún no solicitaste cotizaciones. Elige un producto en el catálogo.')),
                );
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 88),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => ElementoLista(child: _FilaCotizacion(filas[i], deFabricante: fabricante)),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _FilaCotizacion extends StatelessWidget {
  const _FilaCotizacion(this.q, {required this.deFabricante});
  final Cotizacion q;
  final bool deFabricante;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return InkWell(
      onTap: () => context.push(Rutas.cotizacion(q.id)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Miniatura(q.imagen, lado: 52),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Text(q.codigo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(width: 8),
                Text(fecha(q.fecha), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                const Spacer(),
                Insignia(q.estado),
              ]),
              const SizedBox(height: 2),
              Text(q.producto, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodyMedium),
              Text(deFabricante ? [q.comprador, if (q.ciudad?.isNotEmpty == true) q.ciudad].join(' · ') : q.fabricante,
                  maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
              const SizedBox(height: 4),
              Text(
                [
                  '${entero(q.cantidad)} u.',
                  if (q.precio != null) '${monto(q.precio)} / ud',
                  if (q.plazoDias != null) '${q.plazoDias} días',
                ].join(' · '),
                style: t.bodySmall,
              ),
              if (q.contraofertaPendiente || q.solicitaMuestra || q.orden != null)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Wrap(spacing: 6, runSpacing: 4, children: [
                    if (q.contraofertaPendiente) Insignia(deFabricante ? 'Contraoferta por resolver' : 'Contraoferta pendiente', tono: Tono.aviso),
                    if (q.solicitaMuestra) const Insignia('Con muestra', tono: Tono.neutro),
                    if (q.orden != null) Insignia('Orden ${q.orden}', tono: Tono.exito),
                  ]),
                ),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// Detalle de la cotización. El comprador acepta (eligiendo la modalidad), rechaza o contraoferta; el fabricante
/// responde la solicitud y resuelve la contraoferta.
class PantallaCotizacion extends ConsumerWidget {
  const PantallaCotizacion({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(cotizacionProvider(id));
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    return Pantalla(
      titulo: datos.value == null ? 'Cotización' : 'Cotización ${datos.value!.codigo}',
      clave: fabricante ? 'solicitudes' : 'mis_cotizaciones',
      alActualizar: () => ref.refresh(cotizacionProvider(id).future),
      cuerpo: switch (datos) {
        AsyncData(:final value) => _Detalle(q: value),
        AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(cotizacionProvider(id))),
        _ => const Cargando(),
      },
    );
  }
}

class _Detalle extends ConsumerWidget {
  const _Detalle({required this.q});
  final Cotizacion q;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    final porDecidir = !fabricante && q.estado == EstadoCotizacion.respondida;
    final porResponder = fabricante && q.estado == EstadoCotizacion.solicitada;
    // La escala vigente es la última cuyo «desde» alcanza la cantidad pedida.
    final vigente = q.escalas.isEmpty ? null : q.escalas.lastWhere((e) => q.cantidad >= e.desde, orElse: () => q.escalas.first);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
      children: [
        Wrap(spacing: 6, runSpacing: 6, children: [
          Insignia(q.estado),
          if (q.orden != null) Insignia('Orden ${q.orden}', tono: Tono.exito),
          if (q.muestra != null) Insignia('Muestra ${q.muestra}', tono: Tono.neutro),
        ]),
        const SizedBox(height: 10),
        Text(q.producto, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
        Text('${fabricante ? [q.comprador, if (q.ciudad?.isNotEmpty == true) q.ciudad].join(', ') : q.fabricante} · ${fecha(q.fecha)}',
            style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(10)),
          child: Row(children: [
            Expanded(child: _Cifra('Precio unitario (sin impuesto)', monto(q.precio))),
            Expanded(child: _Cifra('Total (${entero(q.cantidad)} u.)', monto(q.total))),
            Expanded(child: _Cifra('Plazo', q.plazoDias == null ? '—' : '${q.plazoDias} días')),
          ]),
        ),
        const SizedBox(height: 12),
        Text.rich(TextSpan(children: [
          const TextSpan(text: 'Indicaciones: ', style: TextStyle(color: Colores.textoSuave)),
          TextSpan(text: q.indicaciones?.isNotEmpty == true ? q.indicaciones : 'Sin indicaciones adicionales.'),
        ])),
        if (q.incoterm != null || q.fechaRequerida != null)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text([if (q.incoterm != null) q.incoterm!, if (q.fechaRequerida != null) 'requerido para ${fecha(q.fechaRequerida)}'].join(' · '),
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
        if (q.especificaciones?.isNotEmpty == true)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text.rich(TextSpan(children: [
              const TextSpan(text: 'Especificaciones: ', style: TextStyle(color: Colores.textoSuave)),
              TextSpan(text: q.especificaciones),
            ])),
          ),
        if (q.variantes.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text('Variantes solicitadas', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          _Matriz(q.variantes),
        ],
        if (q.escalas.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text('Escalas de precio', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          for (final e in q.escalas)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(children: [
                Expanded(child: Text('Desde ${entero(e.desde)} u.', style: TextStyle(fontWeight: e == vigente ? FontWeight.w700 : null))),
                Text('${monto(e.precio)}${e == vigente ? ' (vigente)' : ''}', style: TextStyle(fontWeight: e == vigente ? FontWeight.w700 : null)),
              ]),
            ),
          Text('Validez ${q.validezDias ?? '—'} días (hasta ${fecha(q.venceEl)}) · ${q.condicionPago ?? ''}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        ],
        if (q.motivoAnulacion != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text('Anulada por JCB. ${q.motivoAnulacion}', style: const TextStyle(color: Colores.peligro)),
          ),
        if (q.motivoNoAceptable != null && porDecidir)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(q.motivoNoAceptable!, style: const TextStyle(color: Colores.aviso)),
          ),
        if (porResponder && q.pedidoMinimo != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text('Tu pedido mínimo para este producto es ${entero(q.pedidoMinimo)} u.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
        const SizedBox(height: 16),
        fabricante ? _ContraofertaRecibida(q: q) : _Negociacion(q: q),
        const SizedBox(height: 16),
        if (porResponder) ...[
          FilledButton.icon(
            icon: const Icon(Icons.request_quote_outlined),
            label: const Text('Responder con precio y plazo'),
            onPressed: () => abrirResponder(context, q),
          ),
          const SizedBox(height: 8),
        ],
        if (porDecidir) ...[
          FilledButton(
            onPressed: q.motivoNoAceptable != null ? null : () => _aceptar(context, ref, q),
            child: const Text('Aceptar'),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () async {
              final si = await confirmar(context,
                  titulo: 'Rechazar cotización ${q.codigo}', mensaje: 'El fabricante verá que la rechazaste. No se puede deshacer.', accion: 'Rechazar', peligro: true);
              if (si && context.mounted && await ejecutar(context, () => ref.read(comercialProvider).rechazarCotizacion(q.id)) && context.mounted) {
                context.pop();
              }
            },
            child: const Text('Rechazar'),
          ),
          const SizedBox(height: 8),
        ],
        OutlinedButton.icon(
          icon: const Icon(Icons.chat_bubble_outline),
          label: const Text('Chat sobre esta cotización'),
          onPressed: () => abrirConversacion(context, ref, cotizacionId: q.id),
        ),
        if (q.ordenId != null) ...[
          const SizedBox(height: 8),
          OutlinedButton.icon(
            icon: const Icon(Icons.verified_user_outlined),
            label: Text('Ver orden ${q.orden ?? ''}'),
            onPressed: () => context.push(Rutas.orden(q.ordenId!)),
          ),
        ],
      ],
    );
  }
}

class _Cifra extends StatelessWidget {
  const _Cifra(this.etiqueta, this.valor);
  final String etiqueta;
  final String valor;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(etiqueta, style: t.labelSmall?.copyWith(color: Colores.textoSuave)),
      const SizedBox(height: 2),
      Text(valor, style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
    ]);
  }
}

class _Matriz extends StatelessWidget {
  const _Matriz(this.variantes);
  final List<({String color, String talla, int cantidad})> variantes;

  @override
  Widget build(BuildContext context) {
    final colores = variantes.map((v) => v.color).toSet().toList();
    final tallas = variantes.map((v) => v.talla).toSet().toList();
    int? cant(String c, String ta) => variantes.where((v) => v.color == c && v.talla == ta).firstOrNull?.cantidad;
    Widget celda(String s, {bool negrita = false}) =>
        Padding(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), child: Text(s, style: TextStyle(fontWeight: negrita ? FontWeight.w600 : null)));
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Table(
        defaultColumnWidth: const IntrinsicColumnWidth(),
        border: const TableBorder(horizontalInside: BorderSide(color: Colores.borde)),
        children: [
          TableRow(children: [celda('Color', negrita: true), for (final ta in tallas) celda(ta, negrita: true)]),
          for (final c in colores) TableRow(children: [celda(c), for (final ta in tallas) celda(cant(c, ta) == null ? '—' : entero(cant(c, ta)))]),
        ],
      ),
    );
  }
}

/// Contraoferta vista por el fabricante: la acepta (el precio cambia) o mantiene su precio.
class _ContraofertaRecibida extends ConsumerWidget {
  const _ContraofertaRecibida({required this.q});
  final Cotizacion q;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = q.contraoferta;
    if (c == null) return const SizedBox.shrink();
    final t = Theme.of(context).textTheme;
    final pendiente = q.contraofertaPorResolver;
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(
              child: Text.rich(TextSpan(children: [
                const TextSpan(text: 'El comprador propone '),
                TextSpan(text: monto(c.precio), style: const TextStyle(fontWeight: FontWeight.w700)),
                const TextSpan(text: ' por unidad'),
              ])),
            ),
            Insignia(c.estado),
          ]),
          if (c.comentario?.isNotEmpty == true) Text('«${c.comentario}»', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          if (pendiente) ...[
            const SizedBox(height: 4),
            Text('Tu precio actual es ${monto(q.precio)}. Si aceptas, la cotización queda con el precio propuesto.', style: t.bodySmall),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(
                child: FilledButton(
                  onPressed: () => ejecutar(context, () => ref.read(fabricanteProvider).resolverContraoferta(q.id, aceptar: true)),
                  child: const Text('Aceptar'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  onPressed: () => ejecutar(context, () => ref.read(fabricanteProvider).resolverContraoferta(q.id, aceptar: false)),
                  child: const Text('Mantener mi precio'),
                ),
              ),
            ]),
          ],
        ]),
      ),
    );
  }
}

/// Contraoferta: el comprador propone un precio mientras la cotización está respondida.
class _Negociacion extends ConsumerStatefulWidget {
  const _Negociacion({required this.q});
  final Cotizacion q;

  @override
  ConsumerState<_Negociacion> createState() => _NegociacionState();
}

class _NegociacionState extends ConsumerState<_Negociacion> {
  late final _precio = TextEditingController(text: widget.q.precioSugeridoContraoferta?.toStringAsFixed(2) ?? '');
  final _comentario = TextEditingController();
  Map<String, String> _errores = const {};
  bool _enviando = false;

  @override
  void dispose() {
    _precio.dispose();
    _comentario.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    final precio = num.tryParse(_precio.text.trim().replaceAll(',', '.'));
    if (precio == null) {
      setState(() => _errores = {'precio': 'Escribe un precio válido.'});
      return;
    }
    setState(() {
      _enviando = true;
      _errores = const {};
    });
    try {
      final m = await ref.read(comercialProvider).contraofertar(widget.q.id, precio, _comentario.text.trim().isEmpty ? null : _comentario.text.trim());
      if (mounted) avisar(context, m);
    } catch (e) {
      if (!mounted) return;
      setState(() => _errores = erroresCampos(e));
      avisar(context, mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = widget.q;
    final c = q.contraoferta;
    final t = Theme.of(context).textTheme;
    if (c != null) {
      return Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text.rich(TextSpan(children: [
                const TextSpan(text: 'Contraoferta enviada: '),
                TextSpan(text: monto(c.precio), style: const TextStyle(fontWeight: FontWeight.w700)),
                const TextSpan(text: ' por unidad'),
              ]))),
              Insignia(c.estado),
            ]),
            if (c.comentario?.isNotEmpty == true) Text('«${c.comentario}»', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ]),
        ),
      );
    }
    if (q.estado != EstadoCotizacion.respondida) return const SizedBox.shrink();
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('¿Quieres proponer otro precio?', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 10),
          TextField(
            controller: _precio,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
            decoration: InputDecoration(labelText: 'Tu precio propuesto (US\$/u., sin impuesto)', errorText: _errores['precio']),
          ),
          const SizedBox(height: 10),
          TextField(controller: _comentario, decoration: InputDecoration(labelText: 'Comentario', hintText: 'Ej.: recompra mensual', errorText: _errores['comentario'])),
          const SizedBox(height: 10),
          OutlinedButton(onPressed: _enviando ? null : _enviar, child: const Text('Enviar contraoferta')),
        ]),
      ),
    );
  }
}

/// Aceptar eligiendo la modalidad comercial, que queda bloqueada (ModalAceptar.jsx).
Future<void> _aceptar(BuildContext context, WidgetRef ref, Cotizacion q) async {
  final modalidad = await showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) => _HojaAceptar(q: q),
  );
  if (modalidad == null || !context.mounted) return;
  if (await ejecutar(context, () => ref.read(comercialProvider).aceptarCotizacion(q.id, modalidad)) && context.mounted) {
    context.pop();
  }
}

class _HojaAceptar extends StatefulWidget {
  const _HojaAceptar({required this.q});
  final Cotizacion q;

  @override
  State<_HojaAceptar> createState() => _HojaAceptarState();
}

class _HojaAceptarState extends State<_HojaAceptar> {
  String _modalidad = 'A';

  static const _textos = {
    'A': ('A · Intermediación', 'JCB intermedia y supervisa; comisión de'),
    'B': ('B · Trading', 'JCB compra y te revende la mercadería.'),
  };

  @override
  Widget build(BuildContext context) {
    final q = widget.q;
    final t = Theme.of(context).textTheme;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Aceptar cotización ${q.codigo}', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Text('${q.producto} · ${entero(q.cantidad)} uds × ${monto(q.precio)} = ${monto(q.total)} · entrega en ${q.plazoDias ?? '—'} días.'),
          const SizedBox(height: 12),
          Text('Elige la modalidad comercial', style: t.titleSmall),
          RadioGroup<String>(
            groupValue: _modalidad,
            onChanged: (v) => setState(() => _modalidad = v ?? 'A'),
            child: Column(children: [
              for (final m in ['A', 'B'])
                if (q.modalidades[m] case final p?)
                  RadioListTile<String>(
                    value: m,
                    contentPadding: EdgeInsets.zero,
                    title: Text(_textos[m]!.$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                    // P-34: en B el margen de reventa es interno; solo se muestra el total a pagar.
                    subtitle: Text(
                      '${_textos[m]!.$2}${p.porcentaje != null ? ' ${p.porcentaje} % (aprox. ${monto(p.montoJcb)}).' : ''}\nTotal a pagar: ${monto(p.totalComprador)} (sin impuesto)',
                    ),
                  ),
            ]),
          ),
          if (q.modalidades[_modalidad]?.impuestos case final imp?)
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              childrenPadding: const EdgeInsets.only(bottom: 8),
              shape: const Border(),
              title: Text('Impuestos estimados: ${monto(imp.total)}', style: t.titleSmall),
              children: [DetalleImpuestos(imp)],
            ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: Colores.avisoFondo, borderRadius: BorderRadius.circular(8)),
            child: const Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(Icons.lock_outline, size: 18, color: Colores.aviso),
              SizedBox(width: 8),
              Expanded(child: Text('Una vez aceptada la cotización, la modalidad queda bloqueada y no podrá modificarse.', style: TextStyle(color: Colores.aviso))),
            ]),
          ),
          const SizedBox(height: 16),
          FilledButton(onPressed: () => Navigator.of(context).pop(_modalidad), child: const Text('Aceptar y crear orden')),
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancelar')),
        ]),
      ),
    );
  }
}
