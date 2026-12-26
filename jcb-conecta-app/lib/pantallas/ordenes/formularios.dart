import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/fabricante.dart';
import '../../datos/operacion.dart';
import '../../estado/fabricante.dart';
import '../../estado/operacion.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';

/// Formularios compartidos de la operación: registrar anticipo, abrir caso, calificar y elegir evidencias
/// (ModalRegistrarAnticipo, ModalNuevoCaso y el modal de calificación de la web).

const ayudaEvidencia =
    'Fotos (JPG, PNG o WebP) de hasta 5 MB, video (MP4 o WebM) de hasta 100 MB o el informe de control de calidad en PDF de hasta 10 MB.';
const ayudaComprobante = 'PDF de hasta 10 MB o imagen (JPG, PNG o WebP) de hasta 5 MB.';

/// Descarga un archivo de la API y lo abre con el menú del teléfono; avisa si falla.
Future<void> verArchivo(BuildContext context, WidgetRef ref, String ruta, String nombre) async {
  try {
    await ref.read(operacionProvider).abrirArchivo(ruta, nombre);
  } catch (e) {
    if (context.mounted) avisar(context, mensajeError(e, 'No se pudo abrir el archivo.'), error: true);
  }
}

/// Elige una foto, un video o un documento como evidencia. Devuelve null si se cancela.
Future<ArchivoElegido?> elegirEvidencia(BuildContext context, WidgetRef ref, {bool conVideo = true}) async {
  final origen = await showModalBottomSheet<String>(
    context: context,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ListTile(leading: const Icon(Icons.photo_library_outlined), title: const Text('Foto de la galería'), onTap: () => Navigator.of(context).pop('foto')),
        ListTile(leading: const Icon(Icons.photo_camera_outlined), title: const Text('Tomar foto'), onTap: () => Navigator.of(context).pop('camara')),
        if (conVideo) ListTile(leading: const Icon(Icons.video_library_outlined), title: const Text('Video de la galería'), onTap: () => Navigator.of(context).pop('video')),
        ListTile(leading: const Icon(Icons.description_outlined), title: const Text('Documento (PDF o imagen)'), onTap: () => Navigator.of(context).pop('documento')),
      ]),
    ),
  );
  if (origen == null) return null;
  final selector = ref.read(selectorArchivosProvider);
  try {
    return switch (origen) {
      'foto' => (await selector.fotosDeGaleria(1)).firstOrNull,
      'camara' => await selector.fotoDeCamara(),
      'video' => await selector.video(),
      _ => await ref.read(selectorDocumentoProvider)(),
    };
  } catch (_) {
    if (context.mounted) avisar(context, 'No se pudo abrir la galería o los archivos. Revisa los permisos de la app.', error: true);
    return null;
  }
}

/// Fila con el archivo elegido y el botón para quitarlo, o el botón para elegirlo.
class CampoArchivo extends StatelessWidget {
  const CampoArchivo({super.key, required this.etiqueta, required this.archivo, required this.alElegir, required this.alQuitar, this.ayuda, this.error});
  final String etiqueta;
  final ArchivoElegido? archivo;
  final VoidCallback alElegir;
  final VoidCallback alQuitar;
  final String? ayuda;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(etiqueta, style: t.titleSmall),
      const SizedBox(height: 4),
      if (archivo != null)
        Row(children: [
          const Icon(Icons.attach_file, size: 18, color: Colores.textoSuave),
          const SizedBox(width: 6),
          Expanded(child: Text(archivo!.nombre, maxLines: 1, overflow: TextOverflow.ellipsis)),
          TextButton(onPressed: alQuitar, child: const Text('Quitar')),
        ])
      else
        OutlinedButton.icon(icon: const Icon(Icons.upload_file), label: const Text('Elegir archivo'), onPressed: alElegir),
      if (ayuda != null) Text(ayuda!, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
      if (error != null) Text(error!, style: t.bodySmall?.copyWith(color: Colores.peligro)),
    ]);
  }
}

Widget _botonEnviar({required bool enviando, required VoidCallback? alEnviar, required String texto}) => FilledButton(
      onPressed: enviando ? null : alEnviar,
      child: enviando ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : Text(texto),
    );

/// Abre un formulario de pantalla completa y, si se envió, avisa con el mensaje de la API. Devuelve el mensaje.
Future<String?> abrirFormulario(BuildContext context, Widget formulario) async {
  final mensaje = await Navigator.of(context).push<String>(MaterialPageRoute(builder: (_) => formulario));
  if (mensaje != null && context.mounted) avisar(context, mensaje);
  return mensaje;
}

// ---------- Registrar anticipo ----------

/// Registrar anticipo. Desde la orden la orden viene fija ([ordenFija]); desde Mis anticipos se elige entre
/// [ordenes] (opcional: JCB lo vincula al confirmarlo).
class FormularioAnticipo extends ConsumerStatefulWidget {
  const FormularioAnticipo({super.key, this.ordenFija, this.ordenes = const []});
  final OrdenPorPagar? ordenFija;
  final List<OrdenPorPagar> ordenes;

  @override
  ConsumerState<FormularioAnticipo> createState() => _FormularioAnticipoState();
}

class _FormularioAnticipoState extends ConsumerState<FormularioAnticipo> {
  late OrdenPorPagar? _orden = widget.ordenFija;
  late final _monto = TextEditingController(text: widget.ordenFija == null ? '' : widget.ordenFija!.sugerido.toStringAsFixed(2));
  final _referencia = TextEditingController();
  DateTime _fecha = hoyEnLima();
  ArchivoElegido? _comprobante;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  @override
  void dispose() {
    _monto.dispose();
    _referencia.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    if (_comprobante == null) {
      setState(() => _errores = const {'comprobante': 'Adjunta el comprobante del pago.'});
      return;
    }
    final monto = num.tryParse(_monto.text.trim().replaceAll(',', '.'));
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final m = await ref.read(operacionProvider).registrarAnticipo(
            monto: monto ?? 0,
            referencia: _referencia.text.trim(),
            fechaPago: DateFormat('yyyy-MM-dd').format(_fecha),
            ordenId: _orden?.id,
            comprobante: _comprobante,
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
    final o = _orden;
    return Scaffold(
      appBar: AppBar(title: const Text('Registrar anticipo')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Text('Registra la transferencia que ya hiciste. JCB verifica el pago y lo aplica a tu orden.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 16),
          if (widget.ordenFija != null)
            Text.rich(TextSpan(children: [const TextSpan(text: 'Orden '), TextSpan(text: widget.ordenFija!.codigo, style: const TextStyle(fontWeight: FontWeight.w700))]))
          else ...[
            DropdownButtonFormField<int?>(
              initialValue: o?.id,
              isExpanded: true,
              decoration: InputDecoration(labelText: 'Orden', helperText: 'Opcional. JCB vincula el anticipo a la orden al confirmarlo.', errorText: _errores['orden_id']),
              items: [
                const DropdownMenuItem<int?>(value: null, child: Text('Sin orden por ahora')),
                for (final x in widget.ordenes) DropdownMenuItem<int?>(value: x.id, child: Text('${x.codigo} · ${x.producto}', overflow: TextOverflow.ellipsis)),
              ],
              onChanged: (id) => setState(() {
                _orden = widget.ordenes.where((x) => x.id == id).firstOrNull;
                if (_orden != null) _monto.text = _orden!.sugerido.toStringAsFixed(2);
              }),
            ),
          ],
          const SizedBox(height: 12),
          TextField(
            controller: _monto,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
            decoration: InputDecoration(
              labelText: 'Monto (US\$)',
              helperText: o == null ? null : 'Sugerido: ${monto(o.sugerido)} (${o.porcentaje} % según la condición de pago).',
              errorText: _errores['monto'],
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _referencia,
            maxLength: 120,
            decoration: InputDecoration(
              labelText: 'Número de operación',
              helperText: 'El que figura en el comprobante. Se usa una sola vez.',
              errorText: _errores['referencia'],
              errorMaxLines: 3,
            ),
          ),
          const SizedBox(height: 4),
          InkWell(
            onTap: () async {
              final hoy = hoyEnLima();
              final f = await showDatePicker(context: context, initialDate: _fecha, firstDate: DateTime(hoy.year - 1), lastDate: hoy);
              if (f != null) setState(() => _fecha = f);
            },
            child: InputDecorator(
              decoration: InputDecoration(labelText: 'Fecha del pago', suffixIcon: const Icon(Icons.calendar_today_outlined), errorText: _errores['fecha_pago']),
              child: Text(DateFormat.yMMMd('es').format(_fecha)),
            ),
          ),
          const SizedBox(height: 16),
          CampoArchivo(
            etiqueta: 'Comprobante',
            archivo: _comprobante,
            ayuda: ayudaComprobante,
            error: _errores['comprobante'],
            alQuitar: () => setState(() => _comprobante = null),
            alElegir: () async {
              final a = await ref.read(selectorDocumentoProvider)();
              if (a != null && mounted) setState(() => _comprobante = a);
            },
          ),
          if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 20),
          _botonEnviar(enviando: _enviando, alEnviar: _enviar, texto: 'Registrar'),
        ],
      ),
    );
  }
}

// ---------- Nuevo caso ----------

const _ayudaTipo = {
  'Reclamo': 'Diferencias de calidad o cantidad, demoras u otro problema con la orden.',
  'Devolución': 'Devolver mercadería ya despachada o entregada.',
  'Cancelación': 'Cancelar la orden antes del despacho. Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo pagado al taller.',
};

/// Nuevo caso: reclamo, devolución o cancelación. Con [ordenFija] (desde la orden) no se elige la orden.
/// Sobre qué puede ser un caso (Caso::ASUNTOS en la API, D-27).
const asuntosCaso = ['Calidad de la mercadería', 'Cantidad incompleta', 'Producto dañado', 'Producto distinto al pedido', 'Demora', 'Pagos', 'Otro'];

class FormularioCaso extends ConsumerStatefulWidget {
  const FormularioCaso({super.key, this.ordenFija});
  final ({int id, String codigo, Map<String, String?> tipos})? ordenFija;

  @override
  ConsumerState<FormularioCaso> createState() => _FormularioCasoState();
}

class _FormularioCasoState extends ConsumerState<FormularioCaso> {
  int? _ordenId;
  String? _tipo;
  String? _asunto;
  String _prioridad = 'Media';
  final _cantidad = TextEditingController();
  bool get _conAsunto => _tipo != null && _tipo != 'Cancelación';
  final _motivo = TextEditingController();
  ArchivoElegido? _evidencia;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _ordenId = widget.ordenFija?.id;
    _motivo.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _motivo.dispose();
    _cantidad.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      final m = await ref.read(operacionProvider).abrirCaso(_ordenId!, tipo: _tipo!, motivo: _motivo.text.trim(), evidencia: _evidencia,
          prioridad: _prioridad, asunto: _conAsunto ? _asunto : null, cantidadAfectada: _conAsunto ? int.tryParse(_cantidad.text.trim()) : null);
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
    final opciones = widget.ordenFija == null ? ref.watch(opcionesCasoProvider) : null;
    final tipos = widget.ordenFija?.tipos ?? opciones?.value?.where((o) => o.id == _ordenId).firstOrNull?.tipos ?? const <String, String?>{};
    final listo = _ordenId != null && _tipo != null && (!_conAsunto || _asunto != null) && _motivo.text.trim().length >= 10;
    return Scaffold(
      appBar: AppBar(title: const Text('Nuevo caso')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          if (widget.ordenFija != null)
            Text.rich(TextSpan(children: [const TextSpan(text: 'Orden '), TextSpan(text: widget.ordenFija!.codigo, style: const TextStyle(fontWeight: FontWeight.w700))]))
          else
            switch (opciones!) {
              AsyncData(:final value) when value.isEmpty => const Text('No tienes órdenes en las que se pueda abrir un caso.'),
              AsyncData(:final value) => DropdownButtonFormField<int>(
                  initialValue: _ordenId,
                  isExpanded: true,
                  hint: const Text('Elige la orden'),
                  decoration: const InputDecoration(labelText: 'Orden'),
                  items: [for (final o in value) DropdownMenuItem(value: o.id, child: Text('${o.codigo} · ${o.producto}', overflow: TextOverflow.ellipsis))],
                  onChanged: (v) => setState(() {
                    _ordenId = v;
                    _tipo = null;
                  }),
                ),
              AsyncError(:final error) => Text(mensajeError(error), style: const TextStyle(color: Colores.peligro)),
              _ => const Text('Cargando tus órdenes…'),
            },
          const SizedBox(height: 16),
          Text('Tipo de caso', style: t.titleSmall),
          if (_ordenId == null) Text('Elige primero la orden.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          RadioGroup<String>(
            groupValue: _tipo,
            onChanged: (v) => setState(() => _tipo = v),
            child: Column(children: [
              for (final e in tipos.entries)
                RadioListTile<String>(
                  value: e.key,
                  enabled: e.value == null,
                  contentPadding: EdgeInsets.zero,
                  title: Text(e.key),
                  subtitle: Text(e.value ?? _ayudaTipo[e.key] ?? '', style: TextStyle(color: e.value == null ? null : Colores.textoSuave)),
                ),
            ]),
          ),
          if (_errores['tipo'] != null) Text(_errores['tipo']!, style: const TextStyle(color: Colores.peligro)),
          const SizedBox(height: 8),
          if (_conAsunto) ...[
            DropdownButtonFormField<String>(
              initialValue: _asunto,
              isExpanded: true,
              decoration: InputDecoration(labelText: '¿Sobre qué es?', errorText: _errores['asunto']),
              items: [for (final a in asuntosCaso) DropdownMenuItem(value: a, child: Text(a))],
              onChanged: (v) => setState(() => _asunto = v),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _cantidad,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: 'Unidades afectadas (opcional)', errorText: _errores['cantidad_afectada']),
            ),
            const SizedBox(height: 12),
          ],
          DropdownButtonFormField<String>(
            initialValue: _prioridad,
            decoration: const InputDecoration(labelText: 'Prioridad'),
            items: [for (final p in ['Baja', 'Media', 'Alta']) DropdownMenuItem(value: p, child: Text(p))],
            onChanged: (v) => setState(() => _prioridad = v ?? 'Media'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _motivo,
            minLines: 3,
            maxLines: 6,
            maxLength: 2000,
            textCapitalization: TextCapitalization.sentences,
            decoration: InputDecoration(
              labelText: 'Motivo',
              alignLabelWithHint: true,
              helperText: 'Describe qué pasó (al menos 10 caracteres). No incluyas datos de contacto: la conversación sigue dentro del caso.',
              helperMaxLines: 3,
              errorText: _errores['motivo'],
            ),
          ),
          const SizedBox(height: 8),
          CampoArchivo(
            etiqueta: 'Evidencia (opcional)',
            archivo: _evidencia,
            ayuda: ayudaEvidencia,
            error: _errores['evidencia'],
            alQuitar: () => setState(() => _evidencia = null),
            alElegir: () async {
              final a = await elegirEvidencia(context, ref);
              if (a != null && mounted) setState(() => _evidencia = a);
            },
          ),
          if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 20),
          _botonEnviar(enviando: _enviando, alEnviar: listo ? _enviar : null, texto: 'Registrar'),
        ],
      ),
    );
  }
}

// ---------- Calificar ----------

/// Calificar al fabricante de una orden entregada. Devuelve el mensaje de la API.
Future<void> calificarFabricante(BuildContext context, WidgetRef ref, Expediente o) async {
  final r = await showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (hoja) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(hoja).bottom),
      child: _HojaCalificar(o: o),
    ),
  );
  if (r != null && context.mounted) avisar(context, r);
}

class _HojaCalificar extends ConsumerStatefulWidget {
  const _HojaCalificar({required this.o});
  final Expediente o;

  @override
  ConsumerState<_HojaCalificar> createState() => _HojaCalificarState();
}

class _HojaCalificarState extends ConsumerState<_HojaCalificar> {
  int _estrellas = 0;
  final _comentario = TextEditingController();
  String? _error;
  bool _enviando = false;

  @override
  void dispose() {
    _comentario.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _error = null;
    });
    try {
      final c = _comentario.text.trim();
      final m = await ref.read(operacionProvider).calificar(widget.o.id, _estrellas, c.isEmpty ? null : c);
      if (mounted) Navigator.of(context).pop(m);
    } catch (e) {
      if (mounted) setState(() => _error = mensajeError(e));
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
          Text('Calificar al fabricante', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Text.rich(TextSpan(children: [
            const TextSpan(text: '¿Cómo fue tu experiencia con '),
            TextSpan(text: widget.o.fabricante, style: const TextStyle(fontWeight: FontWeight.w700)),
            const TextSpan(text: ' en esta orden?'),
          ])),
          const SizedBox(height: 8),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (var i = 1; i <= 5; i++)
              IconButton(
                tooltip: '$i ${i == 1 ? 'estrella' : 'estrellas'}',
                iconSize: 36,
                icon: Icon(i <= _estrellas ? Icons.star : Icons.star_border, color: Colores.dorado),
                onPressed: () => setState(() => _estrellas = i),
              ),
          ]),
          TextField(
            controller: _comentario,
            minLines: 2,
            maxLines: 5,
            maxLength: 1000,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(
              labelText: 'Comentario (opcional)',
              helperText: 'Se publica en el perfil del fabricante sin tu razón social. No incluyas datos de contacto.',
              helperMaxLines: 3,
            ),
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colores.peligro))),
          const SizedBox(height: 12),
          _botonEnviar(enviando: _enviando, alEnviar: _estrellas == 0 ? null : _enviar, texto: 'Enviar calificación'),
        ]),
      ),
    );
  }
}

/// Insignia del riesgo de una orden (en plazo, en riesgo, atrasada, reclamo…).
class InsigniaRiesgo extends StatelessWidget {
  const InsigniaRiesgo(this.riesgo, {super.key});
  final Riesgo riesgo;

  @override
  Widget build(BuildContext context) => Insignia(
        riesgo.etiqueta,
        tono: switch (riesgo.tipo) {
          'atrasada' || 'reclamo' => Tono.peligro,
          'riesgo' || 'anticipo' => Tono.aviso,
          'en_plazo' || 'entregada' => Tono.exito,
          _ => Tono.neutro,
        },
      );
}

/// Etiquetas de los tipos de riesgo para el filtro.
const textosRiesgo = {
  'en_plazo': 'En plazo',
  'riesgo': 'En riesgo',
  'atrasada': 'Atrasada',
  'anticipo': 'Pendiente de anticipo',
  'reclamo': 'Reclamo en curso',
  'entregada': 'Entregada',
  'cancelada': 'Cancelada',
};

/// Mes «2026-12» como «diciembre 2026».
String nombreMes(String mes) {
  final p = mes.split('-');
  if (p.length != 2) return mes;
  return DateFormat.yMMMM('es').format(DateTime(int.parse(p[0]), int.parse(p[1])));
}
