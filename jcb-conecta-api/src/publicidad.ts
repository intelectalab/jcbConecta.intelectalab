import { conArchivos } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { calcularCobro, crearCobro, presentarCobros, resolverCobro, type EmpresaPaga, type Pago } from './cobros.ts'
import { centavos } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto, hoy, paraBase, sumarDias } from './fechas.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'

/**
 * Publicidad y posicionamiento interno (F2-5, P-48, D-11 a D-13). El fabricante contrata un espacio por 7, 15 o 30 días y paga por
 * transferencia; JCB aprueba y el espacio vence solo. Lo que se muestra en el catálogo está en «catalogo.ts».
 */
export const DIAS = [7, 15, 30]
export const DIAS_ADELANTE = 60
const OCUPAN = ['Aprobado', 'Activo']
const MODULO = 'Publicidad'

/** Una aprobada pasa sola a Activo y luego a Vencido, según sus fechas (D-12). */
const estadoHoy = (k: Fila): string => (!OCUPAN.includes(k.estado) ? k.estado : k.hasta < hoy() ? 'Vencido' : k.desde <= hoy() ? 'Activo' : 'Aprobado')

const CONTRATACIONES = `SELECT k.*, e.nombre AS espacio, e.ubicacion, e.cupos, f.razon_social AS fabricante, c.nombre AS categoria FROM contrataciones_publicidad k JOIN espacios_publicidad e ON e.id = k.espacio_id
  JOIN fabricantes f ON f.id = k.fabricante_id LEFT JOIN categorias c ON c.id = k.categoria_id WHERE k.deleted_at IS NULL`
export async function contratacion(id: number, tx: Base = base): Promise<Fila> {
  const k = await tx.una(`${CONTRATACIONES} AND k.id = $1`, [id])
  if (!k) throw new ErrorApi(404, 'El registro no existe.')
  return k
}
/** Contrataciones para las pantallas: las de un fabricante o todas, con las solicitadas primero. */
export async function contrataciones(fabricanteId: number | null) {
  const filas = await base.filas(`${CONTRATACIONES} ${fabricanteId ? 'AND k.fabricante_id = $1 ORDER BY' : "ORDER BY $1::bigint, k.estado = 'Solicitado' DESC,"} k.id DESC LIMIT ${fabricanteId ? 100 : 300}`, [fabricanteId])
  const cobros = new Map((await presentarCobros('c.id = ANY($1)', [filas.map((k) => k.cobro_id).filter(Boolean)])).map((c) => [c.id, c]))
  return filas.map((k) => ({ id: k.id, codigo: k.codigo, espacio: k.espacio, ubicacion: k.ubicacion, fabricante: k.fabricante, fabricante_id: k.fabricante_id, categoria: k.categoria, desde: k.desde, hasta: k.hasta, dias: k.dias, precio_dia: Number(k.precio_dia),
    estado: estadoHoy(k), orden: k.orden, nota: k.nota, fecha: k.created_at, cobro: cobros.get(k.cobro_id) ?? null }))
}
/** Espacios con su ocupación de hoy; en el destacado por categoría, cuántas categorías tienen marca. */
export async function espacios(condicion: 'true' | 'activo' | 'id = $2' = 'true', id?: number) {
  const filas = await base.filas(`SELECT e.id, e.ubicacion, e.nombre, e.descripcion, e.cupos, e.activo, e.precio_dia::float8 AS precio_dia,
      (SELECT CASE WHEN e.ubicacion = 'categoria' THEN count(DISTINCT k.categoria_id) ELSE count(*) END FROM contrataciones_publicidad k WHERE k.espacio_id = e.id AND k.deleted_at IS NULL AND k.estado IN ('Aprobado', 'Activo') AND k.desde <= $1 AND k.hasta >= $1) AS ocupados_hoy
    FROM espacios_publicidad e WHERE ${condicion} ORDER BY e.id`, id ? [hoy(), id] : [hoy()])
  return filas
}
export async function espacio(id: unknown, tx: Base = base, bloquear = false): Promise<Fila> {
  const e = await tx.una(`SELECT * FROM espacios_publicidad WHERE id = $1${bloquear ? ' FOR UPDATE' : ''}`, [id])
  if (!e) throw new ErrorApi(404, 'El registro no existe.')
  return e
}
export async function cambiarEspacio(c: Contexto, e: Fila, d: Fila): Promise<void> {
  await transaccion(async (tx) => {
    await actualizar(tx, 'espacios_publicidad', e.id, { ...d, updated_by: c.usuario.id })
    await anotar(tx, c, `Actualizó el espacio de publicidad «${d.nombre}»`, MODULO, ['EspacioPublicidad', e.id])
  })
}
export const calcularPublicidad = (e: Fila, dias: number, moneda: string, tx: Base = base) => calcularCobro(centavos(e.precio_dia) * dias, null, moneda, tx)

/** Cupos ocupados en el espacio (y la categoría) entre dos fechas: contrataciones aprobadas que se cruzan. */
const ocupados = async (tx: Base, e: Fila, categoria: number | null, desde: string, hasta: string, menos = 0): Promise<number> => (await tx.una(`SELECT count(*) AS n FROM contrataciones_publicidad WHERE espacio_id = $1 AND deleted_at IS NULL AND estado IN ('Aprobado', 'Activo')
  AND ($2::bigint IS NULL OR categoria_id = $2) AND desde <= $4 AND hasta >= $3 AND id <> $5`, [e.id, e.ubicacion === 'categoria' ? categoria : null, desde, hasta, menos]))!.n

interface Solicitud extends Pago { espacio_id: number; categoria_id?: number | null; desde: string; dias: number; moneda: string }
async function exigirDisponible(tx: Base, f: Fila, e: Fila, categoria: number | null, dias: number, desde: string, hasta: string): Promise<void> {
  const fallar = (campo: string, texto: string) => { throw errorValidacion({ [campo]: texto }) }
  if (!e.activo) fallar('espacio_id', 'Ese espacio no está disponible por ahora.')
  if (f.estado !== 'Aprobado') fallar('espacio_id', 'Tu empresa debe estar aprobada por JCB para contratar publicidad.')
  if (!DIAS.includes(dias)) fallar('dias', 'Elige 7, 15 o 30 días.')
  if (desde < hoy() || desde > sumarDias(hoy(), DIAS_ADELANTE)) fallar('desde', `La fecha de inicio debe estar entre hoy y los próximos ${DIAS_ADELANTE} días.`)
  if (e.ubicacion === 'categoria' && !categoria) fallar('categoria_id', 'Elige la categoría.')
  if (!(await tx.una("SELECT 1 FROM productos WHERE fabricante_id = $1 AND estado = 'Publicado' AND deleted_at IS NULL AND ($2::bigint IS NULL OR categoria_id = $2) LIMIT 1", [f.id, categoria]))) {
    fallar(categoria ? 'categoria_id' : 'espacio_id', categoria ? 'No tienes productos publicados en esa categoría.' : 'Necesitas al menos un producto publicado.')
  }
  const suya = await tx.una(`SELECT codigo FROM contrataciones_publicidad WHERE espacio_id = $1 AND fabricante_id = $2 AND deleted_at IS NULL AND estado IN ('Solicitado', 'Aprobado', 'Activo') AND ($3::bigint IS NULL OR categoria_id = $3) AND desde <= $5 AND hasta >= $4 ORDER BY id LIMIT 1`, [e.id, f.id, categoria, desde, hasta])
  if (suya) fallar('desde', `Ya tienes ${suya.codigo} en ese espacio y esas fechas.`)
  if (await ocupados(tx, e, categoria, desde, hasta) >= e.cupos) fallar('desde', `«${e.nombre}» no tiene cupo en esas fechas. Prueba con otra fecha de inicio.`)
}
/** El fabricante pide el espacio y registra el pago (D-12). El espacio queda bloqueado mientras se revisan los cupos. */
export async function solicitarPublicidad(c: Contexto, f: EmpresaPaga, d: Solicitud): Promise<string> {
  const k = await conArchivos((guardar) => transaccion(async (tx) => {
    const e = await espacio(d.espacio_id, tx, true)
    const desde = d.desde.slice(0, 10)
    const hasta = sumarDias(desde, d.dias - 1)
    const categoria = e.ubicacion === 'categoria' ? Number(d.categoria_id ?? 0) || null : null
    await exigirDisponible(tx, f, e, categoria, d.dias, desde, hasta)
    const { cupon: _, ...montos } = await calcularPublicidad(e, d.dias, d.moneda, tx)
    const cobro = await crearCobro(tx, guardar, f, { concepto: 'publicidad', ...montos }, d, c.usuario.id)
    const cod = await codigo(tx, 'PB')
    const id = await insertar(tx, 'contrataciones_publicidad', { codigo: cod, espacio_id: e.id, fabricante_id: f.id, categoria_id: categoria, desde, hasta, dias: d.dias, precio_dia: e.precio_dia, cobro_id: cobro.id, estado: 'Solicitado', solicitado_por: c.usuario.id })
    await anotar(tx, c, `Solicitó «${e.nombre}» por ${d.dias} días desde el ${enTexto(desde)} (${cod})`, MODULO, ['ContratacionPublicidad', id])
    return { cod, espacio: e.nombre }
  }))
  await avisarModulo('publicidad', `«${f.razon_social}» solicitó «${k.espacio}»: ${k.cod} por aprobar`, '/publicidad')
  return k.cod
}

/** Resuelve una contratación solicitada y su cobro, juntos. */
async function resolver(c: Contexto, id: number, hacer: (tx: Base, k: Fila) => Promise<{ datos: Fila; cobro: [estado: string, nota: string | null, mas?: Fila]; texto: string }>): Promise<Fila> {
  return transaccion(async (tx) => {
    await tx.una('SELECT id FROM contrataciones_publicidad WHERE id = $1 FOR UPDATE', [id])
    const k = await contratacion(id, tx)
    if (k.estado !== 'Solicitado') throw errorValidacion({ contratacion: `La publicidad ${k.codigo} ya fue resuelta.` })
    const { datos, cobro, texto } = await hacer(tx, k)
    await actualizar(tx, 'contrataciones_publicidad', id, { ...datos, resuelto_por: c.usuario.id, resuelto_at: paraBase() })
    if (k.cobro_id && (await tx.una('SELECT estado FROM cobros WHERE id = $1 FOR UPDATE', [k.cobro_id]))?.estado === 'Pendiente') await resolverCobro(tx, k.cobro_id, cobro[0], cobro[1], c.usuario.id, cobro[2])
    await anotar(tx, c, texto, MODULO, ['ContratacionPublicidad', id])
    return { ...k, ...datos }
  })
}
/** JCB aprueba: verifica el pago y el cupo. Si la fecha de inicio ya pasó, empieza hoy con los mismos días. */
export async function aprobarPublicidad(c: Contexto, id: number): Promise<void> {
  const k = await resolver(c, id, async (tx, k) => {
    const desde = k.desde < hoy() ? hoy() : k.desde
    const hasta = k.desde < hoy() ? sumarDias(hoy(), k.dias - 1) : k.hasta
    const e = await espacio(k.espacio_id, tx, true)
    if (await ocupados(tx, e, k.categoria_id, desde, hasta, id) >= e.cupos) throw errorValidacion({ contratacion: `«${e.nombre}» no tiene cupo en esas fechas. Recházala o espera a que se libere.` })
    return { datos: { desde, hasta, estado: desde <= hoy() ? 'Activo' : 'Aprobado' }, cobro: ['Aprobado', null, { vigente_desde: desde, vigente_hasta: hasta }], texto: `Aprobó la publicidad ${k.codigo} de «${k.fabricante}»` }
  })
  await avisarEmpresa({ tipo: 'fabricante', id: k.fabricante_id }, 'membresia', `Tu publicidad ${k.codigo} («${k.espacio}») fue aprobada: del ${enTexto(k.desde)} al ${enTexto(k.hasta)}.`, '/mi-publicidad')
}
export async function rechazarPublicidad(c: Contexto, id: number, nota: string): Promise<void> {
  const k = await resolver(c, id, async (_, k) => ({ datos: { estado: 'Rechazado', nota }, cobro: ['Rechazado', nota], texto: `Rechazó la publicidad ${k.codigo} de «${k.fabricante}»` }))
  await avisarEmpresa({ tipo: 'fabricante', id: k.fabricante_id }, 'membresia', `Tu publicidad ${k.codigo} no fue aprobada. ${nota}`, '/mi-publicidad')
}
/** El fabricante la cancela mientras está Solicitada; el cobro queda anulado. */
export const cancelarPublicidad = (c: Contexto, id: number) => resolver(c, id, async (_, k) => ({ datos: { estado: 'Cancelado' }, cobro: ['Anulado', 'Anulado por la empresa'], texto: `Canceló la publicidad ${k.codigo}` }))
/** JCB fija el orden de exposición; sin número, rota (D-13). */
export async function ordenarPublicidad(c: Contexto, k: Fila, orden: number | null): Promise<void> {
  await transaccion(async (tx) => {
    await actualizar(tx, 'contrataciones_publicidad', k.id, { orden })
    await anotar(tx, c, `Orden de exposición de ${k.codigo}: ${orden ?? 'rotativo'}`, MODULO, ['ContratacionPublicidad', k.id])
  })
}
/** Tarea diaria: guarda el estado según las fechas y avisa al fabricante cuando empieza y cuando vence. */
export async function vencerPublicidad(): Promise<{ activadas: number; vencidas: number }> {
  const n = { activadas: 0, vencidas: 0 }
  for (const k of await base.filas(`${CONTRATACIONES} AND k.estado IN ('Aprobado', 'Activo') ORDER BY k.id`)) {
    const nuevo = estadoHoy(k)
    if (nuevo === k.estado || !(await base.ejecutar('UPDATE contrataciones_publicidad SET estado = $2, updated_at = $3 WHERE id = $1 AND estado = $4', [k.id, nuevo, paraBase(), k.estado]))) continue
    const vencida = nuevo === 'Vencido'
    await avisarEmpresa({ tipo: 'fabricante', id: k.fabricante_id }, 'membresia', `Tu publicidad ${k.codigo} («${k.espacio}») ${vencida ? 'terminó. Puedes contratarla otra vez en Mi publicidad.' : 'ya se muestra a los compradores.'}`, '/mi-publicidad')
    n[vencida ? 'vencidas' : 'activadas']++
  }
  return n
}
