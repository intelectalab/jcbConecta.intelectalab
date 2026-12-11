import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/operacion.dart';
import '../../estado/operacion.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';

/// Pantallas de dinero: Mis anticipos y Estado de cuenta (comprador), Mis pagos y saldos (fabricante).

Widget _descripcion(BuildContext context, String texto) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Text(texto, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave)),
    );

Widget _vacio(String texto) => SliverToBoxAdapter(child: EstadoVacio(texto));

Widget _lista<T>(List<T> filas, Widget Function(T) fila) => SliverPadding(
      padding: const EdgeInsets.only(bottom: 88),
      sliver: SliverList.separated(itemCount: filas.length, separatorBuilder: (_, _) => const Divider(height: 1), itemBuilder: (_, i) => fila(filas[i])),
    );

/// Monto con signo para los ajustes: «+ US$ 10.00» o «− US$ 10.00».
String montoConSigno(num v) => v == 0 ? '—' : '${v > 0 ? '+' : '−'} ${monto(v.abs())}';

// ---------- Mis anticipos ----------

class PantallaAnticipos extends ConsumerStatefulWidget {
  const PantallaAnticipos({super.key});

  @override
  ConsumerState<PantallaAnticipos> createState() => _PantallaAnticiposState();
}

class _PantallaAnticiposState extends ConsumerState<PantallaAnticipos> {
  ControlFiltros<Anticipo>? _control;

  ControlFiltros<Anticipo> _controlPara(MisAnticipos? d) => _control ??= ControlFiltros<Anticipo>(
        filtros: [
          Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (a) => a.estado),
          Filtro(clave: 'orden', etiqueta: 'Orden', todos: 'Todas las órdenes', valor: (a) => a.ordenMostrada),
          Filtro(clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', valor: (a) => a.fechaPago?.substring(0, 7), textoOpcion: nombreMes, ordenInverso: true),
        ],
        tarjetas: [
          Tarjeta(
            clave: 'por_pagar',
            etiqueta: 'Órdenes por pagar',
            icono: Icons.receipt_long_outlined,
            valor: (_) => '${ref.read(misAnticiposProvider).value?.ordenesPendientes.length ?? 0}',
            detalleDe: (_) => (ref.read(misAnticiposProvider).value?.ordenesPendientes.isNotEmpty ?? false)
                ? 'Esperan tu anticipo: usa «Registrar anticipo»'
                : 'Ninguna orden espera anticipo',
          ),
          Tarjeta(
            clave: 'por_verificar',
            etiqueta: 'En verificación',
            icono: Icons.hourglass_top,
            detalle: 'JCB revisa tu pago',
            prueba: (a) => a.estado == EstadoAnticipo.pendiente || a.estado == EstadoAnticipo.enVerificacion,
            suma: (a) => a.monto,
            formato: monto,
          ),
          Tarjeta(
            clave: 'confirmados',
            etiqueta: 'Confirmados',
            icono: Icons.verified_outlined,
            detalle: 'Recibidos, por aplicar a la orden',
            prueba: (a) => a.estado == EstadoAnticipo.confirmado,
            suma: (a) => a.monto,
            formato: monto,
          ),
          Tarjeta(
            clave: 'aplicados',
            etiqueta: 'Aplicados a tus órdenes',
            icono: Icons.task_alt,
            detalle: 'Comprometidos o aplicados',
            prueba: (a) => a.estado == EstadoAnticipo.comprometido || a.estado == EstadoAnticipo.aplicado,
            suma: (a) => a.monto,
            formato: monto,
          ),
        ],
        texto: (a) => [a.codigo, a.referencia, a.orden, a.ordenSugerida],
      );

  @override
  void dispose() {
    _control?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(misAnticiposProvider);
    final control = _controlPara(datos.value);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mis anticipos',
      clave: 'mis_anticipos',
      boton: datos.value == null
          ? null
          : FloatingActionButton.extended(
              icon: const Icon(Icons.add),
              label: const Text('Registrar anticipo'),
              onPressed: () => abrirFormulario(context, FormularioAnticipo(ordenes: datos.value!.ordenesPendientes)),
            ),
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(misAnticiposProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          _descripcion(context, 'Registra la transferencia del anticipo. JCB la verifica y la aplica a tu orden; el dinero queda protegido por TRADE PROTECT.'),
          BarraFiltros<Anticipo>(control: control, datos: datos.value?.anticipos, placeholder: 'Buscar anticipo, referencia u orden'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: control,
            builder: (context, _) {
              final filas = control.aplicar(d.anticipos);
              if (filas.isEmpty) return _vacio(control.activos > 0 ? 'Ningún anticipo coincide con los filtros.' : 'Aún no registraste anticipos.');
              return _lista(
                filas,
                (a) => ListTile(
                  contentPadding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                  title: Row(children: [
                    Text(a.codigo, style: const TextStyle(fontWeight: FontWeight.w700)),
                    const Spacer(),
                    Text(monto(a.monto), style: const TextStyle(fontWeight: FontWeight.w700)),
                  ]),
                  subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${a.referencia} · pago del ${fecha(a.fechaPago)}'),
                    Text(a.orden != null ? 'Orden ${a.orden}' : (a.ordenSugerida != null ? 'Orden ${a.ordenSugerida} (indicada)' : 'Sin orden'),
                        style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    const SizedBox(height: 4),
                    Row(children: [
                      Insignia(a.estado),
                      const Spacer(),
                      if (a.comprobante)
                        TextButton.icon(
                          icon: const Icon(Icons.receipt_outlined, size: 18),
                          label: const Text('Comprobante'),
                          onPressed: () => verArchivo(context, ref, '/anticipos/${a.id}/comprobante', a.comprobanteNombre ?? 'Comprobante ${a.codigo}.pdf'),
                        )
                      else
                        Text('Sin archivo', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    ]),
                  ]),
                  onTap: a.ordenId == null ? null : () => context.push(Rutas.orden(a.ordenId!)),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ---------- Estado de cuenta ----------

class PantallaEstadoCuenta extends ConsumerStatefulWidget {
  const PantallaEstadoCuenta({super.key});

  @override
  ConsumerState<PantallaEstadoCuenta> createState() => _PantallaEstadoCuentaState();
}

class _PantallaEstadoCuentaState extends ConsumerState<PantallaEstadoCuenta> {
  late final _control = ControlFiltros<Movimiento>(
    filtros: [
      Filtro(clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los movimientos', valor: (m) => m.tipo, opciones: const ['Orden', 'Anticipo', 'Pago del saldo']),
      Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado),
      Filtro(clave: 'mes', etiqueta: 'Mes', todos: 'Todos los meses', valor: (m) => m.fecha?.substring(0, 7), textoOpcion: nombreMes, ordenInverso: true),
    ],
    tarjetas: [
      Tarjeta(
        clave: 'saldo',
        etiqueta: 'Saldo por pagar',
        icono: Icons.account_balance_wallet_outlined,
        valor: (_) => monto(ref.read(estadoCuentaProvider).value?.indicadores['saldo_por_pagar'] ?? 0),
        detalleDe: (_) {
          final favor = ref.read(estadoCuentaProvider).value?.indicadores['saldo_a_favor'] ?? 0;
          return favor > 0 ? 'Saldo a favor ${monto(favor)}' : 'De toda tu cuenta, sin filtros';
        },
      ),
      Tarjeta(
        clave: 'ordenes',
        etiqueta: 'Órdenes',
        icono: Icons.receipt_long_outlined,
        prueba: (m) => m.tipo == 'Orden',
        suma: (m) => m.cargo,
        formato: monto,
        detalleDe: (l) => '${l.where((m) => m.tipo == 'Orden' && !m.noSuma).length} órdenes vigentes',
      ),
      Tarjeta(clave: 'abonos', etiqueta: 'Abonos', icono: Icons.savings_outlined, detalle: 'Anticipos confirmados y pagos del saldo', prueba: (m) => m.abono > 0, suma: (m) => m.abono, formato: monto),
      Tarjeta(
        clave: 'por_confirmar',
        etiqueta: 'Anticipos por confirmar',
        icono: Icons.hourglass_top,
        detalle: 'Suman cuando JCB los confirma',
        prueba: (m) => m.tipo == 'Anticipo' && (m.estado == EstadoAnticipo.pendiente || m.estado == EstadoAnticipo.enVerificacion),
      ),
    ],
    texto: (m) => [m.concepto, m.estado],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(estadoCuentaProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Estado de cuenta',
      clave: 'estado_cuenta',
      accionesExtra: [
        IconButton(
          tooltip: 'Descargar PDF',
          icon: const Icon(Icons.picture_as_pdf_outlined),
          onPressed: () => verArchivo(context, ref, '/estado-cuenta/pdf', 'Estado de cuenta.pdf'),
        ),
      ],
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(estadoCuentaProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          _descripcion(context, 'Movimientos de tus órdenes y anticipos con el saldo por pagar. Los anticipos suman cuando JCB los confirma. El saldo es el acumulado de la cuenta.'),
          BarraFiltros<Movimiento>(control: _control, datos: datos.value?.movimientos, placeholder: 'Buscar orden, anticipo o referencia'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              // El más reciente primero; el saldo de cada fila es el acumulado que calcula la API.
              final filas = _control.aplicar(d.movimientos).reversed.toList();
              if (filas.isEmpty) return _vacio(_control.activos > 0 ? 'Ningún movimiento coincide con los filtros.' : 'Aún no tienes movimientos.');
              return _lista(
                filas,
                (m) => Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(m.concepto, style: const TextStyle(fontWeight: FontWeight.w600)),
                        Text(fecha(m.fecha), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                        const SizedBox(height: 4),
                        Wrap(spacing: 6, children: [
                          Insignia(m.estado),
                          if (m.noSuma) Text('No suma al saldo', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                        ]),
                      ]),
                    ),
                    Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                      if (m.cargo > 0) Text('Cargo ${monto(m.cargo)}', style: t.bodySmall),
                      if (m.abono > 0) Text('Abono ${monto(m.abono)}', style: t.bodySmall?.copyWith(color: Colores.exito)),
                      Text('Saldo ${monto(m.saldo)}', style: const TextStyle(fontWeight: FontWeight.w700)),
                    ]),
                  ]),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ---------- Mis pagos y saldos (fabricante) ----------

class PantallaMisPagos extends ConsumerStatefulWidget {
  const PantallaMisPagos({super.key});

  @override
  ConsumerState<PantallaMisPagos> createState() => _PantallaMisPagosState();
}

class _PantallaMisPagosState extends ConsumerState<PantallaMisPagos> {
  late final _control = ControlFiltros<SaldoOrden>(
    filtros: [
      Filtro(
        clave: 'estado',
        etiqueta: 'Estado del pago',
        todos: 'Todo estado de pago',
        valor: (o) => o.estado,
        opciones: const ['Por pagar', 'Solicitado', 'Aprobado', 'Pagado', 'Cancelada'],
      ),
      Filtro(clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => o.etapa),
    ],
    tarjetas: [
      Tarjeta(clave: 'por_cobrar', etiqueta: 'Por cobrar', icono: Icons.pending_actions, detalle: 'Saldo de tus órdenes vigentes', prueba: (o) => o.saldo > 0, suma: (o) => o.saldo, formato: monto),
      Tarjeta(
        clave: 'en_camino',
        etiqueta: 'Pago en camino',
        icono: Icons.local_shipping_outlined,
        prueba: (o) => o.estado == 'Aprobado',
        detalleDe: (_) => '${monto(ref.read(misPagosProvider).value?.indicadores['en_camino'] ?? 0)} aprobados por JCB',
      ),
      Tarjeta(clave: 'cobrado', etiqueta: 'Cobrado', icono: Icons.paid_outlined, detalle: 'Pagos que ya recibiste', prueba: (o) => o.pagado > 0, suma: (o) => o.pagado, formato: monto),
      Tarjeta(
        clave: 'con_ajustes',
        etiqueta: 'Ajustes',
        icono: Icons.tune,
        detalle: 'Suman o descuentan del valor',
        prueba: (o) => o.ajustes != 0,
        suma: (o) => o.ajustes,
        formato: montoConSigno,
      ),
    ],
    texto: (o) => [o.codigo, o.ordenNacional, o.etapa],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(misPagosProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mis pagos y saldos',
      clave: 'mis_pagos',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(misPagosProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          _descripcion(context,
              'JCB te paga el valor completo de la mercadería de cada orden, en uno o varios pagos. Los ajustes por diferencias, calidad o devoluciones suman o descuentan de ese valor.'),
          BarraFiltros<SaldoOrden>(control: _control, datos: datos.value?.ordenes, placeholder: 'Buscar orden'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(d.ordenes);
              if (filas.isEmpty) {
                return _vacio(_control.activos > 0
                    ? 'Ninguna orden coincide con los filtros.'
                    : 'Aún no tienes órdenes con anticipo confirmado. Los pagos empiezan desde esa etapa.');
              }
              return _lista(
                filas,
                (o) => ListTile(
                  contentPadding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                  title: Row(children: [
                    Text(o.codigo, style: const TextStyle(fontWeight: FontWeight.w700)),
                    const Spacer(),
                    Insignia(o.estado),
                  ]),
                  subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text([o.etapa, if (o.ordenNacional != null) 'Orden de compra de JCB ${o.ordenNacional}'].join(' · '),
                        style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    const SizedBox(height: 4),
                    Text('Valor ${monto(o.valor)}${o.ajustes != 0 ? ' · ajustes ${montoConSigno(o.ajustes)}' : ''}'),
                    Text.rich(TextSpan(children: [
                      TextSpan(text: 'Cobrado ${monto(o.pagado)} · por cobrar '),
                      TextSpan(text: monto(o.saldo), style: const TextStyle(fontWeight: FontWeight.w700)),
                    ])),
                  ]),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _detalle(context, o),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  void _detalle(BuildContext context, SaldoOrden o) => showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (hoja) {
          final t = Theme.of(hoja).textTheme;
          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text('Pagos de ${o.codigo}', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 6),
                Text.rich(TextSpan(children: [
                  TextSpan(text: 'Valor ${monto(o.valor)}${o.ajustes != 0 ? ' ${montoConSigno(o.ajustes)} de ajustes' : ''} = '),
                  TextSpan(text: monto(o.total), style: const TextStyle(fontWeight: FontWeight.w700)),
                  TextSpan(text: '. Cobrado ${monto(o.pagado)}; por cobrar '),
                  TextSpan(text: monto(o.saldo), style: const TextStyle(fontWeight: FontWeight.w700)),
                  const TextSpan(text: '.'),
                ])),
                const SizedBox(height: 12),
                Text('Pagos recibidos', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                if (o.pagos.isEmpty) Text('Aún no hay pagos de esta orden.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                for (final p in o.pagos)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${monto(p.monto)}${p.concepto != null ? ' · ${p.concepto}' : ''}'),
                    subtitle: Text([fecha(p.fecha), if (p.referencia != null) p.referencia!].join(' · ')),
                    trailing: p.comprobante
                        ? TextButton(
                            onPressed: () => verArchivo(context, ref, '/pagos-fabricante/comprobantes/${p.id}', p.comprobanteNombre ?? 'Comprobante ${o.codigo}.pdf'),
                            child: const Text('Comprobante'),
                          )
                        : null,
                  ),
                if (o.detalleAjustes.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text('Ajustes aplicados', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  for (final a in o.detalleAjustes)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${montoConSigno(a.monto)} · ${a.motivo}'),
                      subtitle: Text([fecha(a.fecha), if (a.detalle?.isNotEmpty == true) a.detalle!].join(' · ')),
                    ),
                ],
                const SizedBox(height: 8),
                Text('¿Ves un error en un pago o un ajuste? Abre un reclamo desde la orden en «Mis órdenes».', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: () {
                    Navigator.of(hoja).pop();
                    context.push(Rutas.orden(o.id));
                  },
                  child: const Text('Abrir la orden'),
                ),
              ]),
            ),
          );
        },
      );
}
