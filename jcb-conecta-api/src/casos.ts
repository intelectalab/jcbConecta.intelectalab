import { ajustes } from './ajustes.ts'
import { adjuntar, conArchivos, type Guardar } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aMonto, centavos, dolares } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto, hoy, paraBase } from './fechas.ts'
import { contadorHabiles, sumarHabiles } from './feriados.ts'
import { exigirSinContacto } from './filtro.ts'
import type { Archivo } from './formulario.ts'
import { anticipoRecibido, bloquearOrden, CASO_EN_CURSO, enCurso, exigirVigente, hitoDe, horasIncidencia, ordenes, pagadoFabricante, parteDe, precioUnitario, SOLICITUD_PENDIENTE, totalFabricante, type Orden, type Parte } from './ordenes.ts'
import { insertarAjuste } from './pagos.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'
import type { Usuario } from './usuario.ts'

/**
 * Casos de postventa (P-57, P-58): reclamos, devoluciones y cancelaciones.
 *  - El comprador abre los tres tipos; el fabricante, solo reclamos; JCB abre reclamos en nombre de una parte.
 *  - Reclamo: antes de la entrega y hasta N horas después (plazo congelado en la orden). Devolución: desde el despacho, con el mismo plazo.
 *  - Cancelación: antes del despacho. Con producción iniciada necesita que el fabricante acepte. JCB la aprueba con nivel «Aprobar»: la orden
 *    queda cancelada y el anticipo se reembolsa (completo antes de la producción; con producción, menos lo pagado al taller).
 */
export type TipoCaso = 'Reclamo' | 'Devolución' | 'Cancelación'
export const TIPOS: TipoCaso[] = ['Reclamo', 'Devolución', 'Cancelación']
export const ESTADOS_CASO = [...CASO_EN_CURSO, 'Resuelto', 'Rechazado']
export const ASUNTOS = ['Calidad de la mercadería', 'Cantidad incompleta', 'Producto dañado', 'Producto distinto al pedido', 'Demora', 'Pagos', 'Otro']
export const PRIORIDADES = ['Baja', 'Media', 'Alta']
/**
 * D-58: soluciones de un reclamo. En una demora se propone otra fecha; en los demás, reponer o descontar. El fabricante también puede
 * explicar lo que pasó, y JCB decidir que no procede. Devoluciones y cancelaciones siguen con sus reglas.
 */
const REPONER = 'Reponer las unidades'
const DESCONTAR = 'Descontar su valor'
const NUEVA_FECHA = 'Nueva fecha de entrega'
const NO_PROCEDE = 'No procede'
export const PREFERENCIAS = [REPONER, DESCONTAR]
export const PROPUESTAS = [REPONER, DESCONTAR, NUEVA_FECHA, 'Explicar lo que pasó']
export const SOLUCIONES = [REPONER, DESCONTAR, NUEVA_FECHA, NO_PROCEDE]
const corresponde = (asunto: string | null | undefined, solucion: string) => (solucion === NUEVA_FECHA ? asunto === 'Demora' : ![REPONER, DESCONTAR].includes(solucion) || asunto !== 'Demora')
/** E99: topes por orden y parte, y por caso. */
const CASOS_MAXIMO = 10
const ADJUNTOS_MAXIMO = 40
/** Parámetro con el plazo de respuesta (días hábiles), su valor por defecto y el área responsable. */
const PLAZO: Record<TipoCaso, [string, number, string]> = { Reclamo: ['caso_plazo_reclamo', 5, 'comercial'], 'Devolución': ['caso_plazo_devolucion', 7, 'almacen'], 'Cancelación': ['caso_plazo_cancelacion', 3, 'comercial'] }

const CASOS = `SELECT k.*, o.codigo AS orden, o.hito_actual, o.cancelada_at, c.razon_social AS comprador, f.razon_social AS fabricante, a.nombre AS area, o.cantidad AS orden_cantidad, o.valor_mercaderia, o.producto_id, p.nombre AS producto,
    (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
  FROM casos k JOIN ordenes o ON o.id = k.orden_id JOIN compradores c ON c.id = k.comprador_id JOIN fabricantes f ON f.id = k.fabricante_id JOIN productos p ON p.id = o.producto_id LEFT JOIN roles a ON a.id = k.area_rol_id WHERE k.deleted_at IS NULL`
/** El comprador ve los de sus órdenes, menos los que abrió el fabricante (son entre el fabricante y JCB). */
const visibles = (u: Usuario) => (u.empresa ? `k.${u.empresa.tipo}_id = ${Number(u.empresa.id)}${u.empresa.tipo === 'comprador' ? " AND k.abierto_por <> 'fabricante'" : ''}` : puede(u, 'casos') || puede(u, 'ordenes') ? 'true' : 'false')
const EN_CURSO = `k.estado IN ('${CASO_EN_CURSO.join("', '")}')`

export const vencido = (k: Fila) => enCurso(k) && k.plazo_at < hoy()
export const requiereFabricante = (k: Fila) => k.tipo === 'Cancelación' && k.hito_actual >= 2
/** D-58: a quién le toca. El fabricante responde lo que JCB le pidió o una cancelación con la producción iniciada; lo demás lo atiende JCB. */
export const espera = (k: Fila): 'fabricante' | 'jcb' | null => (!enCurso(k) ? null : k.tipo === 'Cancelación' ? (requiereFabricante(k) && k.fabricante_acepta === null ? 'fabricante' : 'jcb') : k.pedida_at && !k.propuesta ? 'fabricante' : 'jcb')
/** Un reclamo que abrió el fabricante no se le devuelve para que proponga. */
export const admitePropuesta = (k: Fila) => enCurso(k) && k.tipo === 'Reclamo' && k.abierto_por !== 'fabricante'
/** Lo que el fabricante cobra por cada unidad: base del descuento. Nunca va al comprador. */
export const valorUnidad = (k: Fila) => precioUnitario({ cantidad: k.orden_cantidad, valor_mercaderia: k.valor_mercaderia })
export const diasParaResponder = () => contadorHabiles(base, hoy())
export async function listarCasos(u: Usuario, estado: string | null) {
  const condicion = !estado ? 'true' : estado === 'en_curso' ? EN_CURSO : estado === 'vencidos' ? `${EN_CURSO} AND k.plazo_at < $1` : 'k.estado = $1'
  const [filas, resumen] = await Promise.all([base.filas(`${CASOS} AND ${visibles(u)} AND ${condicion} ORDER BY k.id DESC LIMIT 300`, condicion.includes('$1') ? [estado === 'vencidos' ? hoy() : estado] : []),
    base.una(`SELECT count(*) FILTER (WHERE ${EN_CURSO}) AS en_curso, count(*) FILTER (WHERE ${EN_CURSO} AND k.plazo_at < $1) AS vencidos, count(*) FILTER (WHERE k.estado = 'Resuelto') AS resueltos FROM casos k WHERE k.deleted_at IS NULL AND ${visibles(u)}`, [hoy()])])
  return { filas, resumen }
}
export async function casoPropio({ usuario }: Contexto, id: number, tx: Base = base): Promise<Fila> {
  const k = await tx.una(`${CASOS} AND ${visibles(usuario)} AND k.id = $1`, [id])
  if (!k) throw new ErrorApi(404, 'El caso no existe.')
  return k
}
async function bloquearCaso(tx: Base, id: number): Promise<Fila> {
  await tx.una('SELECT id FROM casos WHERE id = $1 FOR UPDATE', [id])
  return (await tx.una(`${CASOS} AND k.id = $1`, [id]))!
}

// --- Abrir ------------------------------------------------------------------------------------------------------

const puedeAbrir = (u: Usuario) => parteDe(u) !== null || puede(u, 'casos', 'editar') || puede(u, 'ordenes', 'editar')
function motivoNoAbrir(o: Orden, tipo: TipoCaso, parte: Parte, permitido: boolean, horas: number): string | null {
  if (!permitido) return 'No tienes permiso para abrir casos.'
  if (parte !== 'comprador' && tipo !== 'Reclamo') return parte === 'fabricante' ? 'El fabricante solo puede abrir reclamos.' : 'Las devoluciones y cancelaciones las solicita el comprador.'
  if (o.cancelada_at && tipo !== 'Reclamo') return 'La orden está cancelada.'
  const entrega = o.hito_actual === 6 ? hitoDe(o, 6)?.fecha_real : null
  const plazo = entrega && Date.parse(entrega) < Date.now() - horas * 3_600_000 ? `El plazo de ${horas} horas desde la entrega ya venció.` : null
  if (tipo === 'Reclamo') return parte === 'comprador' ? plazo : null
  if (tipo === 'Devolución') return o.hito_actual < 4 ? 'La devolución se solicita desde el despacho; antes, solicita la cancelación.' : plazo
  if (o.hito_actual >= 4) return 'La orden ya se despachó: no se cancela; solicita una devolución.'
  return o.casos.some((k) => k.tipo === 'Cancelación' && enCurso(k)) ? 'Ya hay una solicitud de cancelación en curso.' : null
}
/** Tipos de caso que la persona puede abrir hoy sobre la orden, con el motivo si no puede (null = disponible). */
export const tiposDisponibles = (o: Orden, u: Usuario, horas: number) => Object.fromEntries(TIPOS.map((t) => [t, motivoNoAbrir(o, t, parteDe(u), puedeAbrir(u), horas)]))

/** Avisa a las partes del caso que pueden verlo, menos a quien hizo la acción. */
async function avisarPartes(c: Contexto, k: Fila, texto: string): Promise<void> {
  const partes = k.abierto_por === 'fabricante' ? ['fabricante'] as const : ['comprador', 'fabricante'] as const
  for (const tipo of partes) await avisarEmpresa({ tipo, id: k[`${tipo}_id`] }, 'caso', texto, `/mis-casos/${k.id}`, c.usuario.id)
}
const mensaje = async (tx: Base, guardar: Guardar | null, c: Contexto, casoId: number, parte: string, texto: string, adjunto?: Archivo) =>
  insertar(tx, 'caso_mensajes', { caso_id: casoId, user_id: c.usuario.id, parte, texto, ...(guardar ? await adjuntar(guardar, adjunto, `casos/${casoId}`, 'adjunto') : {}) })

interface NuevoCaso { tipo: TipoCaso; motivo: string; asunto?: string; prioridad?: string; cantidad_afectada?: number | string; solucion_preferida?: string }
async function insertarCaso(tx: Base, c: Contexto, o: Orden, abiertoPor: string, d: NuevoCaso): Promise<Fila> {
  const [parametro, porDefecto, area] = PLAZO[d.tipo]
  const datos = { codigo: await codigo(tx, 'RC'), tipo: d.tipo, asunto: d.asunto || undefined, prioridad: d.prioridad || undefined, cantidad_afectada: d.cantidad_afectada || undefined, solucion_preferida: d.solucion_preferida || undefined, orden_id: o.id, comprador_id: o.comprador_id, fabricante_id: o.fabricante_id,
    abierto_por: abiertoPor, user_id: c.usuario.id, motivo: d.motivo, area_rol_id: (await tx.una('SELECT id FROM roles WHERE clave = $1', [area]))?.id, plazo_at: await sumarHabiles(tx, hoy(), Math.trunc((await ajustes(tx)).numero(parametro, porDefecto))),
    estado: 'Abierto', created_by: c.usuario.id, updated_by: c.usuario.id }
  return { ...datos, id: await insertar(tx, 'casos', datos) }
}
export async function abrirCaso(c: Contexto, o: Orden, d: NuevoCaso, evidencia?: Archivo): Promise<{ id: number; codigo: string; plazo: string }> {
  const u = c.usuario
  const k = await conArchivos((guardar) => transaccion(async (tx) => {
    const actual = await bloquearOrden(tx, o.id)
    const error = motivoNoAbrir(actual, d.tipo, parteDe(u), puedeAbrir(u), await horasIncidencia(actual, await ajustes(tx)))
    if (error) throw errorValidacion({ tipo: error })
    if (d.solucion_preferida && (d.tipo !== 'Reclamo' || !corresponde(d.asunto, d.solucion_preferida))) throw errorValidacion({ solucion_preferida: 'Esa solución no corresponde a este caso.' })
    await exigirSinContacto({ motivo: d.motivo }, false, tx)
    const parte = parteDe(u) ?? 'jcb'
    if (parte !== 'jcb' && (await tx.una('SELECT count(*) AS n FROM casos WHERE orden_id = $1 AND abierto_por = $2 AND estado = ANY($3) AND deleted_at IS NULL', [o.id, parte, CASO_EN_CURSO]))!.n >= CASOS_MAXIMO) {
      throw errorValidacion({ tipo: `Ya tienes ${CASOS_MAXIMO} casos en curso en esta orden. Continúa en uno de ellos.` })
    }
    const caso = await insertarCaso(tx, c, actual, parte, d)
    if (evidencia) await mensaje(tx, guardar, c, caso.id, parte, 'Evidencia adjunta.', evidencia)
    await anotar(tx, c, `Abrió el caso ${caso.codigo} (${d.tipo}) en ${o.codigo}`, 'Reclamos y casos', ['Caso', caso.id])
    return caso
  }))
  const texto = `Nuevo caso: ${d.tipo} ${k.codigo} en ${o.codigo}${d.prioridad === 'Alta' ? ' (prioridad alta)' : ''}`
  await avisarModulo('casos', texto, `/casos/${k.id}`)
  await avisarPartes(c, k, texto)
  return { id: k.id, codigo: k.codigo, plazo: enTexto(k.plazo_at) }
}
/**
 * F2-3 (P-53): reclamo que abre JCB cuando la inspección de la recepción tiene observaciones, en nombre de quien inspeccionó.
 * Se llama dentro de la transacción; devuelve el caso y el aviso por enviar al terminar.
 */
export async function abrirPorInspeccion(tx: Base, c: Contexto, o: Orden, motivo: string, faltan = 0): Promise<{ id: number; avisar: () => Promise<void> }> {
  const k = await insertarCaso(tx, c, o, 'jcb', { tipo: 'Reclamo', motivo, asunto: faltan ? 'Cantidad incompleta' : ASUNTOS[0], cantidad_afectada: faltan })
  await anotar(tx, c, `Abrió el caso ${k.codigo} (Reclamo) por la inspección de ${o.codigo}`, 'Reclamos y casos', ['Caso', k.id])
  const texto = `Nuevo caso: Reclamo ${k.codigo} en ${o.codigo} por la inspección de la recepción`
  return { id: k.id, avisar: async () => { await avisarModulo('casos', texto, `/casos/${k.id}`); await avisarPartes(c, k, texto) } }
}

// --- Seguimiento ------------------------------------------------------------------------------------------------

const exigirEnCurso = (k: Fila, campo: string) => { if (!enCurso(k)) throw errorValidacion({ [campo]: `El caso está «${k.estado}».` }) }

/** Mensaje de una parte o de JCB. Se aplica el filtro de contacto, como en el chat. */
export async function responderCaso(c: Contexto, id: number, texto: string, adjunto?: Archivo): Promise<void> {
  const parte = parteDe(c.usuario) ?? 'jcb'
  if (parte === 'jcb' && !puede(c.usuario, 'casos', 'editar')) throw new ErrorApi(403, 'Tu nivel en Reclamos y casos es solo de consulta.')
  const k = await conArchivos((guardar) => transaccion(async (tx) => {
    const caso = await bloquearCaso(tx, id)
    exigirEnCurso(caso, 'texto')
    await exigirSinContacto({ texto }, false, tx)
    if (adjunto && (await tx.una('SELECT count(*) AS n FROM caso_mensajes WHERE caso_id = $1 AND adjunto_ruta IS NOT NULL AND deleted_at IS NULL', [id]))!.n >= ADJUNTOS_MAXIMO) {
      throw errorValidacion({ adjunto: `El caso ya tiene ${ADJUNTOS_MAXIMO} archivos, el máximo.` })
    }
    await mensaje(tx, guardar, c, id, parte, texto, adjunto)
    await anotar(tx, c, `Mensaje en el caso ${caso.codigo}`, 'Reclamos y casos', ['Caso', id])
    return caso
  }))
  if (parte !== 'jcb') await avisarModulo('casos', `Mensaje nuevo en ${k.codigo}`, `/casos/${id}`)
  await avisarPartes(c, k, `Mensaje nuevo en el caso ${k.codigo}`)
}
/** JCB toma el caso: pasa a «En análisis» y, si se indica, cambia el área responsable. Con `pedir`, le toca al fabricante proponer una solución (D-58). */
export async function analizar(c: Contexto, id: number, area: number | null, pedir = false): Promise<string> {
  const k = await transaccion(async (tx) => {
    const previo = await bloquearCaso(tx, id)
    exigirEnCurso(previo, 'estado')
    if (pedir && !admitePropuesta(previo)) throw errorValidacion({ pedir_solucion: 'En este caso no se pide una solución al fabricante.' })
    if (pedir && espera(previo) === 'fabricante') throw errorValidacion({ pedir_solucion: 'Ya se le pidió una solución al fabricante.' })
    await actualizar(tx, 'casos', id, { estado: 'En análisis', area_rol_id: area ?? undefined, ...(pedir ? { pedida_at: paraBase(), propuesta: null, propuesta_at: null } : {}), updated_by: c.usuario.id })
    if (pedir) await mensaje(tx, null, c, id, 'jcb', 'JCB pidió una solución al fabricante.')
    const caso = (await tx.una(`${CASOS} AND k.id = $1`, [id]))!
    await anotar(tx, c, `${pedir ? `Pidió una solución al fabricante en ${caso.codigo}` : `Caso ${caso.codigo} en análisis`} (área: ${caso.area ?? ''})`, 'Reclamos y casos', ['Caso', id])
    return caso
  })
  if (pedir) await avisarEmpresa({ tipo: 'fabricante', id: k.fabricante_id }, 'caso', `JCB te pide una solución para ${k.codigo} de ${k.orden}`, `/mis-casos/${id}`)
  else await avisarPartes(c, k, `JCB está analizando el caso ${k.codigo}`)
  return k.codigo
}
/** D-58: el fabricante responde con una propuesta concreta. JCB decide. */
export async function proponerSolucion(c: Contexto, id: number, propuesta: string, texto: string): Promise<void> {
  if (parteDe(c.usuario) !== 'fabricante') throw new ErrorApi(403, 'La solución la propone el fabricante.')
  const k = await transaccion(async (tx) => {
    const caso = await bloquearCaso(tx, id)
    if (!admitePropuesta(caso) || espera(caso) !== 'fabricante') throw errorValidacion({ propuesta: enCurso(caso) ? 'JCB está revisando este caso: por ahora no te toca proponer.' : `El caso está «${caso.estado}».` })
    if (!corresponde(caso.asunto, propuesta)) throw errorValidacion({ propuesta: 'Esa solución no corresponde a este caso.' })
    await exigirSinContacto({ texto }, false, tx)
    await actualizar(tx, 'casos', id, { propuesta, propuesta_at: paraBase(), updated_by: c.usuario.id })
    await mensaje(tx, null, c, id, 'fabricante', `${propuesta}. ${texto}`)
    await anotar(tx, c, `Propuso «${propuesta}» en el caso ${caso.codigo}`, 'Reclamos y casos', ['Caso', id])
    return caso
  })
  await avisarModulo('casos', `${k.codigo}: el fabricante propone ${propuesta.toLowerCase()}`, `/casos/${id}`)
}
async function finalizar(tx: Base, c: Contexto, k: Fila, estado: string, resolucion: string, mas: { solucion?: string; cantidad_afectada?: number } = {}): Promise<void> {
  exigirEnCurso(k, 'estado')
  await actualizar(tx, 'casos', k.id, { ...mas, estado, resolucion, resuelto_por: c.usuario.id, resuelto_at: paraBase(), updated_by: c.usuario.id })
  await anotar(tx, c, `Caso ${k.codigo}: ${estado}${mas.solucion ? ` (${mas.solucion.toLowerCase()})` : ''}`, 'Reclamos y casos', ['Caso', k.id])
}
/**
 * D-58: «Descontar su valor» propone el ajuste al fabricante, que otra persona aprueba en Pagos al fabricante (P-47). El de la inspección no
 * se repite. Lo que se le compense al comprador se registra aparte.
 */
async function descontar(tx: Base, c: Contexto, o: Orden, k: Fila, unidades: number) {
  const previo = await tx.una("SELECT codigo FROM ajustes_fabricante WHERE caso_id = $1 AND estado IN ('Solicitado', 'Aprobado') AND deleted_at IS NULL LIMIT 1", [k.id])
  if (previo) return { codigo: previo.codigo as string, avisar: undefined }
  if (!unidades) throw errorValidacion({ cantidad_afectada: 'Indica cuántas unidades se descuentan.' })
  exigirVigente(o, 'solucion')
  if (o.hito_actual < 1) throw errorValidacion({ solucion: 'Se descuenta al fabricante desde «Anticipo confirmado».' })
  const monto = unidades * precioUnitario(o)
  if (totalFabricante(o) - monto < pagadoFabricante(o)) throw errorValidacion({ solucion: 'Al fabricante ya se le pagó esta orden: no queda de dónde descontar ese valor. Elige otra solución o acuérdalo con él.' })
  return insertarAjuste(tx, c, o, { monto: -monto, motivo: k.asunto === 'Cantidad incompleta' ? 'Diferencia de cantidad' : 'Calidad', detalle: `${k.codigo}: se descuenta el valor de ${unidades} u.`, origen: 'Reclamo', caso_id: k.id })
}
/** Cierra un reclamo o una devolución, o rechaza una cancelación (nivel «Aprobar», P-58), con la respuesta de JCB. */
export async function cerrarCaso(c: Contexto, id: number, estado: string, resolucion: string, cancelacion = false, solucion: string | null = null, afectadas: number | null = null): Promise<{ codigo: string; ajuste: string | null }> {
  const { k, ajuste } = await transaccion(async (tx) => {
    // La orden se bloquea antes que el caso, igual que al cancelar.
    const o = solucion === DESCONTAR ? await bloquearOrden(tx, (await tx.una('SELECT orden_id FROM casos WHERE id = $1', [id]))!.orden_id, ['pagos', 'ajustes']) : null
    const caso = await bloquearCaso(tx, id)
    if (cancelacion !== (caso.tipo === 'Cancelación')) throw errorValidacion(cancelacion ? { caso: 'Este caso no es una cancelación.' } : { estado: 'La cancelación se aprueba o se rechaza con el nivel «Aprobar».' })
    exigirEnCurso(caso, 'estado')
    if (solucion && (caso.tipo !== 'Reclamo' || !corresponde(caso.asunto, solucion))) throw errorValidacion({ solucion: 'Esa solución no corresponde a este caso.' })
    if (solucion && (solucion === NO_PROCEDE) !== (estado === 'Rechazado')) throw errorValidacion({ solucion: '«No procede» rechaza el reclamo; las demás soluciones lo resuelven.' })
    const unidades = afectadas ?? caso.cantidad_afectada ?? 0
    if (unidades > caso.orden_cantidad) throw errorValidacion({ cantidad_afectada: `La orden es de ${caso.orden_cantidad} unidades.` })
    const nuevo = o ? await descontar(tx, c, o, caso, unidades) : null
    await finalizar(tx, c, caso, estado, resolucion, { solucion: solucion ?? undefined, cantidad_afectada: afectadas ?? undefined })
    return { k: caso, ajuste: nuevo }
  })
  await ajuste?.avisar?.()
  await avisarPartes(c, k, `Caso ${k.codigo}: ${estado}${solucion && solucion !== NO_PROCEDE ? ` · ${solucion.toLowerCase()}` : ''}`)
  return { codigo: k.codigo, ajuste: ajuste?.codigo ?? null }
}

// --- Cancelación ------------------------------------------------------------------------------------------------

/** P-58: el fabricante acepta o no la cancelación cuando la producción ya se inició. */
export async function responderCancelacion(c: Contexto, id: number, acepta: boolean, comentario: string | null): Promise<void> {
  const k = await transaccion(async (tx) => {
    const caso = await bloquearCaso(tx, id)
    const error = parteDe(c.usuario) !== 'fabricante' || caso.tipo !== 'Cancelación' || !enCurso(caso) ? 'No se puede responder esta solicitud.'
      : !requiereFabricante(caso) ? 'La producción no se inició: la cancelación la decide JCB.' : caso.fabricante_acepta !== null ? 'Ya respondiste esta solicitud.' : null
    if (error) throw errorValidacion({ acepta: error })
    if (comentario) await exigirSinContacto({ comentario }, false, tx)
    await actualizar(tx, 'casos', id, { fabricante_acepta: acepta, fabricante_respuesta_at: paraBase(), updated_by: c.usuario.id })
    await mensaje(tx, null, c, id, 'fabricante', `El fabricante ${acepta ? '' : 'no '}acepta la cancelación.${comentario ? ` ${comentario}` : ''}`)
    await anotar(tx, c, `${acepta ? 'Aceptó' : 'No aceptó'} la cancelación ${caso.codigo}`, 'Reclamos y casos', ['Caso', id])
    return caso
  })
  await avisarModulo('casos', `${k.codigo}: el fabricante ${acepta ? 'acepta' : 'no acepta'} la cancelación`, `/casos/${id}`)
}
/** Lo que se reembolsaría al aprobar la cancelación hoy (P-58), en centavos. La orden necesita sus pagos. */
function reembolso(o: Orden) {
  const a = o.anticipo && anticipoRecibido(o.anticipo) && o.anticipo.estado !== 'Cerrado' ? o.anticipo : undefined
  const monto = a ? centavos(a.monto) : 0
  // E85: lo pagado al taller se muestra siempre. Solo se descuenta con la producción iniciada (P-58); antes, lo asume JCB.
  const pagado = pagadoFabricante(o)
  const descuenta = o.hito_actual >= 2
  return { anticipo: a, monto, pagado, descuenta, reembolso: Math.max(0, monto - (descuenta ? pagado : 0)) }
}
export async function reembolsoDe(ordenId: number, jcb: boolean) {
  const r = reembolso((await ordenes(base, 'o.id = $1', [ordenId], ['pagos']))[0]!)
  return { anticipo: r.anticipo?.codigo ?? null, monto_anticipo: aMonto(r.monto), pagado_taller: jcb || r.descuenta ? aMonto(r.pagado) : 0, asume_jcb: jcb && !r.descuenta ? aMonto(r.pagado) : 0, reembolso: aMonto(r.reembolso) }
}
/** Por qué no se puede aprobar hoy la cancelación (null si se puede). Nadie aprueba lo que solicitó (P-47). */
export const motivoNoAprobar = (k: Fila, u: Usuario): string | null => (k.tipo !== 'Cancelación' || !enCurso(k) ? 'Este caso no es una cancelación en curso.'
  : k.user_id === u.id ? 'No puedes aprobar una cancelación que solicitaste.'
    : k.cancelada_at ? 'La orden ya está cancelada.'
      : k.hito_actual >= 4 ? 'La orden ya se despachó: no se puede cancelar.'
        : requiereFabricante(k) && k.fabricante_acepta !== true ? 'La producción ya se inició: falta que el fabricante acepte la cancelación.' : null)

/** P-58: JCB aprueba la cancelación. E52: se bloquea la orden y luego el anticipo, igual que los pagos, y el reembolso sale de los datos bloqueados. */
export async function aprobarCancelacion(c: Contexto, k: Fila, resolucion: string): Promise<string> {
  const { o, r } = await transaccion(async (tx) => {
    await tx.una('SELECT id FROM ordenes WHERE id = $1 FOR UPDATE', [k.orden_id])
    await tx.filas('SELECT id FROM anticipos WHERE orden_id = $1 ORDER BY id FOR UPDATE', [k.orden_id])
    const caso = await bloquearCaso(tx, k.id)
    const error = motivoNoAprobar(caso, c.usuario)
    if (error) throw errorValidacion({ caso: error })
    const orden = (await ordenes(tx, 'o.id = $1', [k.orden_id], ['pagos']))[0]!
    const devuelto = reembolso(orden)
    const ahora = paraBase()
    const autor = c.usuario.id
    await actualizar(tx, 'ordenes', orden.id, { cancelada_at: ahora, updated_by: autor })
    // Lo que estaba pendiente de pagar al fabricante se rechaza solo.
    for (const [tabla, estados] of [['solicitudes_pago_fabricante', SOLICITUD_PENDIENTE], ['ajustes_fabricante', ['Solicitado']]] as const) {
      await tx.ejecutar(`UPDATE ${tabla} SET estado = 'Rechazado', decidido_por = $2, decidido_at = $3, motivo_rechazo = 'La orden se canceló.', updated_at = $3 WHERE orden_id = $1 AND estado = ANY($4) AND deleted_at IS NULL`, [orden.id, autor, ahora, estados])
    }
    if (devuelto.anticipo) await actualizar(tx, 'anticipos', devuelto.anticipo.id, { estado: 'Reembolsado', monto_reembolsado: aMonto(devuelto.reembolso), updated_by: autor })
    await actualizar(tx, 'casos', caso.id, { monto_reembolso: aMonto(devuelto.reembolso) })
    await finalizar(tx, c, caso, 'Resuelto', resolucion)
    await anotar(tx, c, `Canceló la orden ${orden.codigo} (${caso.codigo}). Reembolso: ${dolares(devuelto.reembolso)}`, 'Reclamos y casos', ['Orden', orden.id])
    return { o: orden, r: devuelto }
  })
  await avisarEmpresa({ tipo: 'comprador', id: o.comprador_id }, 'caso', `La orden ${o.codigo} quedó cancelada${r.anticipo ? `. Reembolso del anticipo: ${dolares(r.reembolso)}` : ''}.`, `/mis-casos/${k.id}`)
  await avisarEmpresa({ tipo: 'fabricante', id: o.fabricante_id }, 'caso', `La orden ${o.codigo} quedó cancelada.`, `/mis-casos/${k.id}`)
  if (r.anticipo) await avisarModulo('advance', `Devolver ${dolares(r.reembolso)} del anticipo ${r.anticipo.codigo} por la cancelación de ${o.codigo}`, '/advance-control')
  return o.codigo
}
