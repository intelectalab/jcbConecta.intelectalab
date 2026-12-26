import type { Content } from 'pdfmake/interfaces.js'
import { ajustes, type Ajustes } from './ajustes.ts'
import { variantesPedidas } from './almacen.ts'
import type { detalle } from './cotizaciones.ts'
import type { estadoCuenta } from './anticipos.ts'
import { base, type Fila } from './base.ts'
import { config } from './config.ts'
import { aMonto, centavos, cociente } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto } from './fechas.ts'
import { anticipoSugerido, ETAPAS, hitoDe, MODALIDADES, porcentajeAnticipo, precioUnitario, type Orden, type Parte } from './ordenes.ts'
import { columnas, firmas, negrita, parrafo, seccion, tabla, tenue, type Celda, type Hoja } from './pdf.ts'

/** Documentos en PDF de una operación: cotización, estado de cuenta, los siete de la orden y el packing list del consolidado. */
const numero = (n: number, decimales: number) => n.toLocaleString('en-US', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
const monto = (v: string | number | null) => numero(aMonto(centavos(v)), 2)
const deCentavos = (c: number) => numero(aMonto(c), 2)
const unidades = (n: number) => numero(n, 0)
const fechaO = (v: string | null | undefined, otro = '—') => (v ? enTexto(v) : otro)
const jcb = config.jcb
const ruc = (v: string | null) => v && `RUC ${v}`
const impuestos = (o: Fila) => (o.precio_incluye_impuesto ? '(incluye impuestos)' : '(no incluye impuestos)')
const DETALLE = ['Producto', 'Cantidad#', 'Precio unitario (US$)#', 'Importe (US$)#']
interface Variante { color: string | null; talla: string | null; cantidad: number }
const tallas = (v: Variante[]): Content[] => {
  const suyas = v.filter((x) => x.cantidad > 0)
  return suyas.length ? [seccion('Tallas y colores'), tabla(['Color', 'Talla', 'Cantidad#'], suyas.map((x) => [x.color ?? '', x.talla ?? '', unidades(x.cantidad)]))] : []
}

// --- Cotización y estado de cuenta ------------------------------------------------------------------------------

/** E45: lleva lo mismo que ve en pantalla quien la descarga. Solo si el fabricante ya puso precio. */
export function pdfCotizacion(d: Awaited<ReturnType<typeof detalle>> & Fila): Hoja {
  if (d.precio === null) throw errorValidacion({ cotizacion: 'La cotización aún no tiene precio: se descarga cuando el fabricante la responda.' })
  return { titulo: 'Cotización', subtitulo: d.codigo, emitido: true, cuerpo: [
    columnas(['Comprador', negrita(d.comprador), d.ciudad], ['Fabricante', negrita(d.fabricante), { text: 'Contacto a través de JCB CONECTA', color: '#6b7280' }]),
    columnas(['Datos de la cotización', `Fecha de solicitud: ${fechaO(d.fecha)}`, `Estado: ${d.estado}${d.orden ? ` · Orden ${d.orden}` : ''}`, `Validez: ${d.validez_dias ? `${d.validez_dias} días` : '—'}${d.vence_el ? ` (hasta el ${enTexto(d.vence_el)})` : ''}`],
      ['Condiciones', `Incoterm: ${d.incoterm ?? 'Por definir'}`, `Condición de pago: ${d.condicion_pago ?? 'Por definir'}`, `Plazo de producción: ${d.plazo_dias ? `${d.plazo_dias} días` : '—'}`, d.fecha_requerida && `Fecha requerida: ${enTexto(d.fecha_requerida)}`]),
    seccion('Detalle'), tabla(DETALLE, [[d.producto, unidades(d.cantidad), monto(d.precio), monto(d.total)]], ['Total (no incluye impuestos)', monto(d.total)]),
    ...(d.escalas.length ? [seccion('Escalas de precio'), tabla(['Desde', 'Precio unitario (US$)#'], d.escalas.map((e) => [`${unidades(e.desde)} unidades`, monto(e.precio)]))] : []),
    ...tallas(d.variantes as Variante[]),
    ...(d.indicaciones || d.especificaciones ? [seccion('Indicaciones del comprador'), ...[d.indicaciones, d.especificaciones].filter(Boolean).map((t) => parrafo(t))] : []),
    ...(d.motivo_anulacion ? [seccion('Anulada por JCB'), parrafo(d.motivo_anulacion)] : []),
  ], pie: 'Documento generado por la plataforma JCB CONECTA. Precios en dólares estadounidenses, sin impuestos. La cotización se acepta dentro de la plataforma, donde el comprador elige la modalidad; al aceptarla se convierte en una orden protegida por TRADE PROTECT. Las comunicaciones entre las partes se realizan dentro de la plataforma.' }
}
export function pdfEstadoCuenta(d: Awaited<ReturnType<typeof estadoCuenta>>): Hoja {
  const i = d.indicadores
  const o = (n: number) => (n ? monto(n) : '')
  return { titulo: 'Estado de cuenta', subtitulo: d.comprador, emitido: true, cuerpo: [{ text: '', margin: [0, 6, 0, 0] },
    tabla(['Anticipos confirmados', `Órdenes (${i.cantidad_ordenes})`, 'Saldo por pagar'], [[`US$ ${monto(i.anticipos_confirmados)}`, `US$ ${monto(i.ordenes)}`,
      { text: [negrita(`US$ ${monto(i.saldo_por_pagar)}`), i.saldo_a_favor > 0 ? `\nSaldo a favor: US$ ${monto(i.saldo_a_favor)}` : ''] }]]),
    seccion('Movimientos'), tabla(['Fecha', 'Concepto', 'Estado', 'Cargo (US$)#', 'Abono (US$)#', 'Saldo (US$)#'],
      d.movimientos.map((m) => [enTexto(m.fecha), m.concepto, m.estado + (m.no_suma ? ' (no suma)' : ''), o(m.cargo), o(m.abono), monto(m.saldo)]), d.movimientos.length ? undefined : ['Sin movimientos.'], [52, '*', 86, 'auto', 'auto', 'auto']),
    tenue('Los anticipos suman cuando están Confirmado, Comprometido o Aplicado.')] }
}

// --- Orden ------------------------------------------------------------------------------------------------------

/** Lo que la orden no trae y usan sus documentos. */
interface Datos { o: Orden; v: Variante[]; mas: Fila; a: Ajustes }
const despachada = (o: Orden) => (o.hito_actual >= 4 ? null : 'El documento se genera cuando la orden se despacha desde Gamarra.')
/** Cada parte recibe solo lo que le corresponde (P-34): el comprador no ve la orden de compra y el fabricante no ve lo que paga el comprador. */
const DE_ORDEN: Record<string, { titulo: string; partes: Parte[]; falta?: (o: Orden) => string | null; cuerpo: (d: Datos) => Content[] }> = {
  proforma: { titulo: 'Proforma', partes: [null, 'comprador'], cuerpo: ({ o, v }) => {
    const [porcentaje, anticipo, total] = [porcentajeAnticipo(o), anticipoSugerido(o), centavos(o.total_comprador)]
    return [columnas(['Comprador', negrita(o.comprador), o.ciudad], ['Condiciones', `Modalidad: ${MODALIDADES[o.modalidad]}`, `Incoterm: ${o.incoterm ?? 'Por definir'}`, `Condición de pago: ${o.condicion_pago}`, `Plazo de producción: ${o.plazo_dias} días`]),
      seccion('Detalle'), tabla(DETALLE, o.modalidad === 'A' ? [mercaderia(o, o.producto), [`Comisión de intermediación JCB (${Number(o.porcentaje_jcb)} %)`, '', '', monto(o.monto_jcb)]] : [reventa(o, o.producto)], [`Total ${impuestos(o)}`, monto(o.total_comprador)]),
      ...tallas(v), seccion('Cronograma de pagos'),
      tabla(['Concepto', 'Monto (US$)#'], [[`Anticipo (${porcentaje} %)`, deCentavos(anticipo)], ...(porcentaje < 100 ? [[`Saldo contra despacho (${100 - porcentaje} %)`, deCentavos(total - anticipo)]] : [])])]
  } },
  orden_compra: { titulo: 'Orden de compra', partes: [null, 'fabricante'], cuerpo: ({ o, v, mas }) => [
    columnas(['Fabricante', negrita(o.fabricante), ruc(mas.ruc), o.rubro], ['Entrega', `Lugar: ${jcb.almacen}`, `Plazo de producción: ${o.plazo_dias} días`, `Despacho programado: ${fechaO(hitoDe(o, 4)?.fecha_plan, 'Por definir')}`]),
    seccion('Detalle'), tabla(DETALLE, [mercaderia(o, o.producto)], [`Total ${impuestos(o)}`, monto(o.valor_mercaderia)]), ...tallas(v),
    ...(mas.especificaciones ? [seccion('Especificaciones'), parrafo(mas.especificaciones)] : []),
    seccion('Hitos TRADE PROTECT'), tabla(['Hito', 'Fecha plan'], o.hitos.map((h) => [`${h.numero}. ${ETAPAS[h.numero]}`, enTexto(h.fecha_plan)]))] },
  acta_recepcion: { titulo: 'Acta de recepción', partes: [null, 'comprador'], falta: (o) => (o.recepcion ? null : 'La mercadería aún no se recibe en el almacén de JCB.'), cuerpo: ({ o }) => {
    const r = o.recepcion!
    return [columnas(['Orden', `Producto: ${o.producto}`, `Cantidad pedida: ${unidades(o.cantidad)} u.`, `Fabricante: ${o.fabricante}`, `Comprador: ${o.comprador}`],
      ['Recepción', `Lugar: ${jcb.almacen}`, `Fecha: ${enTexto(r.fecha)}`, `Bultos: ${r.bultos}`, `Peso: ${monto(r.peso_kg)} kg`]),
    seccion('Resultado'), tabla(['Estado', 'Observaciones'], [[r.estado, r.observaciones || 'Sin observaciones']]), firmas(`Recibido por ${jcb.razon_social}`, `Entregado por ${o.fabricante}`)]
  } },
  constancia_entrega: { titulo: 'Constancia de entrega', partes: [null, 'comprador', 'fabricante'], falta: (o) => (o.hito_actual === 6 ? null : 'La orden aún no se entrega al comprador.'), cuerpo: ({ o }) => {
    const [entrega, r] = [hitoDe(o, 6)?.fecha_real, o.recepcion]
    return [{ margin: [0, 12, 0, 0], text: ['Se deja constancia de que la mercadería de la orden ', negrita(o.codigo), ' fue entregada al comprador ', negrita(o.comprador), entrega ? ` el ${enTexto(entrega)}.` : '.'] },
      seccion('Detalle'), tabla(['Producto', 'Fabricante', 'Cantidad#'], [[o.producto, o.fabricante, unidades(o.cantidad)]]),
      seccion('Hitos TRADE PROTECT'), tabla(['Hito', 'Fecha plan', 'Fecha real'], o.hitos.map((h) => [`${h.numero}. ${ETAPAS[h.numero]}`, enTexto(h.fecha_plan), fechaO(h.fecha_real)])),
      ...(r ? [seccion('Recepción en JCB'), `${enTexto(r.fecha)} · ${r.bultos} bultos · ${monto(r.peso_kg)} kg · ${r.estado}`] : []), firmas(jcb.razon_social, `Recibido por ${o.comprador}`)]
  } },
  guia_remision: { titulo: 'Guía de remisión', partes: [null, 'comprador', 'fabricante'], falta: despachada, cuerpo: ({ o, v, mas }) => {
    const [d, r, suyas] = [hitoDe(o, 4), o.recepcion, v.filter((x) => x.cantidad > 0)]
    return [columnas(['Remitente', negrita(o.fabricante), ruc(mas.ruc), `Punto de partida: ${mas.punto_produccion || 'Gamarra, Lima'}`], ['Destinatario', negrita(jcb.razon_social), ruc(jcb.ruc), `Punto de llegada: ${jcb.almacen}`]),
      seccion('Traslado'), `Fecha de traslado: ${fechaO(d?.fecha_real ?? d?.fecha_plan, 'Por definir')}${r ? ` · Bultos recibidos: ${r.bultos} · Peso: ${monto(r.peso_kg)} kg` : ''}`,
      seccion('Detalle'), tabla(['Descripción', 'Cantidad#'], suyas.length ? suyas.map((x) => [`${o.producto} · ${x.color} · ${x.talla}`, unidades(x.cantidad)]) : [[conTallas(o, mas), unidades(o.cantidad)]], ['Total', `${unidades(o.cantidad)} u.`]),
      tenue('Documento informativo de la plataforma. No reemplaza a la guía de remisión electrónica que corresponda emitir.')]
  } },
  packing_list: { titulo: 'Packing list', partes: [null, 'comprador'], falta: despachada, cuerpo: ({ o, a }) => {
    const [e, b] = [o.envio, embalaje(o, a)]
    const [porBulto, resto, peso] = [Math.floor(o.cantidad / b.bultos), o.cantidad % b.bultos, cociente(centavos(b.peso), b.bultos * 100, 2)]
    return [columnas(['Embarcador', negrita(jcb.razon_social), jcb.almacen], ['Consignatario', negrita(e?.consignatario || o.comprador), e?.destino || o.ciudad, e?.via && `Vía ${e.via}${e.transportista ? ` · ${e.transportista}` : ''}`]),
      seccion('Bultos'), tabla(['Bulto', 'Contenido', 'Unidades#', 'Peso (kg)#'], Array.from({ length: b.bultos }, (_, i) => [`${i + 1}/${b.bultos}`, o.producto, unidades(porBulto + (i < resto ? 1 : 0)), monto(peso)]),
        [`Total${e?.dimensiones ? ` · dimensiones ${e.dimensiones}` : ''}`, unidades(o.cantidad), monto(b.peso)], [60, '*', 'auto', 'auto']),
      ...(b.estimado ? [tenue('Bultos y peso estimados con los parámetros de costeo: aún no se registra la ficha de embalaje.')] : [])]
  } },
  factura_comercial: { titulo: 'Factura comercial', partes: [null, 'comprador'], falta: despachada, cuerpo: ({ o, mas }) => [
    columnas(['Vendedor', negrita(jcb.razon_social), ruc(jcb.ruc), jcb.direccion], ['Comprador', negrita(o.comprador), mas.rif && `RIF ${mas.rif}`, o.ciudad]),
    { text: `Incoterm: ${o.incoterm ?? 'Por definir'} · Modalidad: ${MODALIDADES[o.modalidad]} · Condición de pago: ${o.condicion_pago}`, margin: [0, 8, 0, 0] },
    seccion('Detalle'), tabla(['Descripción', ...DETALLE.slice(1)], o.modalidad === 'A' ? [mercaderia(o, conTallas(o, mas)), ['Comisión de intermediación JCB', '', '', monto(o.monto_jcb)]] : [reventa(o, conTallas(o, mas))], [`Total ${impuestos(o)}`, monto(o.total_comprador)]),
    tenue('Documento informativo: no es un comprobante de pago electrónico.')] },
}
const conTallas = (o: Orden, mas: Fila) => `${o.producto}${mas.tallas ? ` · tallas ${mas.tallas}` : ''}`
const mercaderia = (o: Orden, nombre: string): Celda[] => [nombre, unidades(o.cantidad), deCentavos(precioUnitario(o)), monto(o.valor_mercaderia)]
/** Modalidad B: el comprador ve un solo precio, sin el margen de JCB. */
const reventa = (o: Orden, nombre: string): Celda[] => [nombre, unidades(o.cantidad), numero(cociente(centavos(o.total_comprador), o.cantidad * 100, 2), 2), monto(o.total_comprador)]
/** Bultos y peso de la ficha de embalaje; si aún no existe, se estiman con los parámetros de costeo. */
function embalaje(o: Orden, a: Ajustes): { bultos: number; peso: number; estimado: boolean } {
  const e = o.envio
  if (e?.bultos && Number(e.peso_kg)) return { bultos: e.bultos, peso: Number(e.peso_kg), estimado: false }
  return { bultos: Math.ceil(o.cantidad / Math.max(1, Math.trunc(a.numero('costeo_unidades_bulto', 60)))), peso: aMonto(centavos(o.cantidad * a.numero('costeo_kg_prenda', 0.28))), estimado: true }
}
/** Relaciones que la orden debe traer para sus documentos. */
export const PARA_DOCUMENTOS = ['recepcion', 'envio'] as const

export async function pdfOrden(o: Orden, clave: string, parte: Parte): Promise<Hoja> {
  const doc = Object.hasOwn(DE_ORDEN, clave) ? DE_ORDEN[clave]! : undefined
  if (!doc) throw errorValidacion({ documento: 'El documento no existe.' })
  if (!doc.partes.includes(parte)) throw new ErrorApi(403, 'Este documento no está disponible para tu cuenta.')
  const falta = doc.falta?.(o)
  if (falta) throw errorValidacion({ documento: falta })
  const [mas, v, a] = await Promise.all([base.una('SELECT f.ruc, f.punto_produccion, c.rif, p.tallas, q.especificaciones FROM ordenes o JOIN fabricantes f ON f.id = o.fabricante_id JOIN compradores c ON c.id = o.comprador_id JOIN productos p ON p.id = o.producto_id JOIN cotizaciones q ON q.id = o.cotizacion_id WHERE o.id = $1', [o.id]),
    base.filas<Variante>('SELECT color, talla, cantidad FROM cotizacion_variantes WHERE cotizacion_id = $1 AND deleted_at IS NULL ORDER BY id', [o.cotizacion_id]), ajustes()])
  // La dirección del fabricante está protegida para el comprador, igual que en el catálogo.
  if (parte === 'comprador') mas!.punto_produccion = null
  return { titulo: doc.titulo, subtitulo: `${o.codigo} · Cotización ${o.cotizacion}`, emitido: true, cuerpo: doc.cuerpo({ o, v, mas: mas!, a }) }
}

/** Packing list consolidado (P-56): bultos y peso de cada orden según su ficha de embalaje, o estimados. */
export async function pdfConsolidado(k: Fila, lista: Orden[]): Promise<Hoja> {
  if (!lista.length) throw errorValidacion({ documento: 'El consolidado no tiene órdenes.' })
  const [pedidas, a] = await Promise.all([variantesPedidas(lista), ajustes()])
  const filas = lista.map((o) => ({ o, v: pedidas.get(o.id)!, ...embalaje(o, a) }))
  const suma = (campo: 'bultos' | 'peso') => filas.reduce((t, f) => t + centavos(f[campo]), 0) / 100
  return { titulo: 'Packing list consolidado', subtitulo: `Consolidado ${k.codigo} · ${k.via} a ${k.destino}`, emitido: true, cuerpo: [
    columnas(['Embarcador', negrita(jcb.razon_social), jcb.almacen], ['Expedición', negrita(`Consolidado ${k.codigo}`), `Vía ${k.via} · destino ${k.destino}`, [k.transportista, k.guia && `guía ${k.guia}`].filter(Boolean).join(' · ')]),
    seccion('Órdenes'), tabla(['Orden', 'Consignatario', 'Contenido', 'Unidades#', 'Bultos#', 'Peso (kg)#'], filas.map(({ o, v, bultos, peso, estimado }) => [o.codigo, o.envio?.consignatario || o.comprador,
      { text: [o.producto, v.length > 1 || v[0]!.color !== null ? { text: `\n${v.map((x) => `${`${x.color ?? ''} ${x.talla ?? ''}`.trim()}: ${x.cantidad}`).join(' · ')}`, color: '#6b7280' } : ''] }, unidades(o.cantidad), `${bultos}${estimado ? '*' : ''}`, monto(peso)]),
    [`Total · ${filas.length} orden(es)${Number(k.volumen_m3) ? ` · volumen ${monto(k.volumen_m3)} m³` : ''}`, unidades(filas.reduce((t, f) => t + f.o.cantidad, 0)), String(k.bultos ?? suma('bultos')), monto(k.peso_kg ?? suma('peso'))], [68, '*', '*', 'auto', 'auto', 'auto']),
    ...(filas.some((f) => f.estimado) ? [tenue('* Bultos y peso estimados con los parámetros de costeo: la orden aún no tiene ficha de embalaje.')] : []),
    ...(k.bultos || k.peso_kg ? [tenue('Los totales de bultos y peso son los del consolidado.')] : [])] }
}
