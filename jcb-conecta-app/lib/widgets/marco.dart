import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/errores.dart';
import '../core/formato.dart';
import '../core/tema.dart';
import '../datos/modelos.dart';
import '../estado/auth.dart';
import '../estado/datos.dart';
import '../rutas.dart';
import 'comunes.dart';

/// Marco de cada pantalla: barra superior con el título, «Ayuda» de la pantalla y la campana.
class Pantalla extends ConsumerWidget {
  const Pantalla({super.key, required this.titulo, required this.clave, required this.cuerpo, this.alActualizar, this.accionesExtra = const [], this.boton, this.abajo});

  final String titulo;
  final String clave; // módulo de la pantalla, para su ayuda
  final Widget cuerpo;
  final Future<void> Function()? alActualizar;
  final List<Widget> accionesExtra; // antes de «Ayuda» y la campana
  final Widget? boton; // botón flotante
  final PreferredSizeWidget? abajo; // pestañas bajo el título

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final contenido = cuerpo;
    final interna = ModalRoute.of(context)?.impliesAppBarDismissal ?? false;
    return Scaffold(
      appBar: AppBar(
        // Título grande en las pestañas; en las pantallas internas (con flecha atrás) va el chico del tema, como en las apps.
        // E42: un título largo se achica un poco en vez de cortarse junto a los iconos.
        title: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Text(titulo, maxLines: 1, style: interna ? null : const TextStyle(fontSize: 24, letterSpacing: -0.3)),
        ),
        titleSpacing: interna ? null : 20,
        bottom: abajo,
        actions: [
          ...accionesExtra,
          IconButton(tooltip: 'Buscar', icon: const Icon(Icons.search), onPressed: () => context.push(Rutas.buscar)),
          IconButton(
            tooltip: 'Ayuda de esta pantalla',
            icon: const Icon(Icons.help_outline),
            onPressed: () => mostrarAyuda(context, clave),
          ),
          const Campana(),
          const SizedBox(width: 4),
        ],
      ),
      floatingActionButton: boton,
      body: alActualizar == null
          ? contenido
          : RefreshIndicator(color: Colores.dorado, onRefresh: alActualizar!, child: contenido),
    );
  }
}

/// Campana con el número de notificaciones sin leer.
class Campana extends ConsumerWidget {
  const Campana({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final n = ref.watch(notificacionesProvider).value?.noLeidas ?? 0;
    return IconButton(
      tooltip: n > 0 ? 'Notificaciones: $n sin leer' : 'Notificaciones',
      onPressed: () => mostrarNotificaciones(context),
      icon: Badge(isLabelVisible: n > 0, label: Text('$n'), backgroundColor: Colores.peligro, child: const Icon(Icons.notifications_none)),
    );
  }
}

Future<void> mostrarNotificaciones(BuildContext context) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _HojaNotificaciones(),
    );

class _HojaNotificaciones extends ConsumerWidget {
  const _HojaNotificaciones();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(notificacionesProvider);
    final menu = ref.watch(menuProvider).value;
    final n = datos.value;
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.7,
      maxChildSize: 0.95,
      builder: (context, scroll) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 8, 8),
          child: Row(children: [
            Expanded(child: Text('Notificaciones', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
            TextButton(
              onPressed: (n?.noLeidas ?? 0) == 0
                  ? null
                  : () async {
                      try {
                        await ref.read(notificacionesProvider.notifier).marcarLeidas();
                      } catch (e) {
                        if (context.mounted) avisar(context, mensajeError(e), error: true);
                      }
                    },
              child: const Text('Marcar todas como leídas'),
            ),
          ]),
        ),
        const Divider(),
        Expanded(
          child: datos.when(
            loading: () => const Cargando(),
            error: (e, _) => MensajeError(mensaje: mensajeError(e), alReintentar: () => ref.read(notificacionesProvider.notifier).actualizar()),
            data: (n) => n.items.isEmpty
                ? const EstadoVacio('Sin notificaciones')
                : ListView.separated(
                    controller: scroll,
                    itemCount: n.items.length,
                    separatorBuilder: (_, _) => const Divider(),
                    itemBuilder: (context, i) {
                      final x = n.items[i];
                      final destino = x.enlace == null ? null : menu?.itemDeRuta(x.enlace!);
                      return ListTile(
                        leading: Icon(Icons.circle, size: 10, color: x.leida ? Colores.borde : Colores.noche),
                        minLeadingWidth: 10,
                        title: Text(x.texto, style: Theme.of(context).textTheme.bodyMedium),
                        subtitle: Text(fechaHora(x.creada)),
                        onTap: destino == null
                            ? null
                            : () {
                                Navigator.of(context).pop();
                                abrirModulo(context, destino);
                              },
                      );
                    },
                  ),
          ),
        ),
      ]),
    );
  }
}

Future<void> mostrarAyuda(BuildContext context, String clave) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _HojaAyuda(clave: clave),
    );

class _HojaAyuda extends ConsumerWidget {
  const _HojaAyuda({required this.clave});
  final String clave;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final usuario = ref.watch(sesionProvider).usuario;
    final contenido = ref.watch(ayudaProvider).value;
    final menu = ref.watch(menuProvider).value;
    final ayuda = contenido == null ? null : ayudaDe(contenido, clave, usuario?.empresaTipo);
    final t = Theme.of(context).textTheme;
    // Las empresas con «Ayuda y soporte» en su menú pueden escribir a soporte desde aquí.
    final puedeEscribir = menu?.tiene('ayuda') ?? false;
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.75,
      maxChildSize: 0.95,
      builder: (context, scroll) => ListView(
        controller: scroll,
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        children: [
          Text('Ayuda de esta pantalla', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          if (ayuda == null)
            const EstadoVacio('Esta pantalla todavía no tiene ayuda.')
          else ...[
            Text(ayuda.proposito, style: t.bodyMedium),
            if (ayuda.tareas.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text('Cómo hacerlo', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
              for (final tarea in ayuda.tareas)
                ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  title: Text(tarea.titulo, style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w500)),
                  childrenPadding: const EdgeInsets.only(bottom: 8),
                  children: [
                    for (var i = 0; i < tarea.pasos.length; i++)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 2),
                        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          SizedBox(width: 22, child: Text('${i + 1}.', style: t.bodyMedium?.copyWith(color: Colores.textoSuave))),
                          Expanded(child: Text(tarea.pasos[i], style: t.bodyMedium)),
                        ]),
                      ),
                  ],
                ),
            ],
            if (ayuda.preguntas.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text('Preguntas frecuentes', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
              for (final p in ayuda.preguntas)
                ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  title: Text(p.pregunta, style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w500)),
                  childrenPadding: const EdgeInsets.only(bottom: 8),
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  children: [Text(p.respuesta, style: t.bodyMedium)],
                ),
            ],
          ],
          if (puedeEscribir) ...[
            const SizedBox(height: 20),
            OutlinedButton.icon(
              icon: const Icon(Icons.mail_outline),
              label: const Text('Escribir a soporte'),
              onPressed: () => _escribirASoporte(context, ref, clave),
            ),
          ],
        ],
      ),
    );
  }
}

Future<void> _escribirASoporte(BuildContext context, WidgetRef ref, String clave) async {
  final menu = ref.read(menuProvider).value;
  final asunto = TextEditingController(text: 'Consulta sobre ${menu?.item(clave)?.titulo ?? 'la app'}');
  final mensaje = TextEditingController();
  var errores = <String, String>{};
  var enviando = false;
  await showDialog<void>(
    context: context,
    builder: (dialogo) => StatefulBuilder(
      builder: (dialogo, actualizar) => AlertDialog(
        title: const Text('Escribir a soporte'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            TextField(controller: asunto, decoration: InputDecoration(labelText: 'Asunto', errorText: errores['asunto'])),
            const SizedBox(height: 12),
            TextField(
              controller: mensaje,
              minLines: 3,
              maxLines: 6,
              decoration: InputDecoration(labelText: 'Mensaje', alignLabelWithHint: true, errorText: errores['mensaje']),
            ),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogo).pop(), child: const Text('Cancelar')),
          FilledButton(
            onPressed: enviando
                ? null
                : () async {
                    actualizar(() => enviando = true);
                    try {
                      final r = await ref.read(accionesProvider).abrirTicket(asunto.text.trim(), mensaje.text.trim());
                      if (dialogo.mounted) Navigator.of(dialogo).pop();
                      if (context.mounted) avisar(context, r);
                    } catch (e) {
                      actualizar(() {
                        errores = erroresCampos(e);
                        enviando = false;
                      });
                      if (errores.isEmpty && context.mounted) avisar(context, mensajeError(e), error: true);
                    }
                  },
            child: const Text('Enviar'),
          ),
        ],
      ),
    ),
  );
}

/// Abre un módulo del menú en la app: cambia de pestaña si es una de las cinco; si no, abre su pantalla encima.
void abrirModulo(BuildContext context, ItemMenu item) {
  if (esPestana(item.clave)) {
    context.go(rutaDeModulo(item.clave));
  } else {
    context.push(rutaDeModulo(item.clave));
  }
}
