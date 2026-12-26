import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/carrito.dart';
import '../../estado/carrito.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Mi carrito (Carrito.jsx, V7): productos por cotizar. Al enviarlo sale una solicitud de cotización por producto.
class PantallaCarrito extends ConsumerStatefulWidget {
  const PantallaCarrito({super.key});

  @override
  ConsumerState<PantallaCarrito> createState() => _PantallaCarritoState();
}

class _PantallaCarritoState extends ConsumerState<PantallaCarrito> {
  final _control = ControlFiltros<ItemCarrito>(
    filtros: [
      Filtro(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (i) => i.fabricante),
      Filtro(clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (i) => i.categoria),
    ],
    tarjetas: [
      Tarjeta(clave: 'listos', etiqueta: 'Listos para enviar', icono: Icons.check_circle_outline, detalle: 'Cumplen el pedido mínimo', prueba: (i) => i.listo),
      Tarjeta(clave: 'revisar', etiqueta: 'Por revisar', icono: Icons.report_outlined, detalle: 'No se pueden enviar así', prueba: (i) => !i.listo),
      Tarjeta(clave: 'muestra', etiqueta: 'Con muestra', icono: Icons.inventory_outlined, detalle: 'Pediste muestra previa', prueba: (i) => i.muestra),
      Tarjeta(
        clave: 'estimado',
        etiqueta: 'Estimado del catálogo',
        icono: Icons.payments_outlined,
        detalle: 'El fabricante confirma el precio',
        valor: (l) => monto(l.fold<num>(0, (s, i) => s + (i.estimado ?? 0))),
      ),
    ],
    texto: (i) => [i.producto, i.fabricante, i.categoria, i.indicaciones],
  );

  /// Productos que el comprador dejó fuera del envío; los demás que estén listos van incluidos.
  final Set<int> _fuera = {};

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  Future<void> _enviar(Carrito c, List<ItemCarrito> elegidos) async {
    final mensaje = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _HojaEnviar(items: elegidos, incoterms: c.incoterms),
    );
    if (mensaje == null || !mounted) return;
    avisar(context, mensaje);
    context.push(Rutas.modulo('mis_cotizaciones'));
  }

  Future<void> _editar(ItemCarrito i) async {
    final mensaje = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _HojaEditar(i: i),
    );
    if (mensaje != null && mounted) avisar(context, mensaje);
  }

  Future<void> _quitar(ItemCarrito i) async {
    if (await confirmar(context, titulo: 'Quitar del carrito', mensaje: 'Se quitará «${i.producto}» de tu carrito.', accion: 'Quitar', peligro: true) && mounted) {
      await ejecutar(context, () => ref.read(accionesCarritoProvider).quitar(i.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(carritoProvider);
    final carrito = datos.value;
    final elegidos = (carrito?.items ?? const <ItemCarrito>[]).where((i) => i.listo && !_fuera.contains(i.id)).toList();
    return Pantalla(
      titulo: 'Mi carrito',
      clave: 'carrito',
      cuerpo: Column(children: [
        Expanded(
          child: ListaConCarga<Carrito>(
            datos: datos,
            alActualizar: () => ref.refresh(carritoProvider.future),
            cabecera: BarraFiltros<ItemCarrito>(control: _control, datos: carrito?.items, placeholder: 'Buscar producto o fabricante'),
            contenido: (c) => [
              ListenableBuilder(
                listenable: _control,
                builder: (context, _) {
                  final filas = _control.aplicar(c.items);
                  if (filas.isEmpty) {
                    return SliverToBoxAdapter(
                      child: Column(children: [
                        EstadoVacio(_control.activos > 0 ? 'Ningún producto coincide con los filtros.' : 'Tu carrito está vacío. Agrega productos desde su ficha.'),
                        if (_control.activos == 0) FilledButton(onPressed: () => context.go(Rutas.segunda), child: const Text('Ir al catálogo')),
                      ]),
                    );
                  }
                  return SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    sliver: SliverList.separated(
                      itemCount: filas.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (_, n) {
                        final i = filas[n];
                        return _TarjetaItem(
                          i: i,
                          elegido: i.listo && !_fuera.contains(i.id),
                          alElegir: (v) => setState(() => v ? _fuera.remove(i.id) : _fuera.add(i.id)),
                          alEditar: () => _editar(i),
                          alQuitar: () => _quitar(i),
                        );
                      },
                    ),
                  );
                },
              ),
            ],
          ),
        ),
        if (carrito != null && carrito.items.isNotEmpty) _Pie(c: carrito, elegidos: elegidos, alEnviar: () => _enviar(carrito, elegidos)),
      ]),
    );
  }
}

class _TarjetaItem extends StatelessWidget {
  const _TarjetaItem({required this.i, required this.elegido, required this.alElegir, required this.alEditar, required this.alQuitar});
  final ItemCarrito i;
  final bool elegido;
  final ValueChanged<bool> alElegir;
  final VoidCallback alEditar;
  final VoidCallback alQuitar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final suave = t.bodySmall?.copyWith(color: Colores.textoSuave);
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(4, 12, 12, 4),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Checkbox(value: elegido, semanticLabel: 'Incluir ${i.producto}', onChanged: i.listo ? (v) => alElegir(v ?? false) : null),
            InkWell(onTap: i.imagen == null ? null : () => context.push(Rutas.producto(i.productoId)), child: Miniatura(i.imagen, lado: 60)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(i.producto, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                Text('${i.fabricante} · mínimo ${entero(i.pedidoMinimo)} u.', style: suave),
                const SizedBox(height: 4),
                Text('${entero(i.cantidad)} u.${i.precio != null ? ' × ${monto(i.precio)} = ${monto(i.estimado)}' : ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                if (i.variantes.isNotEmpty) Text(i.variantes.map((v) => '${v.color} ${v.talla}: ${entero(v.cantidad)}').join(' · '), style: suave),
                if (i.indicaciones?.isNotEmpty == true) Text(i.indicaciones!, style: suave),
                if (i.muestra) Text('Con muestra previa', style: suave),
                if (i.motivo != null) Text(i.motivo!, style: t.bodySmall?.copyWith(color: Colores.peligro)),
              ]),
            ),
          ]),
          Row(mainAxisAlignment: MainAxisAlignment.end, children: [
            TextButton.icon(onPressed: alEditar, icon: const Icon(Icons.edit_outlined, size: 18), label: const Text('Editar')),
            TextButton.icon(onPressed: alQuitar, icon: const Icon(Icons.delete_outline, size: 18), label: const Text('Quitar')),
          ]),
        ]),
      ),
    );
  }
}

class _Pie extends StatelessWidget {
  const _Pie({required this.c, required this.elegidos, required this.alEnviar});
  final Carrito c;
  final List<ItemCarrito> elegidos;
  final VoidCallback alEnviar;

  @override
  Widget build(BuildContext context) {
    final excede = c.disponibles != null && elegidos.length > c.disponibles!;
    final n = elegidos.length;
    return Material(
      color: Colores.superficie,
      elevation: 6,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
            Text(
              excede
                  ? 'Tu plan ${c.plan} permite ${c.disponibles} cotizaciones más este mes y elegiste $n.'
                  : 'Cotizaciones del mes: ${c.usadas}${c.limite != null ? ' / ${c.limite}' : ''} · se envía una por producto',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: excede ? Colores.peligro : Colores.textoSuave),
            ),
            const SizedBox(height: 8),
            FilledButton.icon(
              icon: const Icon(Icons.send_outlined),
              label: Text(n == 1 ? 'Solicitar 1 cotización' : 'Solicitar $n cotizaciones'),
              onPressed: n == 0 || excede ? null : alEnviar,
            ),
          ]),
        ),
      ),
    );
  }
}

/// Marco de las hojas del carrito: título, campos, mensaje de error y botón que espera a la API.
class _Hoja extends StatelessWidget {
  const _Hoja({required this.titulo, required this.campos, required this.mensaje, required this.accion, required this.ocupado, required this.alAceptar});
  final String titulo;
  final List<Widget> campos;
  final String? mensaje;
  final String accion;
  final bool ocupado;
  final VoidCallback alAceptar;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
            Text(titulo, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            ...campos,
            if (mensaje != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Semantics(liveRegion: true, child: Text(mensaje!, style: const TextStyle(color: Colores.peligro))),
              ),
            const SizedBox(height: 16),
            FilledButton(onPressed: ocupado ? null : alAceptar, child: Text(ocupado ? 'Enviando…' : accion)),
            TextButton(onPressed: ocupado ? null : () => Navigator.of(context).pop(), child: const Text('Cancelar')),
          ]),
        ),
      );
}

/// Cantidad, indicaciones y muestra de un producto. Con tallas y colores, la cantidad se cambia desde la ficha.
class _HojaEditar extends ConsumerStatefulWidget {
  const _HojaEditar({required this.i});
  final ItemCarrito i;

  @override
  ConsumerState<_HojaEditar> createState() => _HojaEditarState();
}

class _HojaEditarState extends ConsumerState<_HojaEditar> {
  late final _cantidad = TextEditingController(text: '${widget.i.cantidad}');
  late final _indicaciones = TextEditingController(text: widget.i.indicaciones ?? '');
  late bool _muestra = widget.i.muestra;
  bool _ocupado = false;
  String? _mensaje;

  @override
  void dispose() {
    _cantidad.dispose();
    _indicaciones.dispose();
    super.dispose();
  }

  Future<void> _guardar() async {
    setState(() {
      _ocupado = true;
      _mensaje = null;
    });
    try {
      final mensaje = await ref.read(accionesCarritoProvider).actualizar(widget.i.id, {
        if (widget.i.variantes.isEmpty) 'cantidad': int.tryParse(_cantidad.text) ?? 0,
        'indicaciones': _indicaciones.text.trim().isEmpty ? null : _indicaciones.text.trim(),
        'solicita_muestra': _muestra,
      });
      if (mounted) Navigator.of(context).pop(mensaje);
    } catch (e) {
      if (mounted) {
        setState(() {
          _ocupado = false;
          _mensaje = mensajeError(e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => _Hoja(
        titulo: widget.i.producto,
        mensaje: _mensaje,
        accion: 'Guardar cambios',
        ocupado: _ocupado,
        alAceptar: _guardar,
        campos: [
          if (widget.i.variantes.isEmpty)
            TextField(
              controller: _cantidad,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              decoration: InputDecoration(labelText: 'Cantidad', helperText: 'Mínimo ${entero(widget.i.pedidoMinimo)} unidades'),
            )
          else
            Text('${entero(widget.i.cantidad)} unidades por tallas y colores. Para cambiarlas, vuelve a agregarlo desde su ficha.'),
          const SizedBox(height: 12),
          TextField(controller: _indicaciones, minLines: 1, maxLines: 3, decoration: const InputDecoration(labelText: 'Indicaciones para el fabricante')),
          CheckboxListTile(
            value: _muestra,
            onChanged: (v) => setState(() => _muestra = v ?? false),
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: const Text('Quiero una muestra antes de producir'),
          ),
        ],
      );
}

/// Datos comunes a todas las cotizaciones que se envían.
class _HojaEnviar extends ConsumerStatefulWidget {
  const _HojaEnviar({required this.items, required this.incoterms});
  final List<ItemCarrito> items;
  final List<String> incoterms;

  @override
  ConsumerState<_HojaEnviar> createState() => _HojaEnviarState();
}

class _HojaEnviarState extends ConsumerState<_HojaEnviar> {
  late String? _incoterm = widget.incoterms.firstOrNull;
  DateTime? _fecha;
  final _especificaciones = TextEditingController();
  bool _ocupado = false;
  String? _mensaje;

  @override
  void dispose() {
    _especificaciones.dispose();
    super.dispose();
  }

  Future<void> _elegirFecha() async {
    final hoy = DateTime.now();
    final f = await showDatePicker(
      context: context,
      initialDate: _fecha ?? hoy.add(const Duration(days: 30)),
      firstDate: hoy,
      lastDate: hoy.add(const Duration(days: 730)),
      helpText: 'Fecha requerida',
    );
    if (f != null) setState(() => _fecha = f);
  }

  Future<void> _enviar() async {
    setState(() {
      _ocupado = true;
      _mensaje = null;
    });
    try {
      final mensaje = await ref.read(accionesCarritoProvider).enviar({
        'items': [for (final i in widget.items) i.id],
        'incoterm': _incoterm,
        'fecha_requerida': _fecha == null ? null : DateFormat('yyyy-MM-dd').format(_fecha!),
        'especificaciones': _especificaciones.text.trim().isEmpty ? null : _especificaciones.text.trim(),
      });
      if (mounted) Navigator.of(context).pop(mensaje);
    } catch (e) {
      if (!mounted) return;
      final errores = erroresCampos(e).values.toSet();
      setState(() {
        _ocupado = false;
        _mensaje = errores.isEmpty ? mensajeError(e) : errores.join('\n');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final n = widget.items.length;
    return _Hoja(
      titulo: n == 1 ? 'Solicitar 1 cotización' : 'Solicitar $n cotizaciones',
      mensaje: _mensaje,
      accion: 'Enviar solicitudes',
      ocupado: _ocupado,
      alAceptar: _enviar,
      campos: [
        const Text('No es una compra: cada fabricante responde con su precio y plazo, y tú decides si aceptas.'),
        const SizedBox(height: 12),
        for (final i in widget.items) Text('${i.producto} · ${entero(i.cantidad)} u.', style: const TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 16),
        if (widget.incoterms.isNotEmpty) ...[
          Desplegable<String>(etiqueta: 'Incoterm / entrega', valor: _incoterm, opciones: {for (final i in widget.incoterms) i: i}, alCambiar: (v) => setState(() => _incoterm = v)),
          const SizedBox(height: 12),
        ],
        InkWell(
          onTap: _elegirFecha,
          child: InputDecorator(
            decoration: const InputDecoration(labelText: 'Fecha requerida', suffixIcon: Icon(Icons.event_outlined)),
            child: Text(_fecha == null ? 'Sin fecha' : fecha(DateFormat('yyyy-MM-dd').format(_fecha!))),
          ),
        ),
        const SizedBox(height: 12),
        TextField(controller: _especificaciones, minLines: 2, maxLines: 5, decoration: const InputDecoration(labelText: 'Especificaciones para todos', alignLabelWithHint: true)),
      ],
    );
  }
}
