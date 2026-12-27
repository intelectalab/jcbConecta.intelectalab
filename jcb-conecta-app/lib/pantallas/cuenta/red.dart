import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/cuenta.dart';
import '../../estado/auth.dart';
import '../../estado/cuenta.dart';
import '../../estado/operacion.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';
import 'guia_documento.dart';
import 'mi_cuenta.dart';
import 'pagos.dart';

/// Membresía, Recomienda y gana, Mi verificación y Ayuda y soporte (MiMembresia.jsx, RecomiendaGana.jsx,
/// MiVerificacion.jsx y Ayuda.jsx).

Widget _aviso(String texto, {Color color = Colores.info, Color fondo = Colores.infoFondo}) => Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: fondo, borderRadius: BorderRadius.circular(8)),
      child: Text(texto, style: TextStyle(color: color)),
    );

Widget _cuerpo<T>(WidgetRef ref, AsyncValue<T> datos, ProviderOrFamily proveedor, Widget Function(T) contenido) => switch (datos) {
      AsyncData(:final value) => contenido(value),
      AsyncError(:final error) when !datos.hasValue => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(proveedor)),
      _ when datos.hasValue => contenido(datos.requireValue),
      _ => const Cargando(),
    };

// ---------- Mi membresía ----------

class PantallaMembresia extends ConsumerWidget {
  const PantallaMembresia({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    final datos = ref.watch(membresiaProvider);
    return Pantalla(
      titulo: 'Mi membresía',
      clave: 'membresia',
      alActualizar: () => ref.refresh(membresiaProvider.future),
      cuerpo: _cuerpo(ref, datos, membresiaProvider, (m) {
        final pagado = m.pagado;
        return ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 32), children: [
          if (m.premioHasta != null)
            _aviso('Tienes este plan como premio por tus recomendaciones hasta el ${fecha(m.premioHasta)}. Después volverás a tu plan ${m.planBase ?? ''}.',
                color: Colores.exito, fondo: Colores.exitoFondo),
          if (m.planHasta != null)
            _aviso('Tu plan ${pagado?.nombre ?? ''} rige hasta el ${fecha(m.planHasta)}. Si no lo renuevas, vuelves al plan ${m.planInicial ?? 'gratis'} sin perder tus datos.',
                color: Colores.texto, fondo: Colores.superficieAlt),
          if (m.cobroPendiente case final s?)
            _aviso('Registraste el pago ${s.codigo} del plan ${s.plan} el ${fecha(s.fecha)}. JCB lo activará al verificarlo.', color: Colores.aviso, fondo: Colores.avisoFondo),
          for (final p in m.planes) _TarjetaPlan(p: p, m: m, fabricante: fabricante),
          if (m.cobros.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text('Mis pagos de membresía', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            for (final c in m.cobros) FilaCobro(c),
          ],
        ]);
      }),
    );
  }
}

class _TarjetaPlan extends ConsumerWidget {
  const _TarjetaPlan({required this.p, required this.m, required this.fabricante});
  final Plan p;
  final Membresia m;
  final bool fabricante;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final actual = p.id == m.planActualId;
    final gratis = (p.precioSinImpuesto ?? 0) == 0;
    final renovar = p.id == m.planPagadoId;
    final t = Theme.of(context).textTheme;
    final beneficios = fabricante
        ? [
            p.limiteProductos == null ? 'Productos sin límite' : 'Hasta ${p.limiteProductos} productos',
            p.videoMaxSegundos == null || p.videoMaxSegundos == 0 ? 'Sin video' : 'Video de hasta ${duracion(p.videoMaxSegundos)}',
            if (p.nivelRecomendacion != null) 'Recomendación nivel ${p.nivelRecomendacion}/3',
          ]
        : [
            if (p.descripcion?.isNotEmpty == true) p.descripcion!,
            if (p.recomendaciones?.isNotEmpty == true) 'Recomendaciones ${p.recomendaciones!.toLowerCase()}',
            'Chat protegido y TRADE PROTECT',
          ];
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: actual ? const BorderSide(color: Colores.dorado, width: 2) : BorderSide.none),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text(p.nombre, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w700))),
            if (actual) const Insignia('Plan actual', tono: Tono.exito),
          ]),
          const SizedBox(height: 4),
          Text(p.precioSinImpuesto == null || p.precioSinImpuesto == 0 ? 'Gratis' : '${monto(p.precioSinImpuesto)} /mes', style: t.titleSmall),
          const SizedBox(height: 8),
          for (final b in beneficios)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Icon(Icons.check, size: 18, color: Colores.exito),
                const SizedBox(width: 6),
                Expanded(child: Text(b)),
              ]),
            ),
          if (gratis && !actual) ...[
            const SizedBox(height: 8),
            Text('Es el plan al que vuelves cuando vence tu plan pagado.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ] else if (!gratis) ...[
            const SizedBox(height: 10),
            (renovar ? FilledButton.new : OutlinedButton.new)(
              onPressed: m.cobroPendiente != null ? null : () => abrirFormulario(context, FormularioPagoPlan(plan: p, membresia: m)),
              child: Text(renovar ? 'Renovar' : 'Pagar el plan ${p.nombre}'),
            ),
          ],
        ]),
      ),
    );
  }
}

// ---------- Recomienda y gana ----------

class PantallaRecomienda extends ConsumerStatefulWidget {
  const PantallaRecomienda({super.key});

  @override
  ConsumerState<PantallaRecomienda> createState() => _PantallaRecomiendaState();
}

class _PantallaRecomiendaState extends ConsumerState<PantallaRecomienda> {
  final _control = ControlFiltros<Referido>(
    filtros: [
      Filtro(clave: 'estado', etiqueta: 'Avance', todos: 'Todos los avances', valor: (r) => r.estado),
      Filtro(clave: 'tipo', etiqueta: 'Tipo', todos: 'Compradores y fabricantes', valor: (r) => r.tipo),
    ],
    tarjetas: [
      Tarjeta(clave: 'en_proceso', etiqueta: 'En proceso', icono: Icons.hourglass_empty, detalle: 'Aún no suman puntos', prueba: (r) => r.estado != 'Calificado' && r.estado != 'Rechazado'),
      Tarjeta(clave: 'calificados', etiqueta: 'Calificados', icono: Icons.verified_outlined, detalle: 'Ya te dieron puntos', prueba: (r) => r.estado == 'Calificado'),
      Tarjeta(clave: 'rechazados', etiqueta: 'Rechazados', icono: Icons.cancel_outlined, detalle: 'No suman puntos', prueba: (r) => r.estado == 'Rechazado'),
    ],
    texto: (r) => [r.nombre, r.contacto, r.tipo],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(recomiendaProvider);
    return DefaultTabController(
      length: 3,
      child: Pantalla(
        titulo: 'Recomienda y gana',
        clave: 'recomienda',
        abajo: const TabBar(tabs: [Tab(text: 'Mis referidos'), Tab(text: 'Premios'), Tab(text: 'Cómo funciona')]),
        boton: FloatingActionButton.extended(icon: const Icon(Icons.person_add_alt), label: const Text('Recomendar empresa'), onPressed: () => _recomendar(context)),
        cuerpo: _cuerpo(ref, datos, recomiendaProvider, (r) {
          Widget pestana(List<Widget> hijos) => RefreshIndicator(
                color: Colores.dorado,
                onRefresh: () => ref.refresh(recomiendaProvider.future),
                child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 96), children: hijos),
              );
          return TabBarView(children: [
            pestana([_Resumen(r: r), _Referidos(r: r, control: _control)]),
            pestana([_Premios(r: r)]),
            pestana([_ComoFunciona(r: r)]),
          ]);
        }),
      ),
    );
  }

  Future<void> _recomendar(BuildContext context) async {
    final m = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (hoja) => Padding(padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(hoja).bottom), child: const _HojaRecomendar()),
    );
    if (m != null && context.mounted) avisar(context, m);
  }
}

class _Resumen extends StatelessWidget {
  const _Resumen({required this.r});
  final Recomienda r;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final siguientes = [...r.premios.where((p) => p.puntos > r.puntos)]..sort((a, b) => a.puntos.compareTo(b.puntos));
    final proximo = siguientes.firstOrNull;
    final mensaje = 'Te invito a JCB CONECTA, la plataforma que conecta compradores con fabricantes verificados de Gamarra. '
        'Regístrate con mi código ${r.codigo}: ${r.enlace}';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (r.premioHasta != null)
        _aviso('Tienes el plan ${r.plan ?? ''} como premio por tus recomendaciones hasta el ${fecha(r.premioHasta)}. Después volverás a tu plan ${r.planBase ?? ''}.',
            color: Colores.exito, fondo: Colores.exitoFondo),
      Card(
        margin: const EdgeInsets.only(bottom: 12),
        color: Colores.noche,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Tu código de recomendación', style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
            const SizedBox(height: 2),
            SelectableText(r.codigo, style: t.headlineSmall?.copyWith(color: Colores.dorado, fontWeight: FontWeight.w700, letterSpacing: 2)),
            Text(r.enlace, style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
            const SizedBox(height: 10),
            // Botones claros sobre el fondo azul noche.
            Wrap(spacing: 8, runSpacing: 8, children: [
              FilledButton.tonalIcon(
                style: _botonClaro,
                icon: const Icon(Icons.copy, size: 18),
                label: const Text('Copiar enlace'),
                onPressed: () async {
                  try {
                    await Clipboard.setData(ClipboardData(text: r.enlace));
                    if (context.mounted) avisar(context, 'Enlace copiado.');
                  } catch (_) {
                    if (context.mounted) avisar(context, 'No se pudo copiar.', error: true);
                  }
                },
              ),
              FilledButton.tonalIcon(
                style: _botonClaro,
                icon: const Icon(Icons.share, size: 18),
                label: const Text('Compartir'),
                onPressed: () => SharePlus.instance.share(ShareParams(text: mensaje)),
              ),
              FilledButton.tonalIcon(
                style: _botonClaro,
                icon: const Icon(Icons.chat_outlined, size: 18),
                label: const Text('WhatsApp'),
                onPressed: () => launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(mensaje)}'), mode: LaunchMode.externalApplication),
              ),
            ]),
          ]),
        ),
      ),
      Row(children: [
        Expanded(child: _Cifra('Puntos disponibles', '${r.puntos}', 'Para canjear')),
        const SizedBox(width: 8),
        Expanded(child: _Cifra('Tu nivel', r.nivel, r.siguiente == null ? 'Nivel máximo' : 'Siguiente nivel con ${r.siguiente} calificados')),
      ]),
      const SizedBox(height: 8),
      Row(children: [
        Expanded(child: _Cifra('Referidos calificados', '${r.calificados}', '${r.referidos.length} recomendados en total')),
        const SizedBox(width: 8),
        Expanded(
          child: _Cifra('Próximo premio', proximo == null ? 'Todo disponible' : '${proximo.puntos - r.puntos} pts',
              proximo == null ? 'Ya alcanzas todos los premios' : proximo.nombre),
        ),
      ]),
      if (proximo != null) ...[
        const SizedBox(height: 10),
        Text('Progreso hacia «${proximo.nombre}»', style: t.bodySmall),
        const SizedBox(height: 4),
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(value: (r.puntos / proximo.puntos).clamp(0, 1), minHeight: 8, color: Colores.dorado, backgroundColor: Colores.superficieAlt),
        ),
        Text('${r.puntos} / ${proximo.puntos} pts', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
      ],
      const SizedBox(height: 8),
    ]);
  }
}

final _botonClaro = FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Colores.noche);

class _Cifra extends StatelessWidget {
  const _Cifra(this.etiqueta, this.valor, this.detalle);
  final String etiqueta;
  final String valor;
  final String detalle;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: Colores.superficie, border: Border.all(color: Colores.borde), borderRadius: BorderRadius.circular(10)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(etiqueta, style: t.labelSmall?.copyWith(color: Colores.textoSuave)),
        Text(valor, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
        Text(detalle, maxLines: 2, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
      ]),
    );
  }
}

const _pasosReferido = ['Invitado', 'Registrado', 'En evaluación', 'Calificado'];

class _Referidos extends StatelessWidget {
  const _Referidos({required this.r, required this.control});
  final Recomienda r;
  final ControlFiltros<Referido> control;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    if (r.referidos.isEmpty) {
      return const EstadoVacio('Aún no recomiendas a nadie. Pulsa «Recomendar empresa» o comparte tu enlace.');
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      BarraFiltros<Referido>(control: control, datos: r.referidos, placeholder: 'Buscar empresa o contacto'),
      ListenableBuilder(
        listenable: control,
        builder: (context, _) {
          final filas = control.aplicar(r.referidos);
          if (filas.isEmpty) return const EstadoVacio('Ningún referido coincide con los filtros.');
          return Column(children: [
            for (final x in filas)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(x.nombre, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${x.tipo} · ${fecha(x.fecha)}'),
                  const SizedBox(height: 4),
                  if (x.estado == 'Rechazado')
                    const Insignia('Rechazado', tono: Tono.peligro)
                  else
                    Row(children: [
                      for (var i = 0; i < _pasosReferido.length; i++)
                        Expanded(
                          child: Container(
                            height: 6,
                            margin: const EdgeInsets.only(right: 2),
                            decoration: BoxDecoration(
                              color: i <= _pasosReferido.indexOf(x.estado) ? Colores.exito : Colores.superficieAlt,
                              borderRadius: BorderRadius.circular(2),
                            ),
                          ),
                        ),
                      const SizedBox(width: 6),
                      Text(x.estado, style: t.bodySmall),
                    ]),
                ]),
                trailing: Text(x.puntos > 0 ? '+${x.puntos}' : '—', style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
          ]);
        },
      ),
      const SizedBox(height: 8),
      Text('Un referido suma puntos cuando JCB lo califica: queda aprobado y cumple su primera condición de actividad.',
          style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
    ]);
  }
}

class _Premios extends ConsumerWidget {
  const _Premios({required this.r});
  final Recomienda r;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (final p in r.premios)
        TarjetaSeccion(titulo: p.nombre, accion: Insignia('${p.puntos} pts', tono: Tono.info), hijos: [
          Text(p.tipo == 'upgrade'
              ? 'Subes al siguiente plan durante ${p.meses ?? 1} ${p.meses == 1 ? 'mes' : 'meses'} y luego vuelves a tu plan.'
              : 'Beneficio activo durante ${p.dias ?? 0} días.'),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(value: p.puntos == 0 ? 1 : (r.puntos / p.puntos).clamp(0, 1), minHeight: 6, color: Colores.dorado, backgroundColor: Colores.superficieAlt),
          ),
          const SizedBox(height: 8),
          r.puntos >= p.puntos
              ? FilledButton(
                  onPressed: () async {
                    final si = await confirmar(context, titulo: 'Canjear premio', mensaje: 'Se descontarán ${p.puntos} puntos por «${p.nombre}».', accion: 'Canjear');
                    if (si && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).canjear(p.id));
                  },
                  child: const Text('Canjear premio'),
                )
              : OutlinedButton(onPressed: null, child: Text('Te faltan ${p.puntos - r.puntos} pts')),
        ]),
      if (r.canjes.isNotEmpty)
        TarjetaSeccion(titulo: 'Premios canjeados', hijos: [
          for (final c in r.canjes)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(c.premio),
              subtitle: Text('${fecha(c.fecha)}${c.vigenteHasta != null ? ' · hasta ${fecha(c.vigenteHasta)}' : ''}'),
              trailing: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text('−${c.puntos} pts', style: t.bodySmall?.copyWith(fontWeight: FontWeight.w700)),
                Insignia(c.estado),
              ]),
            ),
        ]),
    ]);
  }
}

class _ComoFunciona extends StatelessWidget {
  const _ComoFunciona({required this.r});
  final Recomienda r;

  @override
  Widget build(BuildContext context) {
    final pasos = [
      'Comparte tu código o recomienda directamente a una empresa.',
      'La empresa se registra y JCB la evalúa y aprueba.',
      'Cuando cumple su primera condición queda Calificada y recibes puntos: ${r.puntosComprador} por un comprador y ${r.puntosFabricante} por un fabricante.',
      'Canjea tus puntos por un plan superior temporal u otros beneficios.',
    ];
    final reglas = [
      'Solo cuentan empresas nuevas, con RUC o RIF distinto al tuyo.',
      'Condición del comprador: pago de membresía o primer anticipo confirmado.',
      'Condición del fabricante: aprobado por JCB y con un producto publicado.',
      if (r.vencimientoMeses != null) 'Los puntos vencen a los ${r.vencimientoMeses} meses.',
      'JCB puede rechazar referidos duplicados o artificiales.',
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      TarjetaSeccion(titulo: 'Cómo se gana', hijos: [
        for (final (i, p) in pasos.indexed)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: 22, child: Text('${i + 1}.', style: const TextStyle(fontWeight: FontWeight.w700))),
              Expanded(child: Text(p)),
            ]),
          ),
      ]),
      TarjetaSeccion(titulo: 'Reglas', hijos: [
        for (final p in reglas)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 3),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('•  '), Expanded(child: Text(p))]),
          ),
      ]),
    ]);
  }
}

class _HojaRecomendar extends ConsumerStatefulWidget {
  const _HojaRecomendar();

  @override
  ConsumerState<_HojaRecomendar> createState() => _HojaRecomendarState();
}

class _HojaRecomendarState extends ConsumerState<_HojaRecomendar> {
  final _nombre = TextEditingController();
  final _contacto = TextEditingController();
  String _tipo = 'Comprador';
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  @override
  void dispose() {
    _nombre.dispose();
    _contacto.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final c = _contacto.text.trim();
      final m = await ref.read(cuentaProvider).recomendar(nombre: _nombre.text.trim(), tipo: _tipo, contacto: c.isEmpty ? null : c);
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
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Recomendar una empresa', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          const Text('Ingresa los datos de la empresa que quieres invitar. JCB la contactará y la evaluará.'),
          const SizedBox(height: 12),
          TextField(controller: _nombre, maxLength: 160, decoration: InputDecoration(labelText: 'Nombre de la empresa', counterText: '', errorText: _errores['nombre'])),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _tipo,
            decoration: const InputDecoration(labelText: '¿Qué tipo de cuenta tendrá?'),
            items: const [DropdownMenuItem(value: 'Comprador', child: Text('Comprador')), DropdownMenuItem(value: 'Fabricante', child: Text('Fabricante'))],
            onChanged: (v) => setState(() => _tipo = v ?? 'Comprador'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _contacto,
            maxLength: 160,
            decoration: InputDecoration(labelText: 'Correo o teléfono de contacto', helperText: 'Solo lo ve JCB para invitar a la empresa.', counterText: '', errorText: _errores['contacto']),
          ),
          if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 12),
          FilledButton(onPressed: _enviando ? null : _enviar, child: const Text('Enviar recomendación')),
        ]),
      ),
    );
  }
}

// ---------- Mi verificación (fabricante) ----------

class PantallaVerificacion extends ConsumerStatefulWidget {
  const PantallaVerificacion({super.key});

  @override
  ConsumerState<PantallaVerificacion> createState() => _PantallaVerificacionState();
}

String _estadoDocumento(DocumentoEmpresa d) => d.cargado ? (d.estado ?? 'Pendiente') : 'Sin adjuntar';

class _PantallaVerificacionState extends ConsumerState<PantallaVerificacion> {
  late final _control = ControlFiltros<DocumentoEmpresa>(
    filtros: [Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: _estadoDocumento, opciones: const ['Sin adjuntar', 'Pendiente', 'Verificado'])],
    tarjetas: [
      Tarjeta(clave: 'sin_adjuntar', etiqueta: 'Sin adjuntar', icono: Icons.upload_file, detalle: 'Te falta subirlos', prueba: (d) => !d.cargado),
      Tarjeta(clave: 'por_verificar', etiqueta: 'Por verificar', icono: Icons.hourglass_top, detalle: 'JCB los está revisando', prueba: (d) => d.cargado && d.estado == 'Pendiente'),
      Tarjeta(
        clave: 'verificados',
        etiqueta: 'Verificados',
        icono: Icons.verified_outlined,
        prueba: (d) => d.estado == 'Verificado',
        detalleDe: (_) => 'De ${ref.read(verificacionProvider).value?.documentos.length ?? 0} documentos',
      ),
    ],
    texto: (d) => [d.tipo, d.nombre],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(verificacionProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mi verificación',
      clave: 'verificacion',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(verificacionProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Row(children: [
              Expanded(child: Text('Estado del expediente de tu empresa ante JCB.', style: t.bodySmall?.copyWith(color: Colores.textoSuave))),
              if (datos.value != null) Insignia(datos.value!.estado),
            ]),
          ),
          BarraFiltros<DocumentoEmpresa>(control: _control, datos: datos.value?.documentos, placeholder: 'Buscar documento'),
        ]),
        contenido: (v) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(v.documentos);
              return SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    if (filas.isEmpty) EstadoVacio(_control.activos > 0 ? 'Ningún documento coincide con los filtros.' : 'No hay documentos que presentar.'),
                    for (final d in filas) _FilaDocumento(d: d),
                    Text('PDF de hasta 10 MB o imagen (JPG, PNG o WebP) de hasta 5 MB. Los documentos nuevos quedan pendientes hasta que JCB los verifique.',
                        style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                    const SizedBox(height: 16),
                    TarjetaSeccion(titulo: 'Evaluación de JCB', hijos: [
                      for (final c in v.criterios)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: Row(children: [
                            Expanded(child: Text(c.nombre)),
                            c.puntaje == null ? Text('Sin evaluar', style: t.bodySmall?.copyWith(color: Colores.textoSuave)) : Estrellas(c.puntaje!),
                          ]),
                        ),
                    ]),
                    Text('${v.documentos.where((d) => d.estado == 'Verificado').length}/${v.documentos.length} documentos verificados. '
                        'Mantén tus documentos vigentes para conservar tu estado «Aprobado».', style: t.bodySmall),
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

class _FilaDocumento extends ConsumerWidget {
  const _FilaDocumento({required this.d});
  final DocumentoEmpresa d;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        title: Text(d.tipo),
        subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(d.cargado ? '${d.nombre ?? ''} · ${fecha(d.subidoAt)}' : 'Sin adjuntar', maxLines: 1, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 4),
          Row(children: [
            Insignia(_estadoDocumento(d), tono: d.cargado ? null : Tono.aviso),
            const Spacer(),
            if (d.cargado)
              IconButton(
                tooltip: 'Ver documento',
                icon: const Icon(Icons.visibility_outlined),
                onPressed: () => verArchivo(context, ref, '/archivos/documentos/${d.documentoId}', d.nombre ?? '${d.tipo}.pdf'),
              ),
            TextButton(
              onPressed: () async {
                final a = await ref.read(selectorDocumentoProvider)();
                if (a != null && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).subirDocumento(d.clave, a));
              },
              child: Text(d.cargado ? 'Reemplazar' : 'Adjuntar'),
            ),
          ]),
          GuiaDocumento(guia: d.guia),
        ]),
      ),
    );
  }
}

// ---------- Ayuda y soporte ----------

class PantallaAyudaSoporte extends ConsumerStatefulWidget {
  const PantallaAyudaSoporte({super.key});

  @override
  ConsumerState<PantallaAyudaSoporte> createState() => _PantallaAyudaSoporteState();
}

class _PantallaAyudaSoporteState extends ConsumerState<PantallaAyudaSoporte> {
  String _busquedaFaq = '';
  final _control = ControlFiltros<Ticket>(
    filtros: [Filtro(clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado)],
    tarjetas: [
      Tarjeta(clave: 'abiertos', etiqueta: 'Esperan respuesta', icono: Icons.schedule, detalle: 'Soporte aún no responde', prueba: (x) => x.estado == 'Abierto'),
      Tarjeta(clave: 'respondidos', etiqueta: 'Respondidos', icono: Icons.mark_chat_read_outlined, detalle: 'Soporte te respondió', prueba: (x) => x.estado == 'Respondido'),
      Tarjeta(clave: 'cerrados', etiqueta: 'Cerrados', icono: Icons.task_alt, detalle: 'Ya resueltos', prueba: (x) => x.estado == 'Cerrado'),
    ],
    texto: (x) => [x.codigo, x.asunto, ...x.mensajes.map((m) => m.mensaje)],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(ayudaSoporteProvider);
    final t = Theme.of(context).textTheme;
    return DefaultTabController(
      length: 4,
      child: Pantalla(
        titulo: 'Ayuda y soporte',
        clave: 'ayuda',
        abajo: const TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [Tab(text: 'Asistente'), Tab(text: 'Preguntas frecuentes'), Tab(text: 'Primeros pasos'), Tab(text: 'Mis tickets')]),
        // En la pestaña Asistente el botón taparía el campo de la pregunta: ahí se ofrece «Hablar con un asesor».
        boton: Builder(builder: (context) {
          final pestanas = DefaultTabController.of(context);
          return AnimatedBuilder(
            animation: pestanas,
            builder: (context, _) => pestanas.index == 0
                ? const SizedBox.shrink()
                : FloatingActionButton.extended(icon: const Icon(Icons.support_agent), label: const Text('Nuevo ticket'), onPressed: () => _nuevoTicket(context, datos.value ?? const Ayuda())),
          );
        }),
        cuerpo: _cuerpo(ref, datos, ayudaSoporteProvider, (a) {
          Widget pestana(List<Widget> hijos) => RefreshIndicator(
                color: Colores.dorado,
                onRefresh: () => ref.refresh(ayudaSoporteProvider.future),
                child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 96), children: hijos),
              );
          final q = sinTildes(_busquedaFaq.trim());
          final faq = a.faq.where((f) => q.isEmpty || sinTildes('${f.pregunta} ${f.respuesta}').contains(q)).toList();
          final hechos = a.primerosPasos.where((p) => p.completado).length;
          return TabBarView(children: [
            const _Asistente(),
            pestana([
              TextField(
                onChanged: (v) => setState(() => _busquedaFaq = v),
                decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Buscar en las preguntas'),
              ),
              const SizedBox(height: 8),
              if (faq.isEmpty) const EstadoVacio('Ninguna pregunta coincide con la búsqueda. Si no encuentras tu respuesta, crea un ticket.'),
              for (final f in faq)
                Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ExpansionTile(
                    shape: const Border(),
                    title: Text(f.pregunta, style: const TextStyle(fontWeight: FontWeight.w600)),
                    childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                    expandedAlignment: Alignment.centerLeft,
                    children: [Text(f.respuesta)],
                  ),
                ),
            ]),
            pestana([
              TarjetaSeccion(titulo: 'Primeros pasos', accion: Text('$hechos/${a.primerosPasos.length}', style: t.titleSmall), hijos: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: a.primerosPasos.isEmpty ? 0 : hechos / a.primerosPasos.length,
                    minHeight: 8,
                    color: Colores.exito,
                    backgroundColor: Colores.superficieAlt,
                  ),
                ),
                const SizedBox(height: 8),
                for (final p in a.primerosPasos)
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    value: p.completado,
                    title: Text(p.texto, style: TextStyle(decoration: p.completado ? TextDecoration.lineThrough : null, color: p.completado ? Colores.textoSuave : null)),
                    onChanged: (_) => ref.read(cuentaProvider).alternarPaso(p.paso).catchError((e) {
                      if (context.mounted) avisar(context, mensajeError(e), error: true);
                    }),
                  ),
              ]),
            ]),
            pestana([
              if (a.tickets.isEmpty)
                const EstadoVacio('Sin tickets.')
              else ...[
                BarraFiltros<Ticket>(control: _control, datos: a.tickets, placeholder: 'Buscar ticket o mensaje'),
                ListenableBuilder(
                  listenable: _control,
                  builder: (context, _) {
                    final filas = _control.aplicar(a.tickets);
                    if (filas.isEmpty) return const EstadoVacio('Ningún ticket coincide con los filtros.');
                    return Column(children: [for (final x in filas) _TarjetaTicket(x: x)]);
                  },
                ),
              ],
            ]),
          ]);
        }),
      ),
    );
  }

  Future<void> _nuevoTicket(BuildContext context, Ayuda a) async {
    final asunto = TextEditingController();
    final mensaje = TextEditingController();
    String? area;
    String? prioridad = a.prioridades.contains('Media') ? 'Media' : null;
    int? ordenId;
    final si = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Nuevo ticket'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (a.areas.isNotEmpty) ...[
              DropdownButtonFormField<String>(
                isExpanded: true,
                decoration: const InputDecoration(labelText: '¿A qué área va?'),
                items: [for (final x in a.areas) DropdownMenuItem(value: x, child: Text(x))],
                onChanged: (v) => area = v,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: prioridad,
                decoration: const InputDecoration(labelText: 'Prioridad'),
                items: [for (final x in a.prioridades) DropdownMenuItem(value: x, child: Text(x))],
                onChanged: (v) => prioridad = v,
              ),
              const SizedBox(height: 12),
            ],
            if (a.ordenes.isNotEmpty) ...[
              DropdownButtonFormField<int>(
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Orden relacionada (opcional)'),
                items: [for (final o in a.ordenes) DropdownMenuItem(value: o.id, child: Text(o.codigo))],
                onChanged: (v) => ordenId = v,
              ),
              const SizedBox(height: 12),
            ],
            TextField(controller: asunto, maxLength: 160, decoration: const InputDecoration(labelText: 'Asunto', counterText: '')),
            const SizedBox(height: 12),
            TextField(controller: mensaje, maxLength: 2000, minLines: 4, maxLines: 6, decoration: const InputDecoration(labelText: 'Mensaje', alignLabelWithHint: true)),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.of(d).pop(true), child: const Text('Crear ticket')),
        ],
      ),
    );
    final titulo = asunto.text.trim();
    final m = mensaje.text.trim();
    if (si == true && context.mounted) {
      await ejecutar(context, () => ref.read(cuentaProvider).abrirTicket(titulo, m, area: area, prioridad: prioridad, ordenId: ordenId));
    }
  }
}

class _TarjetaTicket extends ConsumerStatefulWidget {
  const _TarjetaTicket({required this.x});
  final Ticket x;

  @override
  ConsumerState<_TarjetaTicket> createState() => _TarjetaTicketState();
}

class _TarjetaTicketState extends ConsumerState<_TarjetaTicket> {
  final _respuesta = TextEditingController();
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _respuesta.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _respuesta.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final x = widget.x;
    final t = Theme.of(context).textTheme;
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text('${x.codigo} · ${x.asunto}', style: const TextStyle(fontWeight: FontWeight.w700))),
            Insignia(x.estado, tono: switch (x.estado) { 'Abierto' => Tono.aviso, 'Respondido' => Tono.info, _ => Tono.neutro }),
          ]),
          Text([fechaHora(x.fecha), ?x.area, if (x.prioridad != null) 'Prioridad ${x.prioridad!.toLowerCase()}', if (x.orden != null) 'Orden ${x.orden}'].join(' · '),
              style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 8),
          for (final m in x.mensajes)
            Align(
              alignment: m.deJcb ? Alignment.centerLeft : Alignment.centerRight,
              child: Container(
                constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.75),
                margin: const EdgeInsets.symmetric(vertical: 3),
                padding: const EdgeInsets.fromLTRB(10, 6, 10, 6),
                decoration: BoxDecoration(color: m.deJcb ? Colores.superficieAlt : Colores.noche, borderRadius: BorderRadius.circular(10)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text([if (m.autor != null) m.autor!, fechaHora(m.fecha)].join(' · '), style: t.labelSmall?.copyWith(color: m.deJcb ? Colores.textoSuave : Colores.nocheTexto)),
                  Text(m.mensaje, style: TextStyle(color: m.deJcb ? Colores.texto : Colors.white)),
                ]),
              ),
            ),
          if (x.estado != 'Cerrado') ...[
            const SizedBox(height: 6),
            Row(children: [
              Expanded(
                child: TextField(
                  controller: _respuesta,
                  maxLength: 2000,
                  minLines: 1,
                  maxLines: 4,
                  decoration: const InputDecoration(hintText: 'Escribe una respuesta…', counterText: '', isDense: true),
                ),
              ),
              IconButton(
                tooltip: 'Enviar',
                icon: const Icon(Icons.send),
                onPressed: _enviando || _respuesta.text.trim().isEmpty
                    ? null
                    : () async {
                        setState(() => _enviando = true);
                        final texto = _respuesta.text.trim();
                        final ok = await ejecutar(context, () => ref.read(cuentaProvider).responderTicket(x.id, texto));
                        if (!mounted) return;
                        setState(() {
                          _enviando = false;
                          if (ok) _respuesta.clear();
                        });
                      },
              ),
            ]),
          ],
        ]),
      ),
    );
  }
}

// ---------- Asistente de ayuda (F2-6) ----------

/// Mensaje de la conversación con el asistente: del usuario (texto) o del asistente (respuesta).
class _MensajeAsistente {
  _MensajeAsistente.usuario(this.texto) : respuesta = null;
  _MensajeAsistente.asistente(RespuestaAsistente r, this.texto) : respuesta = r;
  final String texto; // la pregunta del usuario (en la respuesta: la pregunta que la originó)
  final RespuestaAsistente? respuesta;
  bool? util;
  bool derivada = false;
}

/// Responde por palabras clave con la base de JCB; si no sirve, «Hablar con un asesor» abre un ticket (D-16, D-17).
class _Asistente extends ConsumerStatefulWidget {
  const _Asistente();

  @override
  ConsumerState<_Asistente> createState() => _AsistenteState();
}

class _AsistenteState extends ConsumerState<_Asistente> {
  final _texto = TextEditingController();
  final _scroll = ScrollController();
  final _mensajes = <_MensajeAsistente>[];
  bool _enviando = false;

  @override
  void dispose() {
    _texto.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _preguntar({String? pregunta, int? temaId, required String visible}) async {
    setState(() {
      _enviando = true;
      _mensajes.add(_MensajeAsistente.usuario(visible));
    });
    try {
      final r = await ref.read(cuentaProvider).preguntarAsistente(pregunta: pregunta, temaId: temaId);
      if (mounted) setState(() => _mensajes.add(_MensajeAsistente.asistente(r, visible)));
    } catch (e) {
      if (mounted) avisar(context, mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      });
    }
  }

  Future<void> _valorar(_MensajeAsistente m, bool util) async {
    try {
      await ref.read(cuentaProvider).valorarAsistente(m.respuesta!.consultaId, util);
      if (mounted) setState(() => m.util = util);
    } catch (e) {
      if (mounted) avisar(context, mensajeError(e), error: true);
    }
  }

  Future<void> _derivar(_MensajeAsistente m) async {
    final detalle = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Hablar con un asesor'),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Abriremos un ticket de soporte con tu pregunta: «${m.texto}». Un asesor de JCB te responderá en «Mis tickets».'),
          const SizedBox(height: 12),
          TextField(controller: detalle, maxLines: 3, maxLength: 2000, decoration: const InputDecoration(labelText: 'Más detalles (opcional)', hintText: 'Algo más que debamos saber', hintMaxLines: 2)),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.of(context).pop(true), child: const Text('Abrir ticket')),
        ],
      ),
    );
    final texto = detalle.text.trim();
    detalle.dispose();
    if (ok != true || !mounted) return;
    final hecho = await ejecutar(context, () => ref.read(cuentaProvider).derivarAsistente(m.respuesta!.consultaId, texto.isEmpty ? null : texto));
    if (hecho && mounted) setState(() => m.derivada = true);
  }

  void _enviar() {
    final t = _texto.text.trim();
    if (t.isEmpty || _enviando) return;
    _texto.clear();
    _preguntar(pregunta: t, visible: t);
  }

  @override
  Widget build(BuildContext context) {
    final temas = ref.watch(temasAsistenteProvider).value ?? const [];
    return Column(children: [
      Expanded(
        child: ListView(controller: _scroll, padding: const EdgeInsets.fromLTRB(16, 12, 16, 12), children: [
          const _Burbuja(asistente: true, child: Text('Hola, soy el asistente de JCB CONECTA. Escribe tu pregunta o elige un tema.')),
          // Temas sugeridos en una fila que se desliza de lado, para no ocupar toda la pantalla.
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(40, 4, 0, 10),
            child: Row(children: [
              for (final t in temas) ...[
                ActionChip(label: Text(t.pregunta), onPressed: _enviando ? null : () => _preguntar(temaId: t.id, visible: t.pregunta)),
                const SizedBox(width: 8),
              ],
            ]),
          ),
          for (final m in _mensajes)
            if (m.respuesta == null)
              _Burbuja(asistente: false, child: Text(m.texto, style: const TextStyle(color: Colors.white)))
            else
              _Burbuja(
                asistente: true,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (m.respuesta!.encontrada && m.respuesta!.pregunta != null)
                    Padding(padding: const EdgeInsets.only(bottom: 4), child: Text(m.respuesta!.pregunta!, style: const TextStyle(fontWeight: FontWeight.w700))),
                  Text(m.respuesta!.respuesta),
                  const SizedBox(height: 6),
                  Wrap(crossAxisAlignment: WrapCrossAlignment.center, spacing: 4, children: [
                    if (m.respuesta!.encontrada && m.util == null) ...[
                      const Text('¿Te sirvió?', style: TextStyle(color: Colores.textoSuave)),
                      TextButton.icon(onPressed: () => _valorar(m, true), icon: const Icon(Icons.thumb_up_alt_outlined, size: 18), label: const Text('Sí')),
                      TextButton.icon(onPressed: () => _valorar(m, false), icon: const Icon(Icons.thumb_down_alt_outlined, size: 18), label: const Text('No')),
                    ],
                    if (m.util == true) const Text('Gracias por tu respuesta.', style: TextStyle(color: Colores.exito)),
                    if ((!m.respuesta!.encontrada || m.util == false) && !m.derivada)
                      OutlinedButton(onPressed: () => _derivar(m), child: const Text('Hablar con un asesor')),
                    if (m.derivada) const Text('Abrimos un ticket: lo ves en «Mis tickets».', style: TextStyle(color: Colores.textoSuave)),
                  ]),
                ]),
              ),
        ]),
      ),
      SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: Row(children: [
            Expanded(
              child: TextField(
                controller: _texto,
                maxLength: 500,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _enviar(),
                decoration: const InputDecoration(hintText: 'Escribe tu pregunta', counterText: ''),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filled(tooltip: 'Preguntar', onPressed: _enviando ? null : _enviar, icon: const Icon(Icons.send)),
          ]),
        ),
      ),
    ]);
  }
}

class _Burbuja extends StatelessWidget {
  const _Burbuja({required this.asistente, required this.child});
  final bool asistente;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final burbuja = Flexible(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: asistente ? Colores.superficie : Colores.noche,
          borderRadius: BorderRadius.circular(18),
        ),
        child: child,
      ),
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(mainAxisAlignment: asistente ? MainAxisAlignment.start : MainAxisAlignment.end, crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (asistente) ...[
          const CircleAvatar(radius: 16, backgroundColor: Colores.superficieAlt, child: Icon(Icons.smart_toy_outlined, size: 18, color: Colores.doradoTexto)),
          const SizedBox(width: 8),
          burbuja,
        ] else ...[
          const SizedBox(width: 40),
          burbuja,
        ],
      ]),
    );
  }
}
