import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/fabricante.dart';
import '../../datos/operacion.dart';
import '../../estado/auth.dart';
import '../../estado/operacion.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';

/// Reclamos, devoluciones y cancelaciones (Casos.jsx y DetalleCaso.jsx) para el comprador y el fabricante.
class PantallaCasos extends ConsumerStatefulWidget {
  const PantallaCasos({super.key});

  @override
  ConsumerState<PantallaCasos> createState() => _PantallaCasosState();
}

class _PantallaCasosState extends ConsumerState<PantallaCasos> {
  ControlFiltros<FilaCaso>? _control;

  ControlFiltros<FilaCaso> _controlPara(bool fabricante) => _control ??= ControlFiltros<FilaCaso>(
        // Al entrar se ven los casos en curso, como en la web.
        tarjetaInicial: 'en_curso',
        filtros: [
          Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: const ['Abierto', 'En análisis', 'Resuelto', 'Rechazado']),
          Filtro(clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los tipos', valor: (c) => c.tipo, opciones: const ['Reclamo', 'Devolución', 'Cancelación']),
          fabricante
              ? Filtro(clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (c) => c.comprador)
              : Filtro(clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (c) => c.fabricante),
        ],
        tarjetas: [
          Tarjeta(clave: 'en_curso', etiqueta: 'En curso', icono: Icons.forum_outlined, detalle: 'Abiertos o en análisis', prueba: (c) => c.enCurso),
          Tarjeta(clave: 'vencidos', etiqueta: 'Plazo vencido', icono: Icons.alarm, detalle: 'En curso y fuera de plazo', prueba: (c) => c.vencido),
          Tarjeta(clave: 'resueltos', etiqueta: 'Resueltos', icono: Icons.task_alt, detalle: 'Con respuesta de JCB', prueba: (c) => c.estado == EstadoCaso.resuelto),
          Tarjeta(clave: 'rechazados', etiqueta: 'Rechazados', icono: Icons.cancel_outlined, detalle: 'Cerrados sin proceder', prueba: (c) => c.estado == EstadoCaso.rechazado),
        ],
        texto: (c) => [c.codigo, c.tipo, c.ordenCodigo, c.comprador, c.fabricante, c.area],
      );

  @override
  void dispose() {
    _control?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    final datos = ref.watch(casosProvider);
    final control = _controlPara(fabricante);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Reclamos y devoluciones',
      clave: 'mis_casos',
      boton: FloatingActionButton.extended(
        icon: const Icon(Icons.add),
        label: const Text('Nuevo caso'),
        onPressed: () => abrirFormulario(context, const FormularioCaso()),
      ),
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(casosProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          BarraFiltros<FilaCaso>(control: control, datos: datos.value?.casos, placeholder: 'Buscar caso, orden o empresa'),
        ]),
        contenido: (d) => [
          ListenableBuilder(
            listenable: control,
            builder: (context, _) {
              final filas = control.aplicar(d.casos);
              if (filas.isEmpty) {
                final soloEnCurso = control.tarjeta == 'en_curso' && control.activos == 1;
                return SliverToBoxAdapter(
                  child: EstadoVacio(soloEnCurso
                      ? 'No hay casos en curso. Toca «En curso» para ver todos los casos.'
                      : (control.activos > 0 ? 'Ningún caso coincide con los filtros.' : 'No hay casos.')),
                );
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 88),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => ElementoLista(child: Builder(builder: (context) {
                    final c = filas[i];
                    return ListTile(
                      contentPadding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                      title: Row(children: [
                        Text('${c.codigo} · ${c.tipo}', style: const TextStyle(fontWeight: FontWeight.w700)),
                        const Spacer(),
                        Insignia(c.estado),
                      ]),
                      subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Orden ${c.ordenCodigo}${c.ordenCancelada ? ' (cancelada)' : ''} · ${fabricante ? c.comprador : c.fabricante}'),
                        if (c.asunto != null) Text('${c.asunto}${c.prioridad == 'Alta' ? ' · prioridad alta' : ''}'),
                        Text('Responder hasta ${fecha(c.plazo)}${c.vencido ? ' · vencido' : ''}',
                            style: t.bodySmall?.copyWith(color: c.vencido ? Colores.peligro : Colores.textoSuave)),
                      ]),
                      onTap: () => context.push(Rutas.caso(c.id)),
                    );
                  })),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class PantallaCaso extends ConsumerWidget {
  const PantallaCaso({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(casoProvider(id));
    return Pantalla(
      titulo: datos.value == null ? 'Caso' : '${datos.value!.fila.codigo} · ${datos.value!.fila.tipo}',
      clave: 'mis_casos',
      cuerpo: switch (datos) {
        AsyncData(:final value) => _DetalleCaso(c: value),
        AsyncError(:final error) when !datos.hasValue => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(casoProvider(id))),
        _ when datos.hasValue => _DetalleCaso(c: datos.requireValue),
        _ => const Cargando(),
      },
    );
  }
}

class _DetalleCaso extends ConsumerWidget {
  const _DetalleCaso({required this.c});
  final DetalleCaso c;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final f = c.fila;
    final parte = ref.watch(sesionProvider).usuario?.esFabricante ?? false ? 'fabricante' : 'comprador';
    const partes = {'comprador': 'Comprador', 'fabricante': 'Fabricante', 'jcb': 'JCB'};
    Widget dato(String etiqueta, String valor, {Color? color}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(width: 130, child: Text(etiqueta, style: t.bodySmall?.copyWith(color: Colores.textoSuave))),
            Expanded(child: Text(valor, style: TextStyle(color: color))),
          ]),
        );
    final reembolso = c.reembolso;
    return RefreshIndicator(
      color: Colores.dorado,
      onRefresh: () => ref.refresh(casoProvider(f.id).future),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Row(children: [Insignia(f.estado), const SizedBox(width: 8), if (f.vencido) const Insignia('Plazo vencido', tono: Tono.peligro)]),
          const SizedBox(height: 8),
          InkWell(
            onTap: () => context.push(Rutas.orden(f.ordenId)),
            child: Text.rich(TextSpan(children: [
              const TextSpan(text: 'Orden '),
              TextSpan(text: f.ordenCodigo, style: const TextStyle(color: Colores.info, fontWeight: FontWeight.w600, decoration: TextDecoration.underline)),
              TextSpan(text: '${f.ordenCancelada ? ' (cancelada)' : ''} · ${f.comprador} → ${f.fabricante}'),
            ])),
          ),
          const SizedBox(height: 8),
          if (f.asunto != null) dato('Sobre', f.asunto!),
          if (f.prioridad != null) dato('Prioridad', f.prioridad!, color: f.prioridad == 'Alta' ? Colores.peligro : null),
          if (c.cantidadAfectada != null) dato('Unidades afectadas', '${c.cantidadAfectada}'),
          dato('Abierto por', partes[c.abiertoPor] ?? c.abiertoPor),
          dato('Fecha', fecha(f.fecha)),
          dato('Responder hasta', '${fecha(f.plazo)}${f.vencido ? ' · vencido' : ''}', color: f.vencido ? Colores.peligro : null),
          dato('Área responsable', f.area ?? 'Sin asignar'),
          const SizedBox(height: 12),
          Card(
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Motivo', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text(c.motivo),
              ]),
            ),
          ),
          if (f.tipo == 'Cancelación') ...[
            const SizedBox(height: 12),
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text('Cancelación de la orden', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 4),
                  Text(c.requiereFabricante
                      ? 'La producción ya se inició: el fabricante debe aceptar. Respuesta: ${switch (c.fabricanteAcepta) { true => 'acepta', false => 'no acepta', null => 'pendiente' }}.'
                      : 'La producción no se inició: la decide JCB.'),
                  if (reembolso != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(reembolso['anticipo'] == null
                          ? 'La orden no tiene un anticipo confirmado: no hay nada que reembolsar.'
                          : 'Anticipo ${reembolso['anticipo']}: ${monto(reembolso['monto_anticipo'] as num?)} · pagado al taller: ${monto(reembolso['pagado_taller'] as num?)}.\n'
                              'Reembolso si se aprueba hoy: ${monto(reembolso['reembolso'] as num?)}.'),
                    ),
                  if (c.montoReembolso != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text('Reembolso aprobado: ${monto(c.montoReembolso)}')),
                  if (c.responderCancelacion) ...[
                    const SizedBox(height: 10),
                    FilledButton(onPressed: () => _responderCancelacion(context, ref, acepta: true), child: const Text('Aceptar la cancelación')),
                    const SizedBox(height: 6),
                    OutlinedButton(onPressed: () => _responderCancelacion(context, ref, acepta: false), child: const Text('No aceptar')),
                  ],
                ]),
              ),
            ),
          ],
          if (c.resolucion != null) ...[
            const SizedBox(height: 12),
            Card(
              margin: EdgeInsets.zero,
              color: f.estado == EstadoCaso.rechazado ? Colores.peligroFondo : Colores.exitoFondo,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(f.estado == EstadoCaso.rechazado ? 'Respuesta de JCB: rechazado' : 'Respuesta de JCB', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 4),
                  Text(c.resolucion!),
                  if (c.resueltoAt != null) Text(fechaHora(c.resueltoAt), style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                ]),
              ),
            ),
          ],
          const SizedBox(height: 16),
          Text('Conversación', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          if (c.mensajes.isEmpty) Text('Aún no hay mensajes.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          for (final m in c.mensajes) _Burbuja(m: m, propia: m.parte == parte, nombreParte: partes[m.parte] ?? m.parte),
          if (c.responder) _Respuesta(casoId: f.id),
        ],
      ),
    );
  }

  Future<void> _responderCancelacion(BuildContext context, WidgetRef ref, {required bool acepta}) async {
    final texto = TextEditingController();
    final enviar = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: Text(acepta ? 'Aceptar la cancelación' : 'No aceptar la cancelación'),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (acepta) const Text('Al aceptar, JCB puede aprobar la cancelación. Se descuenta lo que JCB ya te pagó.'),
          TextField(controller: texto, maxLength: 1000, maxLines: 3, decoration: InputDecoration(labelText: acepta ? 'Comentario para JCB' : 'Motivo')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.of(d).pop(true), child: Text(acepta ? 'Aceptar' : 'No aceptar')),
        ],
      ),
    );
    final comentario = texto.text.trim();
    // El controlador no se libera aquí: el diálogo puede seguir animándose al cerrarse.
    if (enviar != true || !context.mounted) return;
    if (comentario.isEmpty) {
      avisar(context, acepta ? 'Escribe un comentario para JCB.' : 'Escribe el motivo.', error: true);
      return;
    }
    await ejecutar(context, () => ref.read(operacionProvider).responderCancelacion(c.fila.id, acepta: acepta, comentario: comentario));
  }
}

class _Burbuja extends ConsumerWidget {
  const _Burbuja({required this.m, required this.propia, required this.nombreParte});
  final MensajeCaso m;
  final bool propia;
  final String nombreParte;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Align(
      alignment: propia ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
        decoration: BoxDecoration(
          color: propia ? Colores.noche : (m.parte == 'jcb' ? Colores.avisoFondo : Colores.superficieAlt),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text([nombreParte, if (m.autor != null) m.autor!, fechaHora(m.fecha)].join(' · '),
              style: t.labelSmall?.copyWith(color: propia ? Colores.nocheTexto : Colores.textoSuave)),
          const SizedBox(height: 2),
          Text(m.texto, style: TextStyle(color: propia ? Colors.white : Colores.texto)),
          if (m.adjunto case final a?)
            TextButton.icon(
              style: TextButton.styleFrom(foregroundColor: propia ? Colores.dorado : Colores.info, padding: EdgeInsets.zero),
              icon: const Icon(Icons.attach_file, size: 16),
              label: Text(a.nombre, overflow: TextOverflow.ellipsis),
              onPressed: () => verArchivo(context, ref, '/casos/adjuntos/${m.id}', a.nombre),
            ),
        ]),
      ),
    );
  }
}

class _Respuesta extends ConsumerStatefulWidget {
  const _Respuesta({required this.casoId});
  final int casoId;

  @override
  ConsumerState<_Respuesta> createState() => _RespuestaState();
}

class _RespuestaState extends ConsumerState<_Respuesta> {
  final _texto = TextEditingController();
  ArchivoElegido? _adjunto;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _texto.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _texto.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() => _enviando = true);
    final ok = await ejecutar(context, () => ref.read(operacionProvider).responderCaso(widget.casoId, _texto.text.trim(), adjunto: _adjunto));
    if (!mounted) return;
    setState(() {
      _enviando = false;
      if (ok) {
        _texto.clear();
        _adjunto = null;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        TextField(
          controller: _texto,
          minLines: 2,
          maxLines: 5,
          maxLength: 2000,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(labelText: 'Escribe un mensaje', helperText: 'No incluyas datos de contacto directo.', alignLabelWithHint: true),
        ),
        CampoArchivo(
          etiqueta: 'Adjuntar evidencia',
          archivo: _adjunto,
          alQuitar: () => setState(() => _adjunto = null),
          alElegir: () async {
            final a = await elegirEvidencia(context, ref);
            if (a != null && mounted) setState(() => _adjunto = a);
          },
        ),
        const SizedBox(height: 8),
        FilledButton(onPressed: _enviando || _texto.text.trim().isEmpty ? null : _enviar, child: const Text('Enviar')),
      ]),
    );
  }
}
