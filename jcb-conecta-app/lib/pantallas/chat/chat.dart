import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/comercial.dart';
import '../../estado/comercial.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';

/// Chat protegido (Chat.jsx y BurbujaMensaje.jsx): lista de conversaciones en la pestaña y la conversación
/// en su propia pantalla. Sirve al comprador y al fabricante.

const _diasReciente = 7;
const _temas = ['Cotización', 'Orden', 'Consulta general'];

class PantallaChat extends ConsumerStatefulWidget {
  const PantallaChat({super.key});

  @override
  ConsumerState<PantallaChat> createState() => _PantallaChatState();
}

class _PantallaChatState extends ConsumerState<PantallaChat> {
  final _control = ControlFiltros<Hilo>(
    filtros: [
      Filtro(clave: 'tipo', etiqueta: 'Tema', todos: 'Todos los temas', valor: (h) => h.tema, opciones: _temas),
      Filtro(clave: 'empresa', etiqueta: 'Empresa', todos: 'Todas las empresas', valor: (h) => h.contraparte),
    ],
    tarjetas: [
      Tarjeta(
        clave: 'recientes',
        etiqueta: 'Activas esta semana',
        icono: Icons.forum_outlined,
        detalle: 'Con mensajes en los últimos $_diasReciente días',
        prueba: (h) => h.fecha != null && DateTime.now().difference(DateTime.tryParse(h.fecha!) ?? DateTime(2000)).inDays < _diasReciente,
      ),
      Tarjeta(clave: 'ordenes', etiqueta: 'Sobre una orden', icono: Icons.description_outlined, detalle: 'Seguimiento de tus órdenes', prueba: (h) => h.tema == 'Orden'),
      Tarjeta(clave: 'sin_mensajes', etiqueta: 'Sin mensajes', icono: Icons.chat_bubble_outline, detalle: 'Abiertas, aún sin conversación', prueba: (h) => h.ultimo == null),
    ],
    texto: (h) => [h.contraparte, h.referencia, h.ultimo],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(hilosProvider);
    return Pantalla(
      titulo: 'Chat protegido',
      clave: 'chat',
      cuerpo: ListaConCarga<List<Hilo>>(
        datos: datos,
        alActualizar: () => ref.refresh(hilosProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text(
              'Las conversaciones se mantienen dentro de JCB CONECTA. Los datos de contacto directo (teléfonos, correos, redes, enlaces) se retienen y pasan a revisión.',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave),
            ),
          ),
          BarraFiltros<Hilo>(control: _control, datos: datos.value, placeholder: 'Buscar empresa, código o mensaje'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              if (lista.isEmpty) return const SliverToBoxAdapter(child: EstadoVacio('Sin conversaciones. Inicia una desde la ficha de un producto o una cotización.'));
              final filas = _control.aplicar(lista);
              if (filas.isEmpty) return const SliverToBoxAdapter(child: EstadoVacio('Ninguna conversación coincide con los filtros.'));
              return SliverList.separated(
                itemCount: filas.length,
                separatorBuilder: (_, _) => const Divider(height: 1, indent: 72),
                itemBuilder: (_, i) {
                  final h = filas[i];
                  return ListTile(
                    leading: CircleAvatar(
                      backgroundColor: Colores.noche,
                      foregroundColor: Colores.dorado,
                      child: Text(h.contraparte.isEmpty ? '?' : h.contraparte[0].toUpperCase()),
                    ),
                    title: Text(h.contraparte, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${h.referencia ?? ''}${h.ultimo != null ? ' · ${h.ultimo}' : ''}', maxLines: 1, overflow: TextOverflow.ellipsis),
                    trailing: h.fecha == null ? null : Text(fecha(h.fecha), style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colores.textoSuave)),
                    onTap: () => context.push(Rutas.conversacion(h.id)),
                  );
                },
              );
            },
          ),
        ],
      ),
    );
  }
}

/// Una conversación: se actualiza cada 10 s. Los mensajes con datos de contacto se retienen y se pueden apelar.
class PantallaConversacion extends ConsumerStatefulWidget {
  const PantallaConversacion({super.key, required this.id});
  final int id;

  @override
  ConsumerState<PantallaConversacion> createState() => _PantallaConversacionState();
}

class _PantallaConversacionState extends ConsumerState<PantallaConversacion> {
  final _texto = TextEditingController();
  bool _enviando = false;

  @override
  void dispose() {
    _texto.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    final texto = _texto.text.trim();
    if (texto.isEmpty) return;
    setState(() => _enviando = true);
    try {
      final retenido = await ref.read(conversacionProvider(widget.id).notifier).enviar(texto);
      _texto.clear();
      if (retenido != null && mounted) avisar(context, retenido, error: true);
    } catch (e) {
      // El texto se conserva para reintentar.
      if (mounted) avisar(context, mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(conversacionProvider(widget.id));
    final c = datos.value;
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(c?.contraparte ?? 'Conversación', maxLines: 1, overflow: TextOverflow.ellipsis),
          if (c?.referencia != null) Text('Ref. ${c!.referencia}', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
        ]),
        actions: [
          IconButton(tooltip: 'Ayuda de esta pantalla', icon: const Icon(Icons.help_outline), onPressed: () => mostrarAyuda(context, 'chat')),
        ],
      ),
      body: Column(children: [
        Expanded(
          child: switch (datos) {
            AsyncData(:final value) => value.mensajes.isEmpty
                ? const Center(child: EstadoVacio('Aún no hay mensajes. Escribe el primero.'))
                : ListView.builder(
                    reverse: true, // el último mensaje queda abajo, a la vista
                    padding: const EdgeInsets.all(16),
                    itemCount: value.mensajes.length,
                    itemBuilder: (_, i) => _Burbuja(m: value.mensajes[value.mensajes.length - 1 - i], conversacion: widget.id),
                  ),
            AsyncError(:final error) => MensajeError(mensaje: mensajeError(error), alReintentar: () => ref.invalidate(conversacionProvider(widget.id))),
            _ => const Cargando(),
          },
        ),
        Container(
          color: Colores.superficieAlt,
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
          child: Row(children: [
            const Icon(Icons.shield_outlined, size: 14, color: Colores.textoSuave),
            const SizedBox(width: 6),
            Expanded(
              child: Text('No compartas teléfonos, correos, redes ni enlaces: esos mensajes se retienen para revisión.',
                  style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            ),
          ]),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Expanded(
                child: TextField(
                  controller: _texto,
                  enabled: c != null,
                  minLines: 1,
                  maxLines: 5,
                  maxLength: 2000,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(hintText: 'Escribe un mensaje…', counterText: '', isDense: true),
                  onChanged: (_) => setState(() {}),
                ),
              ),
              const SizedBox(width: 6),
              IconButton.filled(
                tooltip: 'Enviar',
                icon: _enviando ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.send),
                onPressed: _enviando || _texto.text.trim().isEmpty || c == null ? null : _enviar,
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _Burbuja extends ConsumerWidget {
  const _Burbuja({required this.m, required this.conversacion});
  final Mensaje m;
  final int conversacion;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    final ancho = MediaQuery.sizeOf(context).width * 0.8;
    final (fondo, color, borde) = m.retenido
        ? (Colores.avisoFondo, Colores.texto, Colores.aviso)
        : m.propio
            ? (Colores.noche, Colors.white, Colores.noche)
            : (Colores.superficie, Colores.texto, Colores.borde);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: m.propio ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
        ConstrainedBox(
          constraints: BoxConstraints(maxWidth: ancho),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(color: fondo, borderRadius: BorderRadius.circular(12), border: Border.all(color: borde)),
            child: SelectableText(m.texto, style: t.bodyMedium?.copyWith(color: color)),
          ),
        ),
        const SizedBox(height: 2),
        Text(
          '${m.emisor == 'comprador' ? 'Comprador' : 'Fabricante'} · ${fechaHora(m.fecha)}${m.estado == EstadoMensaje.aprobado ? ' · publicado con datos ocultos' : ''}',
          style: t.bodySmall?.copyWith(color: Colores.textoSuave),
        ),
        if (m.retenido && m.propio)
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: ancho),
            child: Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(
                  m.estado == EstadoMensaje.pendiente
                      ? 'Mensaje retenido por JCB: «${m.motivo ?? ''}». Está en revisión y no fue enviado.'
                      : 'Mensaje bloqueado por JCB: «${m.motivo ?? ''}».',
                  textAlign: TextAlign.right,
                  style: t.bodySmall?.copyWith(color: Colores.aviso),
                ),
                if (m.apelacion != null)
                  Text('Apelación: ${m.apelacion}', style: t.bodySmall?.copyWith(color: Colores.aviso))
                else
                  TextButton(onPressed: () => _apelar(context, ref), child: const Text('Apelar')),
              ]),
            ),
          ),
      ]),
    );
  }

  Future<void> _apelar(BuildContext context, WidgetRef ref) async {
    final motivo = TextEditingController();
    final enviar = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Text('Apelar la retención'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('«${m.texto}»', style: const TextStyle(color: Colores.textoSuave)),
            const SizedBox(height: 12),
            TextField(
              controller: motivo,
              autofocus: true,
              minLines: 2,
              maxLines: 4,
              decoration: const InputDecoration(labelText: '¿Por qué debería publicarse?'),
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: 8),
            const Text('Si JCB acepta la apelación, el mensaje se publica con los datos de contacto ocultos.', style: TextStyle(fontSize: 12, color: Colores.textoSuave)),
          ]),
          actions: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Cancelar')),
            FilledButton(onPressed: motivo.text.trim().isEmpty ? null : () => Navigator.of(context).pop(true), child: const Text('Enviar apelación')),
          ],
        ),
      ),
    );
    if (enviar == true && context.mounted) {
      await ejecutar(context, () => ref.read(conversacionProvider(conversacion).notifier).apelar(m.id, motivo.text.trim()));
    }
  }
}
