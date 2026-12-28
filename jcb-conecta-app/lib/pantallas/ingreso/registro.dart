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
import '../cuenta/guia_documento.dart';

/// Crear cuenta en 4 pasos (Registro.jsx, D-32): tipo de cuenta, datos personales, empresa y
/// responsabilidades. El comprador no presenta documentos (D-54). El fabricante agrega su cuenta bancaria y sus
/// documentos (D-55); el enlace de una invitación de JCB se abre en la web.
/// La solicitud la evalúa JCB; el usuario queda inactivo hasta la aprobación.
class PantallaRegistro extends ConsumerStatefulWidget {
  const PantallaRegistro({super.key, this.codigoReferido});
  final String? codigoReferido;

  @override
  ConsumerState<PantallaRegistro> createState() => _PantallaRegistroState();
}

const _pasos = ['Crear cuenta', 'Datos personales', 'Datos de la empresa'];
const _camposBanco = ['banco', 'cuenta_moneda', 'cuenta_numero', 'cuenta_cci', 'cuenta_detracciones'];
const _carta = 'carta_responsabilidad';
const _camposPersona = ['contacto_documento', 'contacto_nombres', 'contacto_apellidos', 'contacto_cargo', 'telefono', 'correo'];
const _camposEmpresa = ['identificador', 'razon_social', 'direccion', 'ciudad', 'rubro'];
const _opcionales = ['rubro', 'cuenta_cci'];
const _aceptaciones = ['acepta_terminos', 'acepta_datos', 'acepta_veracidad'];

class _PantallaRegistroState extends ConsumerState<PantallaRegistro> {
  int _paso = 0;
  bool _fabricante = false;
  bool _sinDetracciones = false;
  final Map<String, ArchivoElegido> _documentos = {};
  String _pais = 'Venezuela';
  String? _tipoDocumento;
  final _c = {for (final k in [..._camposPersona, ..._camposEmpresa, ..._camposBanco]) k: TextEditingController()};
  late final _referido = TextEditingController(text: widget.codigoReferido ?? '');
  final Set<String> _aceptadas = {};
  bool _terminosAbiertos = false;
  Map<String, String> _errores = const {};
  String? _mensaje;
  bool _enviando = false;
  String? _listo; // mensaje final de la API

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    _referido.dispose();
    super.dispose();
  }

  List<String> _tiposDocumento(OpcionesRegistro? op) => op?.documentosPersona[_pais] ?? const [];
  String _tipoElegido(OpcionesRegistro? op) {
    final tipos = _tiposDocumento(op);
    return tipos.contains(_tipoDocumento) ? _tipoDocumento! : tipos.firstOrNull ?? '';
  }

  /// Datos del registro con los nombres de la API .
  Map<String, String> _datos(OpcionesRegistro? op) => {
        'tipo': _fabricante ? 'fabricante' : 'comprador',
        if (_fabricante) 'sin_detracciones': _sinDetracciones ? '1' : '0',
        'contacto_pais': _pais,
        'contacto_tipo_documento': _tipoElegido(op),
        for (final e in _c.entries)
          if (e.value.text.trim().isNotEmpty && (_fabricante || !_camposBanco.contains(e.key)) && !(e.key == 'cuenta_detracciones' && _sinDetracciones)) e.key: e.value.text.trim(),
      };

  /// Validación del paso en el teléfono (el servidor vuelve a validar todo al enviar).
  bool _validar(OpcionesRegistro? op) {
    final errores = <String, String>{};
    String? mensaje;
    if (_paso == 1 || _paso == 2) {
      for (final k in _paso == 1 ? _camposPersona : [..._camposEmpresa, if (_fabricante) ..._camposBanco]) {
        if (_c[k]!.text.trim().isEmpty && !_opcionales.contains(k) && !(k == 'cuenta_detracciones' && _sinDetracciones)) errores[k] = 'Este dato es obligatorio.';
      }
      if (_paso == 1) {
        final correo = _c['correo']!.text.trim();
        if (correo.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(correo)) errores['correo'] = 'Escribe un correo válido.';
        final telefono = _c['telefono']!.text.trim();
        if (telefono.isNotEmpty && !RegExp(r'^\+?[0-9][0-9 ()-]{6,}$').hasMatch(telefono)) {
          errores['telefono'] = 'Escribe el teléfono con el código de país, por ejemplo ${_fabricante ? '+51 987 654 321' : '+58 412 123 4567'}.';
        }
      }
      if (_paso == 2 && _fabricante) {
        final ruc = _c['identificador']!.text.trim();
        if (ruc.isNotEmpty && !RegExp(r'^(10|15|16|17|20)\d{9}$').hasMatch(ruc)) errores['identificador'] = 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.';
        final cci = _c['cuenta_cci']!.text.trim();
        if (cci.isNotEmpty && !RegExp(r'^\d{20}$').hasMatch(cci)) errores['cuenta_cci'] = 'El CCI tiene 20 dígitos.';
      }
      if (errores.isNotEmpty) mensaje = 'Revisa los datos marcados.';
    } else if (_paso == 3) {
      final faltan = [for (final d in op?.documentos ?? const <({String clave, String nombre, bool obligatorio, GuiaDeDocumento guia})>[]) if (d.obligatorio && !_documentos.containsKey(d.clave)) d.nombre];
      if (faltan.isNotEmpty) {
        mensaje = 'Falta adjuntar: ${faltan.join(', ')}.';
      } else if (_aceptadas.length < _aceptaciones.length) {
        mensaje = 'Marca las tres aceptaciones para enviar tu solicitud.';
      }
    }
    setState(() {
      _errores = errores;
      _mensaje = mensaje;
    });
    return mensaje == null;
  }

  /// La API señala qué corregir: se vuelve al paso donde está ese dato, como la web.
  void _mostrarError(Object e) {
    if (!mounted) return;
    final errores = erroresCampos(e);
    final primero = errores.keys.firstOrNull ?? '';
    setState(() {
      _errores = errores;
      _mensaje = mensajeError(e);
      if (_camposPersona.contains(primero) || primero.startsWith('contacto_')) {
        _paso = 1;
      } else if (_camposEmpresa.contains(primero) || _camposBanco.contains(primero)) {
        _paso = 2;
      }
    });
  }

  Future<void> _enviar(OpcionesRegistro? op) async {
    setState(() {
      _enviando = true;
      _mensaje = null;
    });
    try {
      final m = await ref.read(cuentaProvider).registrar({
        ..._datos(op),
        for (final k in _aceptaciones) k: '1',
        if (_referido.text.trim().isNotEmpty) 'codigo_referido': _referido.text.trim(),
      }, _documentos);
      if (mounted) setState(() => _listo = m);
    } catch (e) {
      _mostrarError(e);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  Future<void> _descargarCarta(OpcionesRegistro? op) async {
    try {
      await ref.read(operacionProvider).abrirArchivo('/registro/carta', 'Carta de responsabilidad.pdf', datos: _datos(op));
    } catch (e) {
      _mostrarError(e);
    }
  }

  void _cambiarTipo(bool fabricante) => setState(() {
        _fabricante = fabricante;
        _pais = fabricante ? 'Perú' : 'Venezuela';
        _tipoDocumento = null;
        _documentos.clear();
        _errores = const {};
        _mensaje = null;
      });

  Future<void> _abrirTerminos() async {
    try {
      await ref.read(operacionProvider).abrirArchivo('/registro/terminos', 'Términos y condiciones.pdf');
      if (mounted) setState(() => _terminosAbiertos = true);
    } catch (e) {
      if (mounted) avisar(context, mensajeError(e, 'No se pudo abrir el archivo.'), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final opciones = ref.watch(opcionesRegistroProvider);
    final op = opciones.value?[_fabricante ? 'fabricante' : 'comprador'];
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
              key: ValueKey(_paso), // cada paso empieza arriba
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
                Text(_paso < 3 ? _pasos[_paso] : (_fabricante ? 'Documentos y responsabilidades' : 'Términos y responsabilidades'), style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                ...switch (_paso) {
                  0 => _pasoTipo(op, t),
                  1 => _pasoPersona(op),
                  2 => _pasoEmpresa(op),
                  _ => _pasoTerminos(op, t),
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
                              _paso < 3 ? setState(() => _paso++) : _enviar(op);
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

  List<Widget> _pasoTipo(OpcionesRegistro? op, TextTheme t) => [
        Text('Tu solicitud será evaluada por JCB antes de activarse.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        if (_referido.text.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text('Te registras con el código de recomendación ${_referido.text}.', style: const TextStyle(color: Colores.info)),
          ),
        const SizedBox(height: 16),
        Text('Tipo de cuenta', style: t.titleSmall),
        RadioGroup<bool>(
          groupValue: _fabricante,
          onChanged: (v) => _cambiarTipo(v ?? false),
          child: const Column(children: [
            RadioListTile(value: false, contentPadding: EdgeInsets.zero, title: Text('Comprador'), subtitle: Text('Empresa de Venezuela que compra a fabricantes de Gamarra.')),
            RadioListTile(value: true, contentPadding: EdgeInsets.zero, title: Text('Fabricante'), subtitle: Text('Taller o fábrica de Perú que vende en el catálogo.')),
          ]),
        ),
        const SizedBox(height: 8),
        if (_fabricante)
          Card(
            margin: const EdgeInsets.only(bottom: 14),
            child: ListTile(
              leading: const Icon(Icons.folder_open_outlined),
              title: const Text('Ten a la mano, en foto o PDF:'),
              subtitle: Text('${[for (final d in op?.documentos ?? const <({String clave, String nombre, bool obligatorio, GuiaDeDocumento guia})>[]) '• ${d.nombre}'].join('\n')}\nLa carta la descargas aquí mismo con tus datos ya escritos, solo para firmar.'),
            ),
          ),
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

  Widget _lista(String etiqueta, String valor, List<String> opciones, ValueChanged<String?> alCambiar, {String? error}) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: DropdownButtonFormField<String>(
          key: ValueKey('$etiqueta-$_pais'),
          initialValue: opciones.contains(valor) ? valor : null,
          decoration: InputDecoration(labelText: etiqueta, errorText: error),
          items: [for (final o in opciones) DropdownMenuItem(value: o, child: Text(o))],
          onChanged: alCambiar,
        ),
      );

  List<Widget> _pasoPersona(OpcionesRegistro? op) => [
        const Text('De la persona que representa a la empresa.', style: TextStyle(color: Colores.textoSuave)),
        const SizedBox(height: 14),
        _lista('País', _pais, op?.documentosPersona.keys.toList() ?? const [], (v) => setState(() => _pais = v ?? _pais), error: _errores['contacto_pais']),
        _lista('Tipo de documento', _tipoElegido(op), _tiposDocumento(op), (v) => setState(() => _tipoDocumento = v), error: _errores['contacto_tipo_documento']),
        _campo('contacto_documento', 'Número de documento', max: 30, ayuda: op?.ayudaDocumento[_tipoElegido(op)]),
        _campo('contacto_nombres', 'Nombres', max: 55),
        _campo('contacto_apellidos', 'Apellidos', max: 60),
        _campo('contacto_cargo', 'Cargo', max: 80, ejemplo: 'Ej.: gerente general'),
        _campo('telefono', 'Teléfono', max: 40, ejemplo: _fabricante ? '+51 987 654 321' : '+58 412 123 4567', teclado: TextInputType.phone),
        _campo('correo', 'Correo electrónico', max: 160, ayuda: 'Con este correo ingresarás a la plataforma.', teclado: TextInputType.emailAddress),
      ];

  List<Widget> _pasoEmpresa(OpcionesRegistro? op) => [
        const SizedBox(height: 8),
        _campo('identificador', op?.identificador ?? 'RIF', max: 30),
        _campo('razon_social', 'Razón social', max: 160),
        _campo('direccion', _fabricante ? 'Dirección del local o fábrica' : 'Dirección', max: 200),
        _campo('ciudad', 'Ciudad', max: 80, ayuda: op?.pais),
        _campo('rubro', 'Rubro (opcional)', ejemplo: 'Ej.: polos, jeans, lencería…'),
        if (_fabricante) ...[
          const SizedBox(height: 6),
          const Text('Cuenta bancaria para tus pagos', style: TextStyle(fontWeight: FontWeight.w600)),
          const Text('Debe estar a nombre de la empresa. Solo la ve JCB, para pagarte. Los compradores no la ven.', style: TextStyle(color: Colores.textoSuave)),
          const SizedBox(height: 10),
          CamposCuenta(
            controles: _c,
            errores: _errores,
            alCambiarMoneda: () => setState(() {}),
            sinDetracciones: _sinDetracciones,
            alCambiarSinDetracciones: (v) => setState(() => _sinDetracciones = v),
          ),
        ],
      ];

  List<Widget> _pasoTerminos(OpcionesRegistro? op, TextTheme t) => [
        Text(_fabricante ? 'Adjunta los documentos completos y legibles. PDF de hasta 10 MB o imagen (JPG, PNG o WebP) de hasta 5 MB.' : 'Lee y acepta las condiciones para enviar tu solicitud.',
            style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 12),
        for (final d in op?.documentos ?? const <({String clave, String nombre, bool obligatorio, GuiaDeDocumento guia})>[])
          Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              title: Text('${d.nombre}${d.obligatorio ? '' : ' (opcional)'}'),
              subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(_documentos[d.clave]?.nombre ?? 'Sin adjuntar', maxLines: 1, overflow: TextOverflow.ellipsis),
                if (_errores['documentos.${d.clave}'] case final e?) Text(e, style: const TextStyle(color: Colores.peligro)),
                if (d.clave == _carta)
                  TextButton.icon(
                    style: TextButton.styleFrom(padding: EdgeInsets.zero, visualDensity: VisualDensity.compact),
                    icon: const Icon(Icons.download_outlined, size: 18),
                    label: const Text('Descargar con mis datos'),
                    onPressed: () => _descargarCarta(op),
                  ),
                // La carta se descarga con los datos ya escritos: no hace falta el formato en blanco.
                GuiaDocumento(guia: d.guia, conFormato: d.clave != _carta),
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
        OutlinedButton.icon(icon: const Icon(Icons.description_outlined), label: const Text('Abrir los términos y condiciones'), onPressed: _abrirTerminos),
        _aceptacion('acepta_terminos', 'Leí y acepto los términos y condiciones.', ayuda: _terminosAbiertos ? null : 'Abre el documento para poder aceptarlo.', activa: _terminosAbiertos),
        _aceptacion('acepta_datos', 'Autorizo el uso de mis datos personales según la política de privacidad.'),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(onPressed: () => context.push(Rutas.privacidad), child: const Text('Leer la política de privacidad')),
        ),
        _aceptacion('acepta_veracidad', 'Declaro que represento a ${_c['razon_social']!.text.trim()} y que los datos${_fabricante ? ' y documentos' : ''} son verdaderos.'),
      ];

  Widget _aceptacion(String clave, String texto, {String? ayuda, bool activa = true}) => CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        controlAffinity: ListTileControlAffinity.leading,
        value: _aceptadas.contains(clave),
        onChanged: !activa ? null : (v) => setState(() => v == true ? _aceptadas.add(clave) : _aceptadas.remove(clave)),
        title: Text(texto),
        subtitle: ayuda == null ? null : Text(ayuda),
      );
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
