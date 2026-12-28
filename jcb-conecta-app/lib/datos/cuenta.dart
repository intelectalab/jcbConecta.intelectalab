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
  const PreferenciaAviso({required this.evento, required this.etiqueta, this.app = true, this.correo = true, this.whatsapp = false});

  factory PreferenciaAviso.desdeJson(Map<String, dynamic> j) => PreferenciaAviso(
      evento: j['evento'] as String? ?? '', etiqueta: j['etiqueta'] as String? ?? '', app: j['app'] != false, correo: j['correo'] != false,
      whatsapp: j['whatsapp'] == true);

  final String evento;
  final String etiqueta;
  final bool app;
  final bool correo;
  final bool whatsapp; // F2-6: apagado por defecto; requiere el número aceptado

  PreferenciaAviso copiar({bool? app, bool? correo, bool? whatsapp}) =>
      PreferenciaAviso(evento: evento, etiqueta: etiqueta, app: app ?? this.app, correo: correo ?? this.correo, whatsapp: whatsapp ?? this.whatsapp);
  Map<String, dynamic> get json => {'evento': evento, 'app': app, 'correo': correo, 'whatsapp': whatsapp};
}

/// WhatsApp del usuario (F2-6, D-20): número, aceptación y estado del canal en JCB.
class WhatsappCuenta {
  const WhatsappCuenta({this.numero, this.aceptadoAt, this.activo = false, this.prueba = false});

  factory WhatsappCuenta.desdeJson(Map<String, dynamic> j) => WhatsappCuenta(
      numero: j['numero'] as String?, aceptadoAt: _texto(j['aceptado_at']), activo: j['activo'] == true, prueba: j['prueba'] == true);

  final String? numero;
  final String? aceptadoAt;
  final bool activo; // el canal está encendido en el servidor
  final bool prueba; // modo prueba: se registra sin enviarse

  bool get aceptado => aceptadoAt != null;
}

/// Respuesta del asistente de ayuda (F2-6, D-16).
class RespuestaAsistente {
  const RespuestaAsistente({required this.consultaId, required this.encontrada, this.pregunta, required this.respuesta});

  factory RespuestaAsistente.desdeJson(Map<String, dynamic> j) => RespuestaAsistente(
      consultaId: _int(j['consulta_id']), encontrada: j['encontrada'] == true, pregunta: j['pregunta'] as String?, respuesta: j['respuesta'] as String? ?? '');

  final int consultaId;
  final bool encontrada;
  final String? pregunta;
  final String respuesta;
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
  const Membresia({
    required this.planActualId,
    int? planPagadoId,
    this.planHasta,
    this.planInicial,
    this.premioHasta,
    this.planBase,
    this.planes = const [],
    this.cobroPendiente,
    this.cobros = const [],
    this.meses = const [1, 3, 6, 12],
    this.tipoCambio,
    this.datosPago,
  }) : planPagadoId = planPagadoId ?? planActualId;

  factory Membresia.desdeJson(Map<String, dynamic> j) {
    final s = j['cobro_pendiente'];
    final tc = j['tipo_cambio'];
    return Membresia(
      planActualId: _int(j['plan_actual_id']),
      planPagadoId: _num(j['plan_pagado_id'])?.toInt(),
      planHasta: j['plan_hasta'] as String?,
      planInicial: j['plan_inicial'] as String?,
      premioHasta: j['premio_hasta'] as String?,
      planBase: j['plan_base'] as String?,
      planes: _lista(j['planes']).map(Plan.desdeJson).toList(),
      cobroPendiente: s is Map ? (codigo: _texto(s['codigo']) ?? '', plan: _texto(s['plan']) ?? '', fecha: _texto(s['fecha'])) : null,
      cobros: _lista(j['cobros']).map(Cobro.desdeJson).toList(),
      meses: j['meses'] is List ? (j['meses'] as List).map((m) => _int(m)).toList() : const [1, 3, 6, 12],
      tipoCambio: tc is Map ? TipoCambio(valor: _num(tc['valor']) ?? 0, fecha: _texto(tc['fecha']) ?? '') : null,
      datosPago: j['pago'] as String?,
    );
  }

  final int planActualId;
  /// Plan que la empresa paga: el base si tiene un premio de referidos vigente (F2-5, D-7).
  final int planPagadoId;
  final String? planHasta; // vencimiento del plan pagado; null = no vence
  final String? planInicial;
  final String? premioHasta; // plan superior por un premio de Recomienda y gana
  final String? planBase;
  final List<Plan> planes;
  final ({String codigo, String plan, String? fecha})? cobroPendiente;
  final List<Cobro> cobros;
  final List<int> meses;
  final TipoCambio? tipoCambio;
  final String? datosPago; // instrucciones de la transferencia (cuenta de JCB)

  Plan? get actual => planes.where((p) => p.id == planActualId).firstOrNull;
  Plan? get pagado => planes.where((p) => p.id == planPagadoId).firstOrNull;
}

/// Tipo de cambio US\$ → S/ que registra Finanzas (P-44): sin él, solo se paga en dólares.
class TipoCambio {
  const TipoCambio({required this.valor, required this.fecha});
  final num valor;
  final String fecha;
}

/// Cobro por transferencia con voucher (F2-5): de membresía o de publicidad.
class Cobro {
  const Cobro({
    required this.id,
    required this.codigo,
    this.plan,
    this.meses,
    this.precio = 0,
    this.descuento = 0,
    this.monto = 0,
    this.cupon,
    this.moneda = 'USD',
    this.montoMoneda = 0,
    required this.estado,
    this.referencia,
    this.comprobante = false,
    this.nota,
    this.vigenteDesde,
    this.vigenteHasta,
    this.fecha,
  });

  factory Cobro.desdeJson(Map<String, dynamic> j) => Cobro(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        plan: j['plan'] as String?,
        meses: _num(j['meses'])?.toInt(),
        precio: _num(j['precio']) ?? 0,
        descuento: _num(j['descuento']) ?? 0,
        monto: _num(j['monto']) ?? 0,
        cupon: j['cupon'] as String?,
        moneda: j['moneda'] as String? ?? 'USD',
        montoMoneda: _num(j['monto_moneda']) ?? 0,
        estado: j['estado'] as String? ?? '',
        referencia: j['referencia'] as String?,
        comprobante: j['comprobante'] == true,
        nota: j['nota'] as String?,
        vigenteDesde: j['vigente_desde'] as String?,
        vigenteHasta: j['vigente_hasta'] as String?,
        fecha: _texto(j['fecha']),
      );

  final int id;
  final String codigo;
  final String? plan;
  final int? meses;
  final num precio;
  final num descuento;
  final num monto; // US\$
  final String? cupon;
  final String moneda; // USD o PEN
  final num montoMoneda;
  final String estado; // Pendiente, Aprobado, Rechazado, Anulado
  final String? referencia;
  final bool comprobante;
  final String? nota;
  final String? vigenteDesde;
  final String? vigenteHasta;
  final String? fecha;

  bool get enSoles => moneda == 'PEN';
}

/// Montos de un pago calculados por la API antes de pagar.
class CalculoPago {
  const CalculoPago({required this.precio, this.descuento = 0, required this.monto, this.moneda = 'USD', this.tipoCambio, required this.montoMoneda, this.cupon, this.desde, this.hasta});

  factory CalculoPago.desdeJson(Map<String, dynamic> j) {
    final c = j['cupon'];
    final p = j['periodo'];
    return CalculoPago(
      precio: _num(j['precio']) ?? 0,
      descuento: _num(j['descuento']) ?? 0,
      monto: _num(j['monto']) ?? 0,
      moneda: j['moneda'] as String? ?? 'USD',
      tipoCambio: _num(j['tipo_cambio']),
      montoMoneda: _num(j['monto_moneda']) ?? 0,
      cupon: c is Map ? (codigo: _texto(c['codigo']) ?? '', porcentaje: _num(c['porcentaje']) ?? 0) : null,
      desde: p is Map ? _texto(p['desde']) : null,
      hasta: p is Map ? _texto(p['hasta']) : null,
    );
  }

  final num precio;
  final num descuento;
  final num monto;
  final String moneda;
  final num? tipoCambio;
  final num montoMoneda;
  final ({String codigo, num porcentaje})? cupon;
  final String? desde; // periodo de la membresía (si es renovación)
  final String? hasta;
}

// ---------- Publicidad (fabricante, F2-5) ----------

class EspacioPublicidad {
  const EspacioPublicidad({required this.id, required this.ubicacion, required this.nombre, this.descripcion, this.cupos = 1, this.precioDia = 0, this.ocupadosHoy = 0});

  factory EspacioPublicidad.desdeJson(Map<String, dynamic> j) => EspacioPublicidad(
        id: _int(j['id']),
        ubicacion: j['ubicacion'] as String? ?? '',
        nombre: j['nombre'] as String? ?? '',
        descripcion: j['descripcion'] as String?,
        cupos: _int(j['cupos'], 1),
        precioDia: _num(j['precio_dia']) ?? 0,
        ocupadosHoy: _int(j['ocupados_hoy']),
      );

  final int id;
  final String ubicacion; // banner, categoria o busqueda
  final String nombre;
  final String? descripcion;
  final int cupos;
  final num precioDia;
  final int ocupadosHoy;

  bool get porCategoria => ubicacion == 'categoria';
}

class ContratacionPublicidad {
  const ContratacionPublicidad({required this.id, required this.codigo, required this.espacio, this.categoria, required this.desde, required this.hasta, this.dias = 0, required this.estado, this.nota, this.cobro, this.fecha});

  factory ContratacionPublicidad.desdeJson(Map<String, dynamic> j) {
    final c = j['cobro'];
    return ContratacionPublicidad(
      id: _int(j['id']),
      codigo: j['codigo'] as String? ?? '',
      espacio: j['espacio'] as String? ?? '',
      categoria: j['categoria'] as String?,
      desde: j['desde'] as String? ?? '',
      hasta: j['hasta'] as String? ?? '',
      dias: _int(j['dias']),
      estado: j['estado'] as String? ?? '',
      nota: j['nota'] as String?,
      cobro: c is Map<String, dynamic> ? Cobro.desdeJson(c) : null,
      fecha: _texto(j['fecha']),
    );
  }

  final int id;
  final String codigo;
  final String espacio;
  final String? categoria;
  final String desde;
  final String hasta;
  final int dias;
  final String estado; // Solicitado, Aprobado, Activo, Vencido, Rechazado, Cancelado
  final String? nota;
  final Cobro? cobro;
  final String? fecha;
}

class MiPublicidad {
  const MiPublicidad({this.contrataciones = const [], this.espacios = const [], this.categorias = const [], this.dias = const [7, 15, 30], this.diasAdelante = 60, this.aprobado = false, this.tipoCambio, this.datosPago});

  factory MiPublicidad.desdeJson(Map<String, dynamic> j) {
    final tc = j['tipo_cambio'];
    return MiPublicidad(
      contrataciones: _lista(j['contrataciones']).map(ContratacionPublicidad.desdeJson).toList(),
      espacios: _lista(j['espacios']).map(EspacioPublicidad.desdeJson).toList(),
      categorias: _lista(j['categorias']).map((c) => (id: _int(c['id']), nombre: c['nombre'] as String? ?? '')).toList(),
      dias: j['dias'] is List ? (j['dias'] as List).map((d) => _int(d)).toList() : const [7, 15, 30],
      diasAdelante: _int(j['dias_adelante'], 60),
      aprobado: j['aprobado'] == true,
      tipoCambio: tc is Map ? TipoCambio(valor: _num(tc['valor']) ?? 0, fecha: _texto(tc['fecha']) ?? '') : null,
      datosPago: j['pago'] as String?,
    );
  }

  final List<ContratacionPublicidad> contrataciones;
  final List<EspacioPublicidad> espacios;
  final List<({int id, String nombre})> categorias; // donde el fabricante tiene productos publicados
  final List<int> dias;
  final int diasAdelante;
  final bool aprobado;
  final TipoCambio? tipoCambio;
  final String? datosPago;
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

/// Qué debe tener un documento y el PDF para llenarlo, si lo redacta la empresa (D-30).
class GuiaDeDocumento {
  const GuiaDeDocumento({this.indicaciones = const [], this.formato, this.nombreFormato = 'Formato'});

  factory GuiaDeDocumento.desdeJson(Map<String, dynamic> j) => GuiaDeDocumento(
        indicaciones: ((j['indicaciones'] as List?) ?? const []).map((i) => '$i').toList(),
        formato: _texto(j['modelo']),
        nombreFormato: _texto(j['modelo_nombre']) ?? 'Formato',
      );

  final List<String> indicaciones;
  final String? formato; // ruta del PDF
  final String nombreFormato;
}

class DocumentoEmpresa {
  const DocumentoEmpresa({required this.clave, required this.tipo, this.guia = const GuiaDeDocumento(), this.documentoId, this.nombre, this.estado, this.subidoAt});

  factory DocumentoEmpresa.desdeJson(Map<String, dynamic> j) {
    final d = j['documento'];
    return DocumentoEmpresa(
      clave: j['clave'] as String? ?? '',
      tipo: j['tipo'] as String? ?? '',
      documentoId: d is Map ? _num(d['id'])?.toInt() : null,
      nombre: d is Map ? _texto(d['nombre']) : null,
      estado: d is Map ? _texto(d['estado']) : null,
      subidoAt: d is Map ? _texto(d['subido_at']) : null,
      guia: GuiaDeDocumento.desdeJson(j),
    );
  }

  final GuiaDeDocumento guia;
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
  const Ticket({required this.id, required this.codigo, required this.asunto, required this.estado, this.area, this.prioridad, this.orden, this.fecha, this.mensajes = const []});

  factory Ticket.desdeJson(Map<String, dynamic> j) => Ticket(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        asunto: j['asunto'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        area: _texto(j['area']),
        prioridad: _texto(j['prioridad']),
        orden: j['orden'] is Map ? _texto((j['orden'] as Map)['codigo']) : null,
        fecha: j['fecha'] as String?,
        mensajes: _lista(j['mensajes'])
            .map((m) => (id: _int(m['id']), deJcb: m['de_jcb'] == true || m['de_jcb'] == 1, mensaje: _texto(m['mensaje']) ?? '', autor: _texto(m['autor']), fecha: _texto(m['fecha'])))
            .toList(),
      );

  final int id;
  final String codigo;
  final String asunto;
  final String estado;
  final String? area;
  final String? prioridad;
  final String? orden; // código de la orden relacionada
  final String? fecha;
  final List<({int id, bool deJcb, String mensaje, String? autor, String? fecha})> mensajes;
}

class Ayuda {
  const Ayuda({this.faq = const [], this.primerosPasos = const [], this.tickets = const [], this.areas = const [], this.prioridades = const [], this.ordenes = const []});

  factory Ayuda.desdeJson(Map<String, dynamic> j) => Ayuda(
        faq: _lista(j['faq']).map((f) => (pregunta: _texto(f['pregunta']) ?? '', respuesta: _texto(f['respuesta']) ?? '')).toList(),
        primerosPasos: _lista(j['primeros_pasos']).map((p) => (paso: _int(p['paso']), texto: _texto(p['texto']) ?? '', completado: p['completado'] == true)).toList(),
        tickets: _lista(j['tickets']).map(Ticket.desdeJson).toList(),
        areas: (j['areas'] as List? ?? const []).map((e) => '$e').toList(),
        prioridades: (j['prioridades'] as List? ?? const []).map((e) => '$e').toList(),
        ordenes: _lista(j['ordenes']).map((o) => (id: _int(o['id']), codigo: _texto(o['codigo']) ?? '')).toList(),
      );

  final List<({String pregunta, String respuesta})> faq;
  final List<({int paso, String texto, bool completado})> primerosPasos;
  final List<Ticket> tickets;

  /// Opciones del ticket nuevo (D-27).
  final List<String> areas;
  final List<String> prioridades;
  final List<({int id, String codigo})> ordenes;
}

// ---------- Crear cuenta ----------

class OpcionesRegistro {
  const OpcionesRegistro({required this.pais, required this.identificador, this.documentos = const [], this.documentosPersona = const {}, this.ayudaDocumento = const {}});

  factory OpcionesRegistro.desdeJson(Map<String, dynamic> j) => OpcionesRegistro(
        pais: _texto(j['pais']) ?? '',
        identificador: _texto(j['identificador']) ?? '',
        documentos: _lista(j['documentos']).map((d) => (clave: _texto(d['clave']) ?? '', nombre: _texto(d['nombre']) ?? '', obligatorio: d['obligatorio'] == true, guia: GuiaDeDocumento.desdeJson(d))).toList(),
        documentosPersona: ((j['documentos_persona'] as Map?) ?? const {}).map((k, v) => MapEntry('$k', (v as List).cast<String>())),
        ayudaDocumento: ((j['ayuda_documento'] as Map?) ?? const {}).map((k, v) => MapEntry('$k', '$v')),
      );

  final Map<String, List<String>> documentosPersona; // país => documentos de identidad que se aceptan
  final Map<String, String> ayudaDocumento;
  final String pais;
  final String identificador; // RUC o RIF
  final List<({String clave, String nombre, bool obligatorio, GuiaDeDocumento guia})> documentos; // vacía para el comprador (D-54)
}
