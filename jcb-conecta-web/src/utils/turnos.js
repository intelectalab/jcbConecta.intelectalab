import { ANTICIPO, CONTRAOFERTA, COTIZACION, SALDO } from './estados'

/** Parte desde la que mira el usuario. */
export const rolDe = (usuario) => usuario?.empresa?.tipo ?? 'jcb'

/** Quién debe actuar en una cotización y qué debe hacer (null si ya terminó). */
export function turnoCotizacion(q) {
  if (q.estado === COTIZACION.SOLICITADA) return { rol: 'fabricante', tarea: 'poner precio y plazo.' }
  if (q.estado !== COTIZACION.RESPONDIDA) return null
  return q.contraoferta_pendiente || q.contraoferta?.estado === CONTRAOFERTA.PENDIENTE
    ? { rol: 'fabricante', tarea: 'responder la contraoferta.' }
    : { rol: 'comprador', tarea: 'aceptar, proponer otro precio o rechazar.' }
}

/** Quién debe actuar en una orden según su próximo hito. El fabricante no recibe datos del pago: solo sabe que JCB lo confirma. */
export function turnoOrden(o) {
  if (o.cancelada_at || o.hito >= 6) return null
  if (o.hito === 0) {
    if (!o.pagos) return { rol: 'jcb', tarea: 'confirmar el anticipo del comprador. Después empieza la producción.' }
    const anticipo = o.pagos.filas[0]
    return anticipo.estado === ANTICIPO.PENDIENTE && !anticipo.detalle
      ? { rol: 'comprador', tarea: 'registrar el anticipo para empezar.' }
      : { rol: 'jcb', tarea: 'verificar y confirmar el anticipo.' }
  }
  // Ya en JCB, la mercadería no se entrega con saldo pendiente.
  const saldo = o.hito === 5 ? o.pagos?.filas[1]?.estado : null
  if (saldo === SALDO.POR_COBRAR) return { rol: 'comprador', tarea: 'pagar el saldo para que JCB entregue la mercadería.' }
  if (saldo === SALDO.POR_CONFIRMAR) return { rol: 'jcb', tarea: 'confirmar el pago del saldo.' }
  const [rol, tarea] = {
    1: ['fabricante', 'iniciar la producción.'], 2: ['fabricante', 'terminar el control de calidad.'], 3: ['fabricante', 'despachar desde Gamarra.'],
    4: ['jcb', 'recibir e inspeccionar la mercadería.'], 5: ['jcb', 'entregar al comprador.'],
  }[o.hito]
  return { rol, tarea }
}

const DIA = 86400000
/** Días enteros desde una fecha hasta hoy (negativo si es futura). */
export const diasDesde = (fecha) => (fecha ? Math.floor((Date.now() - new Date(fecha).getTime()) / DIA) : null)
export const enDias = (dias) => new Date(Date.now() + dias * DIA)
export const haceDias = (n) => (n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`)
