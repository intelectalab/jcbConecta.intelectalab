import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../estado/datos.dart';
import '../../datos/modelos.dart';
import '../../rutas.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';

/// Ajustes de la cuenta: van al final, como lista, y no en la cuadrícula.
const _ajustes = ['cuenta', 'membresia', 'verificacion', 'perfil_fabricante', 'ayuda'];

/// Pestaña «Cuenta» (APP-9): perfil, cuadrícula de accesos a los módulos que no están en la barra inferior y ajustes.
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
        data: (m) {
          final ajustes = [for (final c in _ajustes) ?m.item(c)];
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
            children: [
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(color: Colores.noche, borderRadius: BorderRadius.circular(20)),
                child: Row(children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: Colores.nocheClaro,
                    child: Text(usuario.iniciales, style: t.titleMedium?.copyWith(color: Colores.dorado, fontWeight: FontWeight.w700)),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(usuario.nombre, style: t.titleMedium?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
                      Text([usuario.razonSocial, usuario.rolNombre].whereType<String>().join(' · '), style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
                      Text(usuario.correo, style: t.bodySmall?.copyWith(color: Colores.nocheTexto)),
                    ]),
                  ),
                ]),
              ),
              for (final s in m.secciones)
                if (s.items.any(_enCuadricula)) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(4, 22, 4, 10),
                    child: Text(s.titulo, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                  ),
                  GridView.count(
                    crossAxisCount: 3,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 1.02,
                    children: [for (final item in s.items.where(_enCuadricula)) _Acceso(item: item, avisos: contadores[item.clave] ?? 0)],
                  ),
                ],
              const SizedBox(height: 22),
              Card(
                child: Column(children: [
                  for (var i = 0; i < ajustes.length; i++) ...[
                    if (i > 0) const Divider(indent: 56),
                    ListTile(
                      leading: Icon(iconoDe(ajustes[i].icono), color: Colores.noche),
                      title: Text(ajustes[i].titulo),
                      trailing: const Icon(Icons.chevron_right, color: Colores.textoSuave),
                      onTap: () => abrirModulo(context, ajustes[i]),
                    ),
                  ],
                  if (ajustes.isNotEmpty) const Divider(indent: 56),
                  ListTile(
                    leading: const Icon(Icons.logout, color: Colores.peligro),
                    title: Text('Cerrar sesión', style: t.bodyLarge?.copyWith(color: Colores.peligro, fontWeight: FontWeight.w600)),
                    onTap: () => ref.read(sesionProvider.notifier).salir(),
                  ),
                ]),
              ),
            ],
          );
        },
      ),
    );
  }

  /// En la cuadrícula: los módulos que no son pestañas ni ajustes.
  static bool _enCuadricula(ItemMenu i) => !esPestana(i.clave) && !_ajustes.contains(i.clave);
}

/// Acceso de la cuadrícula: ícono en un círculo y nombre, con el número de pendientes si los hay.
class _Acceso extends StatelessWidget {
  const _Acceso({required this.item, required this.avisos});
  final ItemMenu item;
  final int avisos;

  @override
  Widget build(BuildContext context) => Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => abrirModulo(context, item),
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              Badge(
                isLabelVisible: avisos > 0,
                label: Text('$avisos'),
                backgroundColor: Colores.peligro,
                child: Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: Colores.dorado.withValues(alpha: 0.14), shape: BoxShape.circle),
                  child: Icon(iconoDe(item.icono), color: Colores.noche),
                ),
              ),
              const SizedBox(height: 8),
              Text(item.titulo, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w500, height: 1.15)),
            ]),
          ),
        ),
      );
}
