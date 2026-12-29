import { avisarModulo, avisarUsuario } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { abrirPorInspeccion } from './casos.ts'
import { aMonto } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { conZona, hoy, paraBase } from './fechas.ts'
import { avisarHito, bloquearOrden, efecto, exigirSaldoPagado, exigirVigente, marcarHito, precioUnitario, saldoAlmacen, type Orden } from './ordenes.ts'
import { insertarAjuste } from './pagos.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'
import type { Usuario } from './usuario.ts'

/**
 * Almacén y Kardex (P-54). El primer ingreso lo crea la recepción (P-18). Las salidas exigen la ficha de envío (P-20). Los ajustes y
 * reversos se piden con motivo y los aprueba otra persona con nivel «Aprobar» (P-47). El saldo nunca queda negativo y ningún
 * movimiento se borra. Lote = la recepción de la orden.
 */
export interface Linea { color: string | null; talla: string | null; cantidad: number }
const PANTALLA = '/almacen'
export const clave = (v: { color: string | null; talla: string | null }) => `${v.color ?? ''}|${v.talla ?? ''}`
export const nombreVariante = (v: { color: string | null; talla: string | null }) => [v.color, v.talla].filter(Boolean).join(' · ') || 'Sin variante'
const fallar = (campo: string, texto: string): never => { throw errorValidacion({ [campo]: texto }) }
const totalDe = (lineas: Linea[]) => lineas.reduce((t, l) => t + l.cantidad, 0)

/** Variantes pedidas de cada orden (las de su cotización). Sin tallas ni colores, una sola línea con toda la cantidad. */
export async function variantesPedidas(lista: Orden[], tx: Base = base): Promise<Map<number, Linea[]>> {
  const filas = Map.groupBy(await tx.filas('SELECT cotizacion_id, color, talla, cantidad FROM cotizacion_variantes WHERE cotizacion_id = ANY($1) AND deleted_at IS NULL ORDER BY id', [lista.map((o) => o.cotizacion_id)]), (v) => v.cotizacion_id)
  return new Map(lista.map((o) => [o.id, filas.get(o.cotizacion_id)?.map(({ color, talla, cantidad }) => ({ color, talla, cantidad })) ?? [{ color: null, talla: null, cantidad: o.cantidad }]]))
}
const pedidasDe = async (tx: Base, o: Orden) => new Map((await variantesPedidas([o], tx)).get(o.id)!.map((v) => [clave(v), v]))

/** Líneas que llegan de la pantalla. Con una sola variante pedida basta la cantidad total. */
export function normalizar(pedidas: Map<string, Linea>, lineas: Fila[] | null, total: number | null, campo: string): Linea[] {
  if (!lineas?.length) {
    if (pedidas.size > 1 || !total) fallar(campo, 'Indica las unidades de cada variante (talla y color).')
    return [{ ...[...pedidas.values()][0]!, cantidad: total! }]
  }
  const r = new Map<string, Linea>()
  for (const x of lineas) {
    const l = { color: x.color ?? null, talla: x.talla ?? null, cantidad: Number(x.cantidad) }
    const pedida = pedidas.get(clave(l)) ?? fallar(campo, `La variante ${[l.color, l.talla].filter(Boolean).join(' · ')} no está en la orden.`)
    if (l.cantidad > 0) r.set(clave(l), { ...pedida, cantidad: (r.get(clave(l))?.cantidad ?? 0) + l.cantidad })
  }
  return r.size ? [...r.values()] : fallar(campo, 'Indica al menos una unidad.')
}
/** Saldo aplicado por variante. */
export function saldos(o: Orden): Map<string, number> {
  const r = new Map<string, number>()
  for (const m of o.movimientos!) r.set(clave(m as Linea), (r.get(clave(m as Linea)) ?? 0) + efecto(m))
  return r
}

interface Movimiento { tipo: string; linea: Linea; signo: 1 | -1; ubicacion: number; detalle: string; porAprobar?: boolean; motivo?: string; revierte?: number }
async function crear(tx: Base, c: Contexto, o: Orden, m: Movimiento): Promise<string> {
  const { linea: l } = m
  const cod = await codigo(tx, 'MV')
  await insertar(tx, 'almacen_movimientos', { codigo: cod, orden_id: o.id, tipo: m.tipo, color: l.color, talla: l.talla, recepcion_id: o.recepcion?.id, cantidad: l.cantidad, signo: m.signo, estado: m.porAprobar ? 'Por aprobar' : 'Aplicado',
    ubicacion_id: m.ubicacion, detalle: [...m.detalle].slice(0, 255).join(''), motivo: m.motivo, revierte_id: m.revierte, fecha: hoy(), registrado_por: c.usuario.id })
  await anotar(tx, c, `${m.porAprobar ? 'Pidió ' : ''}${m.tipo} en almacén · ${o.codigo} · ${nombreVariante(l)} · ${m.signo > 0 ? '+' : '−'}${l.cantidad} u. (${cod})`, 'Almacén', ['Orden', o.id])
  return cod
}
async function crearTodos(tx: Base, c: Contexto, o: Orden, lineas: Linea[], m: Omit<Movimiento, 'linea'>): Promise<string[]> {
  const codigos: string[] = []
  for (const linea of lineas) codigos.push(await crear(tx, c, o, { ...m, linea }))
  return codigos
}
export const ubicaciones = () => base.filas('SELECT id, codigo FROM ubicaciones WHERE activa AND NOT es_despacho ORDER BY orden, id')
async function exigirUbicacion(tx: Base, id: number): Promise<number> {
  return (await tx.una('SELECT id FROM ubicaciones WHERE id = $1 AND activa AND NOT es_despacho', [id]))?.id ?? fallar('ubicacion_id', 'Elige una ubicación del almacén.')
}

/** Ingreso adicional: solo para órdenes con recepción y sin superar lo pedido de cada variante (E32). */
export async function ingresar(c: Contexto, id: number, d: { lineas: Fila[] | null; total: number | null; ubicacion: number; detalle: string | null }): Promise<string[]> {
  return transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, ['movimientos', 'recepcion'])
    const pedidas = await pedidasDe(tx, o)
    const lineas = normalizar(pedidas, d.lineas, d.total, 'cantidad')
    if (!o.recepcion) fallar('orden_id', 'Primero registra la recepción de la orden en «Recepción e inspección».')
    if (o.hito_actual === 6) fallar('orden_id', 'La orden ya fue entregada al comprador.')
    const ubicacion = await exigirUbicacion(tx, d.ubicacion)
    const ingresos = o.movimientos!.filter((m) => m.tipo === 'Ingreso') as (Fila & Linea)[]
    const ya = totalDe(ingresos)
    if (ya + totalDe(lineas) > o.cantidad) fallar('cantidad', `La orden es de ${o.cantidad} u. y ya ingresaron ${ya} u.: puedes ingresar hasta ${Math.max(0, o.cantidad - ya)} u.`)
    for (const l of lineas) {
      const suyas = totalDe(ingresos.filter((m) => clave(m) === clave(l)))
      const pedida = pedidas.get(clave(l))!.cantidad
      if (pedidas.size > 1 && suyas + l.cantidad > pedida) fallar('cantidad', `De ${nombreVariante(l)} se pidieron ${pedida} u. y ya ingresaron ${suyas} u.`)
    }
    return crearTodos(tx, c, o, lineas, { tipo: 'Ingreso', signo: 1, ubicacion, detalle: d.detalle || 'Ingreso a almacén' })
  })
}
/** Salida a despacho: exige la ficha de envío y el saldo del comprador pagado, y no supera el saldo de cada variante. La orden llega bloqueada, con sus movimientos. */
export async function despachar(tx: Base, c: Contexto, o: Orden, lineas: Linea[], detalle: string | null): Promise<string[]> {
  if (!o.envio) fallar('cantidad', 'Registra primero la ficha de envío en «Embalaje y envío».')
  // E70: la mercadería no deja el almacén de JCB con saldo del comprador pendiente.
  exigirSaldoPagado(o, 'cantidad')
  const suyos = saldos(o)
  if (totalDe(lineas) > saldoAlmacen(o)) fallar('cantidad', `La salida supera el saldo disponible (${saldoAlmacen(o)} u.).`)
  for (const l of lineas) {
    const saldo = suyos.get(clave(l)) ?? 0
    if (l.cantidad > saldo) fallar('cantidad', `La salida de ${nombreVariante(l)} supera su saldo (${saldo} u.).`)
  }
  const zona = (await tx.una('SELECT id FROM ubicaciones WHERE es_despacho ORDER BY id LIMIT 1'))!
  return crearTodos(tx, c, o, lineas, { tipo: 'Salida a despacho', signo: -1, ubicacion: zona.id, detalle: detalle || 'Salida a despacho' })
}
export const salir = (c: Contexto, id: number, d: { lineas: Fila[] | null; total: number | null; detalle: string | null }) => transaccion(async (tx) => {
  const o = await bloquearOrden(tx, id, ['movimientos', 'recepcion', 'envio'])
  return despachar(tx, c, o, normalizar(await pedidasDe(tx, o), d.lineas, d.total, 'cantidad'), d.detalle)
})

// --- Ajustes y reversos: los aprueba otra persona ---------------------------------------------------------------

const avisarPorAprobar = (cod: string, tipo: string, cantidad: number, orden: string) => avisarModulo('almacen', `${cod}: ${tipo.toLowerCase()} de ${cantidad} u. en ${orden} por aprobar`, PANTALLA)
/** Ajuste de inventario: positivo si entra, negativo si sale. */
export async function pedirAjuste(c: Contexto, id: number, d: { color: string | null; talla: string | null; cantidad: number; motivo: string }): Promise<string> {
  const cantidad = Math.abs(d.cantidad)
  const r = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, ['movimientos', 'recepcion'])
    if (!o.recepcion) fallar('cantidad', 'La orden aún no tiene recepción: no hay mercadería que ajustar.')
    const linea = { ...normalizar(await pedidasDe(tx, o), [{ ...d, cantidad: 1 }], null, 'cantidad')[0]!, cantidad }
    const saldo = saldos(o).get(clave(linea)) ?? 0
    if (d.cantidad < 0 && cantidad > saldo) fallar('cantidad', `El ajuste deja el saldo de ${nombreVariante(linea)} por debajo de cero (saldo ${saldo} u.).`)
    // La ubicación del último ingreso de la orden, o la primera del almacén.
    const ubicacion = o.movimientos!.findLast((m) => m.tipo === 'Ingreso')?.ubicacion_id ?? (await tx.una('SELECT id FROM ubicaciones WHERE activa AND NOT es_despacho ORDER BY orden, id LIMIT 1'))!.id
    return { orden: o.codigo, cod: await crear(tx, c, o, { tipo: 'Ajuste', linea, signo: d.cantidad > 0 ? 1 : -1, ubicacion, detalle: 'Ajuste de inventario', porAprobar: true, motivo: d.motivo }) }
  })
  await avisarPorAprobar(r.cod, 'Ajuste', cantidad, r.orden)
  return r.cod
}
export async function movimiento(id: number): Promise<Fila> {
  const m = await base.una('SELECT * FROM almacen_movimientos WHERE id = $1 AND deleted_at IS NULL', [id])
  if (!m) throw new ErrorApi(404, 'El registro no existe.')
  return m
}
/** Crea el movimiento inverso de uno aplicado, que espera la aprobación. */
export async function pedirReverso(c: Contexto, original: Fila, motivo: string): Promise<string> {
  const r = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, original.orden_id, ['movimientos', 'recepcion'])
    const m = o.movimientos!.find((x) => x.id === original.id)!
    if (m.tipo === 'Reverso') fallar('motivo', 'Un reverso no se revierte: registra un ajuste.')
    if (m.estado !== 'Aplicado') fallar('motivo', 'Solo se revierte un movimiento aplicado.')
    if (o.movimientos!.some((x) => x.revierte_id === m.id && x.estado !== 'Rechazado')) fallar('motivo', `${m.codigo} ya tiene un reverso registrado o por aprobar.`)
    return { orden: o.codigo, cod: await crear(tx, c, o, { tipo: 'Reverso', linea: m as unknown as Linea, signo: m.signo > 0 ? -1 : 1, ubicacion: m.ubicacion_id, detalle: `Reverso de ${m.codigo}`, porAprobar: true, motivo, revierte: m.id }) }
  })
  await avisarPorAprobar(r.cod, 'Reverso', original.cantidad, r.orden)
  return r.cod
}
/** Aprueba (sin motivo) o rechaza un ajuste o un reverso que espera. */
export async function decidirMovimiento(c: Contexto, movimientoId: Fila, motivo: string | null): Promise<void> {
  const m = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, movimientoId.orden_id, ['movimientos'])
    const x = o.movimientos!.find((k) => k.id === movimientoId.id)!
    if (x.estado !== 'Por aprobar') fallar('movimiento', `Ya se decidió: está «${x.estado}».`)
    if (x.registrado_por === c.usuario.id) fallar('movimiento', 'No puedes aprobar ni rechazar lo que tú pediste.')
    const decision = { decidido_por: c.usuario.id, decidido_at: paraBase() }
    if (motivo !== null) {
      await actualizar(tx, 'almacen_movimientos', x.id, { ...decision, estado: 'Rechazado', motivo_rechazo: motivo })
      await anotar(tx, c, `Rechazó ${x.tipo} ${x.codigo} (${motivo})`, 'Almacén', ['Orden', o.id])
      return x
    }
    const saldo = saldos(o).get(clave(x as unknown as Linea)) ?? 0
    if (saldo + x.signo * x.cantidad < 0) fallar('movimiento', `Aplicarlo deja el saldo de ${nombreVariante(x as unknown as Linea)} por debajo de cero (saldo ${saldo} u.).`)
    await actualizar(tx, 'almacen_movimientos', x.id, { ...decision, estado: 'Aplicado', fecha: hoy() })
    await anotar(tx, c, `Aprobó ${x.tipo} ${x.codigo} · ${o.codigo} · ${x.signo > 0 ? '+' : '−'}${x.cantidad} u.`, 'Almacén', ['Orden', o.id])
    return x
  })
  if (m.registrado_por) await avisarUsuario(m.registrado_por, null, motivo === null ? `${m.codigo} aprobado: ${m.tipo.toLowerCase()} aplicado en el Kardex.` : `${m.codigo} rechazado: ${motivo}`, PANTALLA)
}

// --- Kardex -----------------------------------------------------------------------------------------------------

const aplicados = (o: Orden, tipo: string) => o.movimientos!.filter((m) => m.estado === 'Aplicado' && m.tipo === tipo) as (Fila & Linea)[]
/** Unidades y movimientos aplicados. Los ajustes y reversos cuentan en el saldo, no en ingresos ni salidas. */
export const indicadoresAlmacen = (lista: Orden[]) => ({ unidades: lista.reduce((t, o) => t + saldoAlmacen(o), 0), ordenes_con_mercaderia: lista.filter((o) => saldoAlmacen(o) > 0).length,
  ingresos: lista.reduce((t, o) => t + aplicados(o, 'Ingreso').length, 0), salidas: lista.reduce((t, o) => t + aplicados(o, 'Salida a despacho').length, 0) })

/** Una fila del Kardex: los movimientos de una variante de una orden. Valor solo para la mercadería de JCB (modalidad B desde «Propiedad de JCB»), a precio de compra. */
export interface Grupo { o: Orden; clave: string; movimientos: (Fila & Linea)[]; variante: string; saldo: number; por_aprobar: number; valor: number | null }
export const gruposKardex = (lista: Orden[]): Grupo[] => lista.flatMap((o) => [...Map.groupBy(o.movimientos as unknown as (Fila & Linea)[], clave)].map(([k, movimientos]) => {
  const saldo = movimientos.reduce((t, m) => t + efecto(m), 0)
  return { o, clave: `${o.id}|${k}`, movimientos, variante: nombreVariante(movimientos[0]!), saldo, por_aprobar: movimientos.filter((m) => m.estado === 'Por aprobar').length, valor: o.modalidad === 'B' && o.nacional?.propiedad_at ? aMonto(saldo * precioUnitario(o)) : null }
}))
const nombresDeSitios = async () => new Map((await base.filas('SELECT id, codigo FROM ubicaciones')).map((s) => [s.id, s.codigo as string]))
/** Filas completas del Kardex, con cada movimiento y su saldo acumulado. */
export async function filasKardex(u: Usuario, grupos: Grupo[]) {
  const [sitio, personas] = await Promise.all([nombresDeSitios(),
    base.filas('SELECT id, name FROM users WHERE id = ANY($1) AND deleted_at IS NULL', [grupos.flatMap((g) => g.movimientos).flatMap((m) => [m.registrado_por, m.decidido_por]).filter(Boolean)])])
  const persona = new Map(personas.map((p) => [p.id, p.name as string]))
  const aprueba = puede(u, 'almacen', 'aprobar')
  return grupos.map(({ o, clave, movimientos: grupo, variante, saldo: total, por_aprobar, valor }) => {
    let saldo = 0
    const movs = grupo.map((m) => {
      const reverso = grupo.find((x) => x.revierte_id === m.id && x.estado !== 'Rechazado')
      return { id: m.id, codigo: m.codigo, fecha: m.fecha, tipo: m.tipo, estado: m.estado, cantidad: m.signo * m.cantidad, saldo: saldo += efecto(m), detalle: m.detalle, motivo: m.motivo, ubicacion: sitio.get(m.ubicacion_id) ?? null,
        registrado_por: persona.get(m.registrado_por) ?? null, decidido_por: persona.get(m.decidido_por) ?? null, decidido_at: m.decidido_at ? conZona(m.decidido_at) : null, motivo_rechazo: m.motivo_rechazo, revierte: o.movimientos!.find((x) => x.id === m.revierte_id)?.codigo ?? null,
        revertido_por: reverso?.codigo ?? null, reverso_estado: reverso?.estado ?? null, puede_revertir: m.estado === 'Aplicado' && m.tipo !== 'Reverso' && !reverso, propio: m.registrado_por === u.id, puedo_decidir: m.estado === 'Por aprobar' && aprueba && m.registrado_por !== u.id }
    })
    const suma = (tipo: string) => totalDe(grupo.filter((m) => m.estado === 'Aplicado' && m.tipo === tipo))
    return { clave, orden_id: o.id, orden: o.codigo, modalidad: o.modalidad, producto: o.producto, producto_id: o.producto_id, color: grupo[0]!.color, talla: grupo[0]!.talla, variante, lote: o.recepcion?.lote ?? null, fabricante: o.fabricante, fabricante_id: o.fabricante_id,
      ingresos: suma('Ingreso'), salidas: suma('Salida a despacho'), saldo: total, por_aprobar, valor, movimientos: movs }
  })
}
/** Saldo de cada orden, sin sus variantes. */
export async function saldosPorOrden(lista: Orden[]) {
  const sitio = await nombresDeSitios()
  return lista.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto as string, producto_id: o.producto_id as number, cantidad: o.cantidad, lote: (o.recepcion?.lote ?? null) as string | null, ubicacion: sitio.get(o.movimientos!.findLast((m) => m.tipo === 'Ingreso')?.ubicacion_id) ?? null,
    ingresado: totalDe(aplicados(o, 'Ingreso')), despachado: totalDe(aplicados(o, 'Salida a despacho')), saldo: saldoAlmacen(o), con_envio: Boolean(o.envio), puede_ingresar: Boolean(o.recepcion) && o.hito_actual < 6 }))
}
export type SaldoDeOrden = Awaited<ReturnType<typeof saldosPorOrden>>[number]
/** Agrega lo pedido, ingresado y disponible de cada variante. */
export async function conVariantes(filas: SaldoDeOrden[], lista: Orden[]) {
  const porId = new Map(lista.map((o) => [o.id, o]))
  const suyas = filas.map((f) => porId.get(f.id)!)
  const pedidas = await variantesPedidas(suyas)
  return filas.map((f, i) => {
    const disponible = saldos(suyas[i]!)
    const ingresos = aplicados(suyas[i]!, 'Ingreso')
    return { ...f, variantes: pedidas.get(f.id)!.map((v) => ({ ...v, saldo: disponible.get(clave(v)) ?? 0, ingresado: totalDe(ingresos.filter((m) => clave(m) === clave(v))) })) }
  })
}
/** Los últimos 50 movimientos de todas las órdenes. */
export async function movimientosRecientes(lista: Orden[]) {
  const sitio = await nombresDeSitios()
  return lista.flatMap((o) => o.movimientos!.map((m): Fila => ({ ...m, orden: o.codigo }))).sort((a, b) => b.id - a.id).slice(0, 50).map((m) => ({ id: m.id, codigo: m.codigo, fecha: m.fecha, orden: m.orden, tipo: m.tipo, estado: m.estado,
    variante: nombreVariante(m as unknown as Linea), ubicacion: sitio.get(m.ubicacion_id), cantidad: m.signo * m.cantidad, detalle: m.motivo || m.detalle }))
}
export const indicadoresKardex = (lista: Orden[], grupos: Grupo[]) => ({ ...indicadoresAlmacen(lista), variantes_con_saldo: grupos.filter((g) => g.saldo > 0).length, por_aprobar: grupos.reduce((t, g) => t + g.por_aprobar, 0),
  valor_jcb: aMonto(grupos.reduce((t, g) => t + Math.round((g.valor ?? 0) * 100), 0)) })
/** Todo a la vez: saldo por orden, Kardex y movimientos. */
export async function pantallaAlmacen(u: Usuario, lista: Orden[]) {
  const grupos = gruposKardex(lista)
  const [ordenes, kardex, movimientos] = await Promise.all([saldosPorOrden(lista).then((filas) => conVariantes(filas, lista)), filasKardex(u, grupos), movimientosRecientes(lista)])
  return { indicadores: indicadoresKardex(lista, grupos), ordenes, kardex, movimientos }
}

// --- Recepción con inspección (P-53) ----------------------------------------------------------------------------

export const puntosActivos = (tx: Base = base) => tx.filas('SELECT id, nombre, descripcion FROM puntos_control WHERE activo ORDER BY orden, id')
/** Personal de JCB que puede figurar como responsable de la inspección. */
export const responsables = (tx: Base = base) => tx.filas(`SELECT u.id, u.name || ' · ' || r.nombre AS nombre FROM users u JOIN roles r ON r.id = u.rol_id WHERE u.deleted_at IS NULL AND u.activo AND r.tipo = 'interno' AND EXISTS (SELECT 1 FROM rol_modulo x JOIN modulos m ON m.id = x.modulo_id
  WHERE x.rol_id = r.id AND m.activo AND m.clave IN ('recepcion', 'almacen') AND (r.clave = 'administrador' OR COALESCE(x.nivel, 'editar') IN ('editar', 'aprobar'))) ORDER BY u.id`)

export interface Recibido { fecha: string; bultos: number; peso_kg: string | number; observaciones: string | null; ubicacion: number; responsable: number | null; unidades: number | null; variantes: Fila[] | null; puntos: Fila[] }
/** Un resultado por cada punto de control activo, con el nombre que tiene hoy. */
async function resultados(tx: Base, enviados: Fila[]) {
  const porId = new Map(enviados.map((p) => [Number(p.punto_control_id), p]))
  return (await puntosActivos(tx)).map((punto) => {
    const p = porId.get(punto.id) ?? fallar('puntos', `Indica el resultado de «${punto.nombre}».`)
    const conforme = [true, 1, '1'].includes(p.conforme)
    const nota = String(p.nota ?? '').trim() || null
    if (!conforme && !nota) fallar('puntos', `Describe qué no es conforme en «${punto.nombre}».`)
    return { punto_control_id: punto.id as number, nombre: punto.nombre as string, conforme, nota }
  })
}
/**
 * En una sola acción: recepción con su lote y hito 5 (P-18), inspección, ingreso al Kardex por variante y, con observaciones, un
 * reclamo de JCB y el ajuste sugerido al saldo del fabricante por las unidades que faltan (lo aprueba Finanzas, P-47).
 */
export async function recibir(c: Contexto, id: number, d: Recibido): Promise<{ orden: string; lote: string; estado: string }> {
  const avisos: (() => Promise<void>)[] = []
  const r = await transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, ['movimientos'])
    const pedidas = await pedidasDe(tx, o)
    const lineas = normalizar(pedidas, d.variantes, d.unidades, 'unidades')
    const recibidas = totalDe(lineas)
    if (recibidas > o.cantidad) fallar('unidades', `No se pueden recibir más de las ${o.cantidad} unidades de la orden.`)
    for (const l of lineas) if (l.cantidad > pedidas.get(clave(l))!.cantidad) fallar('unidades', `De ${nombreVariante(l)} se pidieron ${pedidas.get(clave(l))!.cantidad} u.`)
    const puntos = await resultados(tx, d.puntos)
    const responsable = d.responsable || c.usuario.id
    if (responsable !== c.usuario.id && !(await responsables(tx)).some((p) => p.id === responsable)) fallar('responsable_id', 'Elige un responsable del personal de recepción o almacén.')
    if (o.hito_actual !== 4) fallar('orden', 'Solo se recibe una orden despachada desde Gamarra.')
    exigirVigente(o, 'orden')

    const diferencia = recibidas - o.cantidad
    const malos = puntos.filter((p) => !p.conforme)
    const estado = diferencia || malos.length ? 'Con observaciones' : 'Conforme'
    const lote = await codigo(tx, 'LT')
    const recepcion = await insertar(tx, 'recepciones', { orden_id: id, lote, fecha: d.fecha, bultos: d.bultos, peso_kg: d.peso_kg, estado, observaciones: d.observaciones, registrado_por: c.usuario.id })
    o.recepcion = { id: recepcion }
    await anotar(tx, c, `Registró la recepción de ${o.codigo} (${estado}, ${d.bultos} bultos, lote ${lote})`, 'Recepción', ['Orden', id])
    const inspeccion = await insertar(tx, 'inspecciones', { recepcion_id: recepcion, orden_id: id, unidades_esperadas: o.cantidad, unidades_recibidas: recibidas, diferencia, estado, responsable_id: responsable })
    for (const p of puntos) await insertar(tx, 'inspeccion_puntos', { inspeccion_id: inspeccion, ...p })
    await crearTodos(tx, c, o, lineas, { tipo: 'Ingreso', signo: 1, ubicacion: await exigirUbicacion(tx, d.ubicacion), detalle: `Recepción ${lote} · ${estado}` })
    await anotar(tx, c, `Inspección de ${o.codigo} (lote ${lote}): ${estado}, recibidas ${recibidas} de ${o.cantidad} u.${malos.length ? ` · No conforme: ${malos.map((p) => p.nombre).join(', ')}` : ''}`, 'Recepción', ['Orden', id])
    if (estado === 'Con observaciones') {
      const partes = [...(diferencia < 0 ? [`llegaron ${recibidas} de ${o.cantidad} u. (faltan ${-diferencia})`] : []), ...malos.map((p) => `${p.nombre} no conforme: ${p.nota}`)]
      const resumen = `Inspección de la recepción ${lote}: ${partes.join('; ')}.`
      const ajuste = diferencia < 0 ? await insertarAjuste(tx, c, o, { monto: diferencia * precioUnitario(o), motivo: 'Diferencia de cantidad', detalle: [...resumen].slice(0, 500).join(''), origen: 'Inspección' }) : null
      const caso = await abrirPorInspeccion(tx, c, o, resumen, Math.max(0, -diferencia))
      if (ajuste) await actualizar(tx, 'ajustes_fabricante', ajuste.id, { caso_id: caso.id })
      await actualizar(tx, 'inspecciones', inspeccion, { ajuste_fabricante_id: ajuste?.id, caso_id: caso.id })
      avisos.push(caso.avisar, ...(ajuste ? [ajuste.avisar] : []))
    }
    await marcarHito(tx, c, o, 5)
    avisos.push(() => avisarHito(c, o, 5))
    return { orden: o.codigo, lote, estado }
  })
  for (const avisar of avisos) await avisar()
  return r
}
/** Inspecciones de varias recepciones, con sus puntos, su ajuste y su caso. */
export async function inspeccionesDe(recepciones: number[]): Promise<Map<number, Fila>> {
  const filas = await base.filas(`SELECT i.*, u.name AS responsable, a.codigo AS ajuste, a.monto AS ajuste_monto, a.estado AS ajuste_estado, k.codigo AS caso, k.estado AS caso_estado,
      COALESCE((SELECT json_agg(json_build_object('nombre', p.nombre, 'conforme', p.conforme, 'nota', p.nota) ORDER BY p.id) FROM inspeccion_puntos p WHERE p.inspeccion_id = i.id), '[]') AS puntos
    FROM inspecciones i LEFT JOIN users u ON u.id = i.responsable_id AND u.deleted_at IS NULL LEFT JOIN ajustes_fabricante a ON a.id = i.ajuste_fabricante_id AND a.deleted_at IS NULL LEFT JOIN casos k ON k.id = i.caso_id AND k.deleted_at IS NULL WHERE i.recepcion_id = ANY($1)`, [recepciones])
  return new Map(filas.map((i) => [i.recepcion_id, { estado: i.estado, esperadas: i.unidades_esperadas, recibidas: i.unidades_recibidas, diferencia: i.diferencia, responsable: i.responsable, no_conformes: i.puntos.filter((p: Fila) => !p.conforme).map((p: Fila) => p.nombre), puntos: i.puntos,
    ajuste: i.ajuste ? { codigo: i.ajuste, monto: Number(i.ajuste_monto), estado: i.ajuste_estado } : null, caso: i.caso ? { id: i.caso_id, codigo: i.caso, estado: i.caso_estado } : null }]))
}
