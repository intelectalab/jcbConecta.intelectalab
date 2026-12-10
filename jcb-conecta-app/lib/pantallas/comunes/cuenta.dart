import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../estado/datos.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';

/// Pestaña «Cuenta»: datos del usuario, todos los módulos de su menú agrupados como en la web, y cerrar sesión.
class PantallaCuenta extends ConsumerWidget {
  const PantallaCuenta({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final usuario = ref.watch(sesionProvider).usuario;
    final menu = ref.watch(menuProvider);
    final contadores = ref.watch(contadoresProvider).value ?? const {};
    final t = Theme.of(context).textTheme;
    if (usuario == null) return const SizedBox.shrink();
    return Pantalla(
      titulo: 'Cuenta',
      clave: 'cuenta',
      alActualizar: () async {
        ref.invalidate(menuProvider);
        ref.invalidate(contadoresProvider);
        await ref.read(menuProvider.future);
      },
      cuerpo: menu.when(
        loading: () => const Cargando(texto: 'Cargando menú…'),
        error: (e, _) => MensajeError(mensaje: mensajeError(e), alReintentar: () => ref.invalidate(menuProvider)),
        data: (m) => ListView(
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            Container(
              color: Colores.noche,
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 20),
              child: Row(children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: Colores.nocheClaro,
                  child: Text(usuario.iniciales, style: t.titleSmall?.copyWith(color: Colores.dorado, fontWeight: FontWeight.w600)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(usuario.nombre, style: t.titleMedium?.copyWith(color: Colors.white, fontWeight: FontWeight.w600)),
                    Text([usuario.razonSocial, usuario.rolNombre].whereType<String>().join(' · '),
                        style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
                    Text(usuario.correo, style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
                  ]),
                ),
              ]),
            ),
            for (final s in m.secciones) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 20, 16, 6),
                child: Text(s.titulo, style: t.labelLarge?.copyWith(color: Colores.textoSuave)),
              ),
              Card(
                margin: const EdgeInsets.symmetric(horizontal: 12),
                child: Column(children: [
                  for (var i = 0; i < s.items.length; i++) ...[
                    if (i > 0) const Divider(indent: 56),
                    ListTile(
                      leading: Icon(iconoDe(s.items[i].icono), color: Colores.noche),
                      title: Text(s.items[i].titulo),
                      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                        if ((contadores[s.items[i].clave] ?? 0) > 0)
                          Badge(label: Text('${contadores[s.items[i].clave]}'), backgroundColor: Colores.peligro),
                        const Icon(Icons.chevron_right, color: Colores.textoSuave),
                      ]),
                      onTap: () => abrirModulo(context, s.items[i]),
                    ),
                  ],
                ]),
              ),
            ],
            const SizedBox(height: 20),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: OutlinedButton.icon(
                icon: const Icon(Icons.logout),
                label: const Text('Cerrar sesión'),
                onPressed: () => ref.read(sesionProvider.notifier).salir(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
