import { ajustes } from './ajustes.ts'
import { conArchivos } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar, type Actor } from './bitacora.ts'
import { aleatorio, sha256 } from './cifrado.ts'
import { calcularCobro, cobroPendiente, crearCobro, cuponValido, empresaDe, resolverCobro, textoMonto, type EmpresaPaga, type Pago } from './cobros.ts'
import { config } from './config.ts'
import { centavos, sinImpuesto } from './dinero.ts'
import { ENTIDAD, planInicial, TABLA } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto, hoy, paraBase, sumarDias, sumarMeses } from './fechas.ts'
import type { Contexto } from './ruta.ts'
import { bloquear } from './secuencias.ts'
import type { Usuario } from './usuario.ts'

/**
 * Membresía pagada (F2-5, D-7): la empresa paga por transferencia con voucher y JCB aprueba el cobro. El plan pagado vence en
 * plan_hasta y la empresa vuelve al plan inicial sin perder datos.
 */
export const MESES = [1, 3, 6, 12]
const MODULO = 'Membresías'

export async function planPorId(id: unknown, tx: Base = base): Promise<Fila> {
  const p = await tx.una('SELECT * FROM planes WHERE id = $1', [id])
  if (!p) throw new ErrorApi(404, 'El registro no existe.')
  return p
}
/** Precio mensual sin impuesto (regla 7), en centavos. */
const precioPlan = async (p: Fila, tx: Base = base) => centavos(sinImpuesto(p.precio_mensual, p.precio_incluye_impuesto, (await ajustes(tx)).decimal('impuesto_tasa', '0')))
const premioVigente = (e: Fila) => e.premio_hasta !== null && e.premio_hasta >= hoy()
/** Plan que la empresa paga: el base si tiene un premio de referidos vigente; si no, el actual. */
export const planPagado = (e: Fila): number => (premioVigente(e) && e.plan_base_id ? e.plan_base_id : e.plan_id)
export const pagoPorVerificar = (e: EmpresaPaga, tx: Base = base) =>
  tx.una("SELECT c.codigo, c.created_at AS fecha, p.nombre AS plan FROM cobros c JOIN planes p ON p.id = c.plan_id WHERE c.empresa_type = $1 AND c.empresa_id = $2 AND c.concepto = 'membresia' AND c.estado = 'Pendiente' AND c.deleted_at IS NULL ORDER BY c.id LIMIT 1", [e.tipo, e.id])
async function exigirSinPago(e: EmpresaPaga, tx: Base): Promise<void> {
  if (await pagoPorVerificar(e, tx)) throw errorValidacion({ plan_id: 'Ya tienes un pago de membresía por verificar.' })
}
async function exigirPlan(e: EmpresaPaga, p: Fila, tx: Base = base): Promise<number> {
  if (p.tipo !== e.tipo) throw errorValidacion({ plan_id: 'El plan no corresponde a tu tipo de cuenta.' })
  const precio = await precioPlan(p, tx)
  if (precio <= 0) throw errorValidacion({ plan_id: `El plan ${p.nombre} es gratis: es al que vuelves cuando vence tu plan.` })
  return precio
}
/** Periodo que cubre el pago: renovación del plan pagado desde su vencimiento; otro plan, desde hoy. */
function periodo(e: Fila, planId: number, meses: number) {
  const desde = planId === planPagado(e) && e.plan_hasta && e.plan_hasta >= hoy() ? sumarDias(e.plan_hasta, 1) : hoy()
  return { desde, hasta: sumarDias(sumarMeses(desde, meses), -1) }
}

/** Montos del pago, para mostrarlos antes de pagar. */
export async function calcularMembresia(e: EmpresaPaga, p: Fila, meses: number, moneda: string, cupon: string | null) {
  const precio = await exigirPlan(e, p) * meses
  return { ...await calcularCobro(precio, cupon ? await cuponValido(e, cupon) : null, moneda), periodo: periodo(e, p.id, meses) }
}
interface PagoMembresia extends Pago { plan_id: number; meses: number; moneda: string; cupon?: string | null }
/** Registra el pago (cobro Pendiente). La empresa queda bloqueada: dos envíos a la vez no crean dos cobros. */
async function pagarEn(tx: Base, guardar: Parameters<typeof crearCobro>[1], c: Actor, empresa: EmpresaPaga, d: PagoMembresia, usuarioId: number) {
  // Antes que la empresa, para no cruzarse con un anticipo suyo que se registra a la vez.
  await bloquear(tx, 'AN')
  const e = await empresaDe({ empresa_type: empresa.tipo, empresa_id: empresa.id }, tx, true)
  const p = await planPorId(d.plan_id, tx)
  const precio = await exigirPlan(e, p, tx)
  await exigirSinPago(e, tx)
  const cupon = d.cupon ? await cuponValido(e, d.cupon, tx) : null
  const { cupon: _, ...montos } = await calcularCobro(precio * d.meses, cupon, d.moneda, tx)
  const cobro = await crearCobro(tx, guardar, e, { concepto: 'membresia', plan_id: p.id, plan_actual_id: e.plan_id, meses: d.meses, cupon_id: cupon?.id, ...montos }, d, usuarioId)
  await anotar(tx, c, `Pagó el plan ${p.nombre} por ${d.meses} ${d.meses === 1 ? 'mes' : 'meses'} (${textoMonto(montos)}, ${cobro.codigo})`, MODULO, [ENTIDAD[e.tipo], e.id])
  return { ...cobro, plan: p.nombre as string, aviso: () => avisarModulo('membresias', `«${e.razon_social}» pagó el plan ${p.nombre}: cobro ${cobro.codigo} por verificar`, '/membresias') }
}
export async function pagarMembresia(c: Contexto, e: EmpresaPaga, d: PagoMembresia): Promise<{ codigo: string; plan: string }> {
  const r = await conArchivos((guardar) => transaccion((tx) => pagarEn(tx, guardar, c, e, d, c.usuario.id)))
  await r.aviso()
  return r
}

const esMembresia = (c: Fila) => { if (c.concepto !== 'membresia') throw errorValidacion({ cobro: 'Ese cobro es de publicidad: se resuelve en Publicidad.' }) }
/** Aprueba el cobro y aplica el plan con su vigencia (D-7). */
export async function aprobarCobro(c: Contexto, cobro: Fila): Promise<void> {
  esMembresia(cobro)
  const { e, plan, hasta } = await transaccion(async (tx) => {
    const k = await cobroPendiente(tx, cobro.id)
    const e = await empresaDe(k, tx, true)
    const [plan, actual] = await Promise.all([planPorId(k.plan_id, tx), planPorId(e.plan_id, tx)])
    const p = periodo(e, plan.id, k.meses)
    // Con un premio de referidos vigente y un plan pagado igual o menor, el premio sigue y el pagado queda de base (D-7).
    await actualizar(tx, TABLA[e.tipo], e.id, { ...(premioVigente(e) && plan.orden <= actual.orden ? { plan_base_id: plan.id } : { plan_id: plan.id, plan_base_id: null, premio_hasta: null }), plan_hasta: p.hasta, updated_by: c.usuario.id })
    await resolverCobro(tx, k.id, 'Aprobado', null, c.usuario.id, { vigente_desde: p.desde, vigente_hasta: p.hasta })
    await anotar(tx, c, `Aprobó el cobro ${k.codigo} de «${e.razon_social}»: plan ${plan.nombre} hasta el ${enTexto(p.hasta)}`, MODULO, ['Cobro', k.id])
    return { e, plan: plan.nombre, hasta: enTexto(p.hasta) }
  })
  await avisarEmpresa(e, 'membresia', `Confirmamos tu pago ${cobro.codigo}. Tu plan ${plan} rige hasta el ${hasta}.`, '/mi-membresia')
}
export async function rechazarCobro(c: Contexto, cobro: Fila, nota: string): Promise<void> {
  esMembresia(cobro)
  const e = await empresaDe(cobro)
  const plan = await planPorId(cobro.plan_id)
  await transaccion(async (tx) => {
    await cobroPendiente(tx, cobro.id)
    await resolverCobro(tx, cobro.id, 'Rechazado', nota, c.usuario.id)
    await anotar(tx, c, `Rechazó el cobro ${cobro.codigo} de «${e.razon_social}»`, MODULO, ['Cobro', cobro.id])
  })
  await avisarEmpresa(e, 'membresia', `Tu pago ${cobro.codigo} del plan ${plan.nombre} no fue aprobado. ${nota}`, '/mi-membresia')
}

// --- Enlace para pagar sin entrar a la plataforma (D-37) --------------------------------------------------------

/** Crea el enlace y anula los anteriores de la empresa. En la base solo queda la huella del código. */
export async function crearEnlace(c: Actor, e: EmpresaPaga, p: Fila, meses: number): Promise<{ ruta: string; url: string; expira_at: string }> {
  const codigo = aleatorio(48)
  const dias = Math.trunc((await ajustes()).numero('enlace_pago_dias', 7))
  const expira = new Date(Math.floor(Date.now() / 1000) * 1000 + dias * 86_400_000)
  await transaccion(async (tx) => {
    await empresaDe({ empresa_type: e.tipo, empresa_id: e.id }, tx, true)
    await exigirSinPago(e, tx)
    await exigirPlan(e, p, tx)
    const ahora = paraBase()
    await tx.ejecutar('UPDATE enlaces_pago SET anulado_at = $3, updated_at = $3 WHERE empresa_type = $1 AND empresa_id = $2 AND usado_at IS NULL AND anulado_at IS NULL', [e.tipo, e.id, ahora])
    await insertar(tx, 'enlaces_pago', { token_hash: sha256(codigo), empresa_type: e.tipo, empresa_id: e.id, plan_id: p.id, meses, expira_at: paraBase(expira), creado_por: c.usuario?.id })
    await anotar(tx, c, `Generó un enlace de pago del plan ${p.nombre} para «${e.razon_social}» (vence el ${enTexto(expira.toISOString())})`, MODULO, [ENTIDAD[e.tipo], e.id])
  })
  return { ruta: `/pagar/${codigo}`, url: `${config.frontend[0]!.replace(/\/$/, '')}/pagar/${codigo}`, expira_at: expira.toISOString().replace('.000Z', '.000000Z') }
}
/** El enlace, si aún sirve, con su empresa. El mensaje no dice de quién era. */
export async function enlaceVigente(codigo: string, tx: Base = base, bloquear = false): Promise<{ enlace: Fila; e: EmpresaPaga; plan: Fila }> {
  const l = await tx.una(`SELECT * FROM enlaces_pago WHERE token_hash = $1${bloquear ? ' FOR UPDATE' : ''}`, [sha256(codigo)])
  const e = l && await empresaDe(l, tx).catch((x) => { if (x instanceof ErrorApi) return null; throw x })
  if (!l || !e || l.anulado_at || Date.parse(l.expira_at) < Date.now()) throw new ErrorApi(404, 'Este enlace de pago no existe o ya venció. Pide uno nuevo a JCB o genéralo en «Mi membresía».')
  if (l.usado_at) throw new ErrorApi(404, 'Con este enlace ya se registró un pago. JCB lo está verificando o ya lo resolvió.')
  return { enlace: l, e, plan: await planPorId(l.plan_id, tx) }
}
/** Quien paga con el enlace no tiene sesión: el cobro queda a nombre del primer usuario de la empresa. */
export async function pagarEnlace(r: Actor['r'], codigo: string, d: Pago & { moneda: string }): Promise<string> {
  const cobro = await conArchivos((guardar) => transaccion(async (tx) => {
    const { enlace, e } = await enlaceVigente(codigo, tx, true)
    const usuario = await tx.una(`SELECT id, name FROM users WHERE ${e.tipo}_id = $1 AND deleted_at IS NULL ORDER BY id LIMIT 1`, [e.id])
    if (!usuario) throw errorValidacion({ referencia: 'La empresa no tiene usuarios activos. Comunícate con JCB.' })
    const k = await pagarEn(tx, guardar, { r }, e, { ...d, plan_id: enlace.plan_id, meses: enlace.meses, cupon: null }, usuario.id)
    await actualizar(tx, 'enlaces_pago', enlace.id, { usado_at: paraBase(), cobro_id: k.id })
    await anotar(tx, { r, usuario: usuario as Usuario }, `El cobro ${k.codigo} se registró con un enlace de pago`, MODULO, ['Cobro', k.id])
    return k
  }))
  await cobro.aviso()
  return cobro.codigo
}

// --- Tarea diaria -----------------------------------------------------------------------------------------------

/**
 * D-7: avisa 7 días y 1 día antes del vencimiento y devuelve al plan inicial los planes vencidos. Con un premio vigente, el premio
 * sigue y al terminar vuelve al plan inicial. El correo lleva directo a pagar la renovación de un mes (D-37).
 */
export async function vencerPlanes(c: Actor): Promise<{ avisos: number; vencidos: number }> {
  const n = { avisos: 0, vencidos: 0 }
  for (const tipo of ['comprador', 'fabricante'] as const) {
    const con = (condicion: string, fecha: string) => base.filas<EmpresaPaga>(`SELECT e.*, '${tipo}' AS tipo, p.nombre AS plan FROM ${TABLA[tipo]} e JOIN planes p ON p.id = e.plan_id WHERE e.deleted_at IS NULL AND e.plan_hasta ${condicion} $1 ORDER BY e.id`, [fecha])
    for (const dias of [7, 1]) {
      for (const e of await con('=', sumarDias(hoy(), dias))) {
        const p = await planPorId(planPagado(e))
        const enlace = await precioPlan(p) > 0 && !(await pagoPorVerificar(e)) ? (await crearEnlace(c, e, p, 1)).ruta : '/mi-membresia'
        await avisarEmpresa(e, 'membresia', `Tu plan ${e.plan} vence ${dias === 1 ? 'mañana' : `en ${dias} días`} (${enTexto(e.plan_hasta)}). Renuévalo en Mi membresía para no perder sus beneficios.`, '/mi-membresia', 0, enlace)
        n.avisos++
      }
    }
    for (const { id } of await con('<', hoy())) {
      const aviso = await transaccion(async (tx) => {
        const e = await empresaDe({ empresa_type: tipo, empresa_id: id }, tx, true)
        if (!e.plan_hasta || e.plan_hasta >= hoy()) return null
        const inicial = await planPorId(await planInicial(tx, tipo), tx)
        if (premioVigente(e)) { await actualizar(tx, TABLA[tipo], id, { plan_base_id: inicial.id, plan_hasta: null }); return null }
        const anterior = (await planPorId(e.plan_id, tx)).nombre
        await actualizar(tx, TABLA[tipo], id, { plan_id: inicial.id, plan_hasta: null })
        await anotar(tx, c, `Venció el plan ${anterior} de «${e.razon_social}»: vuelve al plan ${inicial.nombre}`, MODULO, [ENTIDAD[tipo], id])
        return `Tu plan ${anterior} venció y volviste al plan ${inicial.nombre}. Tus datos se mantienen.`
      })
      if (aviso) await avisarEmpresa({ tipo, id }, 'membresia', aviso, '/mi-membresia')
      n.vencidos++
    }
  }
  return n
}
