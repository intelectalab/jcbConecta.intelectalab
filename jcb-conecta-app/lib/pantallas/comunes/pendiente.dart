import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config.dart';
import '../../core/tema.dart';
import '../../estado/datos.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';

/// Entrega de la app en la que llega cada módulo (docs/analisis/ANALISIS_APP_MOVIL.md, sección 4).
const entregaDe = {
  'catalogo': 'APP-2', 'recomendados': 'APP-2', 'favoritos': 'APP-2', 'fabricantes_verificados': 'APP-2',
  'mis_cotizaciones': 'APP-2', 'muestras': 'APP-2', 'chat': 'APP-2',
  'mis_productos': 'APP-3', 'perfil_fabricante': 'APP-3', 'solicitudes': 'APP-3',
  'mis_ordenes': 'APP-4', 'mis_anticipos': 'APP-4', 'estado_cuenta': 'APP-4', 'mis_casos': 'APP-4',
  'planificacion': 'APP-4', 'mis_pagos': 'APP-4', 'mis_proveedores': 'APP-4', 'mis_clientes': 'APP-4',
  'cuenta': 'APP-5', 'membresia': 'APP-5', 'recomienda': 'APP-5', 'verificacion': 'APP-5', 'ayuda': 'APP-5',
};

/// Módulo que todavía no está en la app: lo dice claramente y ofrece abrirlo en la web.
/// La ayuda de la pantalla sí está disponible.
class PantallaPendiente extends ConsumerWidget {
  const PantallaPendiente({super.key, required this.clave, this.enPestana = false});
  final String clave;
  final bool enPestana;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final item = ref.watch(menuProvider).value?.item(clave);
    final titulo = item?.titulo ?? 'Módulo';
    final entrega = entregaDe[clave];
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: titulo,
      clave: clave,
      cuerpo: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 24),
          Icon(iconoDe(item?.icono ?? ''), size: 48, color: Colores.dorado),
          const SizedBox(height: 16),
          Text(titulo, textAlign: TextAlign.center, style: t.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Text(
            entrega == null
                ? 'Esta sección todavía no está en la app. Mientras tanto, úsala en la versión web.'
                : 'Esta sección llega a la app en la entrega $entrega. Mientras tanto, úsala en la versión web con tu misma cuenta.',
            textAlign: TextAlign.center,
            style: t.bodyMedium?.copyWith(color: Colores.textoSuave),
          ),
          const SizedBox(height: 24),
          if (item != null)
            FilledButton.icon(
              icon: const Icon(Icons.open_in_new),
              label: const Text('Abrir en la web'),
              onPressed: () => launchUrl(Uri.parse('${Config.webUrl}${item.ruta}'), mode: LaunchMode.externalApplication),
            ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            icon: const Icon(Icons.help_outline),
            label: const Text('Ver la ayuda de esta pantalla'),
            onPressed: () => mostrarAyuda(context, clave),
          ),
        ],
      ),
    );
  }
}
