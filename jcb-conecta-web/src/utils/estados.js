/**
 * Catálogo de estados del frontend (regla 6, E23). Cada valor es igual a la constante del modelo del backend
 * (por ejemplo, Cotizacion::RESPONDIDA). Las pantallas comparan con estas constantes, nunca con textos sueltos.
 */
export const PRODUCTO = { EN_REVISION: 'En revisión', PUBLICADO: 'Publicado', RECHAZADO: 'Rechazado', PAUSADO: 'Pausado' }
export const COTIZACION = { SOLICITADA: 'Solicitada', RESPONDIDA: 'Respondida', ACEPTADA: 'Aceptada', RECHAZADA: 'Rechazada', VENCIDA: 'Vencida', ANULADA: 'Anulada' }
export const CONTRAOFERTA = { PENDIENTE: 'Pendiente', ACEPTADA: 'Aceptada', RECHAZADA: 'Rechazada' }
export const MUESTRA = { SOLICITADA: 'Solicitada', ENVIADA: 'Enviada', RECIBIDA: 'Recibida', APROBADA: 'Aprobada', RECHAZADA: 'Rechazada' }
export const CHAT_MENSAJE = { PUBLICADO: 'Publicado', PENDIENTE: 'Pendiente', APROBADO: 'Aprobado', BLOQUEADO: 'Bloqueado' }
export const CHAT_APELACION = { PENDIENTE: 'Pendiente', ACEPTADA: 'Aceptada', RECHAZADA: 'Rechazada' }
export const DOCUMENTO = { PENDIENTE: 'Pendiente', VERIFICADO: 'Verificado' }
export const FABRICANTE = { INVITADO: 'Invitado', EN_REVISION: 'En revisión', APROBADO: 'Aprobado', SUSPENDIDO: 'Suspendido', RECHAZADO: 'Rechazado' }
export const COBRO = { PENDIENTE: 'Pendiente', APROBADO: 'Aprobado', RECHAZADO: 'Rechazado', ANULADO: 'Anulado' }
export const PUBLICIDAD = { SOLICITADO: 'Solicitado', APROBADO: 'Aprobado', ACTIVO: 'Activo', VENCIDO: 'Vencido', RECHAZADO: 'Rechazado', CANCELADO: 'Cancelado' }
export const CASO = { ABIERTO: 'Abierto', EN_ANALISIS: 'En análisis', RESUELTO: 'Resuelto', RECHAZADO: 'Rechazado' }
/** D-27: sobre qué es el caso y su prioridad (Caso::ASUNTOS y PRIORIDADES). */
export const CASO_ASUNTOS = ['Calidad de la mercadería', 'Cantidad incompleta', 'Producto dañado', 'Producto distinto al pedido', 'Demora', 'Pagos', 'Otro']
/** D-58: soluciones de un reclamo (casos.ts). */
export const SOLUCION = { REPONER: 'Reponer las unidades', DESCONTAR: 'Descontar su valor', NUEVA_FECHA: 'Nueva fecha de entrega', EXPLICAR: 'Explicar lo que pasó', NO_PROCEDE: 'No procede' }
export const ASUNTO_DEMORA = 'Demora'
export const PRIORIDADES = ['Baja', 'Media', 'Alta']
export const TONO_PRIORIDAD = { Baja: 'neutro', Media: 'info', Alta: 'peligro' }
export const CASO_TIPO = { RECLAMO: 'Reclamo', DEVOLUCION: 'Devolución', CANCELACION: 'Cancelación' }
/** Etapa de la orden que ya está en el almacén de JCB (hito 5). */
export const ETAPA_RECIBIDA = 'Recibido en JCB'
export const ETAPA_ENTREGADA = 'Entregado al comprador'
export const RECEPCION = { CONFORME: 'Conforme', CON_OBSERVACIONES: 'Con observaciones' }
export const REFERIDO = { INVITADO: 'Invitado', REGISTRADO: 'Registrado', EN_EVALUACION: 'En evaluación', CALIFICADO: 'Calificado', RECHAZADO: 'Rechazado' }
export const TICKET = { ABIERTO: 'Abierto', RESPONDIDO: 'Respondido', CERRADO: 'Cerrado' }
/** Estado del saldo en el cronograma de pagos (Orden::SALDO_*). */
export const SALDO = { POR_COBRAR: 'Por cobrar', POR_CONFIRMAR: 'Por confirmar' }
export const ANTICIPO = { PENDIENTE: 'Pendiente', EN_VERIFICACION: 'En verificación', OBSERVADO: 'Observado', CONFIRMADO: 'Confirmado', COMPROMETIDO: 'Comprometido', APLICADO: 'Aplicado' }
export const ENVIO = { SIN_DATOS: 'Sin datos', EMBALADA: 'Embalada', EN_TRANSITO: 'En tránsito', ENTREGADA: 'Entregada' }
export const COMPRADOR = { PENDIENTE: 'Pendiente', ACTIVO: 'Activo', SUSPENDIDO: 'Suspendido' }
export const AUDIENCIA = { TODOS: 'Todos', COMPRADORES: 'Compradores', FABRICANTES: 'Fabricantes' }
/** F2-2: SolicitudPagoFabricante (ESTADOS) y el estado del pago de una orden para el fabricante (PagoFabricanteService::estadoPago). */
export const SOLICITUD_PAGO = { SOLICITADO: 'Solicitado', APROBADO: 'Aprobado', RECHAZADO: 'Rechazado', PAGADO: 'Pagado' }
export const ESTADO_PAGO = { POR_PAGAR: 'Por pagar', SOLICITADO: 'Solicitado', APROBADO: 'Aprobado', PAGADO: 'Pagado', CANCELADA: 'Cancelada' }
/** F2-4: Consolidado (ESTADOS). */
export const CONSOLIDADO = { EN_PREPARACION: 'En preparación', EN_TRANSITO: 'En tránsito', ENTREGADO: 'Entregado' }
/** F2-3: AlmacenMovimiento (TIPOS y ESTADOS). */
export const MOVIMIENTO = { INGRESO: 'Ingreso', SALIDA: 'Salida a despacho', AJUSTE: 'Ajuste', REVERSO: 'Reverso' }
export const MOVIMIENTO_ESTADO = { APLICADO: 'Aplicado', POR_APROBAR: 'Por aprobar', RECHAZADO: 'Rechazado' }
/** F2-2: AjusteFabricante (ESTADOS). */
export const AJUSTE = { SOLICITADO: 'Solicitado', APROBADO: 'Aprobado', RECHAZADO: 'Rechazado' }
