import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../rutas.dart';
import '../../widgets/logo.dart';

/// P-63: la app es para compradores y fabricantes. El personal de JCB usa la versión web,
/// porque sus pantallas (tablas, centro de control, reportes) están pensadas para computadora.
class AvisoInterno extends ConsumerWidget {
  const AvisoInterno({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final usuario = ref.watch(sesionProvider).usuario;
    final t = Theme.of(context).textTheme;
    return Scaffold(
      backgroundColor: Colores.noche,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(28),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const LogoJcb(alto: 56),
              const SizedBox(height: 28),
              const Icon(Icons.desktop_windows_outlined, size: 44, color: Colores.dorado),
              const SizedBox(height: 16),
              Text(usuario == null ? 'Usa la versión web' : 'Hola, ${primerNombre(usuario.nombre)}',
                  style: t.titleLarge?.copyWith(color: Colors.white, fontWeight: FontWeight.w600)),
              const SizedBox(height: 12),
              Text(
                'La app es para compradores y fabricantes. Las pantallas del personal de JCB están pensadas '
                'para computadora: ingresa desde la versión web.',
                textAlign: TextAlign.center,
                style: t.bodyMedium?.copyWith(color: Colores.nocheTexto, height: 1.5),
              ),
              const SizedBox(height: 20),
              FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: Colores.dorado, foregroundColor: Colores.noche),
                icon: const Icon(Icons.open_in_new),
                label: const Text('Abrir la versión web'),
                onPressed: () => launchUrl(Uri.parse(Config.webUrl), mode: LaunchMode.externalApplication),
              ),
              const SizedBox(height: 8),
              TextButton.icon(
                style: TextButton.styleFrom(foregroundColor: Colores.nocheTexto),
                icon: const Icon(Icons.logout),
                label: Text(usuario == null ? 'Volver al ingreso' : 'Cerrar sesión'),
                onPressed: () async {
                  if (usuario != null) {
                    await ref.read(sesionProvider.notifier).salir();
                  } else if (context.mounted) {
                    context.go(Rutas.ingresar);
                  }
                },
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
