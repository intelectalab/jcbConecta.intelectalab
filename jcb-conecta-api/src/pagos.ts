import { adjuntar, conArchivos } from './archivos.ts'
import { avisarEmpresa, avisarModulo, avisarUsuario } from './avisos.ts'
import { actualizar, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aMonto, centavos, dolares, sumar } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import { ajustesAprobados, bloquearOrden, claveOperacion, cobrado, comprometido, disponible, etapa, exigirVigente, MODALIDADES, motivoNoPagable, pagable, pagadoFabricante, saldoFabricante, SOLICITUD_PENDIENTE, totalFabricante, type Orden, type Relacion } from './ordenes.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { bloquear as bloquearSecuencia, codigo } from './secuencias.ts'

/**
 * Pagos de JCB al fabricante (F2-2), desde «Anticipo confirmado»: Compras solicita, alguien con nivel «Aprobar» que no la pidió decide
 * (P-47) y Finanzas registra el pago con su comprobante. D-31: nunca se paga más de lo que el comprador ya pagó (E53), ni antes de que
 * ambas partes acepten los términos (E54). Saldo = valor de la mercadería ± ajustes aprobados − pagos (P-51).
 */
export const CONCEPTOS = ['Adelanto al taller', 'Saldo']
export const MOTIVOS_AJUSTE = ['Diferencia de cantidad', 'Calidad', 'Devolución', 'Penalidad', 'Otro']
export const PARA_PAGAR: Relacion[] = ['terminos', 'pagos', 'solicitudes', 'ajustes', 'nacional']
const BITACORA = 'Pagos al fabricante'
const PANTALLA = '/pagos-fabricante'

export const estadoPago = (o: Orden): string => {
  const pendientes = o.solicitudes!.filter((s) => SOLICITUD_PENDIENTE.includes(s.estado))
  return o.cancelada_at ? 'Cancelada' : saldoFabricante(o) <= 0 ? 'Pagado' : pendientes.some((s) => s.estado === 'Aprobado') ? 'Aprobado' : pendientes.length ? 'Solicitado' : 'Por pagar'
}
export const filaPago = (o: Orden) => ({
  id: o.id, codigo: o.codigo, fabricante: o.fabricante, fabricante_id: o.fabricante_id, producto: o.producto, producto_id: o.producto_id, total_comprador: Number(o.total_comprador), modalidad: o.modalidad, modalidad_nombre: MODALIDADES[o.modalidad], etapa: etapa(o), cancelada: Boolean(o.cancelada_at),
  valor: Number(o.valor_mercaderia), monto_jcb: Number(o.monto_jcb), ajustes_aprobados: aMonto(ajustesAprobados(o)), total: aMonto(totalFabricante(o)), pagado: aMonto(pagadoFabricante(o)), saldo: aMonto(saldoFabricante(o)),
  comprometido: aMonto(comprometido(o)), disponible: motivoNoPagable(o) ? 0 : aMonto(disponible(o)), cobrado: aMonto(cobrado(o)), motivo_no_pagable: o.cancelada_at ? null : motivoNoPagable(o), estado_pago: estadoPago(o),
})
/** Pagado y saldo sobre un conjunto de órdenes. */
export const indicadoresPagos = (lista: Orden[]) => ({ pagado: aMonto(lista.reduce((t, o) => t + pagadoFabricante(o), 0)), saldo: aMonto(lista.reduce((t, o) => t + saldoFabricante(o), 0)),
  ordenes_b: lista.filter((o) => o.modalidad === 'B').length, ordenes_a: lista.filter((o) => o.modalidad === 'A').length })

function exigirNivel(c: Contexto, nivel: 'editar' | 'aprobar'): void {
  if (c.usuario.empresa || !puede(c.usuario, 'pagos_fabricante', nivel)) throw new ErrorApi(403, nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en Pagos y registro económico.' : 'No tienes permiso para gestionar pagos al fabricante.')
}
/** Con `pago`, para dinero que sale; los ajustes solo exigen el anticipo confirmado. */
function exigirPagable(o: Orden, campo: string, pago = false): void {
  exigirVigente(o, campo)
  const motivo = pago ? motivoNoPagable(o) : o.hito_actual < 1 ? 'Se paga al fabricante desde «Anticipo confirmado».' : null
  if (motivo) throw errorValidacion({ [campo]: motivo })
}
/** P-47: solo se decide lo que está esperando, y nunca quien lo pidió. */
function exigirDecidible(x: Fila, campo: string, c: Contexto, tambien?: string): void {
  if (x.estado !== 'Solicitado' && x.estado !== tambien) throw errorValidacion({ [campo]: `Ya se decidió: está «${x.estado}».` })
  if (x.solicitado_por === c.usuario.id) throw errorValidacion({ [campo]: 'No puedes aprobar ni rechazar lo que tú solicitaste.' })
}
/** Bloquea la orden y luego el registro, siempre en ese orden, y los lee de nuevo. */
async function bloquear(tx: Base, tabla: 'solicitudes_pago_fabricante' | 'ajustes_fabricante', x: Fila): Promise<{ o: Orden; x: Fila }> {
  const o = await bloquearOrden(tx, x.orden_id, PARA_PAGAR)
  return { o, x: (await tx.una(`SELECT * FROM ${tabla} WHERE id = $1 FOR UPDATE`, [x.id]))! }
}

export async function solicitarPago(c: Contexto, id: number, d: { concepto: string; monto: number; nota: string | null }): Promise<string> {
  exigirNivel(c, 'editar')
  const s = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, PARA_PAGAR)
    exigirPagable(o, 'monto', true)
    const queda = disponible(o)
    // Se dice cuál de los dos topes manda, para saber qué hacer.
    if (d.monto > queda) throw errorValidacion({ monto: pagable(o) < saldoFabricante(o) ? `Supera lo que el comprador ya pagó por esta orden: hoy puedes solicitar hasta ${dolares(queda)}.` : `Supera lo que queda por solicitar para esta orden (${dolares(queda)}).` })
    const cod = await codigo(tx, 'SP')
    const autor = c.usuario.id
    const nueva = await insertar(tx, 'solicitudes_pago_fabricante', { codigo: cod, orden_id: id, concepto: d.concepto, monto: aMonto(d.monto), nota: d.nota, estado: 'Solicitado', solicitado_por: autor, created_by: autor, updated_by: autor })
    await anotar(tx, c, `Solicitó el pago ${cod} de ${dolares(d.monto)} al fabricante por ${o.codigo}`, BITACORA, ['SolicitudPagoFabricante', nueva])
    return { cod, orden: o.codigo }
  })
  await avisarModulo('pagos_fabricante', `${s.cod}: pago de ${dolares(d.monto)} por ${s.orden} por aprobar`, PANTALLA)
  return s.cod
}
export async function aprobarSolicitud(c: Contexto, solicitud: Fila): Promise<void> {
  exigirNivel(c, 'aprobar')
  const monto = dolares(centavos(solicitud.monto))
  const orden = await transaccion(async (tx) => {
    const { o, x } = await bloquear(tx, 'solicitudes_pago_fabricante', solicitud)
    exigirDecidible(x, 'solicitud', c)
    exigirPagable(o, 'solicitud', true)
    // Un ajuste aprobado después de la solicitud pudo bajar el saldo: lo comprometido no puede superarlo.
    if (comprometido(o) > pagable(o)) throw errorValidacion({ solicitud: `Las solicitudes pendientes superan lo que hoy se puede pagar al fabricante (${dolares(pagable(o))}). Rechaza esta y pide el monto correcto.` })
    await actualizar(tx, 'solicitudes_pago_fabricante', x.id, { estado: 'Aprobado', decidido_por: c.usuario.id, decidido_at: paraBase(), updated_by: c.usuario.id })
    await anotar(tx, c, `Aprobó el pago ${x.codigo} de ${monto} por ${o.codigo}`, BITACORA, ['SolicitudPagoFabricante', x.id])
    return o.codigo
  })
  await avisarModulo('pagos_fabricante', `${solicitud.codigo} aprobado: registra el pago de ${monto} por ${orden}`, PANTALLA)
}
/** Rechaza una solicitud de pago o un ajuste, con su motivo. */
export async function rechazar(c: Contexto, tabla: 'solicitudes_pago_fabricante' | 'ajustes_fabricante', registro: Fila, motivo: string): Promise<void> {
  exigirNivel(c, 'aprobar')
  const pago = tabla === 'solicitudes_pago_fabricante'
  await transaccion(async (tx) => {
    const { x } = await bloquear(tx, tabla, registro)
    exigirDecidible(x, pago ? 'solicitud' : 'ajuste', c, pago ? 'Aprobado' : undefined)
    await actualizar(tx, tabla, x.id, { estado: 'Rechazado', decidido_por: c.usuario.id, decidido_at: paraBase(), motivo_rechazo: motivo, updated_by: c.usuario.id })
    await anotar(tx, c, `Rechazó el ${pago ? 'pago' : 'ajuste'} ${x.codigo} (${motivo})`, BITACORA, [pago ? 'SolicitudPagoFabricante' : 'AjusteFabricante', x.id])
  })
  if (registro.solicitado_por) await avisarUsuario(registro.solicitado_por, null, `${registro.codigo} rechazado: ${motivo}`, PANTALLA)
}
/** Registra el pago de una solicitud aprobada, por el monto aprobado. */
export async function registrarPago(c: Contexto, solicitud: Fila, d: { fecha: string; referencia: string }, comprobante?: Archivo): Promise<string> {
  exigirNivel(c, 'editar')
  const monto = dolares(centavos(solicitud.monto))
  const o = await conArchivos((guardar) => transaccion(async (tx) => {
    const { o: orden, x } = await bloquear(tx, 'solicitudes_pago_fabricante', solicitud)
    if (x.estado !== 'Aprobado') throw errorValidacion({ solicitud: 'Solo se paga una solicitud aprobada.' })
    exigirPagable(orden, 'solicitud', true)
    if (centavos(x.monto) > pagable(orden)) throw errorValidacion({ solicitud: `El pago supera lo que hoy se puede pagar al fabricante (${dolares(pagable(orden))}): su saldo o lo que el comprador ya pagó.` })
    // E72: un número de operación paga una sola vez a los fabricantes. La secuencia ordena dos registros simultáneos.
    await bloquearSecuencia(tx, 'SP')
    const clave = claveOperacion(d.referencia)
    if (!clave) throw errorValidacion({ referencia: 'Escribe el número de operación del comprobante.' })
    if (await tx.una('SELECT 1 FROM pagos_fabricante WHERE referencia_clave = $1 AND deleted_at IS NULL LIMIT 1', [clave])) throw errorValidacion({ referencia: 'Ese número de operación ya se usó en otro pago a un fabricante. Revisa el comprobante.' })
    const autor = c.usuario.id
    const pago = await insertar(tx, 'pagos_fabricante', { orden_id: orden.id, fecha: d.fecha, monto: x.monto, referencia: d.referencia, referencia_clave: clave, concepto: `${x.concepto} (${x.codigo})`, ...await adjuntar(guardar, comprobante, `ordenes/${orden.id}/pagos`, 'comprobante'), created_by: autor, updated_by: autor })
    await actualizar(tx, 'solicitudes_pago_fabricante', x.id, { estado: 'Pagado', pago_fabricante_id: pago, updated_by: autor })
    await anotar(tx, c, `Pago al fabricante de ${monto} en ${orden.codigo} (${x.codigo})`, BITACORA, ['Orden', orden.id])
    return orden
  }))
  await avisarEmpresa({ tipo: 'fabricante', id: o.fabricante_id }, 'avance_orden', `JCB registró un pago de ${monto} por ${o.codigo}`, '/mis-pagos')
  return monto
}

export interface Ajuste { monto: number; motivo: string; detalle: string; origen: 'Manual' | 'Reclamo' | 'Inspección'; caso_id?: number | null }
/** Guarda un ajuste por aprobar y devuelve el aviso, que se envía al terminar. La recepción lo usa dentro de su transacción (P-51). */
export async function insertarAjuste(tx: Base, c: Contexto, o: Orden, a: Ajuste): Promise<{ id: number; codigo: string; avisar: () => Promise<void> }> {
  const cod = await codigo(tx, 'AJ')
  const autor = c.usuario.id
  const id = await insertar(tx, 'ajustes_fabricante', { codigo: cod, orden_id: o.id, ...a, monto: aMonto(a.monto), estado: 'Solicitado', solicitado_por: autor, created_by: autor, updated_by: autor })
  const inspeccion = a.origen === 'Inspección'
  const por = `${inspeccion ? 'la inspección de ' : ''}${o.codigo}`
  await anotar(tx, c, `Propuso el ajuste ${cod} de ${dolares(a.monto)} al fabricante por ${por}`, inspeccion ? 'Recepción' : BITACORA, ['AjusteFabricante', id])
  return { id, codigo: cod, avisar: () => avisarModulo('pagos_fabricante', `${cod}: ajuste de ${dolares(a.monto)} por ${por} por aprobar`, PANTALLA) }
}
/** Propone un ajuste al saldo. Con un caso de la orden, su origen es el reclamo. */
export async function proponerAjuste(c: Contexto, id: number, d: { monto: number; motivo: string; detalle: string; caso: number | null }): Promise<string> {
  exigirNivel(c, 'editar')
  const a = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id)
    exigirPagable(o, 'monto')
    if (d.caso && !o.casos.some((k) => k.id === d.caso)) throw errorValidacion({ caso_id: 'El caso no pertenece a esta orden.' })
    return insertarAjuste(tx, c, o, { monto: d.monto, motivo: d.motivo, detalle: d.detalle, origen: d.caso ? 'Reclamo' : 'Manual', caso_id: d.caso || null })
  })
  await a.avisar()
  return a.codigo
}
export async function aprobarAjuste(c: Contexto, ajuste: Fila): Promise<void> {
  exigirNivel(c, 'aprobar')
  const monto = centavos(ajuste.monto)
  const o = await transaccion(async (tx) => {
    const { o: orden, x } = await bloquear(tx, 'ajustes_fabricante', ajuste)
    exigirDecidible(x, 'ajuste', c)
    exigirPagable(orden, 'ajuste')
    const total = totalFabricante(orden) + monto
    const usado = pagadoFabricante(orden) + comprometido(orden)
    if (total < 0) throw errorValidacion({ ajuste: 'El ajuste deja el valor a pagar al fabricante por debajo de cero.' })
    if (total < usado) throw errorValidacion({ ajuste: `Con este ajuste, lo pagado y lo ya solicitado (${dolares(usado)}) superaría lo que se le debe al fabricante (${dolares(total)}). Rechaza primero las solicitudes pendientes que sobren.` })
    await actualizar(tx, 'ajustes_fabricante', x.id, { estado: 'Aprobado', decidido_por: c.usuario.id, decidido_at: paraBase(), updated_by: c.usuario.id })
    await anotar(tx, c, `Aprobó el ajuste ${x.codigo} de ${dolares(monto)} por ${orden.codigo}`, BITACORA, ['AjusteFabricante', x.id])
    return orden
  })
  await avisarEmpresa({ tipo: 'fabricante', id: o.fabricante_id }, 'avance_orden', `JCB aplicó un ajuste de ${dolares(Math.abs(monto))} ${monto >= 0 ? 'a tu favor' : 'en descuento'} en ${o.codigo}: ${ajuste.motivo}`, '/mis-pagos')
}
export const enCamino = (o: Orden) => sumar(o.solicitudes!.filter((s) => s.estado === 'Aprobado'), (s) => s.monto)
