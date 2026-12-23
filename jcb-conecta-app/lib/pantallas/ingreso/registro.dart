import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/tema.dart';
import '../../datos/cuenta.dart';
import '../../datos/fabricante.dart';
import '../../estado/cuenta.dart';
import '../../estado/operacion.dart';
import '../../rutas.dart';
import '../../widgets/comunes.dart';
import '../../widgets/cuenta_bancaria.dart';
import '../../widgets/logo.dart';
import '../ordenes/formularios.dart' show verArchivo;

/// Crear cuenta en 4 pasos (Registro.jsx): tipo de cuenta, datos de la empresa, documentos y confirmación.
/// La solicitud la evalúa JCB; el usuario queda inactivo hasta la aprobación.
class PantallaRegistro extends ConsumerStatefulWidget {
  const PantallaRegistro({super.key, this.codigoReferido});
  final String? codigoReferido;

  @override
  ConsumerState<PantallaRegistro> createState() => _PantallaRegistroState();
}

const _pasos = ['Crear cuenta', 'Datos de la empresa', 'Documentos', 'Confirmar'];
const _camposEmpresa = ['razon_social', 'identificador', 'ciudad', 'rubro', 'punto_produccion', 'contacto', 'contacto_cargo', 'telefono', 'correo'];
const _opcionales = ['contacto_cargo'];

class _PantallaRegistroState extends ConsumerState<PantallaRegistro> {
  int _paso = 0;
  String _tipo = 'comprador';
  final _c = {for (final k in [..._camposEmpresa, ...camposCuenta]) k: TextEditingController()};
  late final _referido = TextEditingController(text: widget.codigoReferido ?? '');
  final Map<String, ArchivoElegido> _documentos = {};
  bool _acepta = false;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;
  String? _listo; // mensaje final de la API

  bool get _fabricante => _tipo == 'fabricante';

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    _referido.dispose();
    super.dispose();
  }

  List<String> get _camposDelTipo => [for (final k in _camposEmpresa) if (_fabricante || (k != 'rubro' && k != 'punto_produccion')) k];

  /// Validación del paso en el teléfono (el servidor vuelve a validar todo al enviar).
  bool _validar(OpcionesRegistro? op) {
    final errores = <String, String>{};
    String? mensaje;
    if (_paso == 1) {
      for (final k in _camposDelTipo) {
        if (_c[k]!.text.trim().isEmpty && !_opcionales.contains(k)) errores[k] = 'Este dato es obligatorio.';
      }
      final correo = _c['correo']!.text.trim();
      if (correo.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(correo)) errores['correo'] = 'Escribe un correo válido.';
      final telefono = _c['telefono']!.text.trim();
      if (telefono.isNotEmpty && !RegExp(r'^\+?[0-9][0-9 ()-]{6,}$').hasMatch(telefono)) {
        errores['telefono'] = 'Escribe el teléfono con el código de país, por ejemplo +51 987 654 321.';
      }
      if (_fabricante) {
        final ruc = _c['identificador']!.text.trim();
        if (ruc.isNotEmpty && !RegExp(r'^(10|15|16|17|20)\d{9}$').hasMatch(ruc)) errores['identificador'] = 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.';
        errores.addAll(erroresCuenta({for (final k in camposCuenta) k: _c[k]!.text.trim()}));
      }
      if (errores.isNotEmpty) mensaje = 'Revisa los datos marcados.';
    } else if (_paso == 2 && op != null) {
      final faltan = op.documentos.where((d) => d.obligatorio && !_documentos.containsKey(d.clave)).map((d) => d.nombre).toList();
      if (faltan.isNotEmpty) mensaje = 'Falta adjuntar: ${faltan.join(', ')}.';
    } else if (_paso == 3 && !_acepta) {
      mensaje = 'Debes aceptar los términos y la política de privacidad.';
    }
    setState(() {
      _errores = errores;
      _mensaje = mensaje;
    });
    return mensaje == null;
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _mensaje = null;
    });
    try {
      final m = await ref.read(cuentaProvider).registrar({
        'tipo': _tipo,
        for (final k in _camposDelTipo)
          if (_c[k]!.text.trim().isNotEmpty || !_opcionales.contains(k)) k: _c[k]!.text.trim(),
        if (_fabricante)
          for (final k in camposCuenta)
            if (_c[k]!.text.trim().isNotEmpty) k: _c[k]!.text.trim(),
        'acepta': '1',
        if (_referido.text.trim().isNotEmpty) 'codigo_referido': _referido.text.trim(),
      }, _documentos);
      if (mounted) setState(() => _listo = m);
    } catch (e) {
      if (!mounted) return;
      final errores = erroresCampos(e);
      // Vuelve al paso del primer dato con error, como la web.
      final primero = errores.keys.firstOrNull ?? '';
      final paso = primero == 'tipo'
          ? 0
          : _camposEmpresa.contains(primero) || camposCuenta.contains(primero)
              ? 1
              : primero.startsWith('documentos')
                  ? 2
                  : 3;
      setState(() {
        _errores = errores;
        _mensaje = mensajeError(e);
        _paso = errores.isEmpty ? 3 : paso;
      });
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final opciones = ref.watch(opcionesRegistroProvider);
    final op = opciones.value?[_tipo];
    final t = Theme.of(context).textTheme;
    if (_listo != null) return _Listo(mensaje: _listo!);
    return PopScope(
      canPop: _paso == 0,
      onPopInvokedWithResult: (salio, _) {
        if (!salio) setState(() => _paso--);
      },
      child: Scaffold(
        appBar: AppBar(title: const Text('Crear cuenta')),
        body: switch (opciones) {
          AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(opcionesRegistroProvider)),
          AsyncData() => ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
              children: [
                Semantics(
                  label: 'Paso ${_paso + 1} de 4',
                  child: Row(children: [
                    for (var i = 0; i < 4; i++)
                      Expanded(
                        child: Container(
                          height: 6,
                          margin: EdgeInsets.only(right: i < 3 ? 4 : 0),
                          decoration: BoxDecoration(color: i <= _paso ? Colores.dorado : Colores.superficieAlt, borderRadius: BorderRadius.circular(3)),
                        ),
                      ),
                  ]),
                ),
                const SizedBox(height: 16),
                Text(_pasos[_paso], style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                ...switch (_paso) {
                  0 => _pasoTipo(t),
                  1 => _pasoEmpresa(op),
                  2 => _pasoDocumentos(op, t),
                  _ => _pasoConfirmar(op, t),
                },
                if (_mensaje != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_mensaje!, style: const TextStyle(color: Colores.peligro))),
                const SizedBox(height: 20),
                Row(children: [
                  if (_paso > 0) Expanded(child: OutlinedButton(onPressed: _enviando ? null : () => setState(() => _paso--), child: const Text('Atrás'))),
                  if (_paso > 0) const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton(
                      onPressed: _enviando
                          ? null
                          : () {
                              if (!_validar(op)) return;
                              _paso < 3 ? setState(() => _paso++) : _enviar();
                            },
                      child: _enviando
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : Text(_paso < 3 ? 'Continuar' : 'Enviar solicitud'),
                    ),
                  ),
                ]),
              ],
            ),
          _ => const Cargando(),
        },
      ),
    );
  }

  List<Widget> _pasoTipo(TextTheme t) => [
        Text('Tu solicitud será evaluada por JCB antes de activarse.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        if (_referido.text.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text('Te registras con el código de recomendación ${_referido.text}.', style: const TextStyle(color: Colores.info)),
          ),
        const SizedBox(height: 16),
        Text('Tipo de cuenta', style: t.titleSmall),
        RadioGroup<String>(
          groupValue: _tipo,
          onChanged: (v) => setState(() {
            _tipo = v ?? 'comprador';
            // Cada tipo pide otros documentos.
            _documentos.clear();
          }),
          child: const Column(children: [
            RadioListTile(value: 'comprador', contentPadding: EdgeInsets.zero, title: Text('Comprador'), subtitle: Text('Empresa de Venezuela que compra a fabricantes de Gamarra.')),
            RadioListTile(value: 'fabricante', contentPadding: EdgeInsets.zero, title: Text('Fabricante'), subtitle: Text('Taller o fábrica de Perú que vende en el catálogo.')),
          ]),
        ),
        const SizedBox(height: 8),
        TextField(controller: _referido, maxLength: 12, decoration: const InputDecoration(labelText: 'Código de recomendación (opcional)', counterText: '')),
      ];

  Widget _campo(String clave, String etiqueta, {int max = 120, String? ayuda, String? ejemplo, TextInputType? teclado}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: _c[clave],
          maxLength: max,
          keyboardType: teclado,
          textCapitalization: teclado == null ? TextCapitalization.sentences : TextCapitalization.none,
          decoration: InputDecoration(labelText: etiqueta, hintText: ejemplo, helperText: ayuda, counterText: '', errorText: _errores[clave], errorMaxLines: 2),
        ),
      );

  List<Widget> _pasoEmpresa(OpcionesRegistro? op) => [
        const SizedBox(height: 8),
        _campo('razon_social', 'Razón social', max: 160),
        _campo('identificador', op?.identificador ?? 'RUC/RIF', max: 30),
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: TextField(enabled: false, controller: TextEditingController(text: op?.pais ?? ''), decoration: const InputDecoration(labelText: 'País')),
        ),
        _campo('ciudad', 'Ciudad', max: 80),
        if (_fabricante) ...[
          _campo('rubro', 'Rubro principal', ejemplo: 'Ej.: polos, jeans, lencería…'),
          _campo('punto_produccion', 'Punto de producción', max: 200, ejemplo: 'Ej.: Jr. Gamarra 1240, La Victoria'),
        ],
        _campo('contacto', 'Persona de contacto'),
        _campo('contacto_cargo', 'Cargo (opcional)', max: 80, ejemplo: 'Ej.: gerente, ventas…'),
        _campo('telefono', 'Teléfono', max: 40, ejemplo: _fabricante ? '+51 987 654 321' : '+58 412 123 4567', teclado: TextInputType.phone),
        _campo('correo', 'Correo', max: 160, ayuda: 'Con este correo ingresarás a la plataforma.', teclado: TextInputType.emailAddress),
        if (_fabricante)
          Card(
            margin: EdgeInsets.zero,
            clipBehavior: Clip.antiAlias,
            child: ExpansionTile(
              shape: const Border(),
              maintainState: true,
              initiallyExpanded: camposCuenta.any((k) => _errores[k] != null || _c[k]!.text.isNotEmpty),
              title: const Text('Cuenta bancaria para tus pagos'),
              subtitle: const Text('Opcional: puedes agregarla después. Solo la ve JCB.'),
              childrenPadding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
              children: [CamposCuenta(controles: _c, errores: _errores, alCambiarMoneda: () => setState(() {}))],
            ),
          ),
      ];

  List<Widget> _pasoDocumentos(OpcionesRegistro? op, TextTheme t) => [
        Text('Adjunta los documentos para la verificación. PDF de hasta 10 MB o imagen (JPG, PNG o WebP) de hasta 5 MB.',
            style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 12),
        for (final d in op?.documentos ?? const <({String clave, String nombre, bool obligatorio, String? modelo})>[])
          Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              title: Text('${d.nombre}${d.obligatorio ? '' : ' (opcional)'}'),
              subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(_documentos[d.clave]?.nombre ?? 'Sin adjuntar', maxLines: 1, overflow: TextOverflow.ellipsis),
                if (d.modelo case final m?)
                  TextButton.icon(
                    style: TextButton.styleFrom(padding: EdgeInsets.zero, visualDensity: VisualDensity.compact),
                    icon: const Icon(Icons.download_outlined, size: 18),
                    label: const Text('Descargar el modelo'),
                    onPressed: () => verArchivo(context, ref, m, '${d.nombre}.pdf'),
                  ),
              ]),
              trailing: _documentos.containsKey(d.clave)
                  ? TextButton(onPressed: () => setState(() => _documentos.remove(d.clave)), child: const Text('Quitar'))
                  : TextButton(
                      onPressed: () async {
                        final a = await ref.read(selectorDocumentoProvider)();
                        if (a != null && mounted) setState(() => _documentos[d.clave] = a);
                      },
                      child: const Text('Adjuntar'),
                    ),
            ),
          ),
        for (final e in _errores.entries.where((e) => e.key.startsWith('documentos'))) Text(e.value, style: const TextStyle(color: Colores.peligro)),
      ];

  List<Widget> _pasoConfirmar(OpcionesRegistro? op, TextTheme t) => [
        Card(
          margin: const EdgeInsets.only(top: 8),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_c['razon_social']!.text.trim(), style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              Text('${_fabricante ? 'Fabricante' : 'Comprador'} · ${op?.identificador ?? ''} ${_c['identificador']!.text.trim()} · ${_c['ciudad']!.text.trim()}, ${op?.pais ?? ''}'),
              Text('${_c['contacto']!.text.trim()} · ${_c['telefono']!.text.trim()} · ${_c['correo']!.text.trim()}'),
              Text('${_documentos.length} ${_documentos.length == 1 ? 'documento adjunto' : 'documentos adjuntos'}'),
            ]),
          ),
        ),
        const SizedBox(height: 8),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          value: _acepta,
          onChanged: (v) => setState(() => _acepta = v ?? false),
          title: const Text('Acepto los términos de uso, la política de privacidad y las reglas de la plataforma (chat protegido, anticipos y TRADE PROTECT).'),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(onPressed: () => context.push(Rutas.privacidad), child: const Text('Leer la política de privacidad')),
        ),
      ];
}

class _Listo extends StatelessWidget {
  const _Listo({required this.mensaje});
  final String mensaje;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            // El logo es blanco: va sobre azul noche.
            Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                decoration: BoxDecoration(color: Colores.noche, borderRadius: BorderRadius.circular(12)),
                child: const LogoJcb(alto: 44),
              ),
            ),
            const SizedBox(height: 32),
            const Icon(Icons.check_circle, size: 64, color: Colores.exito),
            const SizedBox(height: 12),
            Text('Solicitud enviada', textAlign: TextAlign.center, style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            // El mensaje de la API (igual al de la web) sin el «Solicitud enviada.» del título.
            Text(mensaje.replaceFirst(RegExp(r'^Solicitud enviada\.\s*'), ''), textAlign: TextAlign.center, style: t.bodyMedium),
            const SizedBox(height: 24),
            FilledButton(onPressed: () => context.go(Rutas.ingresar), child: const Text('Volver a ingresar')),
          ]),
        ),
      ),
    );
  }
}
