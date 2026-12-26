import 'impuestos.dart';

// Modelos de la operación (APP-4): órdenes y su expediente, anticipos, estado de cuenta, pagos al fabricante,
// casos, planificación, proveedores y clientes. Los nombres de campo son los del backend.

num? _num(Object? v) => v is num ? v : (v is String ? num.tryParse(v) : null);
int _int(Object? v, [int porDefecto = 0]) => _num(v)?.toInt() ?? porDefecto;
double _real(Object? v) => _num(v)?.toDouble() ?? 0;
List<Map<String, dynamic>> _lista(Object? v) => v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];
Map<String, dynamic> _mapa(Object? v) => v is Map<String, dynamic> ? v : const {};
String? _texto(Object? v) => v?.toString();

/// Etapas de la orden (Orden::ETAPAS): 0 pendiente de anticipo; 1 a 6 hitos TRADE PROTECT.
const etapasOrden = [
  'Pendiente de anticipo',
  'Anticipo confirmado',
  'Producción iniciada',
  'Control de calidad',
  'Despachado desde Gamarra',
  'Recibido en JCB',
  'Entregado al comprador',
];

/// Riesgo de la orden (RiesgoService): tipo en_plazo, riesgo, atrasada, anticipo, reclamo, entregada o cancelada.
class Riesgo {
  const Riesgo({required this.tipo, required this.etiqueta, this.dias = 0});

  factory Riesgo.desdeJson(Object? v) {
    final j = _mapa(v);
    return Riesgo(tipo: j['tipo'] as String? ?? '', etiqueta: j['etiqueta'] as String? ?? '', dias: _int(j['dias']));
  }

  final String tipo;
  final String etiqueta;
  final int dias;
}

// ---------- Órdenes ----------

class FilaOrden {
  const FilaOrden({
    required this.id,
    required this.codigo,
    this.fecha,
    this.comprador = '',
    this.fabricante = '',
    this.producto = '',
    this.imagen,
    this.cantidad = 0,
    this.total = 0,
    this.modalidad = '',
    this.hito = 0,
    this.etapa = '',
    this.entregaPrometida,
    required this.riesgo,
    this.casosEnCurso = 0,
    this.cancelada = false,
  });

  factory FilaOrden.desdeJson(Map<String, dynamic> j) => FilaOrden(
        id: j['id'] as int,
        codigo: j['codigo'] as String? ?? '',
        fecha: j['fecha'] as String?,
        comprador: j['comprador'] as String? ?? '',
        fabricante: j['fabricante'] as String? ?? '',
        producto: j['producto'] as String? ?? '',
        imagen: j['imagen'] as String?,
        cantidad: _int(j['cantidad']),
        total: _real(j['total']),
        modalidad: j['modalidad'] as String? ?? '',
        hito: _int(j['hito']),
        etapa: j['etapa'] as String? ?? '',
        entregaPrometida: j['entrega_prometida'] as String?,
        riesgo: Riesgo.desdeJson(j['riesgo']),
        casosEnCurso: _int(j['casos_en_curso']),
        cancelada: j['cancelada'] == true,
      );

  final int id;
  final String codigo;
  final String? fecha;
  final String comprador;
  final String fabricante;
  final String producto;
  final String? imagen;
  final int cantidad;
  final double total;
  final String modalidad;
  final int hito;
  final String etapa;
  final String? entregaPrometida;
  final Riesgo riesgo;
  final int casosEnCurso;
  final bool cancelada;

  bool get activa => !cancelada && hito < 6;
}

class ListaOrdenes {
  const ListaOrdenes({this.parte, this.indicadores = const {}, this.ordenes = const []});

  factory ListaOrdenes.desdeJson(Map<String, dynamic> j) => ListaOrdenes(
        parte: j['parte'] as String?,
        indicadores: _mapa(j['indicadores']).map((k, v) => MapEntry(k, _real(v))),
        ordenes: _lista(j['ordenes']).map(FilaOrden.desdeJson).toList(),
      );

  final String? parte; // 'comprador' | 'fabricante'
  final Map<String, double> indicadores; // valor_en_curso, activas, atrasadas, entregadas, con_reclamo
  final List<FilaOrden> ordenes;
}

class Hito {
  const Hito({required this.numero, required this.nombre, this.responsable = '', this.plan, this.real, this.desvio, required this.estado});

  factory Hito.desdeJson(Map<String, dynamic> j) => Hito(
        numero: _int(j['numero']),
        nombre: j['nombre'] as String? ?? '',
        responsable: j['responsable'] as String? ?? '',
        plan: j['plan'] as String?,
        real: j['real'] as String?,
        desvio: _num(j['desvio'])?.toInt(),
        estado: j['estado'] as String? ?? '',
      );

  final int numero;
  final String nombre;
  final String responsable;
  final String? plan;
  final String? real;
  final int? desvio; // días contra el plan (positivo: atraso)
  final String estado; // Completado | En curso | Pendiente
}

class Evidencia {
  const Evidencia({required this.id, this.hito, required this.tipo, required this.nombre, this.url, this.fecha});

  factory Evidencia.desdeJson(Map<String, dynamic> j) => Evidencia(
        id: _int(j['id']),
        hito: _num(j['hito'])?.toInt(),
        tipo: j['tipo'] as String? ?? '',
        nombre: j['nombre'] as String? ?? '',
        url: j['url'] as String?,
        fecha: j['fecha'] as String?,
      );

  final int id;
  final int? hito;
  final String tipo; // foto | video | documento
  final String nombre;
  final String? url;
  final String? fecha;
}

class DocumentoOrden {
  const DocumentoOrden({required this.clave, required this.nombre, required this.disponible, this.tipo = 'pdf', this.anticipoId});

  factory DocumentoOrden.desdeJson(Map<String, dynamic> j) => DocumentoOrden(
        clave: j['clave'] as String? ?? '',
        nombre: j['nombre'] as String? ?? '',
        disponible: j['disponible'] == true,
        tipo: j['tipo'] as String? ?? 'pdf',
        anticipoId: _num(j['anticipo_id'])?.toInt(),
      );

  final String clave;
  final String nombre;
  final bool disponible;
  final String tipo; // pdf | anticipo | evidencias
  final int? anticipoId;
}

class CasoResumen {
  const CasoResumen({required this.id, required this.codigo, required this.tipo, required this.estado, this.plazo, this.vencido = false, this.fecha});

  factory CasoResumen.desdeJson(Map<String, dynamic> j) => CasoResumen(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        tipo: j['tipo'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        plazo: j['plazo'] as String?,
        vencido: j['vencido'] == true,
        fecha: j['fecha'] as String?,
      );

  final int id;
  final String codigo;
  final String tipo;
  final String estado;
  final String? plazo;
  final bool vencido;
  final String? fecha;
}

class PagoProgramado {
  const PagoProgramado({required this.concepto, this.vence, this.monto = 0, required this.estado, this.detalle});

  factory PagoProgramado.desdeJson(Map<String, dynamic> j) => PagoProgramado(
        concepto: j['concepto'] as String? ?? '',
        vence: j['vence'] as String?,
        monto: _real(j['monto']),
        estado: j['estado'] as String? ?? '',
        detalle: j['detalle'] as String?,
      );

  final String concepto;
  final String? vence;
  final double monto;
  final String estado;
  final String? detalle;
}

/// Expediente de la orden (GET /ordenes/{id}). Cada parte recibe solo lo suyo (P-34).
class Expediente {
  const Expediente({
    required this.id,
    required this.codigo,
    this.fecha,
    this.parte,
    this.cotizacion = '',
    this.cotizacionId,
    this.producto = '',
    this.categoria,
    this.tallas,
    this.imagen,
    this.comprador = '',
    this.ciudadComprador,
    this.fabricante = '',
    this.cantidad = 0,
    this.incoterm,
    this.condicionPago,
    this.plazoDias,
    this.modalidad = '',
    this.modalidadNombre = '',
    this.porcentajeJcb,
    this.montoJcb,
    this.precioUnitario,
    this.valorMercaderia,
    this.totalComprador,
    this.hito = 0,
    this.etapa = '',
    this.logistica = '',
    required this.riesgo,
    this.entregaPrometida,
    this.anticipo,
    this.anticipoSugerido,
    this.porcentajeAnticipo = 0,
    this.hitos = const [],
    this.evidencias = const [],
    this.casos = const [],
    this.canceladaAt,
    this.recepcion,
    this.calificacion,
    this.terminos = const [],
    this.horasIncidencia = 0,
    this.aceptaciones = const {},
    this.pagos = const [],
    this.impuestos,
    this.cubierto = 0,
    this.pendiente = 0,
    this.documentos = const [],
    this.historial = const [],
    this.hitoSiguiente,
    this.aceptarTerminos = false,
    this.subirEvidencia = false,
    this.tiposCaso = const {},
    this.registrarAnticipo = false,
    this.calificar = false,
    this.chat = false,
  });

  factory Expediente.desdeJson(Map<String, dynamic> j) {
    final producto = _mapa(j['producto']);
    final comprador = _mapa(j['comprador']);
    final fabricante = _mapa(j['fabricante']);
    final modalidad = _mapa(j['modalidad']);
    final montos = _mapa(j['montos']);
    final terminos = _mapa(j['terminos']);
    final pagos = _mapa(j['pagos']);
    final permisos = _mapa(j['permisos']);
    final siguiente = permisos['hito_siguiente'];
    final anticipo = j['anticipo'];
    final recepcion = j['recepcion'];
    final calificacion = j['calificacion'];
    return Expediente(
      id: j['id'] as int,
      codigo: j['codigo'] as String? ?? '',
      fecha: j['fecha'] as String?,
      parte: j['parte'] as String?,
      cotizacion: j['cotizacion'] as String? ?? '',
      cotizacionId: _num(j['cotizacion_id'])?.toInt(),
      producto: producto['nombre'] as String? ?? '',
      categoria: producto['categoria'] as String?,
      tallas: producto['tallas'] as String?,
      imagen: producto['imagen'] as String?,
      comprador: comprador['razon_social'] as String? ?? '',
      ciudadComprador: comprador['ciudad'] as String?,
      fabricante: fabricante['razon_social'] as String? ?? '',
      cantidad: _int(j['cantidad']),
      incoterm: j['incoterm'] as String?,
      condicionPago: j['condicion_pago'] as String?,
      plazoDias: _num(j['plazo_dias'])?.toInt(),
      modalidad: modalidad['clave'] as String? ?? '',
      modalidadNombre: modalidad['nombre'] as String? ?? '',
      porcentajeJcb: _num(modalidad['porcentaje'])?.toDouble(),
      montoJcb: _num(modalidad['monto_jcb'])?.toDouble(),
      precioUnitario: _num(montos['precio_unitario'])?.toDouble(),
      valorMercaderia: _num(montos['valor_mercaderia'])?.toDouble(),
      totalComprador: _num(montos['total_comprador'])?.toDouble(),
      hito: _int(j['hito']),
      etapa: j['etapa'] as String? ?? '',
      logistica: j['logistica'] as String? ?? '',
      riesgo: Riesgo.desdeJson(j['riesgo']),
      entregaPrometida: j['entrega_prometida'] as String?,
      anticipo: anticipo is Map<String, dynamic>
          ? (codigo: anticipo['codigo'] as String? ?? '', monto: _real(anticipo['monto']), estado: anticipo['estado'] as String? ?? '', referencia: _texto(anticipo['referencia']))
          : null,
      anticipoSugerido: _num(j['anticipo_sugerido'])?.toDouble(),
      porcentajeAnticipo: _int(j['porcentaje_anticipo']),
      hitos: _lista(j['hitos']).map(Hito.desdeJson).toList(),
      evidencias: _lista(j['evidencias']).map(Evidencia.desdeJson).toList(),
      casos: _lista(j['casos']).map(CasoResumen.desdeJson).toList(),
      canceladaAt: j['cancelada_at'] as String?,
      recepcion: recepcion is Map<String, dynamic>
          ? (fecha: _texto(recepcion['fecha']), estado: _texto(recepcion['estado']) ?? '', observaciones: _texto(recepcion['observaciones']))
          : null,
      calificacion: calificacion is Map<String, dynamic> ? (estrellas: _int(calificacion['estrellas']), comentario: _texto(calificacion['comentario'])) : null,
      terminos: (terminos['textos'] as List? ?? const []).map((e) => e.toString()).toList(),
      horasIncidencia: _int(terminos['horas_incidencia']),
      aceptaciones: _mapa(terminos['aceptaciones']).map((k, v) => MapEntry(k, v is Map ? _texto(v['fecha']) : null)),
      pagos: _lista(pagos['filas']).map(PagoProgramado.desdeJson).toList(),
      impuestos: EstimadoImpuestos.desdeJson(j['impuestos']),
      cubierto: _real(pagos['cubierto']),
      pendiente: _real(pagos['pendiente']),
      documentos: _lista(j['documentos']).map(DocumentoOrden.desdeJson).toList(),
      historial: _lista(j['historial'])
          .map((h) => (fecha: _texto(h['fecha']), texto: _texto(h['texto']) ?? '', quien: _texto(h['quien']) ?? '', tipo: _texto(h['tipo']) ?? ''))
          .toList(),
      hitoSiguiente: siguiente is Map ? (numero: _int(siguiente['numero']), nombre: siguiente['nombre'] as String? ?? '') : null,
      aceptarTerminos: permisos['aceptar_terminos'] == true,
      subirEvidencia: permisos['subir_evidencia'] == true,
      tiposCaso: _mapa(permisos['casos']).map((k, v) => MapEntry(k, v as String?)),
      registrarAnticipo: permisos['registrar_anticipo'] == true,
      calificar: permisos['calificar'] == true,
      chat: permisos['chat'] == true,
    );
  }

  final int id;
  final String codigo;
  final String? fecha;
  final String? parte;
  final String cotizacion;
  final int? cotizacionId;
  final String producto;
  final String? categoria;
  final String? tallas;
  final String? imagen;
  final String comprador;
  final String? ciudadComprador;
  final String fabricante;
  final int cantidad;
  final String? incoterm;
  final String? condicionPago;
  final int? plazoDias;
  final String modalidad;
  final String modalidadNombre;
  final double? porcentajeJcb; // solo el comprador en A
  final double? montoJcb;
  final double? precioUnitario;
  final double? valorMercaderia; // fabricante
  final double? totalComprador; // comprador
  final int hito;
  final String etapa;
  final String logistica;
  final Riesgo riesgo;
  final String? entregaPrometida;
  final ({String codigo, double monto, String estado, String? referencia})? anticipo;
  final double? anticipoSugerido;
  final int porcentajeAnticipo;
  final List<Hito> hitos;
  final List<Evidencia> evidencias;
  final List<CasoResumen> casos;
  final String? canceladaAt;
  final ({String? fecha, String estado, String? observaciones})? recepcion;
  final ({int estrellas, String? comentario})? calificacion;
  final List<String> terminos;
  final int horasIncidencia;
  final Map<String, String?> aceptaciones; // parte → fecha de aceptación
  final List<PagoProgramado> pagos;
  final EstimadoImpuestos? impuestos; // informativo (V9); el fabricante no lo recibe
  final double cubierto;
  final double pendiente;
  final List<DocumentoOrden> documentos;
  final List<({String? fecha, String texto, String quien, String tipo})> historial;
  // Permisos que calcula el backend:
  final ({int numero, String nombre})? hitoSiguiente;
  final bool aceptarTerminos;
  final bool subirEvidencia;
  final Map<String, String?> tiposCaso; // tipo → null si se puede abrir, o el motivo por el que no
  final bool registrarAnticipo;
  final bool calificar;
  final bool chat;

  bool get esFabricante => parte == 'fabricante';
  bool get cancelada => canceladaAt != null;
  List<String> get tiposDisponibles => [for (final e in tiposCaso.entries) if (e.value == null) e.key];
}

// ---------- Anticipos ----------

class EstadoAnticipo {
  static const pendiente = 'Pendiente';
  static const enVerificacion = 'En verificación';
  static const observado = 'Observado';
  static const confirmado = 'Confirmado';
  static const comprometido = 'Comprometido';
  static const aplicado = 'Aplicado';
  static const reembolsado = 'Reembolsado';
  static const cerrado = 'Cerrado';
}

class Anticipo {
  const Anticipo({
    required this.id,
    required this.codigo,
    this.monto = 0,
    this.moneda = 'USD',
    this.referencia = '',
    this.fechaPago,
    required this.estado,
    this.orden,
    this.ordenId,
    this.ordenSugerida,
    this.comprobante = false,
    this.comprobanteNombre,
    this.motivoObservacion,
  });

  factory Anticipo.desdeJson(Map<String, dynamic> j) => Anticipo(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        monto: _real(j['monto']),
        moneda: j['moneda'] as String? ?? 'USD',
        referencia: _texto(j['referencia']) ?? '',
        fechaPago: j['fecha_pago'] as String?,
        estado: j['estado'] as String? ?? '',
        orden: j['orden'] as String?,
        ordenId: _num(j['orden_id'])?.toInt(),
        ordenSugerida: j['orden_sugerida'] as String?,
        comprobante: j['comprobante'] == true,
        comprobanteNombre: j['comprobante_nombre'] as String?,
        motivoObservacion: _texto(j['motivo_observacion']),
      );

  final String? motivoObservacion; // qué pidió corregir JCB
  final int id;
  final String codigo;
  final double monto;
  final String moneda;
  final String referencia;
  final String? fechaPago;
  final String estado;
  final String? orden;
  final int? ordenId;
  final String? ordenSugerida;
  final bool comprobante;
  final String? comprobanteNombre;

  /// La orden a la que corresponde: la vinculada o, si aún no, la que eligió el comprador.
  String? get ordenMostrada => orden ?? ordenSugerida;
}

typedef OrdenPorPagar = ({int id, String codigo, String producto, double total, double sugerido, int porcentaje});

class MisAnticipos {
  const MisAnticipos({this.estados = const [], this.indicadores = const {}, this.anticipos = const [], this.ordenesPendientes = const []});

  factory MisAnticipos.desdeJson(Map<String, dynamic> j) => MisAnticipos(
        estados: (j['estados'] as List? ?? const []).map((e) => e.toString()).toList(),
        indicadores: _mapa(j['indicadores']).map((k, v) => MapEntry(k, _real(v))),
        anticipos: _lista(j['anticipos']).map(Anticipo.desdeJson).toList(),
        ordenesPendientes: _lista(j['ordenes_pendientes'])
            .map((o) => (
                  id: _int(o['id']),
                  codigo: o['codigo'] as String? ?? '',
                  producto: o['producto'] as String? ?? '',
                  total: _real(o['total']),
                  sugerido: _real(o['sugerido']),
                  porcentaje: _int(o['porcentaje']),
                ))
            .toList(),
      );

  final List<String> estados;
  final Map<String, double> indicadores; // por_verificar, disponibles, comprometidos, aplicados
  final List<Anticipo> anticipos;
  final List<OrdenPorPagar> ordenesPendientes;
}

// ---------- Estado de cuenta ----------

class Movimiento {
  const Movimiento({this.fecha, required this.concepto, this.estado = '', this.cargo = 0, this.abono = 0, this.saldo = 0, this.noSuma = false});

  factory Movimiento.desdeJson(Map<String, dynamic> j) => Movimiento(
        fecha: j['fecha'] as String?,
        concepto: j['concepto'] as String? ?? '',
        estado: j['estado'] as String? ?? '',
        cargo: _real(j['cargo']),
        abono: _real(j['abono']),
        saldo: _real(j['saldo']),
        noSuma: j['no_suma'] == true,
      );

  final String? fecha;
  final String concepto;
  final String estado;
  final double cargo;
  final double abono;
  final double saldo;
  final bool noSuma; // anticipo no válido u orden cancelada: se muestra pero no suma

  String get tipo => concepto.startsWith('Anticipo') ? 'Anticipo' : (concepto.startsWith('Pago del saldo') ? 'Pago del saldo' : 'Orden');
}

class EstadoCuenta {
  const EstadoCuenta({this.indicadores = const {}, this.movimientos = const []});

  factory EstadoCuenta.desdeJson(Map<String, dynamic> j) => EstadoCuenta(
        indicadores: _mapa(j['indicadores']).map((k, v) => MapEntry(k, _real(v))),
        movimientos: _lista(j['movimientos']).map(Movimiento.desdeJson).toList(),
      );

  final Map<String, double> indicadores; // anticipos_confirmados, ordenes, cantidad_ordenes, saldo_por_pagar, saldo_a_favor
  final List<Movimiento> movimientos;
}

// ---------- Mis pagos y saldos (fabricante) ----------

class PagoRecibido {
  const PagoRecibido({required this.id, this.fecha, this.monto = 0, this.referencia, this.concepto, this.comprobante = false, this.comprobanteNombre});

  factory PagoRecibido.desdeJson(Map<String, dynamic> j) => PagoRecibido(
        id: _int(j['id']),
        fecha: j['fecha'] as String?,
        monto: _real(j['monto']),
        referencia: _texto(j['referencia']),
        concepto: _texto(j['concepto']),
        comprobante: j['comprobante'] == true,
        comprobanteNombre: j['comprobante_nombre'] as String?,
      );

  final int id;
  final String? fecha;
  final double monto;
  final String? referencia;
  final String? concepto;
  final bool comprobante;
  final String? comprobanteNombre;
}

class SaldoOrden {
  const SaldoOrden({
    required this.id,
    required this.codigo,
    this.etapa = '',
    this.modalidad = '',
    this.ordenNacional,
    this.valor = 0,
    this.ajustes = 0,
    this.total = 0,
    this.pagado = 0,
    this.saldo = 0,
    this.estado = '',
    this.pagos = const [],
    this.detalleAjustes = const [],
  });

  factory SaldoOrden.desdeJson(Map<String, dynamic> j) => SaldoOrden(
        id: _int(j['id']),
        codigo: j['codigo'] as String? ?? '',
        etapa: j['etapa'] as String? ?? '',
        modalidad: j['modalidad'] as String? ?? '',
        ordenNacional: j['orden_nacional'] as String?,
        valor: _real(j['valor']),
        ajustes: _real(j['ajustes']),
        total: _real(j['total']),
        pagado: _real(j['pagado']),
        saldo: _real(j['saldo']),
        estado: j['estado'] as String? ?? '',
        pagos: _lista(j['pagos']).map(PagoRecibido.desdeJson).toList(),
        detalleAjustes: _lista(j['detalle_ajustes'])
            .map((a) => (codigo: a['codigo'] as String? ?? '', monto: _real(a['monto']), motivo: _texto(a['motivo']) ?? '', detalle: _texto(a['detalle']), fecha: _texto(a['fecha'])))
            .toList(),
      );

  final int id;
  final String codigo;
  final String etapa;
  final String modalidad;
  final String? ordenNacional;
  final double valor;
  final double ajustes;
  final double total;
  final double pagado;
  final double saldo;
  final String estado; // Por pagar | Solicitado | Aprobado | Pagado | Cancelada
  final List<PagoRecibido> pagos;
  final List<({String codigo, double monto, String motivo, String? detalle, String? fecha})> detalleAjustes;
}

class MisPagos {
  const MisPagos({this.indicadores = const {}, this.ordenes = const []});

  factory MisPagos.desdeJson(Map<String, dynamic> j) => MisPagos(
        indicadores: _mapa(j['indicadores']).map((k, v) => MapEntry(k, _real(v))),
        ordenes: _lista(j['ordenes']).map(SaldoOrden.desdeJson).toList(),
      );

  final Map<String, double> indicadores; // por_cobrar, cobrado, ajustes, en_camino
  final List<SaldoOrden> ordenes;
}

// ---------- Casos ----------

class EstadoCaso {
  static const abierto = 'Abierto';
  static const enAnalisis = 'En análisis';
  static const resuelto = 'Resuelto';
  static const rechazado = 'Rechazado';
  static const enCurso = [abierto, enAnalisis];
}

class FilaCaso {
  const FilaCaso({
    required this.id,
    required this.codigo,
    required this.tipo,
    required this.estado,
    required this.ordenId,
    this.ordenCodigo = '',
    this.ordenCancelada = false,
    this.comprador = '',
    this.fabricante = '',
    this.asunto,
    this.prioridad,
    this.area,
    this.plazo,
    this.vencido = false,
    this.fecha,
  });

  factory FilaCaso.desdeJson(Map<String, dynamic> j) {
    final o = _mapa(j['orden']);
    return FilaCaso(
      id: _int(j['id']),
      codigo: j['codigo'] as String? ?? '',
      tipo: j['tipo'] as String? ?? '',
      estado: j['estado'] as String? ?? '',
      ordenId: _int(o['id']),
      ordenCodigo: o['codigo'] as String? ?? '',
      ordenCancelada: o['cancelada'] == true,
      comprador: j['comprador'] as String? ?? '',
      fabricante: j['fabricante'] as String? ?? '',
      asunto: j['asunto'] as String?,
      prioridad: j['prioridad'] as String?,
      area: j['area'] as String?,
      plazo: j['plazo'] as String?,
      vencido: j['vencido'] == true,
      fecha: j['fecha'] as String?,
    );
  }

  final int id;
  final String codigo;
  final String tipo;
  final String estado;
  final String? asunto; // sobre qué es (D-27)
  final String? prioridad;
  final int ordenId;
  final String ordenCodigo;
  final bool ordenCancelada;
  final String comprador;
  final String fabricante;
  final String? area;
  final String? plazo;
  final bool vencido;
  final String? fecha;

  bool get enCurso => EstadoCaso.enCurso.contains(estado);
}

class ListaCasos {
  const ListaCasos({this.casos = const [], this.resumen = const {}, this.tipos = const [], this.estados = const []});

  factory ListaCasos.desdeJson(Map<String, dynamic> j) => ListaCasos(
        casos: _lista(j['data']).map(FilaCaso.desdeJson).toList(),
        resumen: _mapa(j['resumen']).map((k, v) => MapEntry(k, _int(v))),
        tipos: (j['tipos'] as List? ?? const []).map((e) => e.toString()).toList(),
        estados: (j['estados'] as List? ?? const []).map((e) => e.toString()).toList(),
      );

  final List<FilaCaso> casos;
  final Map<String, int> resumen; // en_curso, vencidos, resueltos
  final List<String> tipos;
  final List<String> estados;
}

class MensajeCaso {
  const MensajeCaso({required this.id, required this.parte, required this.texto, this.fecha, this.autor, this.adjunto});

  factory MensajeCaso.desdeJson(Map<String, dynamic> j) {
    final a = j['adjunto'];
    return MensajeCaso(
      id: _int(j['id']),
      parte: j['parte'] as String? ?? '',
      texto: j['texto'] as String? ?? '',
      fecha: j['fecha'] as String?,
      autor: j['autor'] as String?,
      adjunto: a is Map ? (nombre: _texto(a['nombre']) ?? 'archivo', mime: _texto(a['mime'])) : null,
    );
  }

  final int id;
  final String parte; // comprador | fabricante | jcb
  final String texto;
  final String? fecha;
  final String? autor;
  final ({String nombre, String? mime})? adjunto;
}

class DetalleCaso {
  const DetalleCaso({
    required this.fila,
    this.motivo = '',
    this.cantidadAfectada,
    this.abiertoPor = '',
    this.resolucion,
    this.resueltoAt,
    this.montoReembolso,
    this.requiereFabricante = false,
    this.fabricanteAcepta,
    this.reembolso,
    this.mensajes = const [],
    this.responder = false,
    this.responderCancelacion = false,
  });

  factory DetalleCaso.desdeJson(Map<String, dynamic> j) {
    final acciones = _mapa(j['acciones']);
    final reembolso = j['reembolso'];
    return DetalleCaso(
      fila: FilaCaso.desdeJson(j),
      motivo: j['motivo'] as String? ?? '',
      cantidadAfectada: _num(j['cantidad_afectada'])?.toInt(),
      abiertoPor: j['abierto_por'] as String? ?? '',
      resolucion: j['resolucion'] as String?,
      resueltoAt: j['resuelto_at'] as String?,
      montoReembolso: _num(j['monto_reembolso'])?.toDouble(),
      requiereFabricante: j['requiere_fabricante'] == true,
      fabricanteAcepta: j['fabricante_acepta'] as bool?,
      reembolso: reembolso is Map<String, dynamic> ? reembolso : null,
      mensajes: _lista(j['mensajes']).map(MensajeCaso.desdeJson).toList(),
      responder: acciones['responder'] == true,
      responderCancelacion: acciones['responder_cancelacion'] == true,
    );
  }

  final FilaCaso fila;
  final String motivo;
  final int? cantidadAfectada;
  final String abiertoPor;
  final String? resolucion;
  final String? resueltoAt;
  final double? montoReembolso;
  final bool requiereFabricante;
  final bool? fabricanteAcepta;
  final Map<String, dynamic>? reembolso; // lo que se reembolsaría hoy (cancelación, solo el comprador)
  final List<MensajeCaso> mensajes;
  final bool responder;
  final bool responderCancelacion;
}

// ---------- Planificación (fabricante) ----------

class Planificacion {
  const Planificacion({this.cronograma = const [], this.capacidad = const [], this.entregas = const []});

  factory Planificacion.desdeJson(Map<String, dynamic> j) => Planificacion(
        cronograma: _lista(j['cronograma'])
            .map((o) => (
                  id: _int(o['id']),
                  codigo: o['codigo'] as String? ?? '',
                  producto: o['producto'] as String? ?? '',
                  cantidad: _int(o['cantidad']),
                  comprador: o['comprador'] as String?,
                  hito: _int(o['hito']),
                  riesgo: Riesgo.desdeJson(o['riesgo']),
                  hitos: _lista(o['hitos']).map((h) => (numero: _int(h['numero']), plan: _texto(h['plan']), real: _texto(h['real']))).toList(),
                ))
            .toList(),
        capacidad: _lista(j['capacidad'])
            .map((c) => (
                  fabricante: c['fabricante'] as String? ?? '',
                  plan: c['plan'] as String?,
                  enProduccion: _int(c['en_produccion']),
                  capacidad: _num(c['capacidad'])?.toInt(),
                  uso: _num(c['uso'])?.toInt(),
                  nivel: _texto(c['nivel']),
                ))
            .toList(),
        entregas: _lista(j['entregas'])
            .map((e) => (id: _int(e['id']), codigo: e['codigo'] as String? ?? '', producto: e['producto'] as String? ?? '', fecha: _texto(e['fecha']), etapa: e['etapa'] as String? ?? '', riesgo: Riesgo.desdeJson(e['riesgo'])))
            .toList(),
      );

  final List<({int id, String codigo, String producto, int cantidad, String? comprador, int hito, Riesgo riesgo, List<({int numero, String? plan, String? real})> hitos})> cronograma;
  final List<({String fabricante, String? plan, int enProduccion, int? capacidad, int? uso, String? nivel})> capacidad;
  final List<({int id, String codigo, String producto, String? fecha, String etapa, Riesgo riesgo})> entregas;
}

// ---------- Proveedores (comprador) y clientes (fabricante) ----------

class Proveedor {
  const Proveedor({required this.id, required this.razonSocial, this.rubro, this.plan, this.promedio, this.opiniones = 0, this.ordenes = 0, this.total = 0, this.detalle = const []});

  factory Proveedor.desdeJson(Map<String, dynamic> j) {
    final cal = _mapa(j['calificacion']);
    return Proveedor(
      id: _int(j['id']),
      razonSocial: j['razon_social'] as String? ?? '',
      rubro: j['rubro'] as String?,
      plan: j['plan'] as String?,
      promedio: _num(cal['promedio'])?.toDouble(),
      opiniones: _int(cal['opiniones']),
      ordenes: _int(j['ordenes']),
      total: _real(j['total']),
      detalle: _lista(j['detalle'])
          .map((o) => (id: _int(o['id']), codigo: o['codigo'] as String? ?? '', producto: o['producto'] as String? ?? '', cantidad: _int(o['cantidad']), precio: _real(o['precio']), puedeRecomprar: o['puede_recomprar'] == true))
          .toList(),
    );
  }

  final int id;
  final String razonSocial;
  final String? rubro;
  final String? plan;
  final double? promedio;
  final int opiniones;
  final int ordenes;
  final double total;
  final List<({int id, String codigo, String producto, int cantidad, double precio, bool puedeRecomprar})> detalle;
}

class Cliente {
  const Cliente({required this.id, required this.razonSocial, this.ciudad, this.ordenes = 0, this.valor = 0, this.ultimaOrden});

  factory Cliente.desdeJson(Map<String, dynamic> j) => Cliente(
        id: _int(j['id']),
        razonSocial: j['razon_social'] as String? ?? '',
        ciudad: j['ciudad'] as String?,
        ordenes: _int(j['ordenes']),
        valor: _real(j['valor']),
        ultimaOrden: j['ultima_orden'] as String?,
      );

  final int id;
  final String razonSocial;
  final String? ciudad;
  final int ordenes;
  final double valor;
  final String? ultimaOrden;
}

// ---------- Seguimiento de exportación (F2-4) ----------

/// Tramo del tracking de un consolidado: alcanzado si tiene fecha.
class TramoSeguimiento {
  const TramoSeguimiento({required this.nombre, this.fecha, this.nota});

  factory TramoSeguimiento.desdeJson(Map<String, dynamic> j) =>
      TramoSeguimiento(nombre: j['nombre'] as String? ?? '', fecha: j['fecha'] as String?, nota: j['nota'] as String?);

  final String nombre;
  final String? fecha;
  final String? nota;
}

/// Orden del comprador con el tracking de su consolidado (GET /seguimiento-exportacion). Sin consolidado aún: [codigoConsolidado] es null.
class OrdenSeguimiento {
  const OrdenSeguimiento({
    required this.id,
    required this.codigo,
    required this.producto,
    required this.etapa,
    this.bultos,
    this.codigoConsolidado,
    this.via,
    this.destino,
    this.estado,
    this.tramoActual = 0,
    this.tramos = const [],
    this.estadoGeneral = 'Por consolidar',
    this.envioPropio,
  });

  factory OrdenSeguimiento.desdeJson(Map<String, dynamic> j) {
    final c = j['consolidado'] as Map<String, dynamic>?;
    return OrdenSeguimiento(
      id: _int(j['id']),
      codigo: j['codigo'] as String? ?? '',
      producto: j['producto'] as String? ?? '',
      etapa: j['etapa'] as String? ?? '',
      bultos: j['bultos'] == null ? null : _int(j['bultos']),
      codigoConsolidado: c?['codigo'] as String?,
      via: c?['via'] as String?,
      destino: c?['destino'] as String?,
      estado: c?['estado'] as String?,
      tramoActual: _int(c?['tramo_actual']),
      tramos: (c?['tramos'] as List? ?? const []).whereType<Map<String, dynamic>>().map(TramoSeguimiento.desdeJson).toList(),
      estadoGeneral: j['estado'] as String? ?? 'Por consolidar',
      envioPropio: j['envio_propio'] as Map<String, dynamic>?,
    );
  }

  static const porConsolidar = 'Por consolidar';

  final int id;
  final String codigo;
  final String producto;
  final String etapa;
  final int? bultos;
  final String? codigoConsolidado;
  final String? via;
  final String? destino;
  final String? estado; // En preparación, En tránsito, Entregado
  final int tramoActual;
  final List<TramoSeguimiento> tramos;
  final String estadoGeneral; // En preparación, En tránsito, Entregado o Por consolidar (también con envío propio)
  final Map<String, dynamic>? envioPropio; // sin consolidado: la orden viajó con su propio envío

  String get estadoVisible => estadoGeneral;

  /// E74: una orden que ya está en el almacén de JCB no espera «llegar a JCB».
  String get textoSinConsolidado {
    if (estadoGeneral != porConsolidar) return '$etapa.';
    return etapa == etapasOrden[5] ? '$etapa. JCB está preparando su envío.' : '$etapa. Se consolidará cuando llegue a JCB.';
  }
}
