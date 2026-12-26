// Modelos de la API que usa la base de la app (APP-1). Los nombres de campo son los del backend.

class Usuario {
  const Usuario({
    required this.id,
    required this.nombre,
    required this.correo,
    this.rolClave,
    this.rolNombre,
    this.rolTipo,
    this.empresaTipo,
    this.razonSocial,
    this.dosPasosActivo = false,
    this.inactividadMinutos = 30,
  });

  factory Usuario.desdeJson(Map<String, dynamic> j) {
    final rol = j['rol'] as Map<String, dynamic>?;
    final empresa = j['empresa'] as Map<String, dynamic>?;
    return Usuario(
      id: j['id'] as int,
      nombre: j['nombre'] as String? ?? '',
      correo: j['correo'] as String? ?? '',
      rolClave: rol?['clave'] as String?,
      rolNombre: rol?['nombre'] as String?,
      rolTipo: rol?['tipo'] as String?,
      empresaTipo: empresa?['tipo'] as String?,
      razonSocial: empresa?['razon_social'] as String?,
      dosPasosActivo: j['dos_pasos_activo'] == true,
      inactividadMinutos: (j['inactividad_minutos'] as num?)?.toInt() ?? 30,
    );
  }

  final int id;
  final String nombre;
  final String correo;
  final String? rolClave;
  final String? rolNombre;
  final String? rolTipo;
  final String? empresaTipo; // 'comprador' | 'fabricante' | null (JCB)
  final String? razonSocial;
  final bool dosPasosActivo;
  final int inactividadMinutos;

  /// La app es para compradores y fabricantes (P-63).
  bool get esInterno => rolTipo == 'interno' || empresaTipo == null;
  bool get esComprador => empresaTipo == 'comprador';
  bool get esFabricante => empresaTipo == 'fabricante';

  String get iniciales {
    final partes = nombre.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).take(2);
    return partes.map((p) => p[0].toUpperCase()).join();
  }
}

class ItemMenu {
  const ItemMenu({required this.clave, required this.titulo, required this.ruta, required this.icono});

  factory ItemMenu.desdeJson(Map<String, dynamic> j) =>
      ItemMenu(clave: j['clave'] as String, titulo: j['titulo'] as String, ruta: j['ruta'] as String, icono: j['icono'] as String? ?? '');

  final String clave;
  final String titulo;
  final String ruta; // ruta de la web, por ejemplo /mis-ordenes
  final String icono; // nombre del icono lucide de la web
}

class SeccionMenu {
  const SeccionMenu({required this.titulo, required this.items});

  factory SeccionMenu.desdeJson(Map<String, dynamic> j) => SeccionMenu(
        titulo: j['seccion'] as String? ?? '',
        items: (j['items'] as List).map((i) => ItemMenu.desdeJson(i as Map<String, dynamic>)).toList(),
      );

  final String titulo;
  final List<ItemMenu> items;
}

/// Menú del rol (GET /menu): define qué módulos ve cada usuario.
class Menu {
  const Menu({required this.secciones});

  factory Menu.desdeJson(Map<String, dynamic> j) =>
      Menu(secciones: (j['secciones'] as List).map((s) => SeccionMenu.desdeJson(s as Map<String, dynamic>)).toList());

  final List<SeccionMenu> secciones;

  List<ItemMenu> get items => [for (final s in secciones) ...s.items];
  bool tiene(String clave) => items.any((i) => i.clave == clave);
  ItemMenu? item(String clave) => items.where((i) => i.clave == clave).firstOrNull;

  /// Módulo de una ruta de la web (por ejemplo, el enlace de una notificación).
  ItemMenu? itemDeRuta(String enlace) {
    // El enlace puede traer el registro que abre la web (?abrir=12): aquí se usa solo la ruta.
    final ruta = enlace.split('?').first;
    final candidatos = items.where((i) => ruta == i.ruta || ruta.startsWith('${i.ruta}/')).toList()
      ..sort((a, b) => b.ruta.length.compareTo(a.ruta.length));
    return candidatos.firstOrNull;
  }
}

class Notificacion {
  const Notificacion({required this.id, required this.texto, this.enlace, this.leida = false, this.creada});

  factory Notificacion.desdeJson(Map<String, dynamic> j) => Notificacion(
        id: j['id'],
        texto: j['texto'] as String? ?? '',
        enlace: j['enlace'] as String?,
        leida: j['leida_at'] != null,
        creada: j['created_at'] as String?,
      );

  final Object id;
  final String texto;
  final String? enlace;
  final bool leida;
  final String? creada;
}

class Notificaciones {
  const Notificaciones({this.noLeidas = 0, this.items = const []});

  factory Notificaciones.desdeJson(Map<String, dynamic> j) => Notificaciones(
        noLeidas: (j['no_leidas'] as num?)?.toInt() ?? 0,
        items: (j['items'] as List? ?? const []).map((n) => Notificacion.desdeJson(n as Map<String, dynamic>)).toList(),
      );

  final int noLeidas;
  final List<Notificacion> items;
}

/// Autoayuda de una pantalla: { proposito, tareas: [{titulo, pasos}], preguntas: [{pregunta, respuesta}] }.
class Ayuda {
  const Ayuda({required this.proposito, this.tareas = const [], this.preguntas = const []});

  factory Ayuda.desdeJson(Map<String, dynamic> j) => Ayuda(
        proposito: j['proposito'] as String? ?? '',
        tareas: (j['tareas'] as List? ?? const [])
            .map((t) => (titulo: t['titulo'] as String, pasos: (t['pasos'] as List).cast<String>()))
            .toList(),
        preguntas: (j['preguntas'] as List? ?? const [])
            .map((p) => (pregunta: p['pregunta'] as String, respuesta: p['respuesta'] as String))
            .toList(),
      );

  final String proposito;
  final List<({String titulo, List<String> pasos})> tareas;
  final List<({String pregunta, String respuesta})> preguntas;
}
