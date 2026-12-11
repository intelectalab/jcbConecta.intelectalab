import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/tema.dart';
import '../../estado/auth.dart';
import '../../estado/datos.dart';
import '../catalogo/productos.dart';
import 'pendiente.dart';

/// Marco con las cinco pestañas inferiores del prototipo móvil.
class MarcoPestanas extends ConsumerWidget {
  const MarcoPestanas({super.key, required this.navegacion});
  final StatefulNavigationShell navegacion;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    final contadores = ref.watch(contadoresProvider).value ?? const {};
    // Claves de módulo de cada pestaña, para el punto de pendientes.
    final claves = [
      ['inicio'],
      [fabricante ? 'mis_productos' : 'catalogo'],
      ['mis_ordenes'],
      ['chat'],
      ['cuenta', 'ayuda', 'membresia', 'recomienda', 'verificacion', 'perfil_fabricante'],
    ];
    bool pendiente(int i) => claves[i].any((c) => (contadores[c] ?? 0) > 0);
    Widget icono(int i, IconData forma) => Badge(isLabelVisible: pendiente(i), smallSize: 8, backgroundColor: Colores.peligro, child: Icon(forma));

    return Scaffold(
      body: navegacion,
      bottomNavigationBar: NavigationBar(
        selectedIndex: navegacion.currentIndex,
        onDestinationSelected: (i) => navegacion.goBranch(i, initialLocation: i == navegacion.currentIndex),
        destinations: [
          NavigationDestination(icon: icono(0, Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: 'Inicio'),
          NavigationDestination(
            icon: icono(1, fabricante ? Icons.checkroom_outlined : Icons.inventory_2_outlined),
            selectedIcon: Icon(fabricante ? Icons.checkroom : Icons.inventory_2),
            label: fabricante ? 'Productos' : 'Catálogo',
          ),
          NavigationDestination(icon: icono(2, Icons.verified_user_outlined), selectedIcon: const Icon(Icons.verified_user), label: 'Pedidos'),
          NavigationDestination(icon: icono(3, Icons.chat_bubble_outline), selectedIcon: const Icon(Icons.chat_bubble), label: 'Chat'),
          NavigationDestination(icon: icono(4, Icons.person_outline), selectedIcon: const Icon(Icons.person), label: 'Cuenta'),
        ],
      ),
    );
  }
}

/// Segunda pestaña: el catálogo para el comprador, sus productos para el fabricante.
class PestanaSegunda extends ConsumerWidget {
  const PestanaSegunda({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fabricante = ref.watch(sesionProvider).usuario?.esFabricante ?? false;
    return fabricante ? const PantallaPendiente(clave: 'mis_productos', enPestana: true) : const PantallaCatalogo();
  }
}
