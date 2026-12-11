import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errores.dart';
import '../../core/formato.dart';
import '../../core/tema.dart';
import '../../datos/modelos.dart';
import '../../estado/auth.dart';
import '../../estado/datos.dart';
import '../../rutas.dart';
import '../../widgets/comunes.dart';
import '../../widgets/marco.dart';

/// Inicio del comprador y del fabricante (views/panel/Inicio.jsx de la web): indicadores, accesos y Recomienda y gana.
class PantallaInicio extends ConsumerWidget {
  const PantallaInicio({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final datos = ref.watch(inicioProvider);
    final menu = ref.watch(menuProvider).value;
    final usuario = ref.watch(sesionProvider).usuario;
    final subir = menu?.item('mis_productos');
    return Pantalla(
      // APP-9: el saludo es el título, como en las apps.
      titulo: 'Hola, ${primerNombre(usuario?.nombre)}',
      clave: 'inicio',
      boton: usuario?.esFabricante == true && subir != null
          ? FloatingActionButton.extended(heroTag: null, onPressed: () => abrirModulo(context, subir), icon: const Icon(Icons.add), label: const Text('Subir producto'))
          : null,
      alActualizar: () async {
        ref.invalidate(inicioProvider);
        ref.read(notificacionesProvider.notifier).actualizar();
        await ref.read(inicioProvider.future);
      },
      cuerpo: datos.when(
        loading: () => const Cargando(),
        error: (e, _) => MensajeError(mensaje: mensajeError(e), alReintentar: () => ref.invalidate(inicioProvider)),
        data: (d) {
          // Los indicadores llevan a la pantalla del detalle, si el menú del usuario la incluye.
          VoidCallback? irA(String clave) {
            final item = menu?.item(clave);
            return item == null ? null : () => abrirModulo(context, item);
          }

          final accesos = _Accesos(items: [for (final i in menu?.items ?? const <ItemMenu>[]) if (!esPestana(i.clave) && !_fuera.contains(i.clave)) i]);
          return d['tipo'] == 'comprador' ? _InicioComprador(d: d, irA: irA, accesos: accesos) : _InicioFabricante(d: d, irA: irA, accesos: accesos);
        },
      ),
    );
  }
}

typedef _IrA = VoidCallback? Function(String clave);

/// Módulos que no van en los accesos rápidos: ya están en la pestaña Cuenta.
const _fuera = {'cuenta', 'ayuda', 'membresia', 'verificacion', 'perfil_fabricante'};

/// Accesos rápidos: íconos redondos con su nombre, deslizables, como en las apps.
class _Accesos extends StatelessWidget {
  const _Accesos({required this.items});
  final List<ItemMenu> items;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    final t = Theme.of(context).textTheme;
    return SizedBox(
      height: 96,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: items.length,
        separatorBuilder: (_, _) => const SizedBox(width: 2),
        itemBuilder: (context, i) => SizedBox(
          width: 90,
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => abrirModulo(context, items[i]),
            child: Column(children: [
              const SizedBox(height: 4),
              Container(
                width: 52,
                height: 52,
                decoration: const BoxDecoration(color: Colores.superficie, shape: BoxShape.circle),
                child: Icon(iconoDe(items[i].icono), color: Colores.noche),
              ),
              const SizedBox(height: 6),
              Text(items[i].titulo, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis, style: t.labelSmall?.copyWith(height: 1.15)),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Ocupa también el margen lateral de la lista (para que los accesos se deslicen de borde a borde).
class _AnchoCompleto extends StatelessWidget {
  const _AnchoCompleto({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, c) => SizedBox(
          height: 96,
          child: OverflowBox(maxWidth: c.maxWidth + 32, minWidth: c.maxWidth + 32, child: child),
        ),
      );
}

/// Buscador de inicio: abre el catálogo.
class _Buscador extends StatelessWidget {
  const _Buscador({required this.alTocar, required this.texto});
  final VoidCallback? alTocar;
  final String texto;

  @override
  Widget build(BuildContext context) => Material(
        color: Colores.superficie,
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: alTocar,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
            child: Row(children: [
              const Icon(Icons.search, color: Colores.textoSuave),
              const SizedBox(width: 12),
              Expanded(child: Text(texto, style: Theme.of(context).textTheme.bodyLarge?.copyWith(color: Colores.textoSuave))),
            ]),
          ),
        ),
      );
}

class _InicioComprador extends StatelessWidget {
  const _InicioComprador({required this.d, required this.irA, required this.accesos});
  final Map<String, dynamic> d;
  final _IrA irA;
  final Widget accesos;

  @override
  Widget build(BuildContext context) {
    final i = d['indicadores'] as Map<String, dynamic>;
    final empresa = d['empresa'] as Map<String, dynamic>;
    final favoritos = (d['favoritos'] as List).cast<Map<String, dynamic>>();
    final recomendados = (d['recomendados'] as List).cast<Map<String, dynamic>>();
    final ordenes = (d['ordenes'] as List).cast<Map<String, dynamic>>();
    final porAceptar = (d['por_aceptar'] as List).cast<Map<String, dynamic>>();
    final t = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
      children: [
        Text([empresa['razon_social'], empresa['ciudad']].whereType<String>().join(' · '), style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 14),
        _Buscador(alTocar: irA('catalogo'), texto: 'Buscar productos o fabricantes'),
        const SizedBox(height: 14),
        _AnchoCompleto(child: accesos),
        const SizedBox(height: 8),
        _Grilla(children: [
          TarjetaIndicador(
            etiqueta: 'Cotizaciones del mes',
            icono: Icons.description_outlined,
            valor: '${i['cotizaciones_mes']}${i['limite'] != null ? ' / ${i['limite']}' : ''}',
            detalle: 'Plan ${i['plan']}',
            alTocar: irA('mis_cotizaciones'),
          ),
          TarjetaIndicador(
            etiqueta: 'Órdenes en curso',
            icono: Icons.verified_user_outlined,
            valor: '${i['ordenes_en_curso']}',
            detalle: '${i['ordenes']} en total',
            alTocar: irA('mis_ordenes'),
            tono: Colores.info,
          ),
          TarjetaIndicador(
            tono: Colores.aviso,
            etiqueta: 'Por aceptar',
            icono: Icons.sell_outlined,
            valor: '${i['por_aceptar']}',
            detalle: 'Cotizaciones respondidas',
            alTocar: irA('mis_cotizaciones'),
          ),
          TarjetaIndicador(
            etiqueta: 'Anticipos',
            icono: Icons.payments_outlined,
            valor: monto(i['anticipos_activos'] as num?),
            detalle: 'Activos',
            alTocar: irA('mis_anticipos'),
            tono: Colores.exito,
          ),
        ]),
        const SizedBox(height: 16),
        _Referidos(r: d['referidos'] as Map<String, dynamic>, irA: irA),
        const SizedBox(height: 16),
        Bloque(titulo: 'Mis compras por mes (US\$)', hijo: _GraficoMeses(serie: d['compras_por_mes'] as List)),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Mis favoritos',
          accion: TextButton(onPressed: irA('favoritos'), child: const Text('Ver todos')),
          hijo: favoritos.isEmpty
              ? const EstadoVacio('Sin favoritos aún.')
              : Column(children: [for (final p in favoritos) _FilaProducto(p: p, detalle: '${(p['fabricante'] as Map)['razon_social']} · ${monto(p['precio'] as num?)}')]),
        ),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Recomendados para ti',
          accion: TextButton(onPressed: irA('recomendados'), child: const Text('Ver todos')),
          hijo: recomendados.isEmpty
              ? const EstadoVacio('Aún no hay productos publicados.')
              : Column(children: [
                  for (final p in recomendados)
                    _FilaProducto(p: p, detalle: '${(p['fabricante'] as Map)['razon_social']} · ${monto(p['precio'] as num?)} · mín. ${entero(p['pedido_minimo'] as num?)} u.'),
                ]),
        ),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Mis órdenes',
          accion: ordenes.length < (i['ordenes'] as num) ? TextButton(onPressed: irA('mis_ordenes'), child: Text('Ver las ${i['ordenes']}')) : null,
          hijo: ordenes.isEmpty
              ? const EstadoVacio('Sin órdenes.')
              : Column(children: [
                  for (final o in ordenes)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      onTap: irA('mis_ordenes'),
                      title: Text('${o['codigo']} · ${o['producto']}', style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      subtitle: Text('${o['logistica'] ?? ''}'),
                      trailing: BarraAvance(hito: (o['hito'] as num?)?.toInt() ?? 0, ancho: 72),
                    ),
                ]),
        ),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Cotizaciones por responder',
          accion: porAceptar.length < (i['por_aceptar'] as num) ? TextButton(onPressed: irA('mis_cotizaciones'), child: Text('Ver las ${i['por_aceptar']}')) : null,
          hijo: porAceptar.isEmpty
              ? const EstadoVacio('Nada pendiente.')
              : Column(children: [
                  for (final q in porAceptar)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${q['codigo']} · ${q['producto']}', style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      subtitle: Text('Oferta ${monto(q['precio'] as num?)} · ${q['plazo_dias']} días'),
                      trailing: FilledButton(onPressed: irA('mis_cotizaciones'), child: const Text('Revisar')),
                    ),
                ]),
        ),
      ],
    );
  }
}

class _InicioFabricante extends StatelessWidget {
  const _InicioFabricante({required this.d, required this.irA, required this.accesos});
  final Map<String, dynamic> d;
  final _IrA irA;
  final Widget accesos;

  @override
  Widget build(BuildContext context) {
    final i = d['indicadores'] as Map<String, dynamic>;
    final empresa = d['empresa'] as Map<String, dynamic>;
    final plan = d['plan'] as Map<String, dynamic>;
    final calificacion = i['calificacion'] as Map<String, dynamic>;
    final masVistos = (d['mas_vistos'] as List).cast<Map<String, dynamic>>();
    final solicitudes = (d['solicitudes'] as List).cast<Map<String, dynamic>>();
    final productos = (i['productos'] as num).toInt();
    final limite = (i['limite_productos'] as num?)?.toInt();
    final promedio = calificacion['promedio'] as num?;
    final t = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
      children: [
        Text([empresa['razon_social'], empresa['rubro'], empresa['punto_produccion']].whereType<String>().join(' · '), style: t.bodyMedium?.copyWith(color: Colores.textoSuave)),
        const SizedBox(height: 14),
        _AnchoCompleto(child: accesos),
        const SizedBox(height: 8),
        _Grilla(children: [
          TarjetaIndicador(etiqueta: 'Solicitudes nuevas', icono: Icons.description_outlined, valor: '${i['solicitudes']}', detalle: 'Por cotizar', alTocar: irA('solicitudes')),
          TarjetaIndicador(
            etiqueta: 'Órdenes activas',
            icono: Icons.verified_user_outlined,
            valor: '${i['ordenes_activas']}',
            detalle: '${i['ordenes']} en total',
            alTocar: irA('mis_ordenes'),
            tono: Colores.info,
          ),
          TarjetaIndicador(
            etiqueta: 'Productos',
            icono: Icons.inventory_2_outlined,
            valor: '$productos${limite != null ? ' / $limite' : ''}',
            detalle: 'Plan ${i['plan']}',
            alTocar: irA('mis_productos'),
            tono: Colores.exito,
          ),
          TarjetaIndicador(
            etiqueta: 'Calificación',
            icono: Icons.star_outline,
            valor: promedio == null || promedio == 0 ? '—' : promedio.toStringAsFixed(1),
            detalle: '${calificacion['entregados']} pedidos entregados',
            tono: Colores.aviso,
          ),
        ]),
        const SizedBox(height: 16),
        _Referidos(r: d['referidos'] as Map<String, dynamic>, irA: irA),
        const SizedBox(height: 16),
        Bloque(titulo: 'Ventas por mes (US\$)', hijo: _GraficoMeses(serie: d['ventas_por_mes'] as List)),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Mis productos más vistos',
          accion: Text('Este mes', style: t.bodySmall?.copyWith(color: Colores.textoSuave)),
          hijo: masVistos.isEmpty
              ? const EstadoVacio('Sube tu primer producto.')
              : Column(children: [
                  for (final p in masVistos)
                    _FilaProducto(p: p, detalle: '${p['vistas']} vistas este mes', final_: Text('${p['cotizaciones']} cotiz.', style: t.bodySmall)),
                ]),
        ),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Solicitudes por cotizar',
          accion: solicitudes.length < (i['solicitudes'] as num) ? TextButton(onPressed: irA('solicitudes'), child: Text('Ver las ${i['solicitudes']}')) : null,
          hijo: solicitudes.isEmpty
              ? const EstadoVacio('No tienes solicitudes pendientes.')
              : Column(children: [
                  for (final q in solicitudes)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${q['codigo']} · ${q['producto']}', style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      subtitle: Text('${entero(q['cantidad'] as num?)} u. · ${q['ciudad'] ?? ''}'),
                      trailing: FilledButton(onPressed: irA('solicitudes'), child: const Text('Cotizar')),
                    ),
                ]),
        ),
        const SizedBox(height: 16),
        Bloque(
          titulo: 'Uso de tu plan ${plan['nombre']}',
          hijo: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            _Par('Productos', '$productos${limite != null ? ' / $limite' : ''}'),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(3),
              child: LinearProgressIndicator(
                value: limite == null || limite == 0 ? 0 : (productos / limite).clamp(0, 1).toDouble(),
                minHeight: 6,
                color: Colores.noche,
                backgroundColor: Colores.superficieAlt,
              ),
            ),
            const SizedBox(height: 10),
            _Par('Duración máxima de video', duracion((plan['video_max_segundos'] as num?)?.toInt())),
            _Par('Nivel de recomendación', '${plan['nivel_recomendacion'] ?? '—'} / 3'),
            _Par('Calificación', promedio == null || promedio == 0 ? 'Sin opiniones' : '${promedio.toStringAsFixed(1)} · ${calificacion['opiniones']} opiniones'),
            const SizedBox(height: 8),
            Align(alignment: Alignment.centerLeft, child: OutlinedButton(onPressed: irA('membresia'), child: const Text('Ver planes'))),
          ]),
        ),
      ],
    );
  }
}

/// Dos columnas de indicadores.
class _Grilla extends StatelessWidget {
  const _Grilla({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, c) {
        final ancho = (c.maxWidth - 12) / 2;
        return Wrap(spacing: 12, runSpacing: 12, children: [for (final h in children) SizedBox(width: ancho, child: h)]);
      });
}

class _Par extends StatelessWidget {
  const _Par(this.etiqueta, this.valor);
  final String etiqueta;
  final String valor;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(children: [Expanded(child: Text(etiqueta)), Text(valor, style: const TextStyle(fontWeight: FontWeight.w600))]),
      );
}

class _FilaProducto extends StatelessWidget {
  const _FilaProducto({required this.p, required this.detalle, this.final_});
  final Map<String, dynamic> p;
  final String detalle;
  final Widget? final_;

  @override
  Widget build(BuildContext context) => ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Miniatura(p['imagen'] as String?),
        title: Text('${p['nombre']}', style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        subtitle: Text(detalle),
        trailing: final_,
      );
}

/// Aviso del programa Recomienda y gana (BannerReferidos de la web).
class _Referidos extends StatelessWidget {
  const _Referidos({required this.r, required this.irA});
  final Map<String, dynamic> r;
  final _IrA irA;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final nivel = r['nivel'] as Map<String, dynamic>;
    final proximo = r['proximo'] as Map<String, dynamic>?;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (r['premio_hasta'] != null) ...[
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: Colores.avisoFondo, borderRadius: BorderRadius.circular(16)),
          child: Text.rich(
            TextSpan(style: t.bodyMedium?.copyWith(color: Colores.aviso), children: [
              const TextSpan(text: 'Tienes el plan '),
              TextSpan(text: '${r['plan']}', style: const TextStyle(fontWeight: FontWeight.w700)),
              const TextSpan(text: ' como premio por tus recomendaciones hasta el '),
              TextSpan(text: fecha(r['premio_hasta'] as String?), style: const TextStyle(fontWeight: FontWeight.w700)),
              const TextSpan(text: '. Después volverás a tu plan '),
              TextSpan(text: '${r['plan_base']}', style: const TextStyle(fontWeight: FontWeight.w700)),
              const TextSpan(text: '.'),
            ]),
          ),
        ),
        const SizedBox(height: 12),
      ],
      Card(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 14, 8, 6),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(color: Colores.avisoFondo, shape: BoxShape.circle),
                child: const Icon(Icons.card_giftcard, color: Colores.aviso),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Recomienda y gana', style: t.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  Text(
                    '${r['puntos']} puntos · nivel ${nivel['nivel']} · ${nivel['calificados']} referidos calificados'
                    '${proximo != null ? ' · te faltan ${proximo['faltan']} pts para «${proximo['nombre']}»' : ''}',
                    style: t.bodySmall?.copyWith(color: Colores.textoSuave),
                  ),
                ]),
              ),
            ]),
            Align(alignment: Alignment.centerRight, child: TextButton(onPressed: irA('recomienda'), child: const Text('Ver programa'))),
          ]),
        ),
      ),
    ]);
  }
}

/// Barras de los últimos meses (GraficoBarras de la web).
class _GraficoMeses extends StatelessWidget {
  const _GraficoMeses({required this.serie});
  final List serie;

  @override
  Widget build(BuildContext context) {
    final puntos = serie.cast<Map<String, dynamic>>();
    final maximo = puntos.fold<double>(0, (m, p) => (p['valor'] as num).toDouble() > m ? (p['valor'] as num).toDouble() : m);
    if (maximo == 0) return const EstadoVacio('Sin movimientos en los últimos meses.');
    return SizedBox(
      height: 180,
      child: BarChart(
        BarChartData(
          maxY: maximo * 1.15,
          gridData: FlGridData(show: true, drawVerticalLine: false, horizontalInterval: maximo / 2, getDrawingHorizontalLine: (_) => const FlLine(color: Colores.borde, strokeWidth: 1)),
          borderData: FlBorderData(show: false),
          titlesData: FlTitlesData(
            topTitles: const AxisTitles(),
            rightTitles: const AxisTitles(),
            leftTitles: const AxisTitles(),
            bottomTitles: AxisTitles(
              sideTitles: SideTitles(
                showTitles: true,
                getTitlesWidget: (x, _) => Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(mesCorto(puntos[x.toInt()]['mes'] as String), style: Theme.of(context).textTheme.bodySmall),
                ),
              ),
            ),
          ),
          barTouchData: BarTouchData(
            touchTooltipData: BarTouchTooltipData(getTooltipItem: (g, _, barra, _) => BarTooltipItem(monto(barra.toY), const TextStyle(color: Colors.white))),
          ),
          barGroups: [
            for (var i = 0; i < puntos.length; i++)
              BarChartGroupData(x: i, barRods: [
                BarChartRodData(toY: (puntos[i]['valor'] as num).toDouble(), color: Colores.dorado, width: 18, borderRadius: BorderRadius.circular(3)),
              ]),
          ],
        ),
      ),
    );
  }
}

