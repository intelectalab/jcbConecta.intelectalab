import { ajustes, agrupados } from './ajustes.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar, type Actor } from './bitacora.ts'
import { config } from './config.ts'
import { ENTIDAD, TABLA, type Tipo } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { dia, enTexto, hoy, paraBase, sumarDias, sumarMeses } from './fechas.ts'
import type { Contexto } from './ruta.ts'

/**
 * Recomienda y gana (4.7): un referido Calificado da los puntos de su tipo; los puntos vencen a los N meses y se restan los canjeados en ese
 * plazo. El nivel depende de los calificados. Un premio «upgrade» sube al plan siguiente por unos meses y luego vuelve al plan base.
 */
type Empresa = Fila & { tipo: Tipo; id: number }
export const ESTADOS_REFERIDO = ['Invitado', 'Registrado', 'En evaluación', 'Calificado', 'Rechazado']
const TRANSICIONES: Record<string, string[]> = { Invitado: ['Registrado', 'Rechazado'], Registrado: ['En evaluación', 'Rechazado'], 'En evaluación': ['Calificado', 'Rechazado'] }
const NIVELES: [umbral: number, nombre: string][] = [[10, 'Embajador Oro'], [6, 'Embajador'], [3, 'Impulsor'], [1, 'Aliado'], [0, 'Nuevo']]
const MODULO = 'Referidos'

const mesesVencimiento = async (tx: Base = base) => Math.max(1, Math.trunc((await ajustes(tx)).numero('ref_vencimiento_meses', 12)))
const puntosPorTipo = async (tipo: string, tx: Base = base) => Math.trunc((await ajustes(tx)).numero(tipo === 'Comprador' ? 'ref_puntos_comprador' : 'ref_puntos_fabricante', tipo === 'Comprador' ? 100 : 150))
const nivel = (n: number) => {
  const i = NIVELES.findIndex(([u]) => n >= u)
  return { nivel: NIVELES[i]![1], calificados: n, siguiente: i > 0 ? NIVELES[i - 1]![0] : null }
}
/** Puntos disponibles y nivel de una empresa. */
export async function situacion(e: { tipo: Tipo; id: number }, tx: Base = base) {
  const desde = sumarMeses(hoy(), -(await mesesVencimiento(tx))) + paraBase().slice(10)
  const f = (await tx.una(`SELECT (SELECT COALESCE(sum(puntos), 0) FROM referidos WHERE referente_type = $1 AND referente_id = $2 AND estado = 'Calificado' AND calificado_at >= $3 AND deleted_at IS NULL)
      - (SELECT COALESCE(sum(puntos), 0) FROM canjes WHERE empresa_type = $1 AND empresa_id = $2 AND created_at >= $3) AS puntos,
      (SELECT count(*) FROM referidos WHERE referente_type = $1 AND referente_id = $2 AND estado = 'Calificado' AND deleted_at IS NULL) AS calificados`, [e.tipo, e.id, desde]))!
  return { puntos: Math.max(0, f.puntos), nivel: nivel(f.calificados) }
}
const paraTipo = (tipo: Tipo) => `para LIKE '%${tipo === 'comprador' ? 'C' : 'F'}%' COLLATE "default"`
const nombresPlan = async (e: Fila) => (await base.una('SELECT (SELECT nombre FROM planes WHERE id = $1) AS plan, (SELECT nombre FROM planes WHERE id = $2) AS plan_base', [e.plan_id, e.plan_base_id]))!

/** Resumen del Inicio, con las mismas reglas que la pantalla del programa. */
export async function resumenReferidos(e: Empresa) {
  const [s, planes] = await Promise.all([situacion(e), nombresPlan(e)])
  const p = await base.una(`SELECT nombre, puntos FROM premios WHERE activo AND deleted_at IS NULL AND puntos > $1 AND ${paraTipo(e.tipo)} ORDER BY puntos, id LIMIT 1`, [s.puntos])
  return { ...s, proximo: p ? { nombre: p.nombre, faltan: p.puntos - s.puntos } : null, premio_hasta: e.premio_hasta, ...planes }
}
const fila = (r: Fila) => ({ id: r.id, nombre: r.nombre, tipo: r.tipo, contacto: r.contacto, estado: r.estado, puntos: r.puntos, fecha: dia(r.created_at) })
const filaCanje = (c: Fila) => ({ id: c.id, premio: c.premio_nombre, puntos: c.puntos, fecha: dia(c.created_at), vigente_hasta: c.vigente_hasta, estado: c.estado })
const nombreEmpresa = (tipo: string, id: string) => `COALESCE((SELECT razon_social FROM compradores x WHERE ${tipo} = 'comprador' AND x.id = ${id}), (SELECT razon_social FROM fabricantes x WHERE ${tipo} = 'fabricante' AND x.id = ${id}))`

export async function pantallaReferidos() {
  const [lista, canjes, configuracion, premios] = await Promise.all([
    base.filas(`SELECT r.*, ${nombreEmpresa('r.referente_type', 'r.referente_id')} AS referente, ${nombreEmpresa('r.empresa_type', 'r.empresa_id')} AS empresa_registrada FROM referidos r WHERE r.deleted_at IS NULL ORDER BY r.id DESC`),
    base.filas(`SELECT c.*, ${nombreEmpresa('c.empresa_type', 'c.empresa_id')} AS empresa FROM canjes c ORDER BY c.id DESC`), agrupados('referidos'),
    base.filas('SELECT id, nombre, puntos, tipo, meses, dias, para FROM premios WHERE deleted_at IS NULL ORDER BY orden, id')])
  const referentes = [...new Map(lista.map((r) => [`${r.referente_type}:${r.referente_id}`, r])).values()]
  const ranking = await Promise.all(referentes.map(async (r) => ({ empresa: r.referente, tipo: ENTIDAD[r.referente_type as Tipo], ...await situacion({ tipo: r.referente_type, id: r.referente_id }) })))
  const calificadas = lista.filter((r) => r.estado === 'Calificado').length
  return {
    indicadores: { recomendadas: lista.length, calificadas, conversion: lista.length ? Math.round((calificadas / lista.length) * 100) : 0, por_evaluar: lista.filter((r) => ['Registrado', 'En evaluación'].includes(r.estado)).length,
      puntos_entregados: lista.reduce((t, r) => t + r.puntos, 0), canjes: canjes.length },
    referidos: lista.map((r) => ({ ...fila(r), referente: r.referente, referente_tipo: ENTIDAD[r.referente_type as Tipo], empresa_registrada: r.empresa_registrada, siguientes: TRANSICIONES[r.estado] ?? [] })),
    canjes: canjes.map((c) => ({ ...filaCanje(c), empresa: c.empresa })), ranking: ranking.sort((a, b) => b.nivel.calificados - a.nivel.calificados || b.puntos - a.puntos), configuracion, premios,
  }
}
export async function miPrograma(e: Empresa) {
  const [s, comprador, fabricante, meses, planes, referidos, premios, canjes] = await Promise.all([situacion(e), puntosPorTipo('Comprador'), puntosPorTipo('Fabricante'), mesesVencimiento(), nombresPlan(e),
    base.filas('SELECT * FROM referidos WHERE referente_type = $1 AND referente_id = $2 AND deleted_at IS NULL ORDER BY id DESC', [e.tipo, e.id]),
    base.filas(`SELECT id, nombre, puntos, tipo, meses, dias FROM premios WHERE activo AND deleted_at IS NULL AND ${paraTipo(e.tipo)} ORDER BY orden, id`),
    base.filas('SELECT * FROM canjes WHERE empresa_type = $1 AND empresa_id = $2 ORDER BY id DESC', [e.tipo, e.id])])
  return { codigo: e.codigo_referido, enlace: `${config.frontend[0]}/registro?ref=${e.codigo_referido}`, ...s, puntos_comprador: comprador, puntos_fabricante: fabricante, vencimiento_meses: meses, ...planes, premio_hasta: e.premio_hasta,
    referidos: referidos.map(fila), premios, canjes: canjes.map(filaCanje) }
}
/**
 * E92: a quien recomienda siempre se le responde lo mismo, para no revelar qué empresas usan la plataforma. Si la empresa ya estaba o
 * alguien la recomendó antes, solo lo sabe JCB, y la recomendación no avanza ni da puntos.
 */
async function motivoNoCalifica(tx: Base, r: Fila): Promise<string | null> {
  if (await tx.una(`SELECT 1 FROM (SELECT razon_social, created_at, fecha_alta, deleted_at FROM compradores UNION ALL SELECT razon_social, created_at, fecha_alta, deleted_at FROM fabricantes) x
    WHERE lower(razon_social) = lower($1) AND deleted_at IS NULL AND COALESCE(created_at, fecha_alta::timestamp) <= $2 LIMIT 1`, [r.nombre, r.created_at])) return 'La empresa ya estaba en la plataforma.'
  return await tx.una("SELECT 1 FROM referidos WHERE lower(nombre) = lower($1) AND id < $2 AND estado <> 'Rechazado' AND deleted_at IS NULL LIMIT 1", [r.nombre, r.id]) ? 'Otra empresa la recomendó antes.' : null
}
export async function invitar(c: Contexto, e: Empresa, d: { nombre: string; tipo: string; contacto: string | null }): Promise<void> {
  const nombre = d.nombre.trim()
  const previo = await transaccion(async (tx) => {
    await tx.una(`SELECT id FROM ${TABLA[e.tipo]} WHERE id = $1 FOR UPDATE`, [e.id])
    if (await tx.una('SELECT 1 FROM referidos WHERE lower(nombre) = lower($1) AND referente_type = $2 AND referente_id = $3 AND deleted_at IS NULL LIMIT 1', [nombre, e.tipo, e.id])) throw errorValidacion({ nombre: 'Ya recomendaste a esta empresa.' })
    if (nombre.toLowerCase() === String(e.razon_social).toLowerCase()) throw errorValidacion({ nombre: 'No puedes recomendar a tu propia empresa.' })
    const id = await insertar(tx, 'referidos', { referente_type: e.tipo, referente_id: e.id, nombre, tipo: d.tipo, contacto: d.contacto, estado: 'Invitado' })
    await anotar(tx, c, `Recomendó a «${nombre}» (${d.tipo})`, MODULO, ['Referido', id])
    return motivoNoCalifica(tx, (await tx.una('SELECT * FROM referidos WHERE id = $1', [id]))!)
  })
  await avisarModulo('referidos', `Nuevo referido «${nombre}» recomendado por ${e.razon_social}${previo ? `. ${previo}` : ''}`, '/referidos')
}
export async function referido(id: number, tx: Base = base): Promise<Fila> {
  const r = await tx.una(`SELECT r.*, ${nombreEmpresa('r.referente_type', 'r.referente_id')} AS referente FROM referidos r WHERE r.id = $1 AND r.deleted_at IS NULL${tx === base ? '' : ' FOR UPDATE OF r'}`, [id])
  if (!r) throw new ErrorApi(404, 'El referido no existe.')
  return r
}
export async function avanzarReferido(c: Contexto, id: number, estado: string): Promise<string> {
  const { r, puntos } = await transaccion(async (tx) => {
    const r = await referido(id, tx)
    if (!TRANSICIONES[r.estado]?.includes(estado)) throw errorValidacion({ estado: `El referido está «${r.estado}».` })
    const motivo = estado === 'Rechazado' || r.empresa_id ? null : await motivoNoCalifica(tx, r)
    if (motivo) throw errorValidacion({ estado: `${motivo} Rechaza esta recomendación.` })
    const puntos = estado === 'Calificado' ? await puntosPorTipo(r.tipo, tx) : undefined
    await actualizar(tx, 'referidos', id, { estado, puntos, calificado_at: puntos === undefined ? undefined : paraBase() })
    await anotar(tx, c, `Referido «${r.nombre}» → ${estado}${puntos === undefined ? '' : ` (+${puntos} pts a ${r.referente})`}`, MODULO, ['Referido', id])
    return { r, puntos }
  })
  if (['Calificado', 'Rechazado'].includes(estado)) {
    await avisarEmpresa({ tipo: r.referente_type, id: r.referente_id }, 'novedades', puntos === undefined ? `La recomendación de «${r.nombre}» no fue aprobada.` : `Ganaste ${puntos} puntos: «${r.nombre}» quedó calificado.`, '/recomienda-y-gana')
  }
  return r.nombre
}
/** Devuelve el mensaje para la pantalla. */
export async function canjear(c: Contexto, e: Empresa, premioId: number): Promise<string> {
  const p = await base.una(`SELECT *, ${paraTipo(e.tipo)} AS le_toca FROM premios WHERE id = $1 AND deleted_at IS NULL`, [premioId])
  if (!p) throw new ErrorApi(404, 'El premio no existe.')
  if (!p.activo || !p.le_toca) throw errorValidacion({ premio_id: 'Este premio no está disponible para tu cuenta.' })
  return transaccion(async (tx) => {
    const actual = (await tx.una(`SELECT e.*, p.orden AS plan_orden, p.nombre AS plan FROM ${TABLA[e.tipo]} e JOIN planes p ON p.id = e.plan_id WHERE e.id = $1 FOR UPDATE OF e`, [e.id]))!
    const { puntos } = await situacion(e, tx)
    if (puntos < p.puntos) throw errorValidacion({ premio_id: `Te faltan ${p.puntos - puntos} puntos para este premio.` })
    let hasta = sumarDias(hoy(), p.dias ?? 30)
    let plan: string = actual.plan
    if (p.tipo === 'upgrade') {
      // Con un premio activo se extiende la fecha: no sube dos niveles.
      const extiende = actual.premio_hasta !== null && actual.premio_hasta >= hoy()
      hasta = sumarMeses(extiende ? actual.premio_hasta : hoy(), p.meses)
      const datos: Fila = { premio_hasta: hasta, updated_by: c.usuario.id }
      if (!extiende) {
        const siguiente = await tx.una('SELECT id, nombre FROM planes WHERE tipo = $1 AND orden > $2 ORDER BY orden, id LIMIT 1', [e.tipo, actual.plan_orden])
        if (!siguiente) throw errorValidacion({ premio_id: 'Ya tienes el plan más alto. Elige otro premio.' })
        Object.assign(datos, { plan_base_id: actual.plan_id, plan_id: siguiente.id })
        plan = siguiente.nombre
      }
      await actualizar(tx, TABLA[e.tipo], e.id, datos)
    }
    const id = await insertar(tx, 'canjes', { empresa_type: e.tipo, empresa_id: e.id, premio_id: p.id, premio_nombre: p.nombre, puntos: p.puntos, estado: 'Aplicado', vigente_hasta: hasta, user_id: c.usuario.id })
    await anotar(tx, c, `Premio por referidos aplicado a ${e.razon_social}: ${p.nombre}`, MODULO, ['Canje', id])
    return p.tipo === 'upgrade' ? `Listo: ahora tienes el plan ${plan} hasta el ${enTexto(hasta)}.` : `Premio aplicado hasta el ${enTexto(hasta)}.`
  })
}
/** Tarea diaria: devuelve el plan base al vencer el premio y marca los canjes vencidos. */
export async function vencerPremios(c: Actor): Promise<number> {
  let n = 0
  for (const tipo of ['comprador', 'fabricante'] as const) {
    for (const { id } of await base.filas(`SELECT id FROM ${TABLA[tipo]} WHERE premio_hasta < $1 AND deleted_at IS NULL ORDER BY id`, [hoy()])) {
      const vencido = await transaccion(async (tx) => {
        const e = (await tx.una(`SELECT e.*, b.nombre AS base FROM ${TABLA[tipo]} e LEFT JOIN planes b ON b.id = e.plan_base_id WHERE e.id = $1 FOR UPDATE OF e`, [id]))!
        if (!e.premio_hasta || e.premio_hasta >= hoy()) return null
        await actualizar(tx, TABLA[tipo], id, { plan_id: e.plan_base_id ?? e.plan_id, plan_base_id: null, premio_hasta: null })
        await anotar(tx, c, `Venció el premio de ${e.razon_social}: vuelve al plan ${e.base ?? 'base'}`, MODULO, [ENTIDAD[tipo], id])
        return e
      })
      if (!vencido) continue
      await avisarEmpresa({ tipo, id }, 'novedades', `Tu premio de plan superior venció. Volviste a tu plan ${vencido.base ?? 'anterior'}.`, '/mi-membresia')
      n++
    }
  }
  await base.ejecutar("UPDATE canjes SET estado = 'Vencido', updated_at = $2 WHERE estado = 'Aplicado' AND vigente_hasta < $1", [hoy(), paraBase()])
  return n
}
