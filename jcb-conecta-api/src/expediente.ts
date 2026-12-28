import { ajustes, type Ajustes } from './ajustes.ts'
import { conArchivos, enlaceFirmado, nombreNeutro } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { tiposDisponibles, vencido } from './casos.ts'
import { imagenDe } from './catalogo.ts'
import { aMonto, centavos, cociente, dolares } from './dinero.ts'
import { calificacionDe } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { conZona, desdeBase, dia, diaONulo, diasEntre, hoy, paraBase, sumarDias } from './fechas.ts'
import { exigirSinContacto } from './filtro.ts'
import type { Archivo } from './formulario.ts'
import { ANTICIPO_POR_VINCULAR, anticipoDe, anticipoRecibido, anticipoSugerido, bloquearOrden, entregaPrometida, etapa, ETAPAS, exigirOperacionNueva, exigirVigente, hitoDe, horasIncidencia, LOGISTICA, MODALIDADES, montoSaldo, motivoNoPuedeSaldo,
  cancelacionEnCurso, parteDe, porcentajeAnticipo, precioUnitario, riesgo, saldoPorConfirmar, type Orden, type Parte } from './ordenes.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { bloquear } from './secuencias.ts'
import { estimarImpuestos, logistica } from './tributos.ts'

/**
 * Expediente 360° de la orden y lo que cada parte hace en él. Lo que ve cada uno (P-34):
 *  - JCB: todo. - Comprador: su total; la comisión solo en modalidad A (en B el margen es interno).
 *  - Fabricante: el valor de su mercadería; nunca montos de JCB ni el anticipo del comprador (E7).
 */
const RESPONSABLE = ['', 'JCB', 'Fabricante', 'Fabricante', 'Fabricante', 'JCB', 'JCB']
const ETIQUETA_EVIDENCIA: Record<string, string> = { foto: 'Foto', video: 'Video', documento: 'Informe' }
const EVIDENCIAS_MAXIMO = 60
const PARTES: Record<string, string> = { comprador: 'Comprador', fabricante: 'Fabricante', jcb: 'JCB' }
const TERMINOS = ['El precio, la cantidad y el plazo acordados quedan fijos desde la aceptación.', 'La modalidad comercial (A o B) queda bloqueada y no puede cambiarse.', 'El anticipo se aplica a esta orden y se libera por hitos TRADE PROTECT.',
  'Cualquier diferencia de calidad o cantidad se reporta como incidencia dentro de las :horas horas de la recepción.', 'El contacto comercial fuera de la plataforma está restringido durante la operación.']

/** La orden debe traer terminos, evidencias, recepcion y calificacion. */
export async function expediente(c: Contexto, o: Orden) {
  const parte = parteDe(c.usuario)
  const jcb = parte === null
  const [a, extra, calificacion, registradoPor, libre] = await Promise.all([ajustes(),
    base.una(`SELECT c.nombre AS categoria, p.tallas, pl.nombre AS plan FROM productos p LEFT JOIN categorias c ON c.id = p.categoria_id, compradores b JOIN planes pl ON pl.id = b.plan_id WHERE p.id = $1 AND b.id = $2`, [o.producto_id, o.comprador_id]) as Promise<Fila>,
    calificacionDe(o.fabricante_id), jcb && saldoPorConfirmar(o) ? base.una('SELECT name FROM users WHERE id = $1 AND deleted_at IS NULL', [o.saldo_registrado_por]) : undefined,
    o.anticipo ? undefined : base.una('SELECT * FROM anticipos WHERE orden_sugerida_id = $1 AND estado = ANY($2) AND deleted_at IS NULL ORDER BY id DESC LIMIT 1', [o.id, ANTICIPO_POR_VINCULAR])])
  // Anticipo comprometido a la orden o, si aún no se vincula, el que el comprador registró para ella.
  const an = o.anticipo ?? libre
  const horas = await horasIncidencia(o, a)
  const total = centavos(o.total_comprador)
  const veComision = jcb || (parte === 'comprador' && o.modalidad === 'A')
  // P-57: el comprador no ve los casos que el fabricante abrió ante JCB.
  const casos = o.casos.filter((k) => parte !== 'comprador' || k.abierto_por !== 'fabricante')
  const [impuestos, auditoria] = await Promise.all([parte === 'fabricante' || o.cancelada_at ? null : estimarImpuestos(centavos(o.modalidad === 'B' ? o.total_comprador : o.valor_mercaderia), o.cantidad), jcb ? auditoriaDe(o) : null])
  return {
    id: o.id, codigo: o.codigo, fecha: o.created_at, parte, cotizacion: o.cotizacion, cotizacion_id: o.cotizacion_id,
    producto: { id: o.producto_id, nombre: o.producto, categoria: extra.categoria, tallas: extra.tallas, imagen: imagenDe(c.r, o.imagen_id) },
    comprador: { id: o.comprador_id, razon_social: o.comprador, ciudad: o.ciudad, plan: extra.plan }, fabricante: { id: o.fabricante_id, razon_social: o.fabricante, rubro: o.rubro, calificacion },
    cantidad: o.cantidad, incoterm: o.incoterm, condicion_pago: o.condicion_pago, plazo_dias: o.plazo_dias,
    modalidad: { clave: o.modalidad, nombre: MODALIDADES[o.modalidad], porcentaje: veComision ? Number(o.porcentaje_jcb) : null, monto_jcb: veComision ? Number(o.monto_jcb) : null },
    montos: { precio_unitario: parte === 'comprador' ? cociente(total, o.cantidad * 100, 4) : aMonto(precioUnitario(o)), valor_mercaderia: parte === 'comprador' ? null : Number(o.valor_mercaderia), total_comprador: parte === 'fabricante' ? null : aMonto(total) },
    hito: o.hito_actual, etapa: etapa(o), logistica: o.cancelada_at ? 'Cancelada' : LOGISTICA[o.hito_actual], riesgo: riesgo(o, a), entrega_prometida: entregaPrometida(o),
    anticipo: an && parte !== 'fabricante' ? { codigo: an.codigo, monto: Number(an.monto), estado: an.estado, referencia: an.referencia, fecha: an.fecha_pago, porcentaje: total > 0 ? cociente(centavos(an.monto) * 100, total, 0) : 0 } : null,
    anticipo_sugerido: parte === 'fabricante' ? null : aMonto(anticipoSugerido(o)), porcentaje_anticipo: porcentajeAnticipo(o), hitos: hitosDe(o),
    evidencias: o.evidencias!.map((e) => ({ id: e.id, hito: e.hito, tipo: e.tipo, nombre: parte === 'comprador' ? nombreNeutro(ETIQUETA_EVIDENCIA[e.tipo] ?? 'Evidencia', e.mime) : e.nombre_original, url: enlaceFirmado(c.r, 'evidencias', e.id), fecha: e.created_at })),
    casos: casos.map((k) => ({ id: k.id, codigo: k.codigo, tipo: k.tipo, estado: k.estado, plazo: k.plazo_at, vencido: vencido(k), fecha: k.created_at })), cancelada_at: o.cancelada_at,
    recepcion: o.recepcion ? { fecha: desdeBase(o.recepcion.fecha), bultos: o.recepcion.bultos, peso_kg: o.recepcion.peso_kg, estado: o.recepcion.estado, observaciones: o.recepcion.observaciones } : null,
    calificacion: o.calificacion ? { estrellas: o.calificacion.estrellas, comentario: o.calificacion.comentario } : null,
    terminos: { textos: TERMINOS.map((t) => t.replace(':horas', String(horas))), horas_incidencia: horas,
      aceptaciones: Object.fromEntries(['comprador', 'fabricante'].map((p) => { const t = o.terminos!.find((x) => x.parte === p); return [p, t ? { fecha: t.aceptado_at, ip: jcb ? t.ip : null } : null] })) },
    pagos: parte === 'fabricante' ? null : pagosDe(o, an, registradoPor, jcb), impuestos, costeo: jcb ? costeoDe(o, a) : null, documentos: documentosDe(o, parte), auditoria, historial: historialDe(o, casos, parte === 'comprador'), permisos: permisosDe(c, o, an, horas),
  }
}

function hitosDe(o: Orden) {
  return o.hitos.map((h) => {
    const siguiente = h.numero === o.hito_actual + 1
    const fin = h.fecha_real ? dia(h.fecha_real) : siguiente ? hoy() : null
    return { numero: h.numero, nombre: ETAPAS[h.numero], responsable: RESPONSABLE[h.numero], plan: h.fecha_plan, real: diaONulo(h.fecha_real), desvio: fin ? diasEntre(h.fecha_plan, fin) : null, estado: h.numero <= o.hito_actual ? 'Completado' : siguiente ? 'En curso' : 'Pendiente' }
  })
}
/** Cronograma de pagos del comprador: anticipo según la condición de pago y saldo contra despacho. */
function pagosDe(o: Orden, an: Fila | undefined, registradoPor: Fila | undefined, jcb: boolean) {
  const porcentaje = porcentajeAnticipo(o)
  const saldo = montoSaldo(o)
  const filas: Fila[] = [{ concepto: `Anticipo (${porcentaje} %)`, vence: sumarDias(dia(o.created_at), 2), monto: aMonto(anticipoDe(o) || anticipoSugerido(o)), estado: an?.estado ?? 'Pendiente', detalle: an ? `${an.codigo} · ${an.referencia}` : null }]
  if (porcentaje < 100) {
    const pagado = o.saldo_pagado_at || (anticipoDe(o) && saldo <= 0)
    filas.push({ concepto: 'Saldo contra despacho', vence: hitoDe(o, 4)?.fecha_plan ?? null, monto: aMonto(saldo), estado: pagado ? 'Pagado' : saldoPorConfirmar(o) ? 'Por confirmar' : o.hito_actual >= 4 ? 'Por cobrar' : 'Programado', detalle: o.saldo_referencia })
  }
  const cubierto = anticipoRecibido(an) ? centavos(an!.monto) : 0
  const neto = centavos(o.total_comprador) - cubierto - (o.saldo_pagado_at ? saldo : 0)
  return { filas, cubierto: aMonto(cubierto), pendiente: aMonto(Math.max(0, neto)), a_favor: aMonto(Math.max(0, -neto)), saldo: aMonto(saldo),
    // D-34: lo que otra persona de JCB debe confirmar; el comprador solo ve el estado.
    por_confirmar: jcb && saldoPorConfirmar(o) ? { monto: Number(o.saldo_monto), referencia: o.saldo_referencia, fecha: o.saldo_registrado_at, registrado_por: registradoPor?.name ?? null } : null }
}
/** Costeo referencial (solo JCB). Flete y seguro se suman solo si el Incoterm los incluye (P-23); sin Incoterm se muestran como referencia. */
function costeoDe(o: Orden, a: Ajustes) {
  const total = centavos(o.total_comprador)
  const valor = centavos(o.valor_mercaderia)
  const l = logistica(o.cantidad, total, a)
  const incluye = o.incoterm === null || o.incoterm === 'CIF La Guaira'
  const puesto = total + (incluye ? l.flete + l.seguro : 0)
  return { valor_mercaderia: aMonto(valor), etiqueta_jcb: o.modalidad === 'A' ? 'Comisión de intermediación JCB' : 'Margen de trading JCB', monto_jcb: Number(o.monto_jcb), total_mercaderia: aMonto(total), kg: l.kg, flete: aMonto(l.flete), seguro: aMonto(l.seguro),
    incluye_logistica: incluye, costo_puesto: aMonto(puesto), costo_unitario: cociente(puesto, o.cantidad * 100, 4), resultado_jcb_pct: valor > 0 ? cociente(centavos(o.monto_jcb) * 100, valor, 2) : 0 }
}
/** El fabricante no ve la proforma, el comprobante, el acta, el packing list ni la factura; el comprador no ve la orden de compra al fabricante. */
function documentosDe(o: Orden, parte: Parte) {
  const media = o.evidencias!.filter((e) => e.tipo !== 'documento').length
  const despachada = o.hito_actual >= 4
  const todos: [string, string, boolean, string, Fila?][] = [
    ['proforma', `Proforma de la cotización ${o.cotizacion}`, true, 'pdf'], ['orden_compra', `Orden de compra ${o.codigo}`, true, 'pdf'],
    ['comprobante_anticipo', 'Comprobante de anticipo', Boolean(o.anticipo?.comprobante_ruta) && anticipoRecibido(o.anticipo), 'anticipo', { anticipo_id: o.anticipo?.id ?? null }],
    ['evidencias', `Fotos y video de producción (${media})`, media > 0, 'evidencias'], ['informe_calidad', 'Informe de control de calidad', o.evidencias!.length > media, 'evidencias'], ['acta_recepcion', 'Acta de recepción en JCB', Boolean(o.recepcion), 'pdf'],
    ['guia_remision', 'Guía de remisión Gamarra', despachada, 'pdf'], ['packing_list', 'Packing list', despachada, 'pdf'], ['factura_comercial', 'Factura comercial (informativa)', despachada, 'pdf'], ['constancia_entrega', 'Constancia de entrega', o.hito_actual === 6, 'pdf']]
  const oculto = parte === 'fabricante' ? ['proforma', 'comprobante_anticipo', 'acta_recepcion', 'packing_list', 'factura_comercial'] : parte === 'comprador' ? ['orden_compra'] : []
  return todos.filter(([clave]) => !oculto.includes(clave)).map(([clave, nombre, disponible, tipo, mas]) => ({ clave, nombre, disponible, tipo, ...mas }))
}
/**
 * V4 (D-28): historial que ven las tres partes. Sale de los datos de la orden, no de la bitácora: así nadie recibe montos ni acciones
 * internas que no le corresponden (P-34). JCB ve además la bitácora completa.
 */
function historialDe(o: Orden, casos: Fila[], sinNombres: boolean) {
  const f: [fecha: string, texto: string, quien: string, tipo: string][] = [[o.created_at, `Orden creada al aceptar la cotización ${o.cotizacion}`, 'Comprador', 'orden']]
  for (const t of o.terminos!) f.push([t.aceptado_at, 'Aceptó los términos de la orden', PARTES[t.parte]!, 'terminos'])
  for (const h of o.hitos) if (h.fecha_real) f.push([h.fecha_real, `Hito «${ETAPAS[h.numero]}»`, RESPONSABLE[h.numero]!, 'hito'])
  for (const e of o.evidencias!) f.push([e.created_at, sinNombres ? 'Evidencia cargada' : `Evidencia cargada: ${e.nombre_original}`, 'Fabricante', 'evidencia'])
  for (const k of casos) {
    f.push([k.created_at, `${k.tipo} ${k.codigo} abierto${k.asunto ? `: ${k.asunto}` : ''}`, PARTES[k.abierto_por]!, 'caso'])
    if (k.resuelto_at) f.push([k.resuelto_at, `${k.tipo} ${k.codigo}: ${k.estado.toLowerCase()}`, 'JCB', 'caso'])
  }
  if (o.cancelada_at) f.push([o.cancelada_at, 'Orden cancelada', 'JCB', 'cancelada'])
  if (o.calificacion) f.push([o.calificacion.created_at, `Calificó al fabricante con ${o.calificacion.estrellas} de 5`, 'Comprador', 'calificacion'])
  return f.sort((a, b) => Date.parse(b[0]) - Date.parse(a[0])).map(([fecha, texto, quien, tipo]) => ({ fecha: conZona(fecha), texto, quien, tipo }))
}
/** Bitácora de la orden: sus eventos y los de su cotización, su anticipo y sus casos. */
const auditoriaDe = (o: Orden) => base.filas(`SELECT fecha, usuario, accion, modulo FROM bitacora WHERE (entidad_tipo = 'Orden' AND entidad_id = $1) OR accion LIKE ANY($2) ORDER BY fecha DESC, id DESC LIMIT 100`,
  [o.id, [o.codigo, o.cotizacion, o.anticipo?.codigo, ...o.casos.map((k) => k.codigo)].filter(Boolean).map((x) => `%${x}%`)])

function permisosDe(c: Contexto, o: Orden, an: Fila | undefined, horas: number) {
  const u = c.usuario
  const parte = parteDe(u)
  const siguiente = o.hito_actual + 1
  const viva = !o.cancelada_at
  return {
    hito_siguiente: viva && siguiente >= 2 && siguiente <= 4 && ((parte === 'fabricante' && !cancelacionEnCurso(o)) || (parte === null && puede(u, 'ordenes', 'editar'))) ? { numero: siguiente, nombre: ETAPAS[siguiente] } : null,
    aceptar_terminos: parte !== null && viva && !o.terminos!.some((t) => t.parte === parte), subir_evidencia: parte === 'fabricante' && viva && o.hito_actual >= 1 && o.hito_actual <= 4,
    casos: tiposDisponibles(o, u, horas), registrar_anticipo: parte === 'comprador' && viva && !an && o.hito_actual === 0,
    registrar_saldo: parte === null && o.hito_actual >= 4 && !o.saldo_registrado_at && viva && montoSaldo(o) > 0 && motivoNoPuedeSaldo(o, 'registrar', u) === null,
    confirmar_saldo: parte === null && saldoPorConfirmar(o) && motivoNoPuedeSaldo(o, 'confirmar', u) === null, calificar: parte === 'comprador' && o.hito_actual === 6 && !o.calificacion, chat: parte !== null,
  }
}

// --- Acciones de las partes -------------------------------------------------------------------------------------

export async function aceptarTerminos(c: Contexto, id: number): Promise<void> {
  const parte = parteDe(c.usuario)
  if (!parte) throw new ErrorApi(403, 'Los términos los aceptan el comprador y el fabricante.')
  await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, ['terminos'])
    exigirVigente(o, 'terminos')
    if (o.terminos!.some((t) => t.parte === parte)) throw errorValidacion({ terminos: 'Ya aceptaste los términos de esta orden.' })
    await insertar(tx, 'orden_terminos', { orden_id: id, parte, user_id: c.usuario.id, aceptado_at: paraBase(), ip: c.r.ip })
    await anotar(tx, c, `Términos de ${o.codigo} aceptados por ${parte}`, 'TRADE PROTECT', ['Orden', id])
  })
}
/** Fotos, video o informe del fabricante, desde «Anticipo confirmado» hasta «Despachado». Devuelve su id. */
export async function subirEvidencia(c: Contexto, id: number, a: Archivo): Promise<number> {
  if (parteDe(c.usuario) !== 'fabricante') throw new ErrorApi(403, 'Las evidencias las carga el fabricante.')
  return conArchivos((guardar) => transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id)
    if (o.cancelada_at || o.hito_actual < 1 || o.hito_actual > 4) throw errorValidacion({ archivo: 'Las evidencias se cargan durante la producción (desde «Anticipo confirmado» hasta «Despachado desde Gamarra»).' })
    // E99: cada archivo puede pesar 100 MB.
    if ((await tx.una('SELECT count(*) AS n FROM orden_evidencias WHERE orden_id = $1', [id]))!.n >= EVIDENCIAS_MAXIMO) throw errorValidacion({ archivo: `La orden ya tiene ${EVIDENCIAS_MAXIMO} evidencias, el máximo.` })
    const tipo = a.mime.startsWith('image/') ? 'foto' : a.mime.startsWith('video/') ? 'video' : 'documento'
    const e = await insertar(tx, 'orden_evidencias', { orden_id: id, hito: o.hito_actual, tipo, ruta: await guardar(a, `ordenes/${id}/evidencias`), mime: a.mime, nombre_original: [...a.nombre].slice(0, 200).join(''), user_id: c.usuario.id })
    await anotar(tx, c, `Cargó evidencia (${tipo}) en ${o.codigo}`, 'TRADE PROTECT', ['Orden', id])
    return e
  }))
}
/** Calificación del comprador al fabricante: una vez, con la orden entregada. */
export async function calificar(c: Contexto, id: number, estrellas: number, comentario: string | null): Promise<void> {
  await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, ['calificacion'])
    if (parteDe(c.usuario) !== 'comprador' || o.hito_actual !== 6) throw errorValidacion({ estrellas: 'Se califica al fabricante cuando la orden fue entregada.' })
    if (o.calificacion) throw errorValidacion({ estrellas: 'Ya calificaste esta orden.' })
    await exigirSinContacto({ comentario }, false, tx)
    await insertar(tx, 'calificaciones', { orden_id: id, fabricante_id: o.fabricante_id, comprador_id: o.comprador_id, estrellas, comentario })
    await anotar(tx, c, `Calificó con ${estrellas} estrellas a «${o.fabricante}» por ${o.codigo}`, 'Calificaciones', ['Orden', id])
  })
}

const exigirPuedeSaldo = (c: Contexto, o: Orden, accion: 'registrar' | 'confirmar') => { const m = motivoNoPuedeSaldo(o, accion, c.usuario); if (m) throw new ErrorApi(403, m) }
/**
 * E55, E56 y D-34: JCB escribe el monto que recibió (en centavos); debe cubrir el saldo y su número de operación no puede repetirse.
 * Queda «Por confirmar»: no cuenta como cobrado ni libera la mercadería hasta que lo confirma otra persona.
 */
export async function registrarSaldo(c: Contexto, id: number, referencia: string, monto: number): Promise<void> {
  const cod = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id)
    exigirVigente(o, 'referencia')
    exigirPuedeSaldo(c, o, 'registrar')
    if (o.hito_actual < 4 || o.saldo_registrado_at) throw errorValidacion({ referencia: 'El saldo se registra cuando la orden fue despachada y aún no tiene un pago registrado.' })
    const saldo = montoSaldo(o)
    if (saldo <= 0) throw errorValidacion({ monto: 'La orden no tiene saldo pendiente: el anticipo cubrió el total.' })
    if (monto < saldo) throw errorValidacion({ monto: `El monto recibido no cubre el saldo de ${dolares(saldo)}.` })
    await bloquear(tx, 'AN')
    await actualizar(tx, 'ordenes', id, { saldo_referencia_clave: await exigirOperacionNueva(tx, referencia), saldo_registrado_at: paraBase(), saldo_registrado_por: c.usuario.id, saldo_monto: aMonto(monto), saldo_referencia: referencia, updated_by: c.usuario.id })
    await anotar(tx, c, `Registró el pago del saldo de ${o.codigo}, por confirmar: ${dolares(monto)} (${referencia})`, 'ADVANCE CONTROL', ['Orden', id])
    return o.codigo
  })
  await avisarModulo('advance', `Saldo de ${cod} registrado: falta confirmarlo`, '/advance-control')
}
/** D-34: otra persona confirma el pago del saldo, o lo devuelve con el motivo para que se registre de nuevo. */
export async function resolverSaldo(c: Contexto, id: number, confirmar: boolean, motivo: string | null): Promise<string> {
  const o = await transaccion(async (tx) => {
    const orden = await bloquearOrden(tx, id)
    if (!saldoPorConfirmar(orden)) throw errorValidacion({ accion: 'La orden no tiene un pago del saldo por confirmar.' })
    exigirPuedeSaldo(c, orden, 'confirmar')
    const pago = `${dolares(centavos(orden.saldo_monto))} (${orden.saldo_referencia})`
    if (confirmar) {
      exigirVigente(orden, 'accion')
      await actualizar(tx, 'ordenes', id, { saldo_pagado_at: paraBase(), saldo_confirmado_por: c.usuario.id, updated_by: c.usuario.id })
      await anotar(tx, c, `Confirmó el pago del saldo de ${orden.codigo}: ${pago}${orden.saldo_registrado_por === c.usuario.id ? '. Registró y confirmó la misma persona' : ''}`, 'ADVANCE CONTROL', ['Orden', id])
    } else {
      await actualizar(tx, 'ordenes', id, { saldo_registrado_at: null, saldo_registrado_por: null, saldo_monto: null, saldo_referencia: null, saldo_referencia_clave: null, updated_by: c.usuario.id })
      await anotar(tx, c, `Devolvió el pago del saldo de ${orden.codigo}: ${pago}. Motivo: ${motivo ?? ''}`, 'ADVANCE CONTROL', ['Orden', id])
    }
    return orden
  })
  if (confirmar) await avisarEmpresa({ tipo: 'comprador', id: o.comprador_id }, 'anticipo_confirmado', `Confirmamos el pago del saldo de ${o.codigo}`, `/mis-ordenes/${id}`)
  else await avisarModulo('advance', `El saldo de ${o.codigo} se devolvió: ${motivo ?? ''}`, `/ordenes/${id}`)
  return o.codigo
}
