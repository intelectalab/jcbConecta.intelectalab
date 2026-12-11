import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/config.dart';
import '../../core/errores.dart';
import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../rutas.dart';
import '../../widgets/comunes.dart';
import '../../widgets/logo.dart';

/// Ingreso en dos pasos (Ingresar.jsx y useIngreso.js de la web).
class PantallaIngresar extends ConsumerStatefulWidget {
  const PantallaIngresar({super.key});

  @override
  ConsumerState<PantallaIngresar> createState() => _PantallaIngresarState();
}

class _PantallaIngresarState extends ConsumerState<PantallaIngresar> {
  final _correo = TextEditingController();
  final _password = TextEditingController();
  final _codigo = TextEditingController();
  final _focoCodigo = FocusNode();
  bool _mantener = true;
  bool _verPassword = false;
  bool _enviando = false;
  String? _tokenTemporal; // presente en el segundo paso
  Map<String, String> _errores = const {};
  String? _mensaje;

  @override
  void dispose() {
    _correo.dispose();
    _password.dispose();
    _codigo.dispose();
    _focoCodigo.dispose();
    super.dispose();
  }

  Future<void> _ejecutar(Future<void> Function() accion) async {
    FocusScope.of(context).unfocus();
    setState(() {
      _enviando = true;
      _errores = const {};
      _mensaje = null;
    });
    try {
      await accion();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errores = erroresCampos(e);
        _mensaje = _errores.isEmpty ? mensajeError(e) : null;
      });
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  void _enviarCredenciales() => _ejecutar(() async {
        final r = await ref.read(sesionProvider.notifier).ingresar(_correo.text.trim(), _password.text, mantener: _mantener);
        if (!mounted) return;
        switch (r) {
          case IngresoDosPasos(:final tokenTemporal):
            setState(() => _tokenTemporal = tokenTemporal);
            // El campo del código recibe el foco cuando ya está en pantalla.
            WidgetsBinding.instance.addPostFrameCallback((_) => _focoCodigo.requestFocus());
          case IngresoInternoSinConfigurar():
            context.go(Rutas.avisoInterno);
          case IngresoListo():
            break; // el router lleva a Inicio
        }
      });

  void _enviarCodigo() => _ejecutar(() => ref.read(sesionProvider.notifier).verificarDosPasos(_tokenTemporal!, _codigo.text.trim()));

  void _volver() => setState(() {
        _tokenTemporal = null;
        _codigo.clear();
        _errores = const {};
        _mensaje = null;
      });

  Future<void> _recuperar() async {
    final correo = TextEditingController(text: _correo.text.trim());
    String? error;
    var enviando = false;
    await showDialog<void>(
      context: context,
      builder: (dialogo) => StatefulBuilder(
        builder: (dialogo, actualizar) => AlertDialog(
          title: const Text('Recuperar contraseña'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Escribe el correo de tu cuenta. Si está registrado, te enviaremos un enlace para crear una contraseña nueva.'),
            const SizedBox(height: 12),
            TextField(controller: correo, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: 'Correo', errorText: error)),
          ]),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogo).pop(), child: const Text('Cancelar')),
            FilledButton(
              onPressed: enviando
                  ? null
                  : () async {
                      actualizar(() => enviando = true);
                      try {
                        final m = await ref.read(sesionProvider.notifier).pedirRecuperacion(correo.text.trim());
                        if (dialogo.mounted) Navigator.of(dialogo).pop();
                        if (mounted) avisar(context, m);
                      } catch (e) {
                        actualizar(() {
                          error = mensajeError(e);
                          enviando = false;
                        });
                      }
                    },
              child: const Text('Enviar enlace'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final aviso = ref.watch(sesionProvider.select((s) => s.aviso));
    final t = Theme.of(context).textTheme;
    return Scaffold(
      backgroundColor: Colores.superficie,
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          Container(
            color: Colores.noche,
            padding: EdgeInsets.fromLTRB(24, MediaQuery.paddingOf(context).top + 24, 24, 28),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const LogoJcb(alto: 46),
              const SizedBox(height: 20),
              Text('De Gamarra a Venezuela,\ncada orden a la vista.',
                  style: t.headlineSmall?.copyWith(color: Colors.white, fontWeight: FontWeight.w600, height: 1.25)),
            ]),
          ),
          Container(height: 3, color: Colores.dorado),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 32),
            child: AutofillGroup(child: _tokenTemporal == null ? _credenciales(t, aviso) : _segundoPaso(t)),
          ),
        ],
      ),
    );
  }

  Widget _credenciales(TextTheme t, String? aviso) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Ingresa a ${Config.nombreApp}', style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        Text('Usa el correo y la contraseña de tu cuenta.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        if (aviso != null) ...[
          const SizedBox(height: 16),
          _Aviso(aviso),
        ],
        const SizedBox(height: 20),
        TextField(
          controller: _correo,
          keyboardType: TextInputType.emailAddress,
          autofillHints: const [AutofillHints.email],
          textInputAction: TextInputAction.next,
          decoration: InputDecoration(labelText: 'Correo', errorText: _errores['correo']),
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _password,
          obscureText: !_verPassword,
          autofillHints: const [AutofillHints.password],
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _enviando ? null : _enviarCredenciales(),
          decoration: InputDecoration(
            labelText: 'Contraseña',
            errorText: _errores['password'],
            suffixIcon: IconButton(
              tooltip: _verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
              icon: Icon(_verPassword ? Icons.visibility_off_outlined : Icons.visibility_outlined),
              onPressed: () => setState(() => _verPassword = !_verPassword),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Row(children: [
          Checkbox(value: _mantener, onChanged: (v) => setState(() => _mantener = v ?? true)),
          GestureDetector(onTap: () => setState(() => _mantener = !_mantener), child: const Text('Mantener sesión')),
          const Spacer(),
          TextButton(onPressed: _recuperar, child: const Text('¿Olvidaste tu contraseña?')),
        ]),
        if (_mensaje != null) ...[Text(_mensaje!, style: t.bodyMedium?.copyWith(color: Colores.peligro)), const SizedBox(height: 8)],
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: _enviando ? null : _enviarCredenciales,
          icon: _enviando ? const _Girando() : const Icon(Icons.login),
          label: const Text('Ingresar'),
        ),
        const SizedBox(height: 24),
        const Divider(),
        const SizedBox(height: 12),
        Text('¿Tu empresa aún no tiene cuenta?', textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        TextButton(
          onPressed: () => context.push(Rutas.registro),
          child: const Text('Crear cuenta'),
        ),
        const SizedBox(height: 8),
        TextButton(
          onPressed: () => context.push(Rutas.privacidad),
          child: Text('Política de privacidad', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        ),
      ]);

  Widget _segundoPaso(TextTheme t) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Verificación en dos pasos', style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        Text('Escribe el código de 6 dígitos de tu app autenticadora.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 20),
        TextField(
          controller: _codigo,
          focusNode: _focoCodigo,
          keyboardType: TextInputType.number,
          autofillHints: const [AutofillHints.oneTimeCode],
          inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
          textAlign: TextAlign.center,
          style: t.headlineSmall?.copyWith(letterSpacing: 8),
          onSubmitted: (_) => _enviando ? null : _enviarCodigo(),
          decoration: InputDecoration(labelText: 'Código', errorText: _errores['codigo']),
        ),
        if (_mensaje != null) ...[const SizedBox(height: 8), Text(_mensaje!, style: t.bodyMedium?.copyWith(color: Colores.peligro))],
        const SizedBox(height: 16),
        FilledButton(onPressed: _enviando ? null : _enviarCodigo, child: _enviando ? const _Girando() : const Text('Verificar')),
        const SizedBox(height: 8),
        TextButton.icon(onPressed: _enviando ? null : _volver, icon: const Icon(Icons.arrow_back), label: const Text('Volver')),
      ]);
}

class _Aviso extends StatelessWidget {
  const _Aviso(this.texto);
  final String texto;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: Colores.avisoFondo, border: Border.all(color: Colores.aviso), borderRadius: BorderRadius.circular(6)),
        child: Text(texto, style: const TextStyle(color: Colores.aviso)),
      );
}

class _Girando extends StatelessWidget {
  const _Girando();

  @override
  Widget build(BuildContext context) =>
      const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white));
}
