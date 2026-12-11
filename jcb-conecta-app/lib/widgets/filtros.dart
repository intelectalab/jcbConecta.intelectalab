import 'package:flutter/material.dart';

import '../core/tema.dart';

/// Filtros desplegables, búsqueda y tarjetas dinámicas de las listas (useFiltrosLista y BarraFiltros de la web).
/// Filtran en el teléfono la lista que ya envió la API.

/// Filtro desplegable: sus opciones salen de los valores presentes en la lista (o de [opciones]).
class Filtro<T> {
  const Filtro({required this.clave, required this.etiqueta, required this.todos, required this.valor, this.opciones, this.textoOpcion, this.ordenInverso = false});
  final String clave;
  final String etiqueta;
  final String todos; // texto de «sin filtro», p. ej. «Todos los estados»
  final String? Function(T) valor;
  final List<String>? opciones;
  final String Function(String)? textoOpcion; // texto visible de cada valor (p. ej. «2026-12» → «diciembre 2026»)
  final bool ordenInverso; // opciones de mayor a menor (meses: el más reciente primero)
}

/// Tarjeta dinámica: cuenta los elementos que cumplen [prueba] y, al tocarla, filtra por ella.
///
/// Con [suma], muestra la suma de ese monto en vez de la cantidad. Con [valor], es solo informativa: muestra lo que
/// devuelve (calculado sobre la lista filtrada) y no filtra al tocarla.
class Tarjeta<T> {
  const Tarjeta({required this.clave, required this.etiqueta, required this.icono, this.detalle, this.prueba = _todos, this.suma, this.formato, this.valor, this.detalleDe});
  final String clave;
  final String etiqueta;
  final IconData icono;
  final String? detalle;
  final bool Function(T) prueba;
  final num Function(T)? suma;
  final String Function(num)? formato; // formato de la suma (por defecto, entero)
  final String Function(List<T>)? valor;
  final String Function(List<T>)? detalleDe; // detalle que depende de la lista

  bool get filtra => valor == null;
}

bool _todos(Object? _) => true;

class ControlFiltros<T> extends ChangeNotifier {
  ControlFiltros({this.filtros = const [], this.tarjetas = const [], this.texto, String? tarjetaInicial}) : _tarjeta = tarjetaInicial;

  final List<Filtro<T>> filtros;
  final List<Tarjeta<T>> tarjetas;
  final List<String?> Function(T)? texto; // campos donde busca el texto

  String _busqueda = '';
  final Map<String, String> _elegidos = {};
  String? _tarjeta;

  String get busqueda => _busqueda;
  String? elegido(String clave) => _elegidos[clave];
  String? get tarjeta => _tarjeta;

  /// Filtros en uso: búsqueda, desplegables y tarjeta.
  int get activos => (_busqueda.trim().isNotEmpty ? 1 : 0) + _elegidos.length + (_tarjeta != null ? 1 : 0);

  /// Solo los desplegables, para el número del botón «Filtros».
  int get desplegablesActivos => _elegidos.length;

  set busqueda(String v) {
    _busqueda = v;
    notifyListeners();
  }

  void elegir(String clave, String? valor) {
    valor == null ? _elegidos.remove(clave) : _elegidos[clave] = valor;
    notifyListeners();
  }

  /// Tocar la tarjeta activa la desactiva. Las informativas no filtran.
  void elegirTarjeta(String clave) {
    if (tarjetas.any((t) => t.clave == clave && !t.filtra)) return;
    _tarjeta = _tarjeta == clave ? null : clave;
    notifyListeners();
  }

  void limpiar() {
    _busqueda = '';
    _elegidos.clear();
    _tarjeta = null;
    notifyListeners();
  }

  bool _pasaSinTarjeta(T x) {
    for (final f in filtros) {
      final e = _elegidos[f.clave];
      if (e != null && f.valor(x) != e) return false;
    }
    final q = sinTildes(_busqueda.trim());
    if (q.isNotEmpty && texto != null && !texto!(x).any((c) => sinTildes(c ?? '').contains(q))) return false;
    return true;
  }

  List<T> aplicar(List<T> lista) {
    final t = tarjetas.where((x) => x.clave == _tarjeta).firstOrNull;
    return lista.where((x) => _pasaSinTarjeta(x) && (t == null || t.prueba(x))).toList();
  }

  /// Conteo de cada tarjeta con los demás filtros aplicados (igual que la web).
  Map<String, int> conteos(List<T> lista) {
    final base = lista.where(_pasaSinTarjeta).toList();
    return {for (final t in tarjetas) t.clave: base.where(t.prueba).length};
  }

  /// Lista con los desplegables y la búsqueda aplicados, sin la tarjeta (base de las tarjetas).
  List<T> base(List<T> lista) => lista.where(_pasaSinTarjeta).toList();

  /// Lo que muestra la tarjeta: el valor propio, la suma o la cantidad.
  String valorDe(Tarjeta<T> t, List<T> lista) {
    final b = base(lista);
    if (t.valor != null) return t.valor!(b);
    final filas = b.where(t.prueba);
    if (t.suma != null) {
      final total = filas.fold<num>(0, (s, x) => s + t.suma!(x));
      return t.formato?.call(total) ?? '$total';
    }
    return '${filas.length}';
  }

  List<String> opcionesDe(Filtro<T> f, List<T> lista) {
    if (f.opciones != null) return f.opciones!;
    final valores = lista.map(f.valor).whereType<String>().where((v) => v.isNotEmpty).toSet().toList()..sort();
    return f.ordenInverso ? valores.reversed.toList() : valores;
  }
}

/// Búsqueda, botón «Filtros» (abre los desplegables) y tarjetas dinámicas en una fila desplazable.
class BarraFiltros<T> extends StatelessWidget {
  const BarraFiltros({super.key, required this.control, required this.datos, this.placeholder = 'Buscar', this.extra, this.extraActivos = 0, this.alLimpiarExtra});

  final ControlFiltros<T> control;
  final List<T>? datos; // null mientras carga: las tarjetas muestran «—»
  final String placeholder;
  /// Controles adicionales del panel de filtros (los que aplica la API, como en el catálogo).
  final List<Widget> Function(BuildContext)? extra;
  final int extraActivos;
  final VoidCallback? alLimpiarExtra;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: control,
      builder: (context, _) {
        final lista = datos ?? const [];
        final nFiltros = control.desplegablesActivos + extraActivos;
        final hayFiltros = control.filtros.isNotEmpty || extra != null;
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Row(children: [
              Expanded(child: _Busqueda(control: control, placeholder: placeholder)),
              if (hayFiltros) ...[
                const SizedBox(width: 8),
                Badge(
                  isLabelVisible: nFiltros > 0,
                  label: Text('$nFiltros'),
                  backgroundColor: Colores.dorado,
                  child: IconButton.filled(
                    tooltip: 'Filtros',
                    style: IconButton.styleFrom(backgroundColor: Colores.superficie, foregroundColor: Colores.texto, fixedSize: const Size(48, 48)),
                    icon: const Icon(Icons.tune),
                    onPressed: () => _abrirPanel(context),
                  ),
                ),
              ],
            ]),
          ),
          if (control.tarjetas.isNotEmpty)
            // Pocas chips: se construyen todas (una lista perezosa no crearía las que quedan fuera de la pantalla).
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 2),
              child: Row(children: [
                for (final t in control.tarjetas) ...[
                  if (t != control.tarjetas.first) const SizedBox(width: 8),
                  SizedBox(
                    height: 40,
                    child: _TarjetaDinamica(
                      tarjeta: t,
                      valor: datos == null ? '—' : control.valorDe(t, lista),
                      detalle: datos == null ? t.detalle : (t.detalleDe?.call(control.base(lista)) ?? t.detalle),
                      activa: control.tarjeta == t.clave,
                      alTocar: () => control.elegirTarjeta(t.clave),
                    ),
                  ),
                ],
              ]),
            ),
          if (control.activos + extraActivos > 0)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  icon: const Icon(Icons.filter_alt_off_outlined, size: 18),
                  label: const Text('Limpiar filtros'),
                  onPressed: () {
                    control.limpiar();
                    alLimpiarExtra?.call();
                  },
                ),
              ),
            ),
        ]);
      },
    );
  }

  void _abrirPanel(BuildContext context) => showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        isScrollControlled: true,
        builder: (context) => ListenableBuilder(
          listenable: control,
          builder: (context, _) => SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text('Filtros', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 12),
                for (final f in control.filtros) ...[
                  Desplegable<String>(
                    etiqueta: f.etiqueta,
                    valor: control.elegido(f.clave),
                    todos: f.todos,
                    opciones: {for (final o in control.opcionesDe(f, datos ?? const [])) o: f.textoOpcion?.call(o) ?? o},
                    alCambiar: (v) => control.elegir(f.clave, v),
                  ),
                  const SizedBox(height: 12),
                ],
                ...?extra?.call(context),
                const SizedBox(height: 4),
                FilledButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Ver resultados')),
              ]),
            ),
          ),
        ),
      );
}

/// Desplegable con la opción «todos» (null) al inicio.
class Desplegable<V> extends StatelessWidget {
  const Desplegable({super.key, required this.etiqueta, required this.valor, required this.opciones, required this.alCambiar, this.todos});

  final String etiqueta;
  final V? valor;
  final Map<V, String> opciones; // valor → texto
  final ValueChanged<V?> alCambiar;
  final String? todos; // sin «todos», el desplegable siempre tiene un valor

  @override
  Widget build(BuildContext context) {
    final valido = valor != null && opciones.containsKey(valor) ? valor : null;
    return DropdownButtonFormField<V?>(
      key: ValueKey('$etiqueta-$valido'),
      initialValue: valido,
      isExpanded: true,
      decoration: InputDecoration(labelText: etiqueta),
      items: [
        if (todos != null) DropdownMenuItem<V?>(value: null, child: Text(todos!)),
        for (final e in opciones.entries) DropdownMenuItem<V?>(value: e.key, child: Text(e.value, overflow: TextOverflow.ellipsis)),
      ],
      onChanged: alCambiar,
    );
  }
}

class _Busqueda extends StatefulWidget {
  const _Busqueda({required this.control, required this.placeholder});
  final ControlFiltros control;
  final String placeholder;

  @override
  State<_Busqueda> createState() => _BusquedaState();
}

class _BusquedaState extends State<_Busqueda> {
  late final _texto = TextEditingController(text: widget.control.busqueda);

  @override
  void didUpdateWidget(covariant _Busqueda old) {
    super.didUpdateWidget(old);
    // «Limpiar filtros» vacía la búsqueda.
    if (widget.control.busqueda != _texto.text) _texto.text = widget.control.busqueda;
  }

  @override
  void dispose() {
    _texto.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
        controller: _texto,
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          hintText: widget.placeholder,
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          // Píldora blanca sobre el fondo, como el buscador de una app.
          fillColor: Colores.superficie,
          contentPadding: const EdgeInsets.symmetric(vertical: 14),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(28), borderSide: BorderSide.none),
          enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(28), borderSide: BorderSide.none),
          focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(28), borderSide: const BorderSide(color: Colores.dorado, width: 1.5)),
          suffixIcon: _texto.text.isEmpty
              ? null
              : IconButton(
                  tooltip: 'Borrar búsqueda',
                  icon: const Icon(Icons.close),
                  onPressed: () {
                    _texto.clear();
                    widget.control.busqueda = '';
                  },
                ),
        ),
        onChanged: (v) => widget.control.busqueda = v,
      );
}

/// Tarjeta dinámica como chip: «Etiqueta  n». Activa, se rellena de azul noche. Las informativas (con valor) no se tocan.
class _TarjetaDinamica extends StatelessWidget {
  const _TarjetaDinamica({required this.tarjeta, required this.valor, this.detalle, required this.activa, required this.alTocar});
  final Tarjeta tarjeta;
  final String valor;
  final String? detalle;
  final bool activa;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final informativa = !tarjeta.filtra;
    final fondo = activa ? Colores.noche : (informativa ? Colores.avisoFondo : Colores.superficie);
    final texto = activa ? Colors.white : Colores.texto;
    return Semantics(
      button: !informativa,
      selected: activa,
      label: '${tarjeta.etiqueta}: $valor. ${detalle ?? ''}',
      excludeSemantics: true,
      child: Tooltip(
        message: detalle ?? tarjeta.etiqueta,
        child: Material(
          color: fondo,
          shape: const StadiumBorder(),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: informativa ? null : alTocar,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 6, 0),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(tarjeta.icono, size: 18, color: activa ? Colores.dorado : (informativa ? Colores.aviso : Colores.textoSuave)),
                const SizedBox(width: 6),
                Text(tarjeta.etiqueta, style: t.labelLarge?.copyWith(color: texto, fontWeight: FontWeight.w500)),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: activa ? Colors.white.withValues(alpha: 0.16) : (informativa ? Colors.white.withValues(alpha: 0.7) : Colores.superficieAlt),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(valor,
                      style: t.labelLarge?.copyWith(color: texto, fontWeight: FontWeight.w700, fontFeatures: const [FontFeature.tabularFigures()])),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// Texto en minúsculas y sin tildes, para buscar sin importar acentos (igual que la web).
String sinTildes(String texto) {
  const de = 'áéíóúüñàèìòù';
  const a = 'aeiouunaeiou';
  final b = StringBuffer();
  for (final c in texto.toLowerCase().split('')) {
    final i = de.indexOf(c);
    b.write(i >= 0 ? a[i] : c);
  }
  return b.toString();
}
