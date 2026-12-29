import type { FastifyRequest } from 'fastify'
import { ajustes, type Ajustes } from './ajustes.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar, type Actor } from './bitacora.ts'
import { escalas, imagenDe, precioDe } from './catalogo.ts'
import { aMonto, centavos, cociente, conDescuento, dolares, miles, sinImpuesto } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto, hoy, paraBase, sumarDias } from './fechas.ts'
import { exigirSinContacto } from './filtro.ts'
import { montosOrden, planHitos } from './ordenes.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { codigo, codigoOrden } from './secuencias.ts'
import { estimarImpuestos } from './tributos.ts'
import type { Usuario } from './usuario.ts'
import { si, type Datos } from './validar.ts'

/** Motor comercial: solicitud, respuesta con escalas, contraoferta, rechazo, aceptación, anulación y vencimiento; carrito y muestras. */
export const ESTADOS = ['Solicitada', 'Respondida', 'Aceptada', 'Rechazada', 'Vencida', 'Anulada']
export const INCOTERMS = ['Puesto en almacén JCB Lima', 'FOB Callao', 'CIF La Guaira']
export const CONDICIONES_PAGO = ['50 % anticipo · 50 % contra despacho', '70 % anticipo · 30 % contra despacho', '100 % anticipo']
/** E27: límites para que cantidades y montos quepan en sus columnas. */
export const CANTIDAD_MAXIMA = 10_000_000
const TOTAL_MAXIMO = 999_999_999_999
const SIN_ORDEN = ['Solicitada', 'Respondida']

const COTIZACIONES = `SELECT q.*, c.razon_social AS comprador, c.ciudad, f.razon_social AS fabricante, p.nombre AS producto, p.pedido_minimo, p.precio_unitario AS precio_producto, p.precio_incluye_impuesto AS producto_incluye,
    (SELECT g.nombre FROM categorias g WHERE g.id = p.categoria_id) AS categoria,
    (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id,
    o.id AS orden_id, o.codigo AS orden, o.modalidad, o.total_comprador, m.codigo AS muestra_codigo, m.estado AS muestra_estado,
    k.id AS contra_id, k.precio AS contra_precio, k.precio_incluye_impuesto AS contra_incluye, k.comentario AS contra_comentario, k.estado AS contra_estado
  FROM cotizaciones q JOIN compradores c ON c.id = q.comprador_id JOIN fabricantes f ON f.id = q.fabricante_id JOIN productos p ON p.id = q.producto_id
  LEFT JOIN LATERAL (SELECT * FROM ordenes o WHERE o.cotizacion_id = q.id AND o.deleted_at IS NULL ORDER BY o.id LIMIT 1) o ON true
  LEFT JOIN LATERAL (SELECT * FROM muestras m WHERE m.cotizacion_id = q.id AND m.deleted_at IS NULL ORDER BY m.id LIMIT 1) m ON true
  LEFT JOIN LATERAL (SELECT * FROM contraofertas k WHERE k.cotizacion_id = q.id AND k.deleted_at IS NULL ORDER BY k.id LIMIT 1) k ON true
  WHERE q.deleted_at IS NULL`

/** Las de su empresa, o todas si es de JCB con el módulo. */
export const visibles = (u: Usuario) => (u.empresa ? `q.${u.empresa.tipo}_id = ${Number(u.empresa.id)}` : puede(u, 'cotizaciones') ? 'true' : 'false')
export const listar = (u: Usuario, estado: string | null) => base.filas(`${COTIZACIONES} AND ${visibles(u)} AND ($1::text IS NULL OR q.estado = $1) ORDER BY q.id DESC`, [estado])
/** Lo justo para filtrar, contar y paginar (E78); las filas completas de la página se piden con `lasDe`. */
export const livianas = (u: Usuario) => base.filas(`SELECT q.id, q.codigo, q.estado, c.razon_social AS comprador, f.razon_social AS fabricante, p.nombre AS producto,
    (SELECT o.codigo FROM ordenes o WHERE o.cotizacion_id = q.id AND o.deleted_at IS NULL ORDER BY o.id LIMIT 1) AS orden
  FROM cotizaciones q JOIN compradores c ON c.id = q.comprador_id JOIN fabricantes f ON f.id = q.fabricante_id JOIN productos p ON p.id = q.producto_id WHERE q.deleted_at IS NULL AND ${visibles(u)} ORDER BY q.id DESC`)
export const lasDe = (u: Usuario, ids: number[]) => base.filas(`${COTIZACIONES} AND ${visibles(u)} AND q.id = ANY($1) ORDER BY q.id DESC`, [ids])
/** La cotización, si la persona puede verla y, si se indica, si es esa parte. */
export async function propia({ usuario }: Contexto, id: number, parte?: 'comprador' | 'fabricante'): Promise<Fila> {
  const q = await base.una(`${COTIZACIONES} AND ${visibles(usuario)} AND q.id = $1`, [id])
  if (!q) throw new ErrorApi(404, 'La cotización no existe.')
  if (parte && usuario.empresa?.tipo !== parte) throw new ErrorApi(403, 'Esta acción le corresponde a la otra parte.')
  return q
}
/** La misma cotización, bloqueada: dos clics a la vez no la cambian dos veces (E26). */
async function bloquear(tx: Base, id: number): Promise<Fila> {
  await tx.una('SELECT id FROM cotizaciones WHERE id = $1 FOR UPDATE', [id])
  return (await tx.una(`${COTIZACIONES} AND q.id = $1`, [id]))!
}

/** Precio por unidad sin impuesto en centavos (regla 7), o null si aún no se responde. */
export const precioDeCotizacion = (q: Fila, tasa: string): number | null => (q.precio_unitario === null ? null : centavos(sinImpuesto(q.precio_unitario, q.precio_incluye_impuesto, tasa)))
const vencida = (q: Fila) => q.estado === 'Respondida' && q.vence_el !== null && q.vence_el < hoy()
/** Por qué el comprador aún no puede aceptar; null si puede. */
const motivoNoAceptable = (q: Fila): string | null => (q.estado !== 'Respondida' ? 'Solo se aceptan cotizaciones respondidas.'
  : vencida(q) ? `La oferta venció el ${enTexto(q.vence_el)}. Solicita una nueva cotización.`
    : q.contra_estado === 'Pendiente' ? 'Tienes una contraoferta pendiente: espera la respuesta del fabricante.' : null)
export const porcentajeJcb = (a: Ajustes, modalidad: 'A' | 'B') => a.decimal(modalidad === 'A' ? 'comision_a' : 'margen_b', '0')

/** Para el comprador con orden en B (P-34, E8): precio y total de reventa, no los del fabricante. */
export function filaCotizacion(r: FastifyRequest, q: Fila, comprador: boolean, tasa: string) {
  const reventa = comprador && q.modalidad === 'B'
  const precio = precioDeCotizacion(q, tasa)
  return {
    id: q.id, codigo: q.codigo, fecha: q.created_at, estado: q.estado, comprador: q.comprador, comprador_id: q.comprador_id, ciudad: q.ciudad, fabricante: q.fabricante, fabricante_id: q.fabricante_id,
    producto: q.producto, producto_id: q.producto_id, categoria: q.categoria, imagen: imagenDe(r, q.imagen_id), cantidad: q.cantidad, precio_incluye_impuesto: Boolean(q.precio_incluye_impuesto),
    precio: reventa ? cociente(centavos(q.total_comprador), q.cantidad * 100, 2) : precio === null ? null : aMonto(precio), total: reventa ? Number(q.total_comprador) : precio === null ? null : aMonto(precio * q.cantidad),
    plazo_dias: q.plazo_dias, solicita_muestra: q.solicita_muestra, muestra: q.muestra_codigo ? { codigo: q.muestra_codigo, estado: q.muestra_estado } : null, orden: q.orden, orden_id: q.orden_id, contraoferta_pendiente: q.contra_estado === 'Pendiente',
  }
}
export async function detalle(c: Contexto, q: Fila) {
  const parte = c.usuario.empresa?.tipo ?? null
  const a = await ajustes()
  const tasa = a.decimal('impuesto_tasa', '0')
  const [variantes, suyas, modalidades] = await Promise.all([
    base.filas('SELECT color, talla, cantidad FROM cotizacion_variantes WHERE cotizacion_id = $1 AND deleted_at IS NULL ORDER BY id', [q.id]),
    base.filas('SELECT desde_cantidad, precio, precio_incluye_impuesto FROM cotizacion_escalas WHERE cotizacion_id = $1 AND deleted_at IS NULL ORDER BY desde_cantidad', [q.id]),
    parte === 'comprador' && q.estado === 'Respondida' ? previaModalidades(q, a) : null])
  const precio = precioDeCotizacion(q, tasa)
  return {
    ...filaCotizacion(c.r, q, parte === 'comprador', tasa),
    indicaciones: q.indicaciones, especificaciones: q.especificaciones, incoterm: q.incoterm, fecha_requerida: q.fecha_requerida, validez_dias: q.validez_dias, vence_el: q.vence_el, condicion_pago: q.condicion_pago, pedido_minimo: q.pedido_minimo, variantes,
    escalas: parte === 'comprador' && q.modalidad === 'B' ? [] : suyas.map((e) => ({ desde: e.desde_cantidad, precio: sinImpuesto(e.precio, e.precio_incluye_impuesto, tasa) })),
    contraoferta: q.contra_id ? { precio: q.contra_precio, precio_incluye_impuesto: q.contra_incluye, comentario: q.contra_comentario, estado: q.contra_estado } : null,
    motivo_no_aceptable: parte === 'comprador' ? motivoNoAceptable(q) : null, modalidades,
    escalas_sugeridas: parte === 'fabricante' && q.estado === 'Solicitada' ? escalas(precioDe({ precio_unitario: q.precio_producto, precio_incluye_impuesto: q.producto_incluye }, tasa), q.pedido_minimo, a) : null,
    condiciones_pago: CONDICIONES_PAGO, validez_por_defecto: Math.trunc(a.numero('cotizacion_validez_dias', 15)),
    // E22: contraoferta sugerida con el descuento configurable.
    // E96: solo mientras se negocia; después, en modalidad B, dejaría calcular el precio del fabricante.
    precio_sugerido_contraoferta: precio === null || q.estado !== 'Respondida' ? null : conDescuento(aMonto(precio), a.decimal('contraoferta_descuento_sugerido', '5')),
    motivo_anulacion: q.motivo_anulacion, puede_anular: !parte && puede(c.usuario, 'cotizaciones', 'aprobar') && SIN_ORDEN.includes(q.estado) && !q.orden_id,
  }
}
/** Montos de cada modalidad, con la misma regla que la orden. En B el margen es interno: el comprador solo ve su total (P-34, E8). */
async function previaModalidades(q: Fila, a: Ajustes) {
  const precio = precioDeCotizacion(q, a.decimal('impuesto_tasa', '0'))!
  const [enA, enB] = (['A', 'B'] as const).map((m) => montosOrden(q.cantidad, precio, porcentajeJcb(a, m))) as [ReturnType<typeof montosOrden>, ReturnType<typeof montosOrden>]
  const [impuestosA, impuestosB] = await Promise.all([estimarImpuestos(enA.valor_mercaderia, q.cantidad), estimarImpuestos(enB.total_comprador, q.cantidad)])
  return { A: { porcentaje: Number(porcentajeJcb(a, 'A')), impuestos: impuestosA, valor_mercaderia: aMonto(enA.valor_mercaderia), monto_jcb: aMonto(enA.monto_jcb), total_comprador: aMonto(enA.total_comprador) },
    B: { total_comprador: aMonto(enB.total_comprador), impuestos: impuestosB } }
}

// --- Solicitud --------------------------------------------------------------------------------------------------

const planDe = async (compradorId: number, tx: Base = base) => (await tx.una('SELECT p.nombre, p.limite_cotizaciones_mes AS limite FROM compradores c JOIN planes p ON p.id = c.plan_id WHERE c.id = $1', [compradorId])) as { nombre: string; limite: number | null }
/** Cotizaciones del mes calendario: cuentan todas, también las rechazadas (P-24), menos las que anuló JCB (D-25). */
const usadas = async (compradorId: number, tx: Base = base): Promise<number> => (await tx.una(`SELECT count(*) AS n FROM cotizaciones WHERE comprador_id = $1 AND deleted_at IS NULL AND estado <> 'Anulada'
  AND created_at >= date_trunc('month', $2::timestamp) AND created_at < date_trunc('month', $2::timestamp) + interval '1 month'`, [compradorId, paraBase()]))!.n
export async function uso(compradorId: number) {
  const [plan, n] = await Promise.all([planDe(compradorId), usadas(compradorId)])
  return { plan: plan.nombre, usadas: n, limite: plan.limite }
}

const productoCompleto = (id: unknown, tx: Base = base) => tx.una(`SELECT p.*, f.estado AS fabricante_estado, f.razon_social AS fabricante, c.nombre AS categoria FROM productos p LEFT JOIN fabricantes f ON f.id = p.fabricante_id AND f.deleted_at IS NULL
  LEFT JOIN categorias c ON c.id = p.categoria_id WHERE p.id = $1`, [id])
const esVisible = (p: Fila) => !p.deleted_at && p.estado === 'Publicado' && p.fabricante_estado === 'Aprobado'
export async function productoPedible(id: unknown): Promise<Fila> {
  const p = await productoCompleto(id)
  if (!p || p.deleted_at) throw new ErrorApi(404, 'El producto no existe.')
  return p
}
const lista = (v: unknown) => Object.values((v ?? []) as object) as Fila[]
interface Pedido { cantidad: number; variantes: Fila[] }

/** Reglas de una solicitud: cuenta activa, producto visible, pedido mínimo y sin datos de contacto. También las usa el carrito. */
async function revisar(comprador: Fila, p: Fila, d: Datos, tx: Base = base): Promise<Pedido> {
  if (comprador.estado !== 'Activo') throw errorValidacion({ producto_id: 'Tu cuenta no está activa.' })
  if (!esVisible(p)) throw errorValidacion({ producto_id: 'El producto no está disponible.' })
  const variantes = lista(d.variantes).filter((v) => Number(v.cantidad) > 0).map((v) => ({ color: v.color, talla: v.talla, cantidad: Number(v.cantidad) }))
  const cantidad = variantes.length ? variantes.reduce((t, v) => t + v.cantidad, 0) : Number(d.cantidad ?? 0)
  if (cantidad > CANTIDAD_MAXIMA) throw errorValidacion({ cantidad: `La cantidad no puede superar ${miles(CANTIDAD_MAXIMA)} unidades.` })
  if (cantidad < p.pedido_minimo) throw errorValidacion({ cantidad: `El pedido mínimo es ${p.pedido_minimo} unidades (tienes ${cantidad}).` })
  await exigirSinContacto({ indicaciones: d.indicaciones, especificaciones: d.especificaciones, ...Object.fromEntries(variantes.flatMap((v, i) => [[`variantes.${i}.color`, v.color], [`variantes.${i}.talla`, v.talla]])) }, false, tx)
  return { cantidad, variantes }
}
/** Se bloquea la fila del comprador: dos solicitudes en paralelo no superan el límite mensual (E26). */
const bloquearComprador = (tx: Base, id: number) => tx.una('SELECT id FROM compradores WHERE id = $1 FOR UPDATE', [id])

interface Creada { id: number; codigo: string; fabricante_id: number }
/** Guarda la solicitud sin avisar: el aviso sale cuando todo quedó guardado. Quien la llama ya bloqueó al comprador. */
async function crear(tx: Base, c: Contexto, comprador: Fila, p: Fila, d: Datos, { cantidad, variantes }: Pedido): Promise<Creada> {
  const plan = await planDe(comprador.id, tx)
  if (plan.limite !== null && await usadas(comprador.id, tx) >= plan.limite) throw errorValidacion({ cantidad: `Alcanzaste el límite de cotizaciones de tu plan ${plan.nombre}. Mejora tu membresía.` })
  const cod = await codigo(tx, 'CT')
  const muestra = si(d.solicita_muestra)
  const id = await insertar(tx, 'cotizaciones', { codigo: cod, comprador_id: comprador.id, fabricante_id: p.fabricante_id, producto_id: p.id, cantidad, indicaciones: d.indicaciones, solicita_muestra: muestra, incoterm: d.incoterm,
    fecha_requerida: d.fecha_requerida, especificaciones: d.especificaciones, estado: 'Solicitada', solicitada_por: c.usuario.id, orden_origen_id: d.orden_origen_id, created_by: c.usuario.id, updated_by: c.usuario.id })
  for (const v of variantes) await insertar(tx, 'cotizacion_variantes', { cotizacion_id: id, ...v })
  if (muestra) await insertar(tx, 'muestras', { cotizacion_id: id, codigo: await codigo(tx, 'MU'), estado: 'Solicitada' })
  await anotar(tx, c, `Solicitó la cotización ${cod} (${p.nombre}, ${cantidad} u.)`, 'Cotizaciones', ['Cotizacion', id])
  return { id, codigo: cod, fabricante_id: p.fabricante_id }
}
const avisarSolicitud = (q: Creada, comprador: string) => avisarEmpresa({ tipo: 'fabricante', id: q.fabricante_id }, 'solicitud_cotizacion', `Nueva solicitud de cotización ${q.codigo} de ${comprador}`, `/solicitudes?abrir=${q.id}`)

export async function solicitar(c: Contexto, comprador: Fila, p: Fila, d: Datos): Promise<Creada> {
  const pedido = await revisar(comprador, p, d)
  const q = await transaccion(async (tx) => { await bloquearComprador(tx, comprador.id); return crear(tx, c, comprador, p, d, pedido) })
  await avisarSolicitud(q, comprador.razon_social)
  return q
}
/** Recompra (Mis proveedores): el mismo producto con la cantidad, tallas e Incoterm de la orden original, y las reglas de una solicitud nueva. */
export async function recomprar(c: Contexto, comprador: Fila, ordenId: number): Promise<Creada> {
  const o = await base.una('SELECT o.*, q.incoterm AS incoterm_original FROM ordenes o LEFT JOIN cotizaciones q ON q.id = o.cotizacion_id AND q.deleted_at IS NULL WHERE o.id = $1 AND o.comprador_id = $2 AND o.deleted_at IS NULL', [ordenId, comprador.id])
  if (!o) throw new ErrorApi(404, 'La orden no existe.')
  const variantes = await base.filas('SELECT color, talla, cantidad FROM cotizacion_variantes WHERE cotizacion_id = $1 AND deleted_at IS NULL ORDER BY id', [o.cotizacion_id])
  return solicitar(c, comprador, (await productoCompleto(o.producto_id))!, { cantidad: o.cantidad, indicaciones: `Recompra de ${o.codigo}`, incoterm: o.incoterm_original, variantes, orden_origen_id: o.id })
}

// --- Respuesta y negociación ------------------------------------------------------------------------------------

/** Precio de la escala que corresponde a una cantidad: la última cuyo mínimo no la supera. */
const precioDeEscala = (e: { desde: number; precio: number }[], cantidad: number) => (e.findLast((x) => cantidad >= x.desde) ?? e[0]!).precio
/** E27: el total con el mayor porcentaje de JCB debe caber en sus columnas. Se revisa al cotizar para no fallar recién al aceptar. */
function exigirTotal(cantidad: number, precio: number, campo: string, a: Ajustes): void {
  const mayor = Math.max(Number(porcentajeJcb(a, 'A')), Number(porcentajeJcb(a, 'B')))
  if (cantidad * precio * (1 + mayor / 100) > TOTAL_MAXIMO) throw errorValidacion({ [campo]: `El total supera el máximo que admite la plataforma (${dolares(TOTAL_MAXIMO)}). Divide el pedido en varias cotizaciones.` })
}

/** Respuesta del fabricante: escalas de precio, plazo, validez y condición de pago. Devuelve el precio por unidad sin impuesto. */
export async function responder(c: Contexto, q: Fila, d: Datos): Promise<number> {
  const a = await ajustes()
  const incluye = si(d.precio_incluye_impuesto)
  const e = lista(d.escalas).map((x) => ({ desde: Number(x.desde), precio: centavos(x.precio) })).sort((x, y) => x.desde - y.desde)
  const elegido = precioDeEscala(e, q.cantidad)
  const neto = centavos(sinImpuesto(aMonto(elegido).toFixed(2), incluye, a.decimal('impuesto_tasa', '0')))
  await transaccion(async (tx) => {
    const actual = await bloquear(tx, q.id)
    if (actual.estado !== 'Solicitada') throw errorValidacion({ escalas: 'Esta cotización ya fue respondida.' })
    if (e.some((x, i) => i > 0 && x.desde <= e[i - 1]!.desde)) throw errorValidacion({ escalas: 'Cada escala debe empezar en una cantidad mayor que la anterior.' })
    if (e[0]!.desde > q.cantidad) throw errorValidacion({ escalas: `La primera escala debe cubrir la cantidad solicitada (${q.cantidad} u.).` })
    exigirTotal(q.cantidad, neto, 'escalas', a)
    await tx.ejecutar('UPDATE cotizacion_escalas SET deleted_at = $2, updated_at = $2 WHERE cotizacion_id = $1 AND deleted_at IS NULL', [q.id, paraBase()])
    for (const x of e) await insertar(tx, 'cotizacion_escalas', { cotizacion_id: q.id, desde_cantidad: x.desde, precio: aMonto(x.precio), precio_incluye_impuesto: incluye })
    await actualizar(tx, 'cotizaciones', q.id, { precio_unitario: aMonto(elegido), precio_incluye_impuesto: incluye, plazo_dias: d.plazo_dias, validez_dias: d.validez_dias, vence_el: sumarDias(hoy(), Number(d.validez_dias)), condicion_pago: d.condicion_pago,
      estado: 'Respondida', respondida_at: paraBase(), updated_by: c.usuario.id })
    await anotar(tx, c, `Respondió la cotización ${q.codigo}: ${dolares(neto)} por unidad, ${Number(d.plazo_dias)} días`, 'Cotizaciones', ['Cotizacion', q.id])
  })
  await alComprador(q, `Cotización ${q.codigo} respondida por ${q.fabricante}`)
  return neto
}
const alComprador = (q: Fila, texto: string) => avisarEmpresa({ tipo: 'comprador', id: q.comprador_id }, 'cotizacion_respondida', texto, `/mis-cotizaciones?abrir=${q.id}`)
const alFabricante = (q: Fila, texto: string) => avisarEmpresa({ tipo: 'fabricante', id: q.fabricante_id }, 'solicitud_cotizacion', texto, `/solicitudes?abrir=${q.id}`)

export async function rechazar(c: Contexto, q: Fila): Promise<void> {
  await transaccion(async (tx) => {
    if ((await bloquear(tx, q.id)).estado !== 'Respondida') throw errorValidacion({ estado: 'Solo se rechazan cotizaciones respondidas.' })
    await actualizar(tx, 'cotizaciones', q.id, { estado: 'Rechazada', resuelta_at: paraBase(), updated_by: c.usuario.id })
    await anotar(tx, c, `Rechazó la cotización ${q.codigo}`, 'Cotizaciones', ['Cotizacion', q.id])
  })
  await alFabricante(q, `El comprador rechazó la cotización ${q.codigo}`)
}
/** E44 (D-25): JCB anula una cotización que aún no es orden. No se borra: queda en el historial con el motivo. */
export async function anular(c: Contexto, q: Fila, motivo: string): Promise<void> {
  await transaccion(async (tx) => {
    const actual = await bloquear(tx, q.id)
    if (!SIN_ORDEN.includes(actual.estado) || actual.orden_id) throw errorValidacion({ estado: 'Solo se anulan cotizaciones solicitadas o respondidas, sin orden.' })
    await actualizar(tx, 'cotizaciones', q.id, { estado: 'Anulada', resuelta_at: paraBase(), motivo_anulacion: motivo, anulada_por: c.usuario.id, updated_by: c.usuario.id })
    if (actual.contra_estado === 'Pendiente') await actualizar(tx, 'contraofertas', actual.contra_id, { estado: 'Rechazada', resuelta_at: paraBase() })
    await anotar(tx, c, `Anuló la cotización ${q.codigo}: ${motivo}`, 'Cotizaciones', ['Cotizacion', q.id])
  })
  const texto = `JCB anuló la cotización ${q.codigo}. Motivo: ${motivo}`
  await alComprador(q, texto)
  await alFabricante(q, texto)
}
/** Una contraoferta por cotización (P-26). Se propone sin impuesto, como se muestra al comprador. */
export async function contraofertar(c: Contexto, q: Fila, precio: number, comentario: string | null): Promise<void> {
  const a = await ajustes()
  await transaccion(async (tx) => {
    const actual = await bloquear(tx, q.id)
    if (actual.estado !== 'Respondida' || vencida(actual)) throw errorValidacion({ precio: 'Solo se puede negociar una cotización respondida y vigente.' })
    if (actual.contra_id) throw errorValidacion({ precio: 'Ya enviaste una contraoferta para esta cotización.' })
    await exigirSinContacto({ comentario }, false, tx)
    exigirTotal(q.cantidad, precio, 'precio', a)
    await insertar(tx, 'contraofertas', { cotizacion_id: q.id, precio: aMonto(precio), precio_incluye_impuesto: false, comentario, estado: 'Pendiente' })
    await anotar(tx, c, `Contraoferta de ${dolares(precio)} por unidad en ${q.codigo}`, 'Cotizaciones', ['Cotizacion', q.id])
  })
  await alFabricante(q, `Contraoferta de ${dolares(precio)} por unidad en la cotización ${q.codigo}`)
}
/** El fabricante acepta (el precio pasa a ser el propuesto, también en la escala de esa cantidad) o mantiene su precio. */
export async function resolverContraoferta(c: Contexto, q: Fila, aceptar: boolean): Promise<void> {
  await transaccion(async (tx) => {
    const actual = await bloquear(tx, q.id)
    if (actual.contra_estado !== 'Pendiente') throw errorValidacion({ contraoferta: 'No hay una contraoferta pendiente.' })
    await actualizar(tx, 'contraofertas', actual.contra_id, { estado: aceptar ? 'Aceptada' : 'Rechazada', resuelta_at: paraBase() })
    if (aceptar) {
      await actualizar(tx, 'cotizaciones', q.id, { precio_unitario: actual.contra_precio, precio_incluye_impuesto: false, updated_by: c.usuario.id })
      const escala = await tx.una('SELECT id FROM cotizacion_escalas WHERE cotizacion_id = $1 AND deleted_at IS NULL AND desde_cantidad <= $2 ORDER BY desde_cantidad DESC LIMIT 1', [q.id, q.cantidad])
      if (escala) await actualizar(tx, 'cotizacion_escalas', escala.id, { precio: actual.contra_precio, precio_incluye_impuesto: false })
    }
    await anotar(tx, c, `${aceptar ? 'Aceptó' : 'Rechazó'} la contraoferta de ${q.codigo}`, 'Cotizaciones', ['Cotizacion', q.id])
  })
  await alComprador(q, `Tu contraoferta en ${q.codigo} fue ${aceptar ? 'aceptada' : 'rechazada'}`)
}

/** Aceptar con modalidad A o B: la modalidad queda bloqueada y se crea la orden con el porcentaje congelado (P-03). Devuelve su código. */
export async function aceptar(c: Contexto, id: number, modalidad: 'A' | 'B'): Promise<string> {
  const o = await transaccion(async (tx) => {
    const q = await bloquear(tx, id)
    const motivo = motivoNoAceptable(q)
    if (motivo) throw errorValidacion({ modalidad: motivo })
    const a = await ajustes(tx)
    const porcentaje = porcentajeJcb(a, modalidad)
    const m = montosOrden(q.cantidad, precioDeCotizacion(q, a.decimal('impuesto_tasa', '0'))!, porcentaje)
    const cod = await codigoOrden(tx)
    const autor = { created_by: c.usuario.id, updated_by: c.usuario.id }
    const ordenId = await insertar(tx, 'ordenes', { codigo: cod, cotizacion_id: q.id, comprador_id: q.comprador_id, fabricante_id: q.fabricante_id, producto_id: q.producto_id, cantidad: q.cantidad, precio_unitario: q.precio_unitario,
      precio_incluye_impuesto: q.precio_incluye_impuesto, modalidad, porcentaje_jcb: porcentaje, condicion_pago: q.condicion_pago, incoterm: q.incoterm, plazo_dias: q.plazo_dias, hito_actual: 0, horas_incidencia: Math.trunc(a.numero('incidencia_horas', 72)),
      valor_mercaderia: aMonto(m.valor_mercaderia), monto_jcb: aMonto(m.monto_jcb), total_comprador: aMonto(m.total_comprador), ...autor })
    for (const [numero, dias] of planHitos(q.plazo_dias)) await insertar(tx, 'orden_hitos', { orden_id: ordenId, numero, fecha_plan: sumarDias(hoy(), dias) })
    await actualizar(tx, 'cotizaciones', q.id, { estado: 'Aceptada', resuelta_at: paraBase(), updated_by: c.usuario.id })
    await anotar(tx, c, `Aceptó la cotización ${q.codigo} con modalidad ${modalidad} (bloqueada) → ${cod}`, 'Órdenes', ['Orden', ordenId])
    return { id: ordenId, codigo: cod, fabricante: q.fabricante_id as number }
  })
  await avisarEmpresa({ tipo: 'fabricante', id: o.fabricante }, 'avance_orden', `Cotización aceptada: nueva orden ${o.codigo}`, `/mis-ordenes/${o.id}`)
  await avisarModulo('ordenes', `Nueva orden ${o.codigo} · modalidad ${modalidad}`, `/ordenes/${o.id}`)
  return o.codigo
}

// --- Carrito ----------------------------------------------------------------------------------------------------

/**
 * D-35 (V7): el carrito no es una compra. Al enviarlo, cada producto se convierte en una solicitud de cotización para su fabricante,
 * con las mismas reglas que pedirla desde la ficha. Lo comparten los usuarios de la misma empresa.
 */
export const CARRITO_MAXIMO = 50
const items = (compradorId: number, tx: Base = base) => tx.filas(`SELECT k.id AS item_id, k.cantidad, k.variantes, k.indicaciones, k.solicita_muestra, p.id, p.nombre, p.estado, p.deleted_at, p.precio_unitario, p.precio_incluye_impuesto, p.pedido_minimo, p.fabricante_id,
    f.estado AS fabricante_estado, f.razon_social AS fabricante, c.nombre AS categoria, (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
  FROM carrito_items k JOIN productos p ON p.id = k.producto_id LEFT JOIN fabricantes f ON f.id = p.fabricante_id AND f.deleted_at IS NULL LEFT JOIN categorias c ON c.id = p.categoria_id WHERE k.comprador_id = $1 ORDER BY k.id`, [compradorId])

export async function presentarCarrito(r: FastifyRequest, compradorId: number) {
  const [{ plan, usadas: n, limite }, lineas, a] = await Promise.all([uso(compradorId), items(compradorId), ajustes()])
  return { items: lineas.map((p) => {
    const visible = esVisible(p)
    const escala = visible ? escalas(precioDe(p, a.decimal('impuesto_tasa', '0')), p.pedido_minimo, a).findLast((e) => p.cantidad >= e.desde) : undefined
    return { id: p.item_id, producto_id: p.id, producto: p.nombre, categoria: p.categoria, imagen: visible ? imagenDe(r, p.imagen_id) : null, fabricante: p.fabricante, fabricante_id: p.fabricante_id, pedido_minimo: p.pedido_minimo, cantidad: p.cantidad,
      variantes: p.variantes ?? [], indicaciones: p.indicaciones, solicita_muestra: p.solicita_muestra, precio: escala?.precio ?? null, estimado: escala ? aMonto(p.cantidad * centavos(escala.precio)) : null,
      // Por qué no se puede enviar (null si está listo): el catálogo pudo cambiar desde que se agregó.
      motivo: !visible ? 'El producto ya no está disponible.' : p.cantidad < p.pedido_minimo ? `El pedido mínimo ahora es de ${p.pedido_minimo} unidades.` : null }
  }), plan, usadas: n, limite, disponibles: limite === null ? null : Math.max(0, limite - n), incoterms: INCOTERMS }
}
export async function itemDelCarrito(compradorId: number, id: number): Promise<Fila> {
  const i = await base.una('SELECT * FROM carrito_items WHERE id = $1 AND comprador_id = $2', [id, compradorId])
  if (!i) throw new ErrorApi(404, 'Ese producto ya no está en tu carrito.')
  return i
}
/** Agrega el producto; si ya estaba, reemplaza su cantidad e indicaciones. */
export async function agregarAlCarrito(c: Contexto, comprador: Fila, p: Fila, d: Datos): Promise<{ id: number; nuevo: boolean }> {
  const { cantidad, variantes } = await revisar(comprador, p, d)
  return transaccion(async (tx) => {
    await bloquearComprador(tx, comprador.id)
    const actual = await tx.filas('SELECT id, producto_id FROM carrito_items WHERE comprador_id = $1', [comprador.id])
    const mismo = actual.find((i) => i.producto_id === p.id)
    if (actual.length - (mismo ? 1 : 0) >= CARRITO_MAXIMO) throw errorValidacion({ producto_id: `El carrito admite hasta ${CARRITO_MAXIMO} productos. Envía o quita alguno.` })
    const datos = { cantidad, variantes: variantes.length ? JSON.stringify(variantes) : null, indicaciones: d.indicaciones ?? null, solicita_muestra: si(d.solicita_muestra), agregado_por: c.usuario.id }
    if (mismo) { await actualizar(tx, 'carrito_items', mismo.id, datos); return { id: mismo.id as number, nuevo: false } }
    return { id: await insertar(tx, 'carrito_items', { comprador_id: comprador.id, producto_id: p.id, ...datos }), nuevo: true }
  })
}
/** Envía los productos elegidos (o todos): o salen todas las cotizaciones o ninguna. Los avisos van al final, ya guardadas. */
export async function enviarCarrito(c: Contexto, comprador: Fila, ids: number[] | null, comun: Datos): Promise<Creada[]> {
  const creadas = await transaccion(async (tx) => {
    // Un segundo clic espera aquí y encuentra el carrito ya vacío.
    await bloquearComprador(tx, comprador.id)
    const lineas = (await items(comprador.id, tx)).filter((i) => !ids || ids.includes(i.item_id))
    if (!lineas.length) throw errorValidacion({ items: 'Tu carrito no tiene productos por enviar.' })
    const plan = await planDe(comprador.id, tx)
    const quedan = plan.limite === null ? Infinity : Math.max(0, plan.limite - await usadas(comprador.id, tx))
    if (lineas.length > quedan) throw errorValidacion({ items: `Tu plan ${plan.nombre} permite ${quedan} cotizaciones más este mes y elegiste ${lineas.length}. Elige menos productos o mejora tu membresía.` })
    const hechas: Creada[] = []
    const errores: Record<string, string> = {}
    for (const i of lineas) {
      const d = { ...comun, cantidad: i.cantidad, variantes: i.variantes, indicaciones: i.indicaciones, solicita_muestra: i.solicita_muestra }
      try { hechas.push(await crear(tx, c, comprador, i, d, await revisar(comprador, i, d, tx))) } catch (e) {
        if (!(e instanceof ErrorApi) || e.estado !== 422) throw e
        errores[`items.${i.item_id}`] = `${i.nombre}: ${Object.values(e.cuerpo.errors as Record<string, string[]>).flat()[0]}`
      }
    }
    if (Object.keys(errores).length) throw errorValidacion(errores)
    await tx.ejecutar('DELETE FROM carrito_items WHERE id = ANY($1)', [lineas.map((i) => i.item_id)])
    await anotar(tx, c, `Envió su carrito: ${hechas.length} cotizaciones (${hechas.map((q) => q.codigo).join(', ')})`, 'Cotizaciones', ['Comprador', comprador.id])
    return hechas
  })
  for (const q of creadas) await avisarSolicitud(q, comprador.razon_social)
  return creadas
}

// --- Muestras ---------------------------------------------------------------------------------------------------

export const MUESTRA_ESTADOS = ['Solicitada', 'Enviada', 'Recibida', 'Aprobada', 'Rechazada']
/** Acción: estado de origen, parte que la hace y estado final. */
export const MUESTRA_ACCIONES: Record<string, [string, 'comprador' | 'fabricante', string]> = { enviar: ['Solicitada', 'fabricante', 'Enviada'], recibir: ['Enviada', 'comprador', 'Recibida'], aprobar: ['Recibida', 'comprador', 'Aprobada'], rechazar: ['Recibida', 'comprador', 'Rechazada'] }
/** JCB ve todas; comprador y fabricante, las suyas. */
export const muestras = (u: Usuario, id: number | null = null) => base.filas(`SELECT m.*, q.codigo AS cotizacion, q.estado AS cotizacion_estado, q.cantidad, p.nombre AS producto,
    (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id, q.producto_id, c.razon_social AS comprador, q.comprador_id, f.razon_social AS fabricante, q.fabricante_id
  FROM muestras m JOIN cotizaciones q ON q.id = m.cotizacion_id AND q.deleted_at IS NULL JOIN productos p ON p.id = q.producto_id JOIN compradores c ON c.id = q.comprador_id JOIN fabricantes f ON f.id = q.fabricante_id
  WHERE m.deleted_at IS NULL AND ($1::bigint IS NULL OR m.id = $1) ${u.empresa ? `AND q.${u.empresa.tipo}_id = ${Number(u.empresa.id)}` : ''} ORDER BY m.id DESC`, [id])

export async function moverMuestra(c: Contexto, m: Fila, accion: string, guia: string | null, nota: string | null): Promise<string> {
  const [origen, parte, destino] = MUESTRA_ACCIONES[accion]!
  if (c.usuario.empresa?.tipo !== parte) throw errorValidacion({ accion: 'Esta acción le corresponde a la otra parte.' })
  await transaccion(async (tx) => {
    const actual = (await tx.una('SELECT estado FROM muestras WHERE id = $1 FOR UPDATE', [m.id]))!.estado
    if (actual !== origen) throw errorValidacion({ accion: `La muestra está «${actual}».` })
    if (accion === 'enviar') {
      if (!guia) throw errorValidacion({ guia: 'Indica el courier y la guía de seguimiento.' })
      // E13: la guía la ve la otra parte; no puede llevar correos, canales ni enlaces.
      await exigirSinContacto({ guia }, true, tx)
    }
    const revisada = ['aprobar', 'rechazar'].includes(accion)
    // D-57: la nota la lee el fabricante.
    if (revisada && nota) await exigirSinContacto({ nota }, false, tx)
    const ahora = paraBase()
    await actualizar(tx, 'muestras', m.id, { estado: destino, ...(accion === 'enviar' ? { guia, enviada_at: ahora } : accion === 'recibir' ? { recibida_at: ahora } : { resuelta_at: ahora, nota }) })
    await anotar(tx, c, `Muestra ${m.codigo} (${m.cotizacion}): ${destino}`, 'Muestras', ['Muestra', m.id])
  })
  const otra = parte === 'comprador' ? 'fabricante' : 'comprador'
  await avisarEmpresa({ tipo: otra, id: m[`${otra}_id`] }, 'muestra', `Muestra ${m.codigo}: ${destino}`, `/muestras?abrir=${m.id}`)
  return destino
}

/** P-27: pasa a «Vencida» las respondidas cuya validez ya pasó. La corre la tarea de cada hora. */
export async function vencerCotizaciones(c: Actor): Promise<number> {
  return transaccion(async (tx) => {
    const vencidas = await tx.filas("SELECT id, codigo FROM cotizaciones WHERE estado = 'Respondida' AND vence_el < $1 AND deleted_at IS NULL ORDER BY id FOR UPDATE", [hoy()])
    for (const q of vencidas) {
      await actualizar(tx, 'cotizaciones', q.id, { estado: 'Vencida', resuelta_at: paraBase() })
      await anotar(tx, c, `La cotización ${q.codigo} venció sin aceptarse`, 'Cotizaciones', ['Cotizacion', q.id])
    }
    return vencidas.length
  })
}
