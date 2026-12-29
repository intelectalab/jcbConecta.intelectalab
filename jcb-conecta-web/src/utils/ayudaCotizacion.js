import { escalaDe, siguienteEscala } from './escalas'
import { COTIZACION } from './estados'
import { fecha, hoy, monto } from './formato'
import { diasDesde, enDias, haceDias, turnoCotizacion } from './turnos'

const unidades = (n) => Number(n).toLocaleString('es-PE')
const dias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`
/** Días que faltan para una fecha AAAA-MM-DD, contados en Lima (0 = hoy). */
export const faltan = (f) => (f ? Math.round((Date.parse(f) - Date.parse(hoy())) / 86400000) : null)
const enISO = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/** Una frase con lo que conviene saber de la cotización, para su tarjeta. */
export function resumenCotizacion(q, rol) {
  const espera = diasDesde(q.fecha)
  if (q.estado === COTIZACION.SOLICITADA) return rol === 'fabricante' ? `${q.ciudad ?? 'El comprador'} espera tu precio. Solicitada ${haceDias(espera)}.` : `Enviada ${haceDias(espera)}. El fabricante aún no pone precio.`
  if (q.estado === COTIZACION.RESPONDIDA) {
    if (q.contraoferta_pendiente) return rol === 'fabricante' ? 'El comprador propuso otro precio.' : 'La contraoferta está en manos del fabricante.'
    return rol === 'comprador' ? `Listo en ${dias(q.plazo_dias)} si aceptas. Revisa la oferta y decide.` : 'El comprador está evaluando la oferta.'
  }
  if (q.estado === COTIZACION.ACEPTADA) return `Ya es la orden ${q.orden ?? ''}.`
  return { [COTIZACION.VENCIDA]: 'Venció sin respuesta. Puedes pedirla de nuevo desde el producto.', [COTIZACION.RECHAZADA]: 'El comprador no aceptó esta oferta.', [COTIZACION.ANULADA]: 'JCB la anuló.' }[q.estado] ?? ''
}

/**
 * Observaciones que ayudan a decidir. Todo se calcula con datos de la cotización y de la ficha del producto; nada se supone.
 * Devuelve [{ tono: 'bien' | 'ojo' | 'dato', titulo, texto }].
 */
export function consejosCotizacion(q, ficha, rol) {
  const lista = []
  const catalogo = ficha ? escalaDe(ficha.escalas, q.cantidad) : null
  const abierta = Boolean(turnoCotizacion(q))
  if (!abierta) return lista

  if (q.precio != null) {
    if (catalogo) {
      const dif = Math.round((q.precio / catalogo.precio - 1) * 100)
      if (dif < 0) lista.push({ tono: 'bien', titulo: `${-dif} % por debajo del catálogo`, texto: `En el catálogo, ${unidades(q.cantidad)} unidades salen a ${monto(catalogo.precio)} cada una. La oferta es ${monto(q.precio)}: ${monto((catalogo.precio - q.precio) * q.cantidad)} menos en total.` })
      else if (dif > 0) lista.push({ tono: 'ojo', titulo: `${dif} % por encima del catálogo`, texto: `El precio de catálogo para esta cantidad es ${monto(catalogo.precio)}. ${rol === 'comprador' ? 'Puede deberse a lo que pediste en las indicaciones. Pregunta por chat antes de decidir.' : 'Conviene que el comprador sepa el motivo.'}` })
      else lista.push({ tono: 'dato', titulo: 'Igual al catálogo', texto: `La oferta mantiene el precio publicado para ${unidades(q.cantidad)} unidades.` })
    }
    const prox = siguienteEscala(q.escalas, q.cantidad)
    if (rol === 'comprador' && prox) {
      const extra = prox.desde * prox.precio - q.total
      lista.push({ tono: 'dato', titulo: `Desde ${unidades(prox.desde)} u. baja a ${monto(prox.precio)}`, texto: extra <= 0 ? `Pedir ${unidades(prox.desde)} te cuesta ${monto(-extra)} menos que pedir ${unidades(q.cantidad)}.` : `Serían ${unidades(prox.desde - q.cantidad)} unidades más por ${monto(extra)} adicionales. Para eso, pide una nueva cotización.` })
    }
    if (q.plazo_dias) {
      const fin = enISO(enDias(q.plazo_dias))
      const tarde = q.fecha_requerida ? Math.round((Date.parse(fin) - Date.parse(q.fecha_requerida)) / 86400000) : null
      if (tarde > 0) lista.push({ tono: 'ojo', titulo: `No llega a la fecha pedida por ${dias(tarde)}`, texto: `Se pidió para el ${fecha(q.fecha_requerida)}. Aceptando hoy, estaría lista cerca del ${fecha(fin)}, sin contar el envío a Venezuela.` })
      else lista.push({ tono: tarde === null ? 'dato' : 'bien', titulo: `Lista cerca del ${fecha(fin)}`, texto: `Son ${dias(q.plazo_dias)} de producción si se acepta hoy${tarde === null ? '' : `, a tiempo para el ${fecha(q.fecha_requerida)}`}. El envío a Venezuela se suma después.` })
    }
    const vence = faltan(q.vence_el)
    if (vence != null && vence <= 5) lista.push({ tono: 'ojo', titulo: vence <= 0 ? 'Vence hoy' : `Vence en ${dias(vence)}`, texto: 'Después de esa fecha, el fabricante tendría que cotizar otra vez y el precio podría cambiar.' })
  } else {
    if (rol === 'fabricante') {
      if (catalogo) lista.push({ tono: 'dato', titulo: `Pedido de ${monto(catalogo.precio * q.cantidad)}`, texto: `Con tu precio de catálogo (${monto(catalogo.precio)}) para ${unidades(q.cantidad)} unidades.` })
      if (ficha?.variantes) {
        const stock = Object.values(ficha.variantes.stock).reduce((a, b) => a + b, 0)
        if (stock >= q.cantidad && !q.variantes.length) lista.push({ tono: 'bien', titulo: 'Tu stock total alcanza', texto: `Declaraste ${unidades(stock)} unidades. Confirma colores y tallas; quizá puedas ofrecer un plazo más corto.` })
      }
      if (!q.variantes.length && !q.indicaciones) lista.push({ tono: 'ojo', titulo: 'No indicó tallas ni colores', texto: 'Pregúntale por chat antes de fijar el plazo.' })
      if (q.fecha_requerida) lista.push({ tono: faltan(q.fecha_requerida) < 20 ? 'ojo' : 'dato', titulo: `Lo necesita para el ${fecha(q.fecha_requerida)}`, texto: `Faltan ${dias(Math.max(0, faltan(q.fecha_requerida)))}, y la mercadería todavía tiene que viajar a Venezuela.` })
    } else {
      const espera = diasDesde(q.fecha)
      lista.push({ tono: espera >= 3 ? 'ojo' : 'dato', titulo: `Solicitada ${haceDias(espera)}`, texto: espera >= 3 ? (rol === 'jcb' ? 'El fabricante lleva varios días sin responder. Conviene contactarlo.' : 'Está tardando. Escríbele por chat o cotiza el mismo tipo de prenda con otro fabricante.') : 'El fabricante ya la tiene. Te avisaremos en la campana cuando ponga precio.' })
      if (catalogo) lista.push({ tono: 'dato', titulo: `Referencia: ${monto(catalogo.precio * q.cantidad)}`, texto: `Es el precio de catálogo (${monto(catalogo.precio)}) para esa cantidad. El fabricante confirma el definitivo.` })
    }
  }
  return lista
}
