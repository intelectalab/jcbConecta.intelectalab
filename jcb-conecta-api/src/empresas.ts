import contrato from './contrato.json' with { type: 'json' }
import { ajustes } from './ajustes.ts'
import { conArchivos, type Guardar } from './archivos.ts'
import { avisarEmpresa } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar, type Actor } from './bitacora.ts'
import { aleatorio, codigoEnlace, crearHuella } from './cifrado.ts'
import { config } from './config.ts'
import { enviarCorreo } from './correo.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { enTexto, paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import type { Contexto } from './ruta.ts'
import { cerrarTodas } from './sesion.ts'

/** Reglas de compradores y fabricantes: estados, acceso de sus usuarios, documentos, plan y evaluación. */
export type Tipo = 'comprador' | 'fabricante'
export const TABLA = { comprador: 'compradores', fabricante: 'fabricantes' } as const
export const ENTIDAD = { comprador: 'Comprador', fabricante: 'Fabricante' } as const
/** D-26 y D-32: solo los ven la propia empresa y JCB. */
export const PERSONA = ['contacto_nombres', 'contacto_apellidos', 'contacto_pais', 'contacto_tipo_documento', 'contacto_documento']
export const CUENTA = ['banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci', 'cuenta_moneda', 'cuenta_detracciones']

const CON_ACCESO: Record<Tipo, string[]> = { comprador: ['Activo'], fabricante: ['Aprobado', 'En revisión'] }
const PASOS: Record<Tipo, Record<string, string[]>> = {
  comprador: { Pendiente: ['Activo'], Activo: ['Suspendido'], Suspendido: ['Activo'] },
  fabricante: { Invitado: ['En revisión'], 'En revisión': ['Aprobado', 'En revisión', 'Rechazado'], Aprobado: ['Suspendido'], Suspendido: ['Aprobado'], Rechazado: ['En revisión'] },
}
export const puedePasar = (tipo: Tipo, de: string, a: string) => PASOS[tipo][de]?.includes(a) ?? false

export const solo = (f: Fila, campos: string[]): Fila => Object.fromEntries(campos.map((c) => [c, f[c]]))

/** Empresa completa por su id; 404 si no existe. Con `bloquear`, nadie más la cambia hasta terminar la transacción. */
export async function empresa(tipo: Tipo, id: number, tx: Base = base, bloquear = false): Promise<Fila> {
  const e = await tx.una(`SELECT * FROM ${TABLA[tipo]} WHERE id = $1 AND deleted_at IS NULL${bloquear ? ' FOR UPDATE' : ''}`, [id])
  if (!e) throw new ErrorApi(404, 'El registro no existe.')
  return e
}
/** Empresa de quien ingresó. Nunca se acepta un id de empresa que venga de la pantalla. */
export async function miEmpresa({ usuario }: Contexto, tipo?: Tipo): Promise<Fila & { tipo: Tipo }> {
  if (!usuario.empresa) throw new ErrorApi(403, tipo ? `Esta opción es solo para ${TABLA[tipo]}.` : 'Esta opción es solo para cuentas de empresa.')
  if (tipo && usuario.empresa.tipo !== tipo) throw new ErrorApi(403, `Esta opción es solo para ${TABLA[tipo]}.`)
  return { ...await empresa(usuario.empresa.tipo, usuario.empresa.id), tipo: usuario.empresa.tipo }
}

/** Código para «Recomienda y gana». */
export async function codigoReferido(tx: Base, tipo: Tipo): Promise<string> {
  for (;;) {
    const codigo = (tipo === 'comprador' ? 'C' : 'F') + aleatorio(7).toUpperCase()
    if (!(await tx.una(`SELECT 1 FROM ${TABLA[tipo]} WHERE codigo_referido = $1`, [codigo]))) return codigo
  }
}
export const planInicial = async (tx: Base, tipo: Tipo): Promise<number> => (await tx.una('SELECT id FROM planes WHERE tipo = $1 ORDER BY orden, id LIMIT 1', [tipo]))!.id
export const planesDe = (tipo: Tipo) => base.filas('SELECT id, nombre FROM planes WHERE tipo = $1 ORDER BY orden, id', [tipo])

// --- Documentos -------------------------------------------------------------------------------------------------

const GUIAS = contrato.documentos_empresa as Record<string, { indicaciones: string[]; formato: string | null }>
/** D-30: qué debe tener el documento y el formato para llenarlo, si lo redacta la empresa. */
export function guia(clave: string) {
  const g = GUIAS[clave]
  return { indicaciones: g?.indicaciones ?? [], modelo: g?.formato ? `/registro/plantillas/${clave}` : null, modelo_nombre: g?.formato ?? null }
}
/** Todos los tipos de documento de la empresa, con el vigente o null. */
export async function expediente(tipo: Tipo, id: number) {
  const filas = await base.filas(`SELECT t.id AS tipo_id, t.nombre, t.clave, d.id, d.nombre_original, d.estado, d.created_at FROM tipos_documento t
    LEFT JOIN LATERAL (SELECT * FROM empresa_documentos d WHERE d.tipo_documento_id = t.id AND d.documentable_type = $1 AND d.documentable_id = $2 AND d.deleted_at IS NULL ORDER BY d.id DESC LIMIT 1) d ON true
    WHERE t.aplica_a = $1 ORDER BY t.orden, t.id`, [tipo, id])
  return filas.map((f) => ({ tipo_id: f.tipo_id, tipo: f.nombre, clave: f.clave,
    documento: f.id ? { id: f.id, nombre: f.nombre_original, estado: f.estado, subido_at: f.created_at } : null, ...guia(f.clave) }))
}
/** E58: obligatorios sin verificar. No cuentan los que JCB empezó a pedir después de que la empresa se registró. */
export async function sinVerificar(tipo: Tipo, id: number, tx: Base = base): Promise<string[]> {
  return (await tx.filas(`SELECT t.nombre FROM tipos_documento t JOIN ${TABLA[tipo]} e ON e.id = $2
    WHERE t.aplica_a = $1 AND t.obligatorio_registro AND (t.created_at IS NULL OR t.created_at <= e.created_at)
      AND NOT EXISTS (SELECT 1 FROM empresa_documentos d WHERE d.documentable_type = $1 AND d.documentable_id = $2 AND d.tipo_documento_id = t.id AND d.estado = 'Verificado' AND d.deleted_at IS NULL)
    ORDER BY t.orden, t.id`, [tipo, id])).map((f) => f.nombre)
}
export const existeTipoDocumento = (tipo: Tipo) => (clave: string) => base.una('SELECT 1 FROM tipos_documento WHERE clave = $1 AND aplica_a = $2', [clave, tipo])

/** Guarda un documento. El anterior de ese tipo va a la papelera. */
export async function guardarDocumento(tx: Base, guardar: Guardar, c: Actor, tipo: Tipo, e: Fila, doc: { id: number; nombre: string }, a: Archivo): Promise<void> {
  const ruta = await guardar(a, `documentos/${tipo}/${e.id}`)
  const ahora = paraBase()
  const autor = c.usuario?.id
  await tx.ejecutar('UPDATE empresa_documentos SET deleted_at = $4, updated_at = $4 WHERE documentable_type = $1 AND documentable_id = $2 AND tipo_documento_id = $3 AND deleted_at IS NULL', [tipo, e.id, doc.id, ahora])
  const id = await insertar(tx, 'empresa_documentos', { documentable_type: tipo, documentable_id: e.id, tipo_documento_id: doc.id, ruta, nombre_original: [...a.nombre].slice(0, 200).join(''),
    mime: a.mime, tamano: a.tamano, estado: 'Pendiente', created_by: autor, updated_by: autor })
  await anotar(tx, c, `Adjuntó «${doc.nombre}» de «${e.razon_social}»`, 'Documentos', ['EmpresaDocumento', id])
}
export async function subirDocumento(c: Contexto, tipo: Tipo, id: number, clave: string, a: Archivo): Promise<void> {
  await conArchivos((guardar) => transaccion(async (tx) => {
    const e = await empresa(tipo, id, tx, true)
    const doc = await tx.una<{ id: number; nombre: string }>('SELECT id, nombre FROM tipos_documento WHERE clave = $1 AND aplica_a = $2', [clave, tipo])
    await guardarDocumento(tx, guardar, c, tipo, e, doc!, a)
  }))
}
export async function marcarDocumento(c: Contexto, tipo: Tipo, e: Fila, documentoId: number, verificado: boolean): Promise<void> {
  await transaccion(async (tx) => {
    const d = await documentoDe(tipo, e.id, documentoId, tx)
    await actualizar(tx, 'empresa_documentos', d.id, { estado: verificado ? 'Verificado' : 'Pendiente', verificado_por: verificado ? c.usuario.id : null,
      verificado_at: verificado ? paraBase() : null, updated_by: c.usuario.id })
    await anotar(tx, c, `${verificado ? 'Verificó' : 'Marcó como pendiente'} «${d.tipo}» de «${e.razon_social}»`, 'Documentos', ['EmpresaDocumento', d.id])
  })
}
/** Documento de esa empresa; 404 si no existe o es de otra. */
export async function documentoDe(tipo: Tipo, empresaId: number, id: number, tx: Base = base): Promise<Fila> {
  const d = await tx.una('SELECT d.*, t.nombre AS tipo FROM empresa_documentos d JOIN tipos_documento t ON t.id = d.tipo_documento_id WHERE d.id = $1 AND d.deleted_at IS NULL', [id])
  if (!d) throw new ErrorApi(404, 'El registro no existe.')
  if (d.documentable_type !== tipo || d.documentable_id !== empresaId) throw new ErrorApi(404, `El documento no pertenece a este ${tipo}.`)
  return d
}

// --- Estados y acceso -------------------------------------------------------------------------------------------

/**
 * Regla 6 (E23): el acceso de los usuarios depende del estado de su empresa. Devuelve los correos por enviar a quienes
 * nunca ingresaron; se envían al terminar la transacción.
 */
async function sincronizarAcceso(tx: Base, tipo: Tipo, e: Fila, estado: string, autor: number): Promise<(() => void)[]> {
  const usuarios = await tx.filas(`SELECT id, name, email, activo, ultimo_acceso_at FROM users WHERE ${tipo}_id = $1 AND deleted_at IS NULL ORDER BY id`, [e.id])
  const correos: (() => void)[] = []
  const conAcceso = CON_ACCESO[tipo].includes(estado)
  for (const u of usuarios) {
    if (u.activo !== conAcceso) await actualizar(tx, 'users', u.id, { activo: conAcceso, updated_by: autor })
    if (!conAcceso) await cerrarTodas(u.id, 0, tx)
    else if (u.ultimo_acceso_at === null) correos.push(await enlaceCreacion(tx, u as { name: string; email: string }))
  }
  return correos
}
/** D-33: enlace para crear la contraseña por primera vez. Vence en 72 horas. */
export async function enlaceCreacion(tx: Base, u: { name: string; email: string }): Promise<() => void> {
  const codigo = codigoEnlace()
  await tx.ejecutar(`INSERT INTO password_creation_tokens (email, token, created_at) VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE SET token = excluded.token, created_at = excluded.created_at`, [u.email, await crearHuella(codigo), paraBase()])
  return () => void enviarCorreo({ para: u.email, asunto: `Tu acceso a ${config.nombre}`, nombre: u.name, lineas: [`Se creó tu usuario en ${config.nombre}. Crea tu contraseña para ingresar.`],
    boton: { texto: 'Crear contraseña', url: `${config.frontend[0]}/restablecer?${new URLSearchParams({ token: codigo, correo: u.email })}` },
    final: `El enlace es personal y vence en ${config.crearClaveMinutos / 60} horas. Si vence, usa «¿Olvidaste tu contraseña?» en la pantalla de ingreso.` })
}

const DESTINOS: Record<Tipo, Record<string, string>> = {
  comprador: { aprobar: 'Activo', reactivar: 'Activo', suspender: 'Suspendido' },
  fabricante: { aprobar: 'Aprobado', reactivar: 'Aprobado', pedir_informacion: 'En revisión', rechazar: 'Rechazado', suspender: 'Suspendido' },
}
export const ACCIONES = { comprador: ['aprobar', 'suspender', 'reactivar'], fabricante: ['aprobar', 'pedir_informacion', 'rechazar', 'suspender', 'reactivar'] }

/** Cambia el estado de una empresa, habilita o bloquea a sus usuarios y les avisa. Devuelve el estado nuevo. */
export async function cambiarEstado(c: Contexto, tipo: Tipo, id: number, accion: string): Promise<string> {
  const destino = DESTINOS[tipo][accion]!
  const correos = await transaccion(async (tx) => {
    const e = await empresa(tipo, id, tx, true)
    if (!puedePasar(tipo, e.estado, destino)) throw errorValidacion({ accion: `Un ${tipo} en estado «${e.estado}» no puede pasar a «${destino}».` })
    // E58: solo se reactiva sin revisar a quien ya estuvo aprobado (Suspendido).
    if (['Aprobado', 'Activo'].includes(destino) && e.estado !== 'Suspendido') {
      const faltan = await sinVerificar(tipo, id, tx)
      const motivo = faltan.length ? `Falta verificar: ${faltan.join(', ')}.` : tipo === 'fabricante' ? await motivoNoAprobable(id, tx) : null
      if (motivo) throw errorValidacion({ accion: motivo })
    }
    if (e.estado !== destino) await actualizar(tx, TABLA[tipo], id, { estado: destino, updated_by: c.usuario.id })
    // «Pedir información» puede mantener el estado: igual se habilita a quien aún no tenía acceso.
    const pendientes = await sincronizarAcceso(tx, tipo, e, destino, c.usuario.id)
    await anotar(tx, c, `${ENTIDAD[tipo]} «${e.razon_social}»: ${e.estado} → ${destino}`, tipo === 'comprador' ? 'Compradores' : 'Fabricantes', [ENTIDAD[tipo], id])
    return pendientes
  })
  for (const enviar of correos) enviar()
  const [texto, enlace]: [string, string | null] = destino === 'Activo' ? ['¡Tu cuenta fue aprobada! Ya puedes cotizar en el catálogo.', null]
    : destino === 'Aprobado' ? ['¡Tu cuenta fue aprobada! Ya puedes publicar productos.', null]
      : destino === 'En revisión' ? ['JCB necesita más información para evaluar tu cuenta. Ingresa a «Mi verificación» y completa tus documentos.', '/mi-verificacion']
        : tipo === 'comprador' ? ['Tu cuenta fue suspendida. Comunícate con JCB.', null] : [`Tu cuenta quedó en estado «${destino.toLowerCase()}». JCB te contactará.`, null]
  await avisarEmpresa({ tipo, id }, 'novedades', texto, enlace)
  return destino
}

/** Cambio de plan por JCB. Anula un plan de premio vigente (vuelve a ser el plan normal). */
export async function cambiarPlan(c: Contexto, tipo: Tipo, id: number, planId: number, motivo: string, hasta: string | null): Promise<void> {
  const nuevo = await transaccion(async (tx) => {
    const e = await empresa(tipo, id, tx, true)
    const plan = (await tx.una('SELECT id, tipo, nombre FROM planes WHERE id = $1', [planId]))!
    if (plan.tipo !== tipo) throw errorValidacion({ plan_id: 'El plan no corresponde al tipo de empresa.' })
    // E86: un plan dado sin cobro siempre vence, salvo el inicial.
    const inicial = plan.id === await planInicial(tx, tipo)
    const vence = inicial ? null : hasta
    if (!inicial && !vence) throw errorValidacion({ plan_hasta: 'Indica hasta cuándo tendrá este plan.' })
    if (plan.id === e.plan_id && vence === (e.plan_hasta ?? null)) return null
    const anterior = (await tx.una('SELECT nombre FROM planes WHERE id = $1', [e.plan_id]))!.nombre
    await actualizar(tx, TABLA[tipo], id, { plan_id: plan.id, plan_base_id: null, premio_hasta: null, plan_hasta: vence, updated_by: c.usuario.id })
    await anotar(tx, c, `Plan de «${e.razon_social}»: ${anterior} → ${plan.nombre}${vence ? ` hasta el ${enTexto(vence)}` : ''}, sin cobro. Motivo: ${motivo}`, 'Membresías', [ENTIDAD[tipo], id])
    return plan.nombre as string
  })
  if (nuevo) await avisarEmpresa({ tipo, id }, 'novedades', `Tu plan cambió a ${nuevo}.`, '/mi-membresia')
}
export const existePlan = (id: unknown) => (/^\d{1,15}$/.test(String(id)) ? base.una('SELECT 1 FROM planes WHERE id = $1', [id]) : Promise.resolve(null))

// --- Evaluación -------------------------------------------------------------------------------------------------

/** Documentos verificados y puntaje promedio de cada fabricante (null si aún no se evalúa). */
export const EVALUACION = `(SELECT count(DISTINCT d.tipo_documento_id) FROM empresa_documentos d WHERE d.documentable_type = 'fabricante' AND d.documentable_id = f.id AND d.estado = 'Verificado' AND d.deleted_at IS NULL) AS documentos_verificados,
  (SELECT round(avg(v.puntaje), 1)::float8 FROM fabricante_evaluaciones v WHERE v.fabricante_id = f.id AND v.deleted_at IS NULL) AS puntaje`
export const evaluacionDe = async (id: number, tx: Base = base) => (await tx.una<{ documentos_verificados: number; puntaje: number | null }>(`SELECT ${EVALUACION} FROM fabricantes f WHERE f.id = $1`, [id]))!
export const criteriosDe = (id: number) => base.filas(`SELECT c.id, c.nombre, v.puntaje FROM evaluacion_criterios c
  LEFT JOIN fabricante_evaluaciones v ON v.criterio_id = c.id AND v.fabricante_id = $1 AND v.deleted_at IS NULL ORDER BY c.orden, c.id`, [id])
export async function reglasAprobacion(tx: Base = base) {
  const a = await ajustes(tx)
  return { documentos: a.numero('aprobacion_documentos_minimos', 4), puntaje: a.numero('aprobacion_puntaje_minimo', 3) }
}

/** Motivo por el que aún no se puede aprobar, o null si cumple. */
export async function motivoNoAprobable(id: number, tx: Base = base): Promise<string | null> {
  const faltan = await sinVerificar('fabricante', id, tx)
  if (faltan.length) return `Falta verificar: ${faltan.join(', ')}.`
  const minimos = await reglasAprobacion(tx)
  const e = await evaluacionDe(id, tx)
  if (e.documentos_verificados < minimos.documentos) return `Para aprobar se requieren al menos ${minimos.documentos} documentos verificados.`
  const n = (await tx.una(`SELECT (SELECT count(*) FROM fabricante_evaluaciones WHERE fabricante_id = $1 AND deleted_at IS NULL) AS hechos, (SELECT count(*) FROM evaluacion_criterios) AS total`, [id]))!
  if (e.puntaje === null || n.hechos < n.total) return 'Evalúa los 4 criterios antes de aprobar.'
  return e.puntaje < minimos.puntaje ? `El puntaje promedio debe ser de al menos ${minimos.puntaje.toFixed(1)}.` : null
}

/** Guarda los puntajes (1 a 5) de la evaluación de un fabricante. */
export async function evaluar(c: Contexto, id: number, puntajes: Record<string, unknown>): Promise<void> {
  await transaccion(async (tx) => {
    const f = await empresa('fabricante', id, tx, true)
    const criterios = new Set((await tx.filas('SELECT id FROM evaluacion_criterios')).map((x) => String(x.id)))
    for (const [criterio, puntaje] of Object.entries(puntajes)) {
      if (!criterios.has(criterio)) throw errorValidacion({ puntajes: 'Criterio de evaluación no válido.' })
      const ahora = paraBase()
      await tx.ejecutar(`INSERT INTO fabricante_evaluaciones (fabricante_id, criterio_id, puntaje, evaluado_por, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5)
        ON CONFLICT (fabricante_id, criterio_id) DO UPDATE SET puntaje = excluded.puntaje, evaluado_por = excluded.evaluado_por, updated_at = excluded.updated_at, deleted_at = NULL`, [id, criterio, Number(puntaje), c.usuario.id, ahora])
    }
    const { puntaje } = await evaluacionDe(id, tx)
    await anotar(tx, c, `Evaluó a «${f.razon_social}» (puntaje promedio ${puntaje})`, 'Evaluación de fabricantes', ['Fabricante', id])
  })
}

// --- Calificación -----------------------------------------------------------------------------------------------

export interface Calificacion { promedio: number | null; opiniones: number; entregados: number }
/** Promedio de estrellas, opiniones y pedidos entregados de cada fabricante (regla 5: una sola consulta). */
export async function calificaciones(ids: number[]): Promise<Map<number, Calificacion>> {
  const filas = await base.filas(`SELECT x.id, c.promedio, COALESCE(c.opiniones, 0) AS opiniones, (SELECT count(*) FROM ordenes o WHERE o.fabricante_id = x.id AND o.hito_actual = 6 AND o.deleted_at IS NULL) AS entregados
    FROM unnest($1::bigint[]) x(id) LEFT JOIN (SELECT fabricante_id, round(avg(estrellas), 1)::float8 AS promedio, count(*) AS opiniones FROM calificaciones WHERE deleted_at IS NULL GROUP BY 1) c ON c.fabricante_id = x.id`, [ids])
  return new Map(filas.map((f) => [f.id, { promedio: f.promedio, opiniones: f.opiniones, entregados: f.entregados }]))
}
export const calificacionDe = async (id: number) => (await calificaciones([id])).get(id)!
