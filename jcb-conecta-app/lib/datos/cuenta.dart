// Modelos de cuenta y red (APP-5): seguridad, preferencias, membresía, Recomienda y gana, verificación,
// ayuda y soporte, y crear cuenta. Los nombres de campo son los del backend.

num? _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) : null);
int _int(Object? v, [int porDefecto = 0]) => _num(v)?.toInt() ?? porDefecto;
List<Map<String, dynamic>> _lista(Object? v) => v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];
Map<String, dynamic> _mapa(Object? v) => v is Map<String, dynamic> ? v : const {};
String? _texto(Object? v) => v?.toString();

// ---------- Mi cuenta y seguridad ----------

class SesionActiva {
  const SesionActiva({required this.id, required this.dispositivo, this.ip, this.actividad, this.actual = false});

  factory SesionActiva.desdeJson(Map<String, dynamic> j) => SesionActiva(
        id: _int(j['id']),
        dispositivo: j['dispositivo'] as String? ?? 'Dispositivo desconocido',
        ip: j['ip'] as String?,
        actividad: j['actividad_at'] as String?,
        actual: j['actual'] == true,
      );

  final int id;
  final String dispositivo;
  final String? ip;
  final String? actividad;
  final bool actual;
}

class PreferenciaAviso {
  const PreferenciaAviso({required this.evento, required this.etiqueta, this.app = true, this.correo = true});

  factory PreferenciaAviso.desdeJson(Map<String, dynamic> j) =>
      PreferenciaAviso(evento: j['evento'] as String? ?? '', etiqueta: j['etiqueta'] as String? ?? '', app: j['app'] != false, correo: j['correo'] != false);

  final String evento;
  final String etiqueta;
  final bool app;
  final bool correo;

  PreferenciaAviso copiar({bool? app, bool? correo}) => PreferenciaAviso(evento: evento, etiqueta: etiqueta, app: app ?? this.app, correo: correo ?? this.correo);
  Map<String, dynamic> get json => {'evento': evento, 'app': app, 'correo': correo};
}

class Direccion {
  const Direccion({required this.id, required this.nombre, this.direccion, this.principal = false});

  factory Direccion.desdeJson(Map<String, dynamic> j) =>
      Direccion(id: _int(j['id']), nombre: j['nombre'] as String? ?? '', direccion: j['direccion'] as String?, principal: j['principal'] == true || j['principal'] == 1);

  final int id;
  final String nombre;
  final String? direccion;
  final bool principal;
}

/// Configuración de la verificación en dos pasos: la clave y el enlace otpauth para la app autenticadora.
class ConfigDosPasos {
  const ConfigDosPasos({required this.secreto, required this.otpauth});

  factory ConfigDosPasos.desdeJson(Map<String, dynamic> j) => ConfigDosPasos(secreto: j['secreto'] as String? ?? '', otpauth: j['otpauth'] as String? ?? '');

  final String secreto;
  final String otpauth;
}

class Privacidad {
  const Privacidad({required this.version, required this.texto, this.aceptadoAt});

  factory Privacidad.desdeJson(Map<String, dynamic> j) =>
      Privacidad(version: _texto(j['version']) ?? '', texto: j['texto'] as String? ?? '', aceptadoAt: j['aceptado_at'] as String?);

  final String version;
  final String texto;
  final String? aceptadoAt;
}

/// P-79: lo que falta cerrar antes de eliminar la cuenta (GET /cuenta/eliminar).
class EstadoEliminacion {
  const EstadoEliminacion({required this.puede, required this.pendientes});

  factory EstadoEliminacion.desdeJson(Map<String, dynamic> j) => EstadoEliminacion(
        puede: j['puede'] == true,
        pendientes: [
          for (final p in (j['pendientes'] as List? ?? const []).whereType<Map<String, dynamic>>()) '${p['cantidad']} ${p['texto']}',
        ],
      );

  final bool puede;
  final List<String> pendientes;
}

/// P-80: política de privacidad completa (GET /publico/privacidad).
class PoliticaPrivacidad {
  const PoliticaPrivacidad({required this.titulo, required this.actualizada, required this.borrador, required this.secciones, required this.contacto});

  factory PoliticaPrivacidad.desdeJson(Map<String, dynamic> j) {
    final r = j['responsable'] as Map<String, dynamic>? ?? const {};
    return PoliticaPrivacidad(
      titulo: j['titulo'] as String? ?? 'Política de privacidad',
      actualizada: j['actualizada'] as String?,
      borrador: j['borrador'] == true,
      secciones: [
        for (final s in (j['secciones'] as List? ?? const []).whereType<Map<String, dynamic>>())
          (titulo: s['titulo'] as String? ?? '', parrafos: [for (final p in (s['parrafos'] as List? ?? const [])) '$p']),
      ],
      contacto: ['${r['nombre'] ?? ''} · RUC ${r['ruc'] ?? ''}', '${r['direccion'] ?? ''} · ${r['correo'] ?? ''}'],
    );
  }

  final String titulo;
  final String? actualizada;
  final bool borrador;
  final List<({String titulo, List<String> parrafos})> secciones;
  final List<String> contacto;
}

// ---------- Membresía ----------

class Plan {
  const Plan({
    required this.id,
    required this.nombre,
    this.precioSinImpuesto,
    this.moneda = 'USD',
    this.limiteCotizacionesMes,
    this.limiteProductos,
    this.videoMaxSegundos,
    this.nivelRecomendacion,
    this.recomendaciones,
    this.capacidadMensual,
    this.descripcion,
  });

  factory Plan.desdeJson(Map<String, dynamic> j) => Plan(
        id: _int(j['id']),
        nombre: j['nombre'] as String? ?? '',
        precioSinImpuesto: _num(j['precio_sin_impuesto'])?.toDouble(),
        moneda: j['moneda'] as String? ?? 'USD',
        limiteCotizacionesMes: _num(j['limite_cotizaciones_mes'])?.toInt(),
        limiteProductos: _num(j['limite_productos'])?.toInt(),
        videoMaxSegundos: _num(j['video_max_segundos'])?.toInt(),
        nivelRecomendacion: _texto(j['nivel_recomendacion']),
        recomendaciones: _texto(j['recomendaciones']),
        capacidadMensual: _num(j['capacidad_mensual'])?.toInt(),
        descripcion: j['descripcion'] as String?,
      );

  final int id;
  final String nombre;
  final double? precioSinImpuesto;
  final String moneda;
  final int? limiteCotizacionesMes;
  final int? limiteProductos;
  final int? videoMaxSegundos;
  final String? nivelRecomendacion;
  final String? recomendaciones;
  final int? capacidadMensual;
  final String? descripcion;
}

class Membresia {
  const Membresia({required this.planActualId, this.premioHasta, this.planBase, this.planes = const [], this.solicitudPendiente});

  factory Membresia.desdeJson(Map<String, dynamic> j) {
    final s = j['solicitud_pendiente'];
    return Membresia(
      planActualId: _int(j['plan_actual_id']),
      premioHasta: j['premio_hasta'] as String?,
      planBase: j['plan_base'] as String?,
      planes: _lista(j['planes']).map(Plan.desdeJson).toList(),
      solicitudPendiente: s is Map ? (plan: _texto(s['plan']) ?? '', fecha: _texto(s['fecha'])) : null,
    );
  }

  final int planActualId;
  final String? premioHasta; // plan superior por un premio de Recomienda y gana
  final String? planBase;
  final List<Plan> planes;
  final ({String plan, String? fecha})? solicitudPendiente;

  Plan? get actual => planes.where((p) => p.id == planActualId).firstOrNull;
}

// ---------- Recomienda y gana ----------

class Referido {
  const Referido({required this.id, required this.nombre, required this.tipo, this.contacto, required this.estado, this.puntos = 0, this.fecha});

  factory Referido.desdeJson(Map<String, dynamic> j) => Referido(
        id: _int(j['id']),
        nombre: j['nombre'] as String? ?? '',
        tipo: j['tipo'] as String? ?? '',
        contacto: j['contacto'] as String?,
        estado: j['estado'] as String? ?? '',
        puntos: _int(j['puntos']),
        fecha: j['fecha'] as String?,
      );

  final int id;
  final String nombre;
  final String tipo; // Comprador | Fabricante
  final String? contacto;
  final String estado;
  final int puntos;
  final String? fecha;
}

class Premio {
  const Premio({required this.id, required this.nombre, required this.puntos, this.tipo, this.meses, this.dias});

  factory Premio.desdeJson(Map<String, dynamic> j) =>
      Premio(id: _int(j['id']), nombre: j['nombre'] as String? ?? '', puntos: _int(j['puntos']), tipo: j['tipo'] as String?, meses: _num(j['meses'])?.toInt(), dias: _num(j['dias'])?.toInt());

  final int id;
  final String nombre;
  final int puntos;
  final String? tipo; // upgrade | …
  final int? meses;
  final int? dias;
}

class Recomienda {
  const Recomienda({
    required this.codigo,
    required this.enlace,
    this.puntos = 0,
    this.nivel = '',
    this.calificados = 0,
    this.siguiente,
    this.puntosComprador = 0,
    this.puntosFabricante = 0,
    this.vencimientoMeses,
    this.plan,
    this.planBase,
    this.premioHasta,
    this.referidos = const [],
    this.premios = const [],
    this.canjes = const [],
  });

  factory Recomienda.desdeJson(Map<String, dynamic> j) {
    final n = _mapa(j['nivel']);
    return Recomienda(
      codigo: _texto(j['codigo']) ?? '',
      enlace: j['enlace'] as String? ?? '',
      puntos: _int(j['puntos']),
      nivel: n['nivel'] as String? ?? '',
      calificados: _int(n['calificados']),
      siguiente: _num(n['siguiente'])?.toInt(),
      puntosComprador: _int(j['puntos_comprador']),
      puntosFabricante: _int(j['puntos_fabricante']),
      vencimientoMeses: _num(j['vencimiento_meses'])?.toInt(),
      plan: j['plan'] as String?,
      planBase: j['plan_base'] as String?,
      premioHasta: j['premio_hasta'] as String?,
      referidos: _lista(j['referidos']).map(Referido.desdeJson).toList(),
      premios: _lista(j['premios']).map(Premio.desdeJson).toList(),
      canjes: _lista(j['canjes'])
          .map((c) => (premio: _texto(c['premio']) ?? '', puntos: _int(c['puntos']), fecha: _texto(c['fecha']), vigenteHasta: _texto(c['vigente_hasta']), estado: _texto(c['estado']) ?? ''))
          .toList(),
    );
  }

  final String codigo;
  final String enlace;
  final int puntos;
  final String nivel;
  final int calificados;
  final int? siguiente; // calificados que faltan para el siguiente nivel (umbral)
  final int puntosComprador;
  final int puntosFabricante;
  final int? vencimientoMeses;
  final String? plan;
  final String? planBase;
  final String? premioHasta;
  final List<Referido> referidos;
  final List<Premio> premios;
  final List<({String premio, int puntos, String? fecha, String? vigenteHasta, String estado})> canjes;
}

// ---------- Verificación y documentos ----------

class DocumentoEmpresa {
  const DocumentoEmpresa({required this.clave, required this.tipo, this.documentoId, this.nombre, this.estado, this.subidoAt});

  factory DocumentoEmpresa.desdeJson(Map<String, dynamic> j) {
    final d = j['documento'];
    return DocumentoEmpresa(
      clave: j['clave'] as String? ?? '',
      tipo: j['tipo'] as String? ?? '',
      documentoId: d is Map ? _num(d['id'])?.toInt() : null,
      nombre: d is Map ? _texto(d['nombre']) : null,
      estado: d is Map ? _texto(d['estado']) : null,
      subidoAt: d is Map ? _texto(d['subido_at']) : null,
    );
  }

  final String clave;
  final String tipo; // nombre del tipo de documento
  final int? documentoId;
  final String? nombre;
  final String? estado;
  final String? subidoAt;

  bool get cargado => documentoId != null;
}

class Verificacion {
  const Verificacion({this.estado = '', this.documentos = const [], this.documentosVerificados = false, this.criterios = const []});

  factory Verificacion.desdeJson(Map<String, dynamic> j) => Verificacion(
        estado: j['estado'] as String? ?? '',
        documentos: _lista(j['documentos']).map(DocumentoEmpresa.desdeJson).toList(),
        documentosVerificados: j['documentos_verificados'] == true,
        criterios: _lista(j['criterios']).map((c) => (nombre: _texto(c['nombre']) ?? '', puntaje: _num(c['puntaje'])?.toInt())).toList(),
      );

  final String estado;
  final List<DocumentoEmpresa> documentos;
  final bool documentosVerificados;
  final List<({String nombre, int? puntaje})> criterios;
}

// ---------- Ayuda y soporte ----------

class Ticket {
  const Ticket({required this.id, required this.codigo, required this.asunto, required this.estado, this.fecha, this.mensajes = const []});

  factory Ticket.desdeJson(Map<String, dynamic> j) => Ticket(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        asunto: j['asunto'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        fecha: j['fecha'] as String?,
        mensajes: _lista(j['mensajes'])
            .map((m) => (id: _int(m['id']), deJcb: m['de_jcb'] == true || m['de_jcb'] == 1, mensaje: _texto(m['mensaje']) ?? '', autor: _texto(m['autor']), fecha: _texto(m['fecha'])))
            .toList(),
      );

  final int id;
  final String codigo;
  final String asunto;
  final String estado;
  final String? fecha;
  final List<({int id, bool deJcb, String mensaje, String? autor, String? fecha})> mensajes;
}

class Ayuda {
  const Ayuda({this.faq = const [], this.primerosPasos = const [], this.tickets = const []});

  factory Ayuda.desdeJson(Map<String, dynamic> j) => Ayuda(
        faq: _lista(j['faq']).map((f) => (pregunta: _texto(f['pregunta']) ?? '', respuesta: _texto(f['respuesta']) ?? '')).toList(),
        primerosPasos: _lista(j['primeros_pasos']).map((p) => (paso: _int(p['paso']), texto: _texto(p['texto']) ?? '', completado: p['completado'] == true)).toList(),
        tickets: _lista(j['tickets']).map(Ticket.desdeJson).toList(),
      );

  final List<({String pregunta, String respuesta})> faq;
  final List<({int paso, String texto, bool completado})> primerosPasos;
  final List<Ticket> tickets;
}

// ---------- Crear cuenta ----------

class OpcionesRegistro {
  const OpcionesRegistro({required this.pais, required this.identificador, this.documentos = const []});

  factory OpcionesRegistro.desdeJson(Map<String, dynamic> j) => OpcionesRegistro(
        pais: _texto(j['pais']) ?? '',
        identificador: _texto(j['identificador']) ?? '',
        documentos: _lista(j['documentos']).map((d) => (clave: _texto(d['clave']) ?? '', nombre: _texto(d['nombre']) ?? '', obligatorio: d['obligatorio'] == true)).toList(),
      );

  final String pais;
  final String identificador; // RUC o RIF
  final List<({String clave, String nombre, bool obligatorio})> documentos;
}
