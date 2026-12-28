import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/portapapeles.dart';
import '../../core/tema.dart';
import '../../datos/cuenta.dart';
import '../../datos/fabricante.dart';
import '../../estado/auth.dart';
import '../../estado/cuenta.dart';
import '../../estado/datos.dart';
import '../../estado/fabricante.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/cuenta_bancaria.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';

/// Mi cuenta y seguridad (MiCuenta.jsx): perfil, notificaciones, seguridad, direcciones de entrega (comprador)
/// y plan. La política de privacidad se ve en todas las pestañas.
class PantallaMiCuenta extends ConsumerWidget {
  const PantallaMiCuenta({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final comprador = ref.watch(sesionProvider).usuario?.esComprador ?? false;
    final pestanas = ['Perfil', 'Notificaciones', 'Seguridad', if (comprador) 'Direcciones', 'Plan'];
    Widget pestana(List<Widget> hijos, Future<void> Function() actualizar) => RefreshIndicator(
          color: Colores.dorado,
          onRefresh: actualizar,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 32), children: [...hijos, const _Privacidad()]),
        );
    return DefaultTabController(
      length: pestanas.length,
      child: Pantalla(
        titulo: 'Mi cuenta y seguridad',
        clave: 'cuenta',
        abajo: TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [for (final p in pestanas) Tab(text: p)]),
        cuerpo: TabBarView(children: [
          pestana(const [_DatosEmpresa(), _DatosUsuario()], () async {
            ref.invalidate(miEmpresaProvider);
            await ref.read(miEmpresaProvider.future);
          }),
          pestana(const [_Notificaciones()], () => ref.refresh(preferenciasProvider.future)),
          pestana(const [_CambiarPassword(), _DosPasos(), _Sesiones(), _EliminarCuenta()], () {
            ref.invalidate(eliminacionProvider);
            return ref.refresh(sesionesProvider.future);
          }),
          if (comprador) pestana(const [_Direcciones()], () => ref.refresh(direccionesProvider.future)),
          pestana(const [_PlanActual()], () => ref.refresh(miEmpresaProvider.future)),
        ]),
      ),
    );
  }
}

/// Tarjeta con título, acción opcional y contenido.
class TarjetaSeccion extends StatelessWidget {
  const TarjetaSeccion({super.key, required this.titulo, required this.hijos, this.accion, this.nota});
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
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [Expanded(child: Text(titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))), ?accion]),
          if (nota != null) Text(nota!, style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          const SizedBox(height: 8),
          ...hijos,
        ]),
      ),
    );
  }
}

Widget _boton({required bool enviando, required VoidCallback? alTocar, required String texto, bool peligro = false}) => FilledButton(
      style: peligro ? FilledButton.styleFrom(backgroundColor: Colores.peligro) : null,
      onPressed: enviando ? null : alTocar,
      child: enviando ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : Text(texto),
    );

// ---------- Perfil ----------

class _DatosEmpresa extends ConsumerStatefulWidget {
  const _DatosEmpresa();

  @override
  ConsumerState<_DatosEmpresa> createState() => _DatosEmpresaState();
}

class _DatosEmpresaState extends ConsumerState<_DatosEmpresa> {
  final _c = {for (final k in ['contacto', 'contacto_cargo', 'telefono', 'correo', 'ciudad', 'punto_produccion', ...camposCuenta]) k: TextEditingController()};
  MiEmpresa? _cargada;
  Map<String, String> _errores = const {};
  bool _enviando = false;

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _llenar(MiEmpresa e) {
    if (identical(_cargada, e)) return;
    _cargada = e;
    _c['contacto']!.text = e.contacto ?? '';
    _c['contacto_cargo']!.text = e.contactoCargo ?? '';
    for (final k in camposCuenta) {
      _c[k]!.text = e.cuenta[k] ?? '';
    }
    _c['telefono']!.text = e.telefono ?? '';
    _c['correo']!.text = e.correo ?? '';
    _c['ciudad']!.text = e.ciudad ?? '';
    _c['punto_produccion']!.text = e.puntoProduccion ?? '';
  }

  Future<void> _guardar(bool fabricante) async {
    final faltan = fabricante ? erroresCuenta({for (final k in camposCuenta) k: _c[k]!.text.trim()}) : const <String, String>{};
    if (faltan.isNotEmpty) {
      setState(() => _errores = faltan);
      return;
    }
    String? clave;
    if (fabricante && camposCuenta.any((k) => _c[k]!.text.trim() != (_cargada?.cuenta[k] ?? ''))) {
      clave = await _pedirClave(context, titulo: 'Cambiar la cuenta bancaria', accion: 'Guardar', mensaje: 'La pedimos porque ahí recibes tus pagos.');
      if (clave == null || !mounted) return;
    }
    setState(() {
      _enviando = true;
      _errores = const {};
    });
    try {
      final m = await ref.read(cuentaProvider).guardarEmpresa({
        'password_actual': ?clave,
        for (final k in ['contacto', 'contacto_cargo', 'telefono', 'correo', 'ciudad']) k: _c[k]!.text.trim(),
        if (fabricante) 'punto_produccion': _c['punto_produccion']!.text.trim(),
        if (fabricante)
          for (final k in camposCuenta) k: _c[k]!.text.trim().isEmpty ? null : _c[k]!.text.trim(),
      });
      if (mounted) avisar(context, m);
    } catch (e) {
      if (!mounted) return;
      setState(() => _errores = erroresCampos(e));
      avisar(context, mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  Widget _campo(String clave, String etiqueta, {int max = 120, TextInputType? teclado}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: _c[clave],
          maxLength: max,
          keyboardType: teclado,
          decoration: InputDecoration(labelText: etiqueta, counterText: '', errorText: _errores[clave]),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(miEmpresaProvider);
    final documentos = ref.watch(documentosEmpresaProvider).value ?? const <DocumentoEmpresa>[];
    final t = Theme.of(context).textTheme;
    return switch (datos) {
      AsyncData(:final value) => Builder(builder: (context) {
          _llenar(value);
          final fabricante = value.tipo == 'fabricante';
          final cargados = documentos.where((d) => d.cargado).toList();
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            TarjetaSeccion(titulo: 'Datos de la empresa', accion: Insignia(value.estado), hijos: [
              TextField(enabled: false, controller: TextEditingController(text: value.razonSocial), decoration: const InputDecoration(labelText: 'Razón social')),
              const SizedBox(height: 10),
              TextField(
                enabled: false,
                controller: TextEditingController(text: value.identificador ?? ''),
                decoration: InputDecoration(labelText: value.etiquetaIdentificador, helperText: 'Para cambiar razón social o identificador, comunícate con JCB.', helperMaxLines: 2),
              ),
              const SizedBox(height: 10),
              _campo('contacto', 'Persona de contacto'),
              _campo('contacto_cargo', 'Cargo', max: 80),
              _campo('telefono', 'Teléfono', max: 40, teclado: TextInputType.phone),
              _campo('correo', 'Correo', max: 160, teclado: TextInputType.emailAddress),
              _campo('ciudad', 'Ciudad', max: 80),
              if (fabricante) ...[
                _campo('punto_produccion', 'Punto de producción', max: 200),
                const SizedBox(height: 6),
                Text('Cuenta bancaria para tus pagos', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                Text('Solo la ve JCB. Si la cambias, JCB la confirmará contigo antes del próximo pago.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                const SizedBox(height: 10),
                CamposCuenta(controles: _c, errores: _errores, alCambiarMoneda: () => setState(() {})),
              ],
              _boton(enviando: _enviando, alTocar: () => _guardar(fabricante), texto: 'Guardar cambios'),
            ]),
            if (fabricante) TarjetaSeccion(titulo: 'Documentos verificados', hijos: [
              if (cargados.isEmpty) Text('Aún no hay documentos.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
              for (final d in cargados)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(d.tipo),
                  subtitle: Text('${d.nombre ?? ''} · ${fecha(d.subidoAt)}', maxLines: 1, overflow: TextOverflow.ellipsis),
                  trailing: Insignia(d.estado ?? ''),
                  onTap: () => verArchivo(context, ref, '/archivos/documentos/${d.documentoId}', d.nombre ?? '${d.tipo}.pdf'),
                ),
            ]),
          ]);
        }),
      AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(miEmpresaProvider)),
      _ => const Padding(padding: EdgeInsets.all(24), child: Cargando()),
    };
  }
}

class _DatosUsuario extends ConsumerStatefulWidget {
  const _DatosUsuario();

  @override
  ConsumerState<_DatosUsuario> createState() => _DatosUsuarioState();
}

class _DatosUsuarioState extends ConsumerState<_DatosUsuario> {
  late final _nombre = TextEditingController(text: ref.read(sesionProvider).usuario?.nombre ?? '')..addListener(() => setState(() {}));
  String? _error;
  bool _enviando = false;

  @override
  void dispose() {
    _nombre.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final u = ref.watch(sesionProvider).usuario;
    final cambio = _nombre.text.trim().isNotEmpty && _nombre.text.trim() != u?.nombre;
    return TarjetaSeccion(titulo: 'Datos del usuario', hijos: [
      TextField(controller: _nombre, maxLength: 160, textCapitalization: TextCapitalization.words, decoration: InputDecoration(labelText: 'Nombre', counterText: '', errorText: _error)),
      const SizedBox(height: 10),
      TextField(
        enabled: false,
        controller: TextEditingController(text: u?.correo ?? ''),
        decoration: const InputDecoration(labelText: 'Correo', helperText: 'Para cambiar el correo, comunícate con JCB.'),
      ),
      const SizedBox(height: 10),
      TextField(enabled: false, controller: TextEditingController(text: u?.rolNombre ?? ''), decoration: const InputDecoration(labelText: 'Rol')),
      const SizedBox(height: 12),
      _boton(
        enviando: _enviando,
        texto: 'Guardar cambios',
        alTocar: !cambio
            ? null
            : () async {
                setState(() {
                  _enviando = true;
                  _error = null;
                });
                try {
                  final m = await ref.read(cuentaProvider).guardarNombre(_nombre.text.trim());
                  if (mounted) avisar(this.context, m);
                } catch (e) {
                  if (mounted) setState(() => _error = mensajeError(e));
                } finally {
                  if (mounted) setState(() => _enviando = false);
                }
              },
      ),
    ]);
  }
}

// ---------- Notificaciones ----------

class _Notificaciones extends ConsumerStatefulWidget {
  const _Notificaciones();

  @override
  ConsumerState<_Notificaciones> createState() => _NotificacionesState();
}

class _NotificacionesState extends ConsumerState<_Notificaciones> {
  List<PreferenciaAviso>? _local;

  /// Cambio optimista: se ve de inmediato y vuelve atrás si la API falla.
  Future<void> _cambiar(List<PreferenciaAviso> lista, int i, {bool? app, bool? correo, bool? whatsapp}) async {
    final anterior = lista;
    final nueva = [...lista]..[i] = lista[i].copiar(app: app, correo: correo, whatsapp: whatsapp);
    setState(() => _local = nueva);
    try {
      await ref.read(cuentaProvider).guardarPreferencias(nueva);
    } catch (e) {
      if (!mounted) return;
      setState(() => _local = anterior);
      avisar(context, mensajeError(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(preferenciasProvider);
    final wa = ref.watch(whatsappCuentaProvider).value;
    final conWhatsapp = wa?.activo ?? false;
    final aceptado = wa?.aceptado ?? false;
    final ancho = conWhatsapp ? 56.0 : 64.0;
    final t = Theme.of(context).textTheme;
    return switch (datos) {
      AsyncData(:final value) => Builder(builder: (context) {
          final lista = _local ?? value;
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (conWhatsapp) _WhatsappCuenta(wa: wa!),
            TarjetaSeccion(titulo: 'Preferencias de notificación', nota: 'Elige por dónde quieres recibir cada aviso.', hijos: [
              Row(children: [
                const Expanded(child: SizedBox()),
                SizedBox(width: ancho, child: FittedBox(fit: BoxFit.scaleDown, child: Text('En la app', maxLines: 1, style: t.labelSmall))),
                SizedBox(width: ancho, child: FittedBox(fit: BoxFit.scaleDown, child: Text('Correo', maxLines: 1, style: t.labelSmall))),
                if (conWhatsapp) SizedBox(width: ancho, child: FittedBox(fit: BoxFit.scaleDown, child: Text('WhatsApp', maxLines: 1, style: t.labelSmall))),
              ]),
              for (final (i, p) in lista.indexed)
                Row(children: [
                  Expanded(child: Text(p.etiqueta)),
                  SizedBox(
                    width: ancho,
                    child: Switch(value: p.app, onChanged: (v) => _cambiar(lista, i, app: v), materialTapTargetSize: MaterialTapTargetSize.shrinkWrap),
                  ),
                  SizedBox(
                    width: ancho,
                    child: Switch(value: p.correo, onChanged: (v) => _cambiar(lista, i, correo: v), materialTapTargetSize: MaterialTapTargetSize.shrinkWrap),
                  ),
                  if (conWhatsapp)
                    SizedBox(
                      width: ancho,
                      child: Switch(
                        value: p.whatsapp,
                        onChanged: aceptado ? (v) => _cambiar(lista, i, whatsapp: v) : null,
                        materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                ]),
              if (conWhatsapp && !aceptado)
                Text('La columna WhatsApp se activa cuando registras tu número.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ]),
          ]);
        }),
      AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(preferenciasProvider)),
      _ => const Padding(padding: EdgeInsets.all(24), child: Cargando()),
    };
  }
}

// ---------- Seguridad ----------

/// Fuerza de la contraseña de 0 a 4 (igual que el medidor de la web).
int fuerzaPassword(String p) {
  if (p.isEmpty) return 0;
  var n = 0;
  if (p.length >= 10) n++;
  if (p.length >= 14) n++;
  if (RegExp(r'[A-Za-z]').hasMatch(p) && RegExp(r'\d').hasMatch(p)) n++;
  if (RegExp(r'[^A-Za-z0-9]').hasMatch(p)) n++;
  return n.clamp(0, 4);
}

const _nivelesFuerza = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'];

class _CambiarPassword extends ConsumerStatefulWidget {
  const _CambiarPassword();

  @override
  ConsumerState<_CambiarPassword> createState() => _CambiarPasswordState();
}

class _CambiarPasswordState extends ConsumerState<_CambiarPassword> {
  final _actual = TextEditingController();
  final _nueva = TextEditingController();
  final _repite = TextEditingController();
  Map<String, String> _errores = const {};
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    for (final c in [_actual, _nueva, _repite]) {
      c.addListener(() => setState(() {}));
    }
  }

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _repite.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _errores = const {};
    });
    try {
      final m = await ref.read(cuentaProvider).cambiarPassword(actual: _actual.text, nueva: _nueva.text, confirmacion: _repite.text);
      if (!mounted) return;
      _actual.clear();
      _nueva.clear();
      _repite.clear();
      avisar(context, m);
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
    final f = fuerzaPassword(_nueva.text);
    final colores = [Colores.peligro, Colores.peligro, Colores.aviso, Colores.exito, Colores.exito];
    return TarjetaSeccion(titulo: 'Cambiar contraseña', hijos: [
      TextField(controller: _actual, obscureText: true, autofillHints: const [AutofillHints.password], decoration: InputDecoration(labelText: 'Contraseña actual', errorText: _errores['password_actual'])),
      const SizedBox(height: 10),
      TextField(
        controller: _nueva,
        obscureText: true,
        autofillHints: const [AutofillHints.newPassword],
        decoration: InputDecoration(labelText: 'Nueva contraseña', helperText: 'Usa 10 caracteres o más, con números y símbolos.', errorText: _errores['password'], errorMaxLines: 3),
      ),
      if (_nueva.text.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Row(children: [
            Expanded(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(value: (f + 1) / 5, minHeight: 6, color: colores[f], backgroundColor: Colores.superficieAlt),
              ),
            ),
            const SizedBox(width: 8),
            Text(_nivelesFuerza[f], style: TextStyle(color: colores[f], fontSize: 12)),
          ]),
        ),
      const SizedBox(height: 10),
      TextField(controller: _repite, obscureText: true, decoration: const InputDecoration(labelText: 'Repite la nueva contraseña')),
      const SizedBox(height: 12),
      _boton(enviando: _enviando, alTocar: _actual.text.isEmpty || _nueva.text.isEmpty ? null : _enviar, texto: 'Actualizar'),
    ]);
  }
}

/// Pide la contraseña actual antes de una acción delicada. Devuelve null si se canceló.
Future<String?> _pedirClave(BuildContext context, {required String titulo, required String accion, String? mensaje, bool peligro = false}) {
  var clave = '';
  return showDialog<String>(
    context: context,
    builder: (d) => StatefulBuilder(
      builder: (d, set) => AlertDialog(
        title: Text(titulo),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (mensaje != null) Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(mensaje)),
          TextField(obscureText: true, autofocus: true, onChanged: (v) => set(() => clave = v), decoration: const InputDecoration(labelText: 'Confirma con tu contraseña')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.of(d).pop(), child: const Text('Cancelar')),
          FilledButton(
            style: peligro ? FilledButton.styleFrom(backgroundColor: Colores.peligro) : null,
            onPressed: clave.isEmpty ? null : () => Navigator.of(d).pop(clave),
            child: Text(accion),
          ),
        ],
      ),
    ),
  );
}

class _DosPasos extends ConsumerWidget {
  const _DosPasos();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activo = ref.watch(sesionProvider).usuario?.dosPasosActivo ?? false;
    return TarjetaSeccion(titulo: 'Verificación en dos pasos', hijos: [
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('App autenticadora'),
        subtitle: const Text('Recomendada'),
        value: activo,
        onChanged: (v) => v ? _activar(context, ref) : _desactivar(context, ref),
      ),
    ]);
  }

  Future<void> _activar(BuildContext context, WidgetRef ref) async {
    final clave = await _pedirClave(context, titulo: 'Activar verificación en dos pasos', accion: 'Continuar');
    if (clave == null) return;
    ConfigDosPasos config;
    try {
      config = await ref.read(cuentaProvider).iniciarDosPasos(clave);
    } catch (e) {
      if (context.mounted) avisar(context, mensajeError(e), error: true);
      return;
    }
    if (!context.mounted) return;
    final m = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (hoja) => Padding(padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(hoja).bottom), child: _HojaActivarDosPasos(config: config)),
    );
    if (m != null && context.mounted) avisar(context, m);
  }

  Future<void> _desactivar(BuildContext context, WidgetRef ref) async {
    final clave = await _pedirClave(context, titulo: 'Desactivar verificación en dos pasos', accion: 'Desactivar', peligro: true);
    if (clave != null && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).desactivarDosPasos(clave));
  }
}

/// Activar la verificación en dos pasos en el mismo teléfono: abre la app autenticadora con la clave (o se copia a
/// mano) y se confirma con el código de 6 dígitos.
class _HojaActivarDosPasos extends ConsumerStatefulWidget {
  const _HojaActivarDosPasos({required this.config});
  final ConfigDosPasos config;

  @override
  ConsumerState<_HojaActivarDosPasos> createState() => _HojaActivarDosPasosState();
}

class _HojaActivarDosPasosState extends ConsumerState<_HojaActivarDosPasos> {
  final _codigo = TextEditingController();
  String? _error;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _codigo.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _codigo.dispose();
    super.dispose();
  }

  Future<void> _activar() async {
    setState(() {
      _enviando = true;
      _error = null;
    });
    try {
      final m = await ref.read(cuentaProvider).confirmarDosPasos(_codigo.text);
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
          Text('Activar verificación en dos pasos', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          const Text('Agrega esta clave en tu app autenticadora y escribe el código que muestra:'),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            icon: const Icon(Icons.open_in_new),
            label: const Text('Abrir en mi app autenticadora'),
            onPressed: () async {
              final ok = await launchUrl(Uri.parse(widget.config.otpauth), mode: LaunchMode.externalApplication).catchError((_) => false);
              if (!ok && context.mounted) avisar(context, 'No encontramos una app autenticadora en este teléfono. Copia la clave y agrégala a mano.', error: true);
            },
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
            decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(8)),
            child: Row(children: [
              Expanded(child: SelectableText(widget.config.secreto, style: const TextStyle(fontFamily: 'monospace', letterSpacing: 1))),
              IconButton(
                tooltip: 'Copiar clave',
                icon: const Icon(Icons.copy),
                onPressed: () async {
                  await copiarPrivado(widget.config.secreto);
                  if (context.mounted) avisar(context, 'Clave copiada.');
                },
              ),
            ]),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _codigo,
            keyboardType: TextInputType.number,
            maxLength: 6,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: InputDecoration(labelText: 'Código de 6 dígitos', counterText: '', errorText: _error),
          ),
          const SizedBox(height: 12),
          _boton(enviando: _enviando, alTocar: _codigo.text.length == 6 ? _activar : null, texto: 'Activar'),
        ]),
      ),
    );
  }
}

class _Sesiones extends ConsumerWidget {
  const _Sesiones();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(sesionesProvider);
    return TarjetaSeccion(titulo: 'Sesiones activas', hijos: [
      ...switch (datos) {
        AsyncData(:final value) => [
            for (final s in value)
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.devices_outlined),
                title: Text(s.dispositivo),
                subtitle: Text('${s.ip ?? 'IP desconocida'} · última actividad ${fechaHora(s.actividad)}'),
                trailing: s.actual
                    ? const Insignia('Esta sesión', tono: Tono.info)
                    : TextButton(onPressed: () => ejecutar(context, () => ref.read(cuentaProvider).cerrarSesion(s.id)), child: const Text('Cerrar')),
              ),
          ],
        AsyncError(:final error) => [Text(mensajeError(error), style: const TextStyle(color: Colores.peligro))],
        _ => [const Cargando()],
      },
    ]);
  }
}

// ---------- Direcciones de entrega (comprador) ----------

class _Direcciones extends ConsumerWidget {
  const _Direcciones();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(direccionesProvider);
    final t = Theme.of(context).textTheme;
    return TarjetaSeccion(
      titulo: 'Direcciones de entrega / consignatarios',
      accion: TextButton.icon(icon: const Icon(Icons.add, size: 18), label: const Text('Agregar'), onPressed: () => _agregar(context, ref)),
      hijos: [
        ...switch (datos) {
          AsyncData(:final value) when value.isEmpty => [Text('Sin direcciones', style: t.bodySmall?.copyWith(color: Colores.textoSuave))],
          AsyncData(:final value) => [
              for (final d in value)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(d.nombre),
                  subtitle: Text(d.direccion?.isNotEmpty == true ? d.direccion! : 'Sin dirección'),
                  trailing: d.principal
                      ? const Insignia('Principal', tono: Tono.exito)
                      : TextButton(onPressed: () => ejecutar(context, () => ref.read(cuentaProvider).hacerPrincipal(d.id)), child: const Text('Hacer principal')),
                ),
            ],
          AsyncError(:final error) => [Text(mensajeError(error), style: const TextStyle(color: Colores.peligro))],
          _ => [const Cargando()],
        },
      ],
    );
  }

  Future<void> _agregar(BuildContext context, WidgetRef ref) async {
    final nombre = TextEditingController();
    final direccion = TextEditingController();
    final si = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Nueva dirección'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(controller: nombre, maxLength: 120, decoration: const InputDecoration(labelText: 'Nombre', counterText: '')),
          const SizedBox(height: 12),
          TextField(controller: direccion, maxLength: 255, maxLines: 2, decoration: const InputDecoration(labelText: 'Dirección y ciudad', counterText: '')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.of(d).pop(true), child: const Text('Guardar')),
        ],
      ),
    );
    final n = nombre.text.trim();
    final dir = direccion.text.trim();
    if (si == true && context.mounted) await ejecutar(context, () => ref.read(cuentaProvider).agregarDireccion(n, dir.isEmpty ? null : dir));
  }
}

// ---------- Plan ----------

class _PlanActual extends ConsumerWidget {
  const _PlanActual();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final e = ref.watch(miEmpresaProvider).value;
    final tieneMembresia = ref.watch(menuProvider).value?.item('membresia') != null;
    return TarjetaSeccion(titulo: 'Plan actual', hijos: [
      Text(e?.plan ?? '—', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
      if (tieneMembresia)
        Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => context.push(Rutas.modulo('membresia')), child: const Text('Ver y cambiar plan'))),
    ]);
  }
}

// ---------- Eliminar cuenta (P-79) ----------

/// Eliminar la cuenta de la empresa (EliminarCuenta.jsx): borrado lógico, se conservan los trabajos anteriores.
class _EliminarCuenta extends ConsumerWidget {
  const _EliminarCuenta();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final estado = ref.watch(eliminacionProvider).value;
    if (estado == null) return const SizedBox.shrink();
    final t = Theme.of(context).textTheme;
    return TarjetaSeccion(titulo: 'Eliminar mi cuenta', hijos: [
      Text(
        'Tu empresa deja de mostrarse y ya no podrás ingresar. Se conservan las órdenes, pagos y conversaciones de los trabajos que hiciste, como indica la política de privacidad.',
        style: t.bodySmall?.copyWith(color: Colores.textoSuave),
      ),
      if (!estado.puede) ...[
        const SizedBox(height: 8),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(8)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Antes de eliminarla debes cerrar:', style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
            for (final p in estado.pendientes) Text('• $p', style: t.bodySmall),
          ]),
        ),
      ],
      const SizedBox(height: 8),
      Align(
        alignment: Alignment.centerLeft,
        child: FilledButton(
          style: FilledButton.styleFrom(backgroundColor: Colores.peligro),
          onPressed: estado.puede ? () => _confirmar(context, ref) : null,
          child: const Text('Eliminar mi cuenta'),
        ),
      ),
    ]);
  }

  Future<void> _confirmar(BuildContext context, WidgetRef ref) async {
    final password = TextEditingController();
    final palabra = TextEditingController();
    final si = await showDialog<bool>(
      context: context,
      builder: (d) => StatefulBuilder(
        builder: (d, set) => AlertDialog(
          title: const Text('Eliminar mi cuenta'),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Text('Esta acción no se puede deshacer desde la plataforma. Se cerrarán todas tus sesiones, también las de la web.'),
              const SizedBox(height: 12),
              TextField(controller: password, obscureText: true, onChanged: (_) => set(() {}), decoration: const InputDecoration(labelText: 'Confirma con tu contraseña')),
              const SizedBox(height: 8),
              TextField(
                controller: palabra,
                textCapitalization: TextCapitalization.characters,
                onChanged: (_) => set(() {}),
                decoration: const InputDecoration(labelText: 'Escribe ELIMINAR'),
              ),
            ]),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancelar')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: Colores.peligro),
              onPressed: password.text.isEmpty || palabra.text.trim() != 'ELIMINAR' ? null : () => Navigator.of(d).pop(true),
              child: const Text('Eliminar definitivamente'),
            ),
          ],
        ),
      ),
    );
    final clave = password.text;
    final texto = palabra.text.trim();
    if (si != true || !context.mounted) return;
    // Si sale bien, la app vuelve al ingreso y allí se muestra el mensaje.
    try {
      await ref.read(cuentaProvider).eliminarCuenta(clave, texto);
    } catch (e) {
      if (context.mounted) avisar(context, mensajeError(e), error: true);
    }
  }
}

// ---------- Privacidad ----------

class _Privacidad extends ConsumerWidget {
  const _Privacidad();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(privacidadProvider).value;
    final tieneAyuda = ref.watch(menuProvider).value?.item('ayuda') != null;
    if (datos == null) return const SizedBox.shrink();
    return TarjetaSeccion(
      titulo: 'Privacidad y tratamiento de datos',
      accion: Insignia(datos.aceptadoAt != null ? 'Aceptada ${fecha(datos.aceptadoAt)}' : 'Pendiente', tono: datos.aceptadoAt != null ? Tono.exito : Tono.aviso),
      hijos: [
        Text(datos.texto, style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 8),
        Wrap(spacing: 8, runSpacing: 4, children: [
          TextButton(onPressed: () => context.push(Rutas.privacidad), child: const Text('Leer la política completa')),
          if (datos.aceptadoAt == null) FilledButton(onPressed: () => ejecutar(context, () => ref.read(cuentaProvider).aceptarPrivacidad()), child: const Text('Aceptar la política')),
          if (tieneAyuda)
            OutlinedButton(
              onPressed: () => ejecutar(
                context,
                () => ref.read(cuentaProvider).abrirTicket(
                      'Solicitud de mis datos personales',
                      'Solicito una copia de los datos personales que la plataforma guarda sobre mí y mi empresa.',
                    ),
              ),
              child: const Text('Solicitar mis datos'),
            ),
        ]),
      ],
    );
  }
}

/// Número de WhatsApp y aceptación para recibir avisos (F2-6, D-20).
class _WhatsappCuenta extends ConsumerStatefulWidget {
  const _WhatsappCuenta({required this.wa});
  final WhatsappCuenta wa;

  @override
  ConsumerState<_WhatsappCuenta> createState() => _WhatsappCuentaState();
}

class _WhatsappCuentaState extends ConsumerState<_WhatsappCuenta> {
  final _numero = TextEditingController();
  bool _acepto = false;
  bool _enviando = false;
  String? _error;

  @override
  void dispose() {
    _numero.dispose();
    super.dispose();
  }

  Future<void> _guardar() async {
    setState(() {
      _enviando = true;
      _error = null;
    });
    try {
      final m = await ref.read(cuentaProvider).aceptarWhatsapp(_numero.text.trim());
      if (mounted) avisar(context, m);
    } catch (e) {
      final campos = erroresCampos(e);
      if (mounted) setState(() => _error = campos['numero'] ?? campos['acepto'] ?? mensajeError(e));
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final w = widget.wa;
    return TarjetaSeccion(titulo: 'Avisos por WhatsApp', hijos: [
      if (w.aceptado) ...[
        Text('Recibes en ${w.numero} los avisos que marques en la columna WhatsApp.'),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(onPressed: () => ejecutar(context, () => ref.read(cuentaProvider).retirarWhatsapp()), child: const Text('Dejar de recibir')),
        ),
      ] else ...[
        Text('Registra tu número con el código de país y elige abajo qué avisos quieres recibir.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        TextField(
          controller: _numero,
          keyboardType: TextInputType.phone,
          decoration: InputDecoration(labelText: 'Número de WhatsApp', hintText: '+58 412 1234567', errorText: _error),
          onChanged: (_) => setState(() {}),
        ),
        CheckboxListTile(
          value: _acepto,
          onChanged: (v) => setState(() => _acepto = v ?? false),
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: const Text('Acepto recibir avisos de JCB CONECTA por WhatsApp. Puedo dejar de recibirlos cuando quiera.'),
        ),
        FilledButton(
          onPressed: _enviando || !_acepto || _numero.text.trim().isEmpty ? null : _guardar,
          child: _enviando ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Guardar'),
        ),
      ],
      if (w.prueba) Text('JCB está terminando de activar WhatsApp: por ahora los mensajes se registran pero todavía no se envían.',
          style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
    ]);
  }
}
