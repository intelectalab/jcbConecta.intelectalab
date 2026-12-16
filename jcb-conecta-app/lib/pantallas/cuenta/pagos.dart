import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/cuenta.dart';
import '../../datos/fabricante.dart';
import '../../estado/cuenta.dart';
import '../../estado/operacion.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';

/// Pago de la membresía y Mi publicidad (F2-5, MiMembresia.jsx y MiPublicidad.jsx): transferencia con voucher.

final _soles = NumberFormat('#,##0.00', 'en_US');

/// «S/ 183.75» (pagos en soles, P-44).
String soles(num valor) => 'S/ ${_soles.format(valor)}';

/// Monto de un cobro en su moneda: «US$ 49.00» o «S/ 183.75 (US$ 49.00)».
String montoCobro(Cobro c) => c.enSoles ? '${soles(c.montoMoneda)} (${monto(c.monto)})' : monto(c.monto);

/// Abre el voucher de un cobro con el menú del teléfono.
Future<void> verVoucher(BuildContext context, WidgetRef ref, Cobro c) => verArchivo(context, ref, '/cobros/${c.id}/comprobante', 'voucher-${c.codigo}');

// ---------- Partes comunes del pago ----------

class _CampoMoneda extends StatelessWidget {
  const _CampoMoneda({required this.valor, required this.tipoCambio, required this.alCambiar});
  final String valor;
  final TipoCambio? tipoCambio;
  final ValueChanged<String> alCambiar;

  @override
  Widget build(BuildContext context) => DropdownButtonFormField<String>(
        initialValue: valor,
        isExpanded: true,
        decoration: InputDecoration(
          labelText: 'Moneda',
          helperText: tipoCambio == null ? 'Por ahora solo en dólares.' : 'Tipo de cambio del ${fecha(tipoCambio!.fecha)}: S/ ${tipoCambio!.valor}',
        ),
        items: [
          const DropdownMenuItem(value: 'USD', child: Text('Dólares (US\$)')),
          if (tipoCambio != null) const DropdownMenuItem(value: 'PEN', child: Text('Soles (S/)')),
        ],
        onChanged: (v) => alCambiar(v ?? 'USD'),
      );
}

/// Resumen del pago: precio, descuento del cupón y total a transferir.
class _ResumenPago extends StatelessWidget {
  const _ResumenPago({required this.calculo, required this.detalle, this.fallo = false});
  final CalculoPago? calculo;
  final String detalle;
  final bool fallo; // la API no pudo calcular: el motivo se muestra al pie del formulario

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final c = calculo;
    if (c == null) return fallo ? const SizedBox.shrink() : const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: LinearProgressIndicator(minHeight: 2));
    Widget fila(String a, String b, {TextStyle? estilo}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: Row(children: [Expanded(child: Text(a, style: estilo)), Text(b, style: estilo)]),
        );
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(14)),
      child: Column(children: [
        fila(detalle, monto(c.precio), estilo: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        if (c.descuento > 0) fila('Cupón ${c.cupon?.codigo} (${c.cupon?.porcentaje} %)', '− ${monto(c.descuento)}', estilo: t.bodyMedium?.copyWith(color: Colores.exito)),
        const Divider(height: 16),
        fila('Total a transferir', c.moneda == 'PEN' ? soles(c.montoMoneda) : monto(c.monto), estilo: t.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
        if (c.moneda == 'PEN') fila('Equivale a', '${monto(c.monto)} · S/ ${c.tipoCambio} por US\$', estilo: t.bodySmall?.copyWith(color: Colores.textoSuave)),
      ]),
    );
  }
}

/// Instrucciones de la transferencia, referencia, fecha y voucher (D-6).
class _DatosTransferencia extends ConsumerWidget {
  const _DatosTransferencia({
    required this.instrucciones,
    required this.referencia,
    required this.fechaPago,
    required this.voucher,
    required this.errores,
    required this.alCambiarFecha,
    required this.alCambiarVoucher,
    required this.alCorregir,
  });
  final String? instrucciones;
  final TextEditingController referencia;
  final DateTime fechaPago;
  final ArchivoElegido? voucher;
  final Map<String, String> errores;
  final ValueChanged<DateTime> alCambiarFecha;
  final ValueChanged<ArchivoElegido?> alCambiarVoucher;

  /// Al editar un dato se borra su error (E38).
  final ValueChanged<String> alCorregir;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: Colores.infoFondo, borderRadius: BorderRadius.circular(14)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.account_balance_outlined, color: Colores.info, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text('${instrucciones ?? 'Transfiere a la cuenta de JCB que te indicó tu asesor.'} Luego registra la referencia y sube el voucher: JCB lo verifica y activa tu compra.',
                style: const TextStyle(color: Colores.info)),
          ),
        ]),
      ),
      const SizedBox(height: 16),
      TextField(
        controller: referencia,
        maxLength: 120,
        onChanged: (_) => alCorregir('referencia'),
        decoration: InputDecoration(labelText: 'Referencia de la transferencia', errorText: errores['referencia']),
      ),
      const SizedBox(height: 4),
      InkWell(
        onTap: () async {
          final hoy = hoyEnLima();
          final f = await showDatePicker(context: context, initialDate: fechaPago, firstDate: DateTime(hoy.year - 1), lastDate: hoy);
          if (f != null) alCambiarFecha(f);
        },
        child: InputDecorator(
          decoration: InputDecoration(labelText: 'Fecha del pago', suffixIcon: const Icon(Icons.calendar_today_outlined), errorText: errores['fecha_pago']),
          child: Text(DateFormat.yMMMd('es').format(fechaPago)),
        ),
      ),
      const SizedBox(height: 16),
      CampoArchivo(
        etiqueta: 'Voucher',
        archivo: voucher,
        ayuda: ayudaComprobante,
        error: errores['comprobante'],
        alQuitar: () => alCambiarVoucher(null),
        alElegir: () async {
          final a = await ref.read(selectorDocumentoProvider)();
          if (a != null) alCambiarVoucher(a);
        },
      ),
    ]);
  }
}

Widget _botonEnviar({required bool enviando, required VoidCallback? alEnviar, required String texto}) => FilledButton(
      onPressed: enviando ? null : alEnviar,
      child: enviando ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : Text(texto),
    );

// ---------- Pagar el plan ----------

/// Pago de la membresía (D-7): meses, moneda, cupón y voucher. Los montos los calcula la API.
class FormularioPagoPlan extends ConsumerStatefulWidget {
  const FormularioPagoPlan({super.key, required this.plan, required this.membresia});
  final Plan plan;
  final Membresia membresia;

  @override
  ConsumerState<FormularioPagoPlan> createState() => _FormularioPagoPlanState();
}

class _FormularioPagoPlanState extends ConsumerState<FormularioPagoPlan> {
  late int _meses = widget.membresia.meses.first;
  String _moneda = 'USD';
  String? _cupon;
  final _textoCupon = TextEditingController();
  final _referencia = TextEditingController();
  DateTime _fecha = hoyEnLima();
  ArchivoElegido? _voucher;
  CalculoPago? _calculo;
  int _pedido = 0;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  bool get _renovacion => widget.plan.id == widget.membresia.planPagadoId;

  @override
  void initState() {
    super.initState();
    _calcular();
  }

  @override
  void dispose() {
    _textoCupon.dispose();
    _referencia.dispose();
    super.dispose();
  }

  /// Recalcula con la API; solo vale la última respuesta. Un cupón no válido se quita y se muestra el motivo.
  Future<void> _calcular() async {
    final pedido = ++_pedido;
    setState(() => _calculo = null);
    try {
      final c = await ref.read(cuentaProvider).calcularMembresia(planId: widget.plan.id, meses: _meses, moneda: _moneda, cupon: _cupon);
      if (mounted && pedido == _pedido) {
        setState(() {
          _calculo = c;
          _mensaje = null;
        });
      }
    } catch (e) {
      if (!mounted || pedido != _pedido) return;
      final campos = erroresCampos(e);
      if (campos['cupon'] != null && _cupon != null) {
        setState(() {
          _errores = {..._errores, 'cupon': campos['cupon']!};
          _cupon = null;
        });
        await _calcular();
      } else {
        setState(() => _mensaje = mensajeError(e));
      }
    }
  }

  /// Aplica un cambio y borra el error de ese campo y el mensaje del último envío (E38). Si el cálculo falló, su
  /// mensaje se queda: lo quita el siguiente cálculo correcto.
  void _corregir(String campo, VoidCallback cambio) {
    if (!mounted) return;
    setState(() {
      cambio();
      _errores = {..._errores}..remove(campo);
      if (_calculo != null) _mensaje = null;
    });
  }

  Future<void> _enviar() async {
    if (_voucher == null) {
      setState(() => _errores = {..._errores, 'comprobante': 'Sube el voucher de la transferencia.'});
      return;
    }
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final m = await ref.read(cuentaProvider).pagarMembresia(
            planId: widget.plan.id,
            meses: _meses,
            moneda: _moneda,
            cupon: _cupon,
            referencia: _referencia.text.trim(),
            fechaPago: DateFormat('yyyy-MM-dd').format(_fecha),
            comprobante: _voucher!,
          );
      if (mounted) Navigator.of(context).pop(m);
    } catch (e) {
      if (mounted) {
        setState(() {
          _errores = erroresCampos(e);
          _mensaje = mensajeError(e);
        });
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final p = widget.plan;
    final c = _calculo;
    return Scaffold(
      appBar: AppBar(title: Text(_renovacion ? 'Renovar ${p.nombre}' : 'Pagar ${p.nombre}')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          DropdownButtonFormField<int>(
            initialValue: _meses,
            decoration: InputDecoration(labelText: 'Meses', helperText: '${monto(p.precioSinImpuesto)} /mes', errorText: _errores['meses']),
            items: [for (final m in widget.membresia.meses) DropdownMenuItem(value: m, child: Text(m == 1 ? '1 mes' : '$m meses'))],
            onChanged: (v) {
              _corregir('meses', () => _meses = v ?? _meses);
              _calcular();
            },
          ),
          const SizedBox(height: 16),
          _CampoMoneda(
            valor: _moneda,
            tipoCambio: widget.membresia.tipoCambio,
            alCambiar: (v) {
              _corregir('moneda', () => _moneda = v);
              _calcular();
            },
          ),
          const SizedBox(height: 16),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: TextField(
                controller: _textoCupon,
                onChanged: (_) {
                  if (_errores.containsKey('cupon')) _corregir('cupon', () {});
                },
                textCapitalization: TextCapitalization.characters,
                inputFormatters: [LengthLimitingTextInputFormatter(30)],
                decoration: InputDecoration(labelText: 'Cupón (opcional)', errorText: _errores['cupon']),
              ),
            ),
            const SizedBox(width: 8),
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: OutlinedButton(
                onPressed: () {
                  final codigo = _textoCupon.text.trim().toUpperCase();
                  if (codigo.isEmpty) return;
                  setState(() {
                    _cupon = codigo;
                    _errores = {..._errores}..remove('cupon');
                  });
                  _calcular();
                },
                child: const Text('Aplicar'),
              ),
            ),
          ]),
          const SizedBox(height: 16),
          _ResumenPago(calculo: c, detalle: 'Plan ${p.nombre} · ${_meses == 1 ? '1 mes' : '$_meses meses'}', fallo: _mensaje != null),
          if (c != null) ...[
            const SizedBox(height: 8),
            Text(
              _renovacion && c.desde != null
                  ? 'Se suma a tu plan actual: regirá del ${fecha(c.desde)} al ${fecha(c.hasta)}.'
                  : 'El plan cambia cuando JCB verifique el pago y rige ${_meses == 1 ? 'un mes' : '$_meses meses'} desde ese día.',
              style: t.bodySmall?.copyWith(color: Colores.textoSuave),
            ),
          ],
          const SizedBox(height: 20),
          _DatosTransferencia(
            instrucciones: widget.membresia.datosPago,
            referencia: _referencia,
            fechaPago: _fecha,
            voucher: _voucher,
            errores: _errores,
            alCambiarFecha: (f) => _corregir('fecha_pago', () => _fecha = f),
            alCambiarVoucher: (a) => _corregir('comprobante', () => _voucher = a),
            alCorregir: (campo) => _corregir(campo, () {}),
          ),
          if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 20),
          _botonEnviar(enviando: _enviando, alEnviar: c == null ? null : _enviar, texto: 'Registrar pago'),
        ],
      ),
    );
  }
}

/// Fila de un pago de membresía en el historial.
class FilaCobro extends ConsumerWidget {
  const FilaCobro(this.c, {super.key});
  final Cobro c;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text('${c.codigo} · ${c.plan ?? ''}', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700))),
            Insignia(c.estado),
            const SizedBox(width: 8),
          ]),
          const SizedBox(height: 4),
          Text('${c.meses == 1 ? '1 mes' : '${c.meses} meses'} · ${montoCobro(c)}${c.cupon != null ? ' · cupón ${c.cupon}' : ''}'),
          if (c.vigenteHasta != null) Text('Del ${fecha(c.vigenteDesde)} al ${fecha(c.vigenteHasta)}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          if (c.estado == 'Rechazado' && c.nota != null) Text(c.nota!, style: t.bodySmall?.copyWith(color: Colores.peligro)),
          Row(children: [
            Text(fechaHora(c.fecha), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const Spacer(),
            if (c.comprobante) TextButton.icon(onPressed: () => verVoucher(context, ref, c), icon: const Icon(Icons.attach_file, size: 18), label: const Text('Voucher')),
            if (c.estado == 'Pendiente')
              TextButton(
                onPressed: () async {
                  final ok = await confirmar(context,
                      titulo: 'Anular el pago', mensaje: 'Se anula el pago ${c.codigo}. Si usaste un cupón, queda libre para otro pago.', accion: 'Anular', peligro: true);
                  if (ok && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).anularPago(c.id));
                },
                child: const Text('Anular'),
              ),
          ]),
        ]),
      ),
    );
  }
}

// ---------- Mi publicidad (fabricante) ----------

class PantallaMiPublicidad extends ConsumerStatefulWidget {
  const PantallaMiPublicidad({super.key});

  @override
  ConsumerState<PantallaMiPublicidad> createState() => _PantallaMiPublicidadState();
}

class _PantallaMiPublicidadState extends ConsumerState<PantallaMiPublicidad> {
  final _control = ControlFiltros<ContratacionPublicidad>(
    filtros: [
      Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado,
          opciones: const ['Solicitado', 'Aprobado', 'Activo', 'Vencido', 'Rechazado', 'Cancelado']),
      Filtro(clave: 'espacio', etiqueta: 'Espacio', todos: 'Todos los espacios', valor: (c) => c.espacio),
    ],
    tarjetas: [
      Tarjeta(clave: 'activas', etiqueta: 'Activas', icono: Icons.campaign_outlined, detalle: 'Se muestran hoy', prueba: (c) => c.estado == 'Activo'),
      Tarjeta(clave: 'programadas', etiqueta: 'Programadas', icono: Icons.event_available_outlined, detalle: 'Empiezan después', prueba: (c) => c.estado == 'Aprobado'),
      Tarjeta(clave: 'solicitadas', etiqueta: 'Por verificar', icono: Icons.schedule, detalle: 'JCB revisa el pago', prueba: (c) => c.estado == 'Solicitado'),
      Tarjeta(clave: 'terminadas', etiqueta: 'Terminadas', icono: Icons.cancel_outlined, detalle: 'Vencidas, rechazadas o canceladas',
          prueba: (c) => const ['Vencido', 'Rechazado', 'Cancelado'].contains(c.estado)),
    ],
    texto: (c) => [c.codigo, c.espacio, c.categoria],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(miPublicidadProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mi publicidad',
      clave: 'mi_publicidad',
      cuerpo: ListaConCarga<MiPublicidad>(
        datos: datos,
        alActualizar: () => ref.refresh(miPublicidadProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (datos.value case final d?) ...[
            if (!d.aprobado) _avisoPublicidad('Podrás contratar publicidad cuando JCB apruebe tu empresa.')
            else if (d.categorias.isEmpty) _avisoPublicidad('Necesitas al menos un producto publicado para contratar publicidad.'),
            // Pocas tarjetas: todas del alto de la más alta, deslizables de lado.
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
              child: IntrinsicHeight(
                child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  for (final e in d.espacios) ...[
                    if (e != d.espacios.first) const SizedBox(width: 12),
                    _TarjetaEspacio(e: e, datos: d),
                  ],
                ]),
              ),
            ),
          ],
          BarraFiltros<ContratacionPublicidad>(control: _control, datos: datos.value?.contrataciones, placeholder: 'Buscar código, espacio o categoría'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(d.contrataciones);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(
                  child: EstadoVacio(_control.activos > 0 ? 'Ninguna contratación coincide con los filtros.' : 'Todavía no contrataste publicidad.', icono: Icons.campaign_outlined),
                );
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final c = filas[i];
                    return ElementoLista(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 8, 6),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Row(children: [
                            Expanded(child: Text(c.espacio, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700))),
                            Insignia(c.estado),
                            const SizedBox(width: 8),
                          ]),
                          Text('${c.codigo}${c.categoria != null ? ' · ${c.categoria}' : ''}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                          const SizedBox(height: 4),
                          Text('${fecha(c.desde)} – ${fecha(c.hasta)} · ${c.dias} días'),
                          if (c.cobro != null) Text('${montoCobro(c.cobro!)} · pago ${c.cobro!.estado.toLowerCase()}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                          if (c.estado == 'Rechazado' && c.nota != null) Text(c.nota!, style: t.bodySmall?.copyWith(color: Colores.peligro)),
                          Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                            if (c.cobro?.comprobante == true)
                              TextButton.icon(onPressed: () => verVoucher(context, ref, c.cobro!), icon: const Icon(Icons.attach_file, size: 18), label: const Text('Voucher')),
                            if (c.estado == 'Solicitado')
                              TextButton(
                                onPressed: () async {
                                  final ok = await confirmar(context,
                                      titulo: 'Cancelar la solicitud', mensaje: 'Se cancela ${c.codigo} y su pago queda anulado.', accion: 'Cancelar solicitud', peligro: true);
                                  if (ok && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).cancelarPublicidad(c.id));
                                },
                                child: const Text('Cancelar'),
                              ),
                          ]),
                        ]),
                      ),
                    );
                  },
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

Widget _avisoPublicidad(String texto) => Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colores.avisoFondo, borderRadius: BorderRadius.circular(14)),
      child: Text(texto, style: const TextStyle(color: Colores.aviso)),
    );

class _TarjetaEspacio extends StatelessWidget {
  const _TarjetaEspacio({required this.e, required this.datos});
  final EspacioPublicidad e;
  final MiPublicidad datos;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final puede = datos.aprobado && datos.categorias.isNotEmpty;
    return SizedBox(
      width: 230,
      child: Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(e.nombre, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(e.descripcion ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const Spacer(),
            Text.rich(TextSpan(children: [
              TextSpan(text: monto(e.precioDia), style: t.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              TextSpan(text: ' por día', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ])),
            Text(e.porCategoria ? '1 marca por categoría' : '${e.cupos} marcas a la vez · ${e.ocupadosHoy} ${e.ocupadosHoy == 1 ? 'ocupada' : 'ocupadas'} hoy',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton.tonal(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(40)),
                onPressed: puede ? () => abrirFormulario(context, FormularioPublicidad(espacio: e, datos: datos)) : null,
                child: const Text('Contratar'),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

/// Contratar un espacio (D-12): categoría (si aplica), fecha de inicio, días, moneda y voucher.
class FormularioPublicidad extends ConsumerStatefulWidget {
  const FormularioPublicidad({super.key, required this.espacio, required this.datos});
  final EspacioPublicidad espacio;
  final MiPublicidad datos;

  @override
  ConsumerState<FormularioPublicidad> createState() => _FormularioPublicidadState();
}

class _FormularioPublicidadState extends ConsumerState<FormularioPublicidad> {
  late int? _categoria = widget.datos.categorias.firstOrNull?.id;
  DateTime _desde = hoyEnLima();
  late int _dias = widget.datos.dias.first;
  String _moneda = 'USD';
  final _referencia = TextEditingController();
  DateTime _fecha = hoyEnLima();
  ArchivoElegido? _voucher;
  CalculoPago? _calculo;
  int _pedido = 0;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _calcular();
  }

  @override
  void dispose() {
    _referencia.dispose();
    super.dispose();
  }

  Future<void> _calcular() async {
    final pedido = ++_pedido;
    setState(() => _calculo = null);
    try {
      final c = await ref.read(cuentaProvider).calcularPublicidad(espacioId: widget.espacio.id, dias: _dias, moneda: _moneda);
      if (mounted && pedido == _pedido) {
        setState(() {
          _calculo = c;
          _mensaje = null;
        });
      }
    } catch (e) {
      if (mounted && pedido == _pedido) setState(() => _mensaje = mensajeError(e));
    }
  }

  /// Aplica un cambio y borra el error de ese campo y el mensaje del último envío (E38). Si el cálculo falló, su
  /// mensaje se queda: lo quita el siguiente cálculo correcto.
  void _corregir(String campo, VoidCallback cambio) {
    if (!mounted) return;
    setState(() {
      cambio();
      _errores = {..._errores}..remove(campo);
      if (_calculo != null) _mensaje = null;
    });
  }

  Future<void> _enviar() async {
    if (_voucher == null) {
      setState(() => _errores = {..._errores, 'comprobante': 'Sube el voucher de la transferencia.'});
      return;
    }
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final f = DateFormat('yyyy-MM-dd');
      final m = await ref.read(cuentaProvider).solicitarPublicidad(
            espacioId: widget.espacio.id,
            categoriaId: widget.espacio.porCategoria ? _categoria : null,
            desde: f.format(_desde),
            dias: _dias,
            moneda: _moneda,
            referencia: _referencia.text.trim(),
            fechaPago: f.format(_fecha),
            comprobante: _voucher!,
          );
      if (mounted) Navigator.of(context).pop(m);
    } catch (e) {
      if (mounted) {
        setState(() {
          _errores = erroresCampos(e);
          _mensaje = mensajeError(e);
        });
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final e = widget.espacio;
    final hasta = _desde.add(Duration(days: _dias - 1));
    return Scaffold(
      appBar: AppBar(title: Text('Contratar ${e.nombre.toLowerCase()}')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          if (e.descripcion != null) Text(e.descripcion!, style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 16),
          if (e.porCategoria) ...[
            DropdownButtonFormField<int>(
              initialValue: _categoria,
              isExpanded: true,
              decoration: InputDecoration(labelText: 'Categoría', helperText: 'Solo las categorías donde tienes productos publicados.', errorText: _errores['categoria_id']),
              items: [for (final c in widget.datos.categorias) DropdownMenuItem(value: c.id, child: Text(c.nombre))],
              onChanged: (v) => _corregir('categoria_id', () => _categoria = v),
            ),
            const SizedBox(height: 16),
          ],
          InkWell(
            onTap: () async {
              final hoy = hoyEnLima();
              final f = await showDatePicker(context: context, initialDate: _desde, firstDate: hoy, lastDate: hoy.add(Duration(days: widget.datos.diasAdelante)));
              if (f != null) _corregir('desde', () => _desde = f);
            },
            child: InputDecorator(
              decoration: InputDecoration(labelText: 'Desde', suffixIcon: const Icon(Icons.calendar_today_outlined), errorText: _errores['desde']),
              child: Text(DateFormat.yMMMd('es').format(_desde)),
            ),
          ),
          const SizedBox(height: 16),
          DropdownButtonFormField<int>(
            initialValue: _dias,
            decoration: InputDecoration(labelText: 'Días', helperText: 'Hasta el ${DateFormat.yMMMd('es').format(hasta)}.', errorText: _errores['dias']),
            items: [for (final d in widget.datos.dias) DropdownMenuItem(value: d, child: Text('$d días'))],
            onChanged: (v) {
              _corregir('dias', () => _dias = v ?? _dias);
              _calcular();
            },
          ),
          const SizedBox(height: 16),
          _CampoMoneda(
            valor: _moneda,
            tipoCambio: widget.datos.tipoCambio,
            alCambiar: (v) {
              _corregir('moneda', () => _moneda = v);
              _calcular();
            },
          ),
          const SizedBox(height: 16),
          _ResumenPago(calculo: _calculo, detalle: '$_dias días × ${monto(e.precioDia)}', fallo: _mensaje != null),
          const SizedBox(height: 20),
          _DatosTransferencia(
            instrucciones: widget.datos.datosPago,
            referencia: _referencia,
            fechaPago: _fecha,
            voucher: _voucher,
            errores: _errores,
            alCambiarFecha: (f) => _corregir('fecha_pago', () => _fecha = f),
            alCambiarVoucher: (a) => _corregir('comprobante', () => _voucher = a),
            alCorregir: (campo) => _corregir(campo, () {}),
          ),
          if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 20),
          _botonEnviar(enviando: _enviando, alEnviar: _calculo == null ? null : _enviar, texto: 'Enviar solicitud'),
        ],
      ),
    );
  }
}
