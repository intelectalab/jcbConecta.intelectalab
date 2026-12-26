import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/operacion.dart';
import '../../estado/auth.dart';
import '../../estado/operacion.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/impuestos.dart';
import '../../widgets/marco.dart';
import 'formularios.dart';

/// Mis órdenes (Ordenes.jsx) en la pestaña «Pedidos», para el comprador y el fabricante, y el expediente de cada
/// orden (ExpedienteOrden.jsx): resumen, producción, documentos, pagos y términos.
class PantallaOrdenes extends ConsumerStatefulWidget {
  const PantallaOrdenes({super.key});

  @override
  ConsumerState<PantallaOrdenes> createState() => _PantallaOrdenesState();
}

class _PantallaOrdenesState extends ConsumerState<PantallaOrdenes> {
  ControlFiltros<FilaOrden>? _control;

  ControlFiltros<FilaOrden> _controlPara(bool fabricante) => _control ??= ControlFiltros<FilaOrden>(
        filtros: [
          Filtro(clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => o.etapa, opciones: null),
          // Cada parte filtra por su contraparte.
          fabricante
              ? Filtro(clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (o) => o.comprador)
              : Filtro(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (o) => o.fabricante),
          Filtro(clave: 'modalidad', etiqueta: 'Modalidad', todos: 'Todas las modalidades', valor: (o) => o.modalidad, textoOpcion: (m) => 'Modalidad $m'),
          Filtro(clave: 'riesgo', etiqueta: 'Riesgo', todos: 'Todos los riesgos', valor: (o) => o.riesgo.tipo, textoOpcion: (r) => textosRiesgo[r] ?? r),
        ],
        tarjetas: [
          Tarjeta(
            clave: 'en_curso',
            etiqueta: fabricante ? 'Valor en curso' : 'Valor en curso',
            icono: Icons.payments_outlined,
            prueba: (o) => o.activa,
            suma: (o) => o.total,
            formato: monto,
            detalleDe: (l) => '${l.where((o) => o.activa).length} órdenes activas',
          ),
          Tarjeta(clave: 'atrasadas', etiqueta: 'Atrasadas', icono: Icons.warning_amber_outlined, detalle: 'Más de 3 días sobre el plan', prueba: (o) => o.activa && o.riesgo.tipo == 'atrasada'),
          Tarjeta(clave: 'entregadas', etiqueta: 'Entregadas', icono: Icons.task_alt, detalle: 'Cerradas', prueba: (o) => !o.cancelada && o.hito == 6),
          Tarjeta(
            clave: 'con_reclamo',
            etiqueta: 'Con reclamo',
            icono: Icons.report_outlined,
            detalle: 'Reclamos, devoluciones o cancelaciones en curso',
            prueba: (o) => !o.cancelada && o.casosEnCurso > 0,
          ),
        ],
        texto: (o) => [o.codigo, o.producto, o.comprador, o.fabricante],
      );

  @override
  void dispose() {
    _control?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    final datos = ref.watch(ordenesProvider);
    final control = _controlPara(fabricante);
    return Pantalla(
      titulo: 'Mis órdenes',
      clave: 'mis_ordenes',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(ordenesProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          BarraFiltros<FilaOrden>(control: control, datos: datos.value?.ordenes, placeholder: 'Buscar orden, producto o empresa'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: control,
            builder: (context, _) {
              final filas = control.aplicar(d.ordenes);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(child: EstadoVacio(control.activos > 0 ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes.'));
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => ElementoLista(child: _FilaOrden(filas[i], fabricante: fabricante)),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _FilaOrden extends StatelessWidget {
  const _FilaOrden(this.o, {required this.fabricante});
  final FilaOrden o;
  final bool fabricante;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return InkWell(
      onTap: () => context.push(Rutas.orden(o.id)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Miniatura(o.imagen, lado: 52),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Text(o.codigo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(width: 6),
                Insignia(o.modalidad, tono: Tono.neutro),
                const Spacer(),
                InsigniaRiesgo(o.riesgo),
              ]),
              const SizedBox(height: 2),
              Text('${o.producto} · ${entero(o.cantidad)} u.', maxLines: 1, overflow: TextOverflow.ellipsis),
              Text(fabricante ? o.comprador : o.fabricante, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
              const SizedBox(height: 6),
              BarraAvance(hito: o.hito, ancho: double.infinity),
              const SizedBox(height: 4),
              Row(children: [
                Expanded(child: Text('${o.hito}/6 · ${o.etapa}', maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall)),
                Text(monto(o.total), style: t.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
              ]),
              if (o.entregaPrometida != null && o.activa)
                Text('Entrega prometida: ${fecha(o.entregaPrometida)}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ]),
          ),
        ]),
      ),
    );
  }
}

// ---------- Expediente ----------

class PantallaExpediente extends ConsumerWidget {
  const PantallaExpediente({super.key, required this.id, this.pestana = 0});
  final int id;
  final int pestana;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(expedienteProvider(id));
    final o = datos.value;
    final pestanas = [
      'Resumen',
      'Producción',
      'Documentos',
      if (o?.pagos.isNotEmpty ?? false) 'Pagos',
      'Historial',
      'Términos',
    ];
    return DefaultTabController(
      key: ValueKey(pestanas.length),
      length: pestanas.length,
      initialIndex: pestana.clamp(0, pestanas.length - 1),
      child: Pantalla(
        titulo: o == null ? 'Orden' : 'Orden ${o.codigo}',
        clave: 'mis_ordenes',
        abajo: o == null ? null : TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [for (final p in pestanas) Tab(text: p)]),
        cuerpo: switch (datos) {
          AsyncData(:final value) => _Expediente(o: value),
          AsyncError(:final error) when !datos.hasValue =>
            MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(expedienteProvider(id))),
          _ when datos.hasValue => _Expediente(o: datos.requireValue),
          _ => const Cargando(),
        },
      ),
    );
  }
}

class _Expediente extends ConsumerWidget {
  const _Expediente({required this.o});
  final Expediente o;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    Future<void> actualizar() => ref.refresh(expedienteProvider(o.id).future);
    Widget pestana(List<Widget> hijos, {bool enTerminos = false}) => RefreshIndicator(
          color: Colores.dorado,
          onRefresh: actualizar,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 32), children: [_Avisos(o: o, enTerminos: enTerminos), ...hijos]),
        );
    return TabBarView(children: [
      pestana([_Resumen(o: o)]),
      pestana([_Produccion(o: o)]),
      pestana([_Documentos(o: o)]),
      if (o.pagos.isNotEmpty) pestana([_Pagos(o: o)]),
      pestana([_Historial(o: o)]),
      pestana([_Terminos(o: o)], enTerminos: true),
    ]);
  }
}

/// Avisos de la cabecera: orden cancelada, términos por aceptar y el siguiente hito del fabricante.
class _Avisos extends ConsumerWidget {
  const _Avisos({required this.o, this.enTerminos = false});
  final Expediente o;
  final bool enTerminos; // en la pestaña Términos el aviso sobra

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (o.cancelada)
        _Aviso(icono: Icons.block, color: Colores.peligro, fondo: Colores.peligroFondo,
            texto: 'Orden cancelada el ${fecha(o.canceladaAt)}. No avanza más; el detalle está en su caso de cancelación.'),
      if (o.aceptarTerminos && !enTerminos)
        _Aviso(
          icono: Icons.gavel_outlined,
          color: Colores.aviso,
          fondo: Colores.avisoFondo,
          texto: 'Falta tu aceptación de los términos TRADE PROTECT de esta orden.',
          accion: TextButton(onPressed: () => DefaultTabController.of(context).animateTo(DefaultTabController.of(context).length - 1), child: const Text('Revisar términos')),
        ),
      if (o.hitoSiguiente case final h?)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: FilledButton.icon(
            icon: const Icon(Icons.flag_outlined),
            label: Text('Marcar «${h.nombre}»'),
            onPressed: () async {
              final si = await confirmar(context,
                  titulo: 'Marcar hito', mensaje: 'Se registrará «${h.nombre}» con la fecha de hoy y se avisará a las partes.', accion: 'Marcar hito');
              if (si && context.mounted) await ejecutar(context, () => ref.read(operacionProvider).avanzarHito(o.id, h.numero));
            },
          ),
        ),
    ]);
  }
}

class _Aviso extends StatelessWidget {
  const _Aviso({required this.icono, required this.color, required this.fondo, required this.texto, this.accion});
  final IconData icono;
  final Color color;
  final Color fondo;
  final String texto;
  final Widget? accion;

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
        decoration: BoxDecoration(color: fondo, borderRadius: BorderRadius.circular(8)),
        child: Row(children: [
          Icon(icono, size: 20, color: color),
          const SizedBox(width: 8),
          Expanded(child: Text(texto, style: TextStyle(color: color))),
          ?accion,
        ]),
      );
}

class _Tarjeta extends StatelessWidget {
  const _Tarjeta({required this.titulo, required this.hijos, this.accion, this.nota});
  final String titulo;
  final List<Widget> hijos;
  final Widget? accion;
  final String? nota;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text(titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
            ?accion,
          ]),
          if (nota != null) Text(nota!, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 8),
          ...hijos,
        ]),
      ),
    );
  }
}

class _Dato extends StatelessWidget {
  const _Dato(this.etiqueta, this.valor, {this.negrita = false});
  final String etiqueta;
  final String? valor;
  final bool negrita;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: 130, child: Text(etiqueta, style: t.bodySmall?.copyWith(color: Colores.textoSuave))),
        Expanded(child: Text(valor?.isNotEmpty == true ? valor! : '—', style: negrita ? const TextStyle(fontWeight: FontWeight.w700) : null)),
      ]),
    );
  }
}

class _Resumen extends ConsumerWidget {
  const _Resumen({required this.o});
  final Expediente o;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final comprador = !o.esFabricante;
    final disponibles = o.tiposDisponibles;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Miniatura(o.imagen, lado: 64),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(o.producto, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            Text([o.categoria, if (o.tallas?.isNotEmpty == true) 'tallas ${o.tallas}'].whereType<String>().join(' · '), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 4),
            // El riesgo «Pendiente de anticipo» repite la etapa: se muestra una sola vez.
            Wrap(spacing: 6, runSpacing: 4, children: [Insignia(o.etapa, tono: Tono.info), if (o.riesgo.etiqueta != o.etapa) InsigniaRiesgo(o.riesgo)]),
          ]),
        ),
      ]),
      const SizedBox(height: 12),
      Container(
        padding: const EdgeInsets.all(12),
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(10)),
        child: Row(children: [
          Expanded(child: _Cifra(comprador ? 'Total' : 'Valor', monto(comprador ? o.totalComprador : o.valorMercaderia))),
          Expanded(child: _Cifra('Cantidad', '${entero(o.cantidad)} u.')),
          Expanded(child: _Cifra('Entrega prometida', fecha(o.entregaPrometida))),
        ]),
      ),
      _Tarjeta(titulo: 'Producto y condiciones', hijos: [
        _Dato('Precio unitario', monto(o.precioUnitario)),
        _Dato('Cotización', o.cotizacion),
        _Dato('Incoterm', o.incoterm ?? 'Por definir'),
        _Dato('Condición de pago', o.condicionPago),
        _Dato('Plazo', o.plazoDias == null ? null : '${o.plazoDias} días'),
      ]),
      _Tarjeta(titulo: 'Partes', nota: 'Los datos de contacto directo permanecen protegidos por JCB.', hijos: [
        _Dato('Comprador', [o.comprador, if (o.ciudadComprador != null) o.ciudadComprador].join(' · ')),
        _Dato('Fabricante', o.fabricante),
        if (o.chat)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              icon: const Icon(Icons.chat_bubble_outline, size: 18),
              label: const Text('Chat sobre esta orden'),
              onPressed: o.cotizacionId == null ? null : () => abrirConversacion(context, ref, cotizacionId: o.cotizacionId),
            ),
          ),
      ]),
      _Tarjeta(titulo: 'Modalidad comercial', accion: const Insignia('Bloqueada', tono: Tono.neutro), hijos: [
        Text(o.modalidadNombre, style: const TextStyle(fontWeight: FontWeight.w600)),
        if (o.montoJcb != null) _Dato(o.modalidad == 'A' ? 'Comisión (${_porcentaje(o.porcentajeJcb)} %)' : 'Margen', monto(o.montoJcb)),
        if (o.totalComprador != null) _Dato('Total de la orden', monto(o.totalComprador), negrita: true),
        if (o.valorMercaderia != null) _Dato('Valor de la mercadería', monto(o.valorMercaderia), negrita: true),
      ]),
      _Tarjeta(titulo: 'Riesgo y plazos', hijos: [
        BarraAvance(hito: o.hito, ancho: double.infinity),
        const SizedBox(height: 6),
        _Dato('Avance', '${o.hito}/6 · ${o.etapa}'),
        _Dato('Estado logístico', o.logistica),
        _Dato('Próximo hito', o.hitos.where((h) => h.estado == 'En curso').map((h) => '${h.nombre} · plan ${fecha(h.plan)}').firstOrNull),
      ]),
      if (o.recepcion case final r?)
        _Tarjeta(titulo: 'Recepción en JCB', hijos: [
          _Dato('Estado', r.estado),
          _Dato('Fecha', fecha(r.fecha)),
          if (r.observaciones?.isNotEmpty == true) _Dato('Observaciones', r.observaciones),
        ]),
      _Tarjeta(
        titulo: 'Reclamos y casos',
        nota: comprador && o.horasIncidencia > 0 ? 'Puedes abrir un reclamo hasta ${o.horasIncidencia} horas después de la entrega.' : null,
        accion: disponibles.isEmpty
            ? null
            : TextButton(
                onPressed: () => abrirFormulario(context, FormularioCaso(ordenFija: (id: o.id, codigo: o.codigo, tipos: o.tiposCaso))),
                child: const Text('Abrir caso'),
              ),
        hijos: [
          if (o.casos.isEmpty) Text('Sin reclamos, devoluciones ni cancelaciones.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          for (final c in o.casos)
            ListTile(
              contentPadding: EdgeInsets.zero,
              dense: true,
              title: Text('${c.codigo} · ${c.tipo}'),
              subtitle: Text('Responder hasta ${fecha(c.plazo)}${c.vencido ? ' · vencido' : ''}', style: TextStyle(color: c.vencido ? Colores.peligro : null)),
              trailing: Insignia(c.estado),
              onTap: () => context.push(Rutas.caso(c.id)),
            ),
        ],
      ),
      if (o.calificacion != null || o.calificar)
        _Tarjeta(titulo: 'Calificación del fabricante', hijos: [
          if (o.calificacion case final c?) ...[
            Estrellas(c.estrellas, tamano: 22),
            if (c.comentario?.isNotEmpty == true) Padding(padding: const EdgeInsets.only(top: 4), child: Text('«${c.comentario}»')),
          ] else ...[
            const Text('La orden fue entregada. Cuéntanos cómo te fue con el fabricante.'),
            const SizedBox(height: 8),
            Align(alignment: Alignment.centerLeft, child: FilledButton(onPressed: () => calificarFabricante(context, ref, o), child: const Text('Calificar'))),
          ],
        ]),
    ]);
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

class _Produccion extends ConsumerWidget {
  const _Produccion({required this.o});
  final Expediente o;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _Tarjeta(titulo: 'Plan de producción y entrega', nota: '${o.hito}/6 completados', hijos: [
        for (final h in o.hitos)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(
                h.estado == 'Completado' ? Icons.check_circle : (h.estado == 'En curso' ? Icons.radio_button_checked : Icons.radio_button_unchecked),
                size: 20,
                color: h.estado == 'Completado' ? Colores.exito : (h.estado == 'En curso' ? Colores.dorado : Colores.borde),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${h.numero}. ${h.nombre}', style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text(
                    [
                      h.responsable,
                      'plan ${fecha(h.plan)}',
                      if (h.real != null) 'real ${fecha(h.real)}',
                    ].join(' · '),
                    style: t.bodySmall?.copyWith(color: Colores.textoSuave),
                  ),
                ]),
              ),
              if (h.desvio != null && h.desvio != 0)
                Text(h.desvio! > 0 ? '+${h.desvio} d' : '${h.desvio} d',
                    style: t.bodySmall?.copyWith(color: h.desvio! > 0 ? Colores.peligro : Colores.exito, fontWeight: FontWeight.w600)),
            ]),
          ),
      ]),
      _Tarjeta(
        titulo: 'Evidencias de producción',
        nota: o.subirEvidencia ? ayudaEvidencia : null,
        accion: o.subirEvidencia
            ? TextButton.icon(
                icon: const Icon(Icons.upload, size: 18),
                label: const Text('Cargar'),
                onPressed: () async {
                  final a = await elegirEvidencia(context, ref);
                  if (a != null && context.mounted) await ejecutar(context, () => ref.read(operacionProvider).subirEvidencia(o.id, a));
                },
              )
            : null,
        hijos: [
          if (o.evidencias.isEmpty)
            Text(o.hito >= 1 ? 'El fabricante aún no carga evidencias.' : 'Disponibles desde «Anticipo confirmado».',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          for (final e in o.evidencias)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: e.tipo == 'foto' && e.url != null
                  ? Miniatura(e.url, lado: 44)
                  : Icon(e.tipo == 'video' ? Icons.movie_outlined : Icons.picture_as_pdf_outlined, size: 32, color: Colores.textoSuave),
              title: Text(e.nombre, maxLines: 1, overflow: TextOverflow.ellipsis),
              subtitle: Text([if (e.hito != null && e.hito! < etapasOrden.length) etapasOrden[e.hito!], fechaHora(e.fecha)].join(' · ')),
              onTap: e.url == null ? null : () => verArchivo(context, ref, e.url!, e.nombre),
            ),
        ],
      ),
    ]);
  }
}

class _Documentos extends ConsumerWidget {
  const _Documentos({required this.o});
  final Expediente o;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return _Tarjeta(titulo: 'Documentos de la orden', nota: 'Se generan con los datos de la operación.', hijos: [
      for (final d in o.documentos)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(d.tipo == 'evidencias' ? Icons.photo_library_outlined : Icons.description_outlined, color: d.disponible ? Colores.noche : Colores.borde),
          title: Text(d.nombre),
          subtitle: Text(
            d.disponible ? 'Disponible' : (d.tipo == 'evidencias' ? 'El fabricante aún no lo carga' : 'Se genera al avanzar la orden'),
            style: t.bodySmall?.copyWith(color: d.disponible ? Colores.exito : Colores.textoSuave),
          ),
          trailing: d.disponible ? const Icon(Icons.open_in_new, size: 18) : const Insignia('Pendiente', tono: Tono.neutro),
          onTap: !d.disponible
              ? null
              : () {
                  if (d.tipo == 'evidencias') {
                    DefaultTabController.of(context).animateTo(1);
                  } else if (d.tipo == 'anticipo' && d.anticipoId != null) {
                    verArchivo(context, ref, '/anticipos/${d.anticipoId}/comprobante', '${d.nombre} ${o.codigo}.pdf');
                  } else {
                    verArchivo(context, ref, '/ordenes/${o.id}/documentos/${d.clave}', '${d.nombre}.pdf');
                  }
                },
        ),
    ]);
  }
}

class _Pagos extends ConsumerWidget {
  const _Pagos({required this.o});
  final Expediente o;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return _Tarjeta(
      titulo: 'Cronograma de pagos',
      accion: o.registrarAnticipo
          ? TextButton(
              onPressed: () => abrirFormulario(
                context,
                FormularioAnticipo(
                  ordenFija: (id: o.id, codigo: o.codigo, producto: o.producto, total: o.totalComprador ?? 0, sugerido: o.anticipoSugerido ?? 0, porcentaje: o.porcentajeAnticipo),
                ),
              ),
              child: const Text('Registrar anticipo'),
            )
          : null,
      hijos: [
        for (final p in o.pagos)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(p.concepto, style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text(['vence ${fecha(p.vence)}', if (p.detalle?.isNotEmpty == true) p.detalle!].join(' · '), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                ]),
              ),
              Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(monto(p.monto), style: const TextStyle(fontWeight: FontWeight.w600)),
                Insignia(p.estado),
              ]),
            ]),
          ),
        const Divider(),
        Text(
          'Total de la orden ${monto(o.totalComprador)} · cubierto por anticipo ${monto(o.cubierto)} · pendiente ${monto(o.pendiente)}. Un anticipo se aplica a una sola orden.',
          style: t.bodySmall?.copyWith(color: Colores.textoSuave),
        ),
        if (o.impuestos case final imp?)
          ExpansionTile(
            tilePadding: EdgeInsets.zero,
            childrenPadding: const EdgeInsets.only(bottom: 8),
            shape: const Border(),
            title: Text('Impuestos estimados: ${monto(imp.total)}', style: t.titleSmall),
            children: [DetalleImpuestos(imp)],
          ),
      ],
    );
  }
}

/// Historial de la orden (V4, D-28): qué pasó, cuándo y qué parte lo hizo.
class _Historial extends StatelessWidget {
  const _Historial({required this.o});
  final Expediente o;

  static const _iconos = {
    'orden': Icons.verified_user_outlined,
    'terminos': Icons.gavel_outlined,
    'hito': Icons.flag_outlined,
    'evidencia': Icons.photo_outlined,
    'caso': Icons.report_gmailerrorred_outlined,
    'cancelada': Icons.block,
    'calificacion': Icons.star_outline,
  };

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (final h in o.historial)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: CircleAvatar(
            radius: 18,
            backgroundColor: h.tipo == 'cancelada' ? Colores.peligroFondo : Colores.superficieAlt,
            child: Icon(_iconos[h.tipo] ?? Icons.flag_outlined, size: 18, color: h.tipo == 'cancelada' ? Colores.peligro : Colores.noche),
          ),
          title: Text(h.texto),
          subtitle: Text('${fechaHora(h.fecha)} · ${h.quien}'),
        ),
      if (o.historial.isEmpty) const Text('Aún no hay eventos.'),
      const SizedBox(height: 8),
      Text('Una orden no se borra: si ya no corresponde, se solicita su cancelación y todo queda en este historial.',
          style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
    ]);
  }
}

class _Terminos extends ConsumerStatefulWidget {
  const _Terminos({required this.o});
  final Expediente o;

  @override
  ConsumerState<_Terminos> createState() => _TerminosState();
}

class _TerminosState extends ConsumerState<_Terminos> {
  bool _acepto = false;

  @override
  Widget build(BuildContext context) {
    final o = widget.o;
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _Tarjeta(titulo: 'Términos TRADE PROTECT de la orden', hijos: [
        for (final (i, texto) in o.terminos.indexed)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: 22, child: Text('${i + 1}.', style: const TextStyle(fontWeight: FontWeight.w600))),
              Expanded(child: Text(texto)),
            ]),
          ),
        if (o.aceptarTerminos) ...[
          const SizedBox(height: 8),
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            value: _acepto,
            title: const Text('Leí y acepto los términos de esta orden.'),
            onChanged: (v) => setState(() => _acepto = v ?? false),
          ),
          FilledButton(
            onPressed: _acepto ? () => ejecutar(context, () => ref.read(operacionProvider).aceptarTerminos(o.id)) : null,
            child: const Text('Aceptar términos'),
          ),
        ],
      ]),
      _Tarjeta(titulo: 'Aceptaciones', nota: 'La producción se inicia cuando ambas partes aceptan.', hijos: [
        for (final p in ['comprador', 'fabricante'])
          _Dato(p == 'comprador' ? 'Comprador' : 'Fabricante', o.aceptaciones[p] == null ? 'Pendiente' : 'Aceptó el ${fechaHora(o.aceptaciones[p])}'),
      ]),
      Text('Los términos se fijan al crear la orden y no cambian después.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
    ]);
  }
}

/// Porcentaje sin decimales de sobra: 6.0 → «6», 6.5 → «6.5».
String _porcentaje(double? v) => v == null ? '—' : (v == v.roundToDouble() ? v.toInt().toString() : v.toString());
