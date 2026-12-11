import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/operacion.dart';
import '../../estado/operacion.dart';
import '../../rutas.dart';
import '../../widgets/comercial.dart';
import '../../widgets/comunes.dart';
import '../../widgets/filtros.dart';
import '../../widgets/marco.dart';
import '../ordenes/formularios.dart';

typedef _Fila = ({int id, String codigo, String producto, int cantidad, String? comprador, int hito, Riesgo riesgo, List<({int numero, String? plan, String? real})> hitos, String? entrega});

/// Planificación y capacidad del fabricante (Planificacion.jsx): cronograma de las órdenes activas por hito,
/// capacidad del mes y próximas entregas. Solo lectura.
class PantallaPlanificacion extends ConsumerStatefulWidget {
  const PantallaPlanificacion({super.key});

  @override
  ConsumerState<PantallaPlanificacion> createState() => _PantallaPlanificacionState();
}

bool _entregaEnSemana(String? f) {
  final d = f == null ? null : DateTime.tryParse(f);
  if (d == null) return false;
  final hoy = DateUtils.dateOnly(DateTime.now());
  return !d.isBefore(hoy) && !d.isAfter(hoy.add(const Duration(days: 7)));
}

class _PantallaPlanificacionState extends ConsumerState<PantallaPlanificacion> {
  final _control = ControlFiltros<_Fila>(
    filtros: [
      Filtro(clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => etapasOrden[o.hito.clamp(0, 6)]),
      Filtro(clave: 'riesgo', etiqueta: 'Riesgo', todos: 'Todos los riesgos', valor: (o) => o.riesgo.tipo, textoOpcion: (r) => textosRiesgo[r] ?? r),
      Filtro(clave: 'mes', etiqueta: 'Mes de entrega', todos: 'Todos los meses', valor: (o) => o.entrega?.substring(0, 7), textoOpcion: nombreMes),
    ],
    tarjetas: [
      Tarjeta(clave: 'activas', etiqueta: 'Órdenes activas', icono: Icons.factory_outlined, detalle: 'Aún no entregadas'),
      Tarjeta(clave: 'atrasadas', etiqueta: 'Atrasadas', icono: Icons.warning_amber_outlined, detalle: 'Fuera del plan del siguiente hito', prueba: (o) => o.riesgo.tipo == 'atrasada'),
      Tarjeta(clave: 'en_riesgo', etiqueta: 'En riesgo', icono: Icons.schedule, detalle: 'Con días de atraso, aún en margen', prueba: (o) => o.riesgo.tipo == 'riesgo'),
      Tarjeta(clave: 'entregan', etiqueta: 'Entregan en 7 días', icono: Icons.event_available, detalle: 'Entrega prometida esta semana', prueba: (o) => _entregaEnSemana(o.entrega)),
    ],
    texto: (o) => [o.codigo, o.producto, o.comprador],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  List<_Fila> _filas(Planificacion p) {
    final entregas = {for (final e in p.entregas) e.id: e.fecha};
    return [
      for (final o in p.cronograma)
        (id: o.id, codigo: o.codigo, producto: o.producto, cantidad: o.cantidad, comprador: o.comprador, hito: o.hito, riesgo: o.riesgo, hitos: o.hitos, entrega: entregas[o.id]),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(planificacionProvider);
    final t = Theme.of(context).textTheme;
    final filas = datos.value == null ? null : _filas(datos.value!);
    return Pantalla(
      titulo: 'Planificación y capacidad',
      clave: 'planificacion',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(planificacionProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Cronograma de las órdenes activas por hito, capacidad del mes y próximas entregas.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<_Fila>(control: _control, datos: filas, placeholder: 'Buscar orden o producto'),
        ]),
        contenido: (p) => [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                for (final c in p.capacidad) _Capacidad(c: c),
                if (p.capacidad.isEmpty) Text('Sin capacidad definida.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
              ]),
            ),
          ),
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final lista = _control.aplicar(filas ?? const []);
              if (lista.isEmpty) {
                return SliverToBoxAdapter(child: EstadoVacio(_control.activos > 0 ? 'Ninguna orden coincide con los filtros.' : 'No hay órdenes activas.'));
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                sliver: SliverList.separated(
                  itemCount: lista.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, i) => _Cronograma(o: lista[i]),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _Capacidad extends StatelessWidget {
  const _Capacidad({required this.c});
  final ({String fabricante, String? plan, int enProduccion, int? capacidad, int? uso, String? nivel}) c;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final color = switch (c.nivel) { 'alto' || 'critico' || 'crítico' => Colores.peligro, 'medio' => Colores.aviso, _ => Colores.exito };
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text('Capacidad mensual', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
            Text(c.uso == null ? 'Sin capacidad definida' : '${c.uso} %', style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
          const SizedBox(height: 8),
          if (c.uso != null)
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(value: (c.uso! / 100).clamp(0, 1), minHeight: 8, color: color, backgroundColor: Colores.superficieAlt),
            ),
          const SizedBox(height: 6),
          Text(
            '${entero(c.enProduccion)} u. en producción${c.capacidad != null ? ' de ${entero(c.capacidad)} u./mes' : ''}${c.plan != null ? ' · plan ${c.plan}' : ''}',
            style: t.bodySmall?.copyWith(color: Colores.textoSuave),
          ),
        ]),
      ),
    );
  }
}

/// Fila del cronograma: los seis hitos con su fecha real (cumplido) o planificada.
class _Cronograma extends StatelessWidget {
  const _Cronograma({required this.o});
  final _Fila o;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Card(
      margin: EdgeInsets.zero,
      child: InkWell(
        onTap: () => context.push(Rutas.orden(o.id)),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Text(o.codigo, style: const TextStyle(fontWeight: FontWeight.w700)),
              const Spacer(),
              InsigniaRiesgo(o.riesgo),
            ]),
            Text('${o.producto} · ${entero(o.cantidad)} u.${o.entrega != null ? ' · entrega ${fecha(o.entrega)}' : ''}',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
            const SizedBox(height: 10),
            Row(children: [
              for (final h in o.hitos)
                Expanded(
                  child: Tooltip(
                    message: '${etapasOrden[h.numero.clamp(0, 6)]}: plan ${fecha(h.plan)}${h.real != null ? ' · real ${fecha(h.real)}' : ''}',
                    child: Column(children: [
                      Icon(h.real != null ? Icons.check_circle : Icons.circle_outlined, size: 18, color: h.real != null ? Colores.exito : Colores.textoSuave),
                      const SizedBox(height: 2),
                      Text(_corta(h.real ?? h.plan), style: t.labelSmall?.copyWith(color: h.real != null ? Colores.exito : Colores.textoSuave)),
                    ]),
                  ),
                ),
            ]),
          ]),
        ),
      ),
    );
  }

  /// «2026-12-14» → «14/12».
  static String _corta(String? f) {
    final d = f == null ? null : DateTime.tryParse(f);
    return d == null ? '—' : '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}';
  }
}

/// Mis proveedores y recompra (comprador): fabricantes con los que ya operó.
class PantallaProveedores extends ConsumerStatefulWidget {
  const PantallaProveedores({super.key});

  @override
  ConsumerState<PantallaProveedores> createState() => _PantallaProveedoresState();
}

class _PantallaProveedoresState extends ConsumerState<PantallaProveedores> {
  final _control = ControlFiltros<Proveedor>(
    filtros: [
      Filtro(clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (p) => p.rubro),
      Filtro(clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (p) => p.plan),
    ],
    tarjetas: [
      Tarjeta(clave: 'todos', etiqueta: 'Proveedores', icono: Icons.factory_outlined, detalle: 'Fabricantes con los que ya compraste', valor: (l) => '${l.length}'),
      Tarjeta(clave: 'recomprar', etiqueta: 'Para recomprar', icono: Icons.replay, detalle: 'Con productos aún publicados', prueba: (p) => p.detalle.any((d) => d.puedeRecomprar)),
      Tarjeta(clave: 'calificados', etiqueta: 'Bien calificados', icono: Icons.star_outline, detalle: '4 estrellas o más', prueba: (p) => (p.promedio ?? 0) >= 4),
      Tarjeta(
        clave: 'total',
        etiqueta: 'Total comprado',
        icono: Icons.payments_outlined,
        detalle: 'Suma de tus órdenes',
        valor: (l) => monto(l.fold<double>(0, (s, p) => s + p.total)),
      ),
    ],
    texto: (p) => [p.razonSocial, p.rubro, ...p.detalle.map((d) => d.producto), ...p.detalle.map((d) => d.codigo)],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(proveedoresProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mis proveedores',
      clave: 'mis_proveedores',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(proveedoresProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Fabricantes con los que ya operaste. Repite una compra: se envía una nueva cotización con la misma cantidad y tallas.',
                style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<Proveedor>(control: _control, datos: datos.value, placeholder: 'Buscar fabricante, producto u orden'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(lista);
              if (filas.isEmpty) {
                return SliverToBoxAdapter(
                  child: EstadoVacio(_control.activos > 0 ? 'Ningún proveedor coincide con los filtros.' : 'Aún no tienes proveedores. Aparecen aquí cuando aceptas una cotización.'),
                );
              }
              return SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                sliver: SliverList.separated(
                  itemCount: filas.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, i) => _Proveedor(p: filas[i]),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _Proveedor extends ConsumerWidget {
  const _Proveedor({required this.p});
  final Proveedor p;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = Theme.of(context).textTheme;
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text(p.razonSocial, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
            if (p.plan != null) Insignia(p.plan!, tono: Tono.info),
          ]),
          Text(
            [if (p.rubro != null) p.rubro!, if (p.promedio != null) '★ ${p.promedio}', '${p.ordenes} ${p.ordenes == 1 ? 'orden' : 'órdenes'}', monto(p.total)].join(' · '),
            style: t.bodySmall?.copyWith(color: Colores.textoSuave),
          ),
          const Divider(),
          for (final d in p.detalle)
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(d.producto),
                  Text('${d.codigo} · ${entero(d.cantidad)} u. · ${monto(d.precio)} / ud', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
                ]),
              ),
              Tooltip(
                message: d.puedeRecomprar ? 'Recomprar' : 'El producto ya no está publicado.',
                child: TextButton(
                  onPressed: !d.puedeRecomprar
                      ? null
                      : () async {
                          final si = await confirmar(context,
                              titulo: 'Recomprar',
                              mensaje: 'Se enviará al fabricante una nueva cotización de «${d.producto}» por ${entero(d.cantidad)} u., como en ${d.codigo}. '
                                  'Cuenta en el límite mensual de tu plan.',
                              accion: 'Enviar cotización');
                          if (si && context.mounted && await ejecutar(context, () => ref.read(operacionProvider).recomprar(d.id)) && context.mounted) {
                            context.push(Rutas.modulo('mis_cotizaciones'));
                          }
                        },
                  child: const Text('Recomprar'),
                ),
              ),
            ]),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              icon: const Icon(Icons.chat_bubble_outline, size: 18),
              label: const Text('Escribir'),
              onPressed: () => abrirConversacion(context, ref, fabricanteId: p.id),
            ),
          ),
        ]),
      ),
    );
  }
}

/// Mis clientes (fabricante): compradores con los que tiene operaciones. El valor es el de su mercadería.
class PantallaClientes extends ConsumerStatefulWidget {
  const PantallaClientes({super.key});

  @override
  ConsumerState<PantallaClientes> createState() => _PantallaClientesState();
}

bool _activo(Cliente c) {
  final d = c.ultimaOrden == null ? null : DateTime.tryParse(c.ultimaOrden!);
  return d != null && DateTime.now().difference(d).inDays <= 90;
}

class _PantallaClientesState extends ConsumerState<PantallaClientes> {
  final _control = ControlFiltros<Cliente>(
    filtros: [
      Filtro(clave: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', valor: (c) => c.ciudad),
      Filtro(
        clave: 'frecuencia',
        etiqueta: 'Órdenes',
        todos: 'Cualquier cantidad de órdenes',
        valor: (c) => c.ordenes <= 1 ? 'una' : 'varias',
        opciones: const ['una', 'varias'],
        textoOpcion: (v) => v == 'una' ? 'Una orden' : 'Dos órdenes o más',
      ),
    ],
    tarjetas: [
      Tarjeta(clave: 'activos', etiqueta: 'Activos', icono: Icons.bolt, detalle: 'Compraron en los últimos 90 días', prueba: _activo),
      Tarjeta(clave: 'sin_pedidos', etiqueta: 'Sin pedidos recientes', icono: Icons.history, detalle: 'Más de 90 días sin comprar', prueba: (c) => !_activo(c)),
      Tarjeta(clave: 'frecuentes', etiqueta: 'Frecuentes', icono: Icons.repeat, detalle: 'Dos órdenes o más', prueba: (c) => c.ordenes >= 2),
      Tarjeta(
        clave: 'valor',
        etiqueta: 'Valor de tu mercadería',
        icono: Icons.payments_outlined,
        detalle: 'Según los filtros elegidos',
        valor: (l) => monto(l.fold<double>(0, (s, c) => s + c.valor)),
      ),
    ],
    texto: (c) => [c.razonSocial, c.ciudad],
  );

  @override
  void dispose() {
    _control.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final datos = ref.watch(clientesProvider);
    final t = Theme.of(context).textTheme;
    return Pantalla(
      titulo: 'Mis clientes',
      clave: 'mis_clientes',
      cuerpo: ListaConCarga(
        datos: datos,
        alActualizar: () => ref.refresh(clientesProvider.future),
        cabecera: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Text('Compradores con los que tienes operaciones. El valor es el de tu mercadería.', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          ),
          BarraFiltros<Cliente>(control: _control, datos: datos.value, placeholder: 'Buscar cliente o ciudad'),
        ]),
        contenido: (lista) => [
          ListenableBuilder(
            listenable: _control,
            builder: (context, _) {
              final filas = _control.aplicar(lista);
              if (filas.isEmpty) return SliverToBoxAdapter(child: EstadoVacio(_control.activos > 0 ? 'Ningún cliente coincide con los filtros.' : 'Sin clientes aún.'));
              return SliverList.separated(
                itemCount: filas.length,
                separatorBuilder: (_, _) => const Divider(height: 1),
                itemBuilder: (_, i) {
                  final c = filas[i];
                  return ListTile(
                    title: Text(c.razonSocial, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${c.ciudad ?? '—'} · ${c.ordenes} ${c.ordenes == 1 ? 'orden' : 'órdenes'} · última ${fecha(c.ultimaOrden)}'),
                    trailing: Text(monto(c.valor), style: const TextStyle(fontWeight: FontWeight.w700)),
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
