import contrato from './contrato.json' with { type: 'json' }
import { ajustes } from './ajustes.ts'
import { conArchivos } from './archivos.ts'
import { avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar, type Actor } from './bitacora.ts'
import { aleatorio, crearHuella, sha256 } from './cifrado.ts'
import { config } from './config.ts'
import { enviarCorreo } from './correo.ts'
import { codigoReferido, empresa, ENTIDAD, guardarDocumento, PERSONA, planInicial, solo, TABLA, type Tipo } from './empresas.ts'
import { errorValidacion } from './errores.ts'
import { enMinutos, hoy, paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import type { Contexto } from './ruta.ts'
import { si, type Datos } from './validar.ts'

export const IDENTIFICADOR = { comprador: 'RIF', fabricante: 'RUC' } as const
const COLUMNA = { comprador: 'rif', fabricante: 'ruc' } as const

/** E98: «J-12345678-9» y «J123456789» son el mismo RIF. */
const sinSignos = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** JCB invita a un fabricante. En la base solo queda la huella del enlace. */
export async function invitarFabricante(c: Contexto, d: { nombre: string; rubro?: string | null; correo: string }): Promise<number> {
  const clave = aleatorio(48)
  const { id, dias } = await transaccion(async (tx) => {
    const dias = (await ajustes(tx)).numero('invitacion_dias', 14)
    const id = await insertar(tx, 'fabricantes', { razon_social: d.nombre, rubro: d.rubro || 'Por definir', correo: d.correo, plan_id: await planInicial(tx, 'fabricante'), estado: 'Invitado',
      fecha_alta: hoy(), codigo_referido: await codigoReferido(tx, 'fabricante'), created_by: c.usuario.id, updated_by: c.usuario.id })
    await insertar(tx, 'invitaciones', { fabricante_id: id, correo: d.correo, token_hash: sha256(clave), vence_at: paraBase(enMinutos(dias * 1440)), created_by: c.usuario.id })
    await anotar(tx, c, `Invitó al fabricante «${d.nombre}»`, 'Fabricantes', ['Fabricante', id])
    return { id, dias }
  })
  void enviarCorreo({ para: d.correo, asunto: `Invitación a ${config.nombre}`, nombre: d.nombre,
    lineas: [`JCB te invita a unirte a ${config.nombre} como fabricante verificado de Gamarra.`, 'Completa tus datos y adjunta tus documentos. JCB evaluará tu ingreso.'],
    boton: { texto: 'Completar registro', url: `${config.frontend[0]}/registro?invitacion=${clave}` }, final: `La invitación vence en ${dias} días.` })
  return id
}
export const invitacionVigente = (clave: string, tx: Base = base, bloquear = false) =>
  tx.una(`SELECT i.id, i.correo, i.fabricante_id, f.razon_social, f.rubro FROM invitaciones i JOIN fabricantes f ON f.id = i.fabricante_id AND f.deleted_at IS NULL
    WHERE i.token_hash = $1 AND i.usada_at IS NULL AND i.vence_at > $2${bloquear ? ' FOR UPDATE OF i' : ''}`, [sha256(clave), paraBase()])

export const tiposDocumento = (tipo: Tipo, tx: Base = base) =>
  tx.filas<{ id: number; clave: string; nombre: string; obligatorio_registro: boolean }>('SELECT id, clave, nombre, obligatorio_registro FROM tipos_documento WHERE aplica_a = $1 ORDER BY orden, id', [tipo])

/**
 * Registro público (D-32): crea la empresa, su usuario desactivado hasta la aprobación, sus documentos y los
 * consentimientos. Todo se guarda junto: si un archivo falla, no queda una empresa a medias.
 */
export async function registrar(c: Actor, d: Datos, archivos: Record<string, Archivo>): Promise<void> {
  const tipo = d.tipo as Tipo
  const clave = await crearHuella(aleatorio(32))
  await conArchivos((guardar) => transaccion(async (tx) => {
    // Dos envíos a la vez con el mismo RUC o RIF: el segundo espera y encuentra al primero.
    await tx.ejecutar('SELECT pg_advisory_xact_lock(hashtext($1))', [`registro:${sinSignos(d.identificador)}`])
    if (await tx.una(`SELECT 1 FROM ${TABLA[tipo]} WHERE regexp_replace(upper(${COLUMNA[tipo]}), '[^A-Z0-9]', '', 'g') = $1 AND deleted_at IS NULL LIMIT 1`, [sinSignos(d.identificador)])) {
      throw errorValidacion({ identificador: `Ya existe una empresa registrada con ese ${IDENTIFICADOR[tipo]}.` })
    }
    const invitacion = tipo === 'fabricante' && d.invitacion ? await invitacionVigente(d.invitacion, tx, true) : undefined
    if (tipo === 'fabricante' && d.invitacion && !invitacion) throw errorValidacion({ invitacion: 'La invitación no es válida o ya venció. Pide una nueva a JCB o regístrate sin ella.' })
    // D-54: solo el fabricante presenta documentos. Si llega uno de un comprador (una versión anterior de la web), no se guarda.
    const tipos = tipo === 'fabricante' ? await tiposDocumento(tipo, tx) : []
    const faltan = tipos.filter((t) => t.obligatorio_registro && !archivos[t.clave]).map((t) => t.nombre)
    if (faltan.length) throw errorValidacion({ documentos: `Adjunta los documentos obligatorios: ${faltan.join(', ')}.` })

    const contacto = `${d.contacto_nombres} ${d.contacto_apellidos}`
    const comun = { razon_social: d.razon_social, ciudad: d.ciudad, contacto, contacto_cargo: d.contacto_cargo, ...solo(d, PERSONA), contacto_documento: String(d.contacto_documento).toUpperCase(),
      correo: d.correo, telefono: d.telefono }
    const id = tipo === 'fabricante' ? await guardarFabricante(tx, invitacion, d, comun)
      : await insertar(tx, 'compradores', { ...comun, rubro: d.rubro ?? null, direccion: d.direccion, rif: d.identificador, pais: 'Venezuela', plan_id: await planInicial(tx, 'comprador'),
        estado: 'Pendiente', fecha_alta: hoy(), codigo_referido: await codigoReferido(tx, 'comprador') })
    const usuarioId = await insertar(tx, 'users', { name: contacto, email: d.correo, password: clave, rol_id: (await tx.una('SELECT id FROM roles WHERE clave = $1', [tipo]))!.id, [`${tipo}_id`]: id, activo: false })
    const ahora = paraBase()
    for (const [documento, version] of [['terminos', contrato.terminos_version], ['privacidad', contrato.privacidad.version], ['veracidad', contrato.terminos_version]]) {
      await insertar(tx, 'consentimientos', { user_id: usuarioId, documento, version, aceptado_at: ahora, ip: c.r.ip })
    }
    const e = await empresa(tipo, id, tx)
    if (d.codigo_referido) await registrarReferido(tx, c, tipo, e, d.codigo_referido)
    for (const t of tipos) if (archivos[t.clave]) await guardarDocumento(tx, guardar, c, tipo, e, t, archivos[t.clave]!)
    await anotar(tx, c, `Nueva solicitud de registro: ${e.razon_social} (${ENTIDAD[tipo]})`, 'Registro', [ENTIDAD[tipo], id])
  }))
  const texto = `Nueva solicitud de registro: ${d.razon_social} (${ENTIDAD[tipo]})`
  await (tipo === 'fabricante' ? avisarModulo('evaluacion', texto, '/evaluacion-fabricantes') : avisarModulo('compradores', texto, '/compradores'))
}

/** Con invitación completa la empresa que JCB ya creó; sin ella (D-55), crea una nueva. En los dos casos queda «En revisión». */
async function guardarFabricante(tx: Base, invitacion: Fila | undefined, d: Datos, comun: Fila): Promise<number> {
  const datos = { ...comun, ruc: d.identificador, rubro: d.rubro ?? 'Por definir', punto_produccion: d.direccion,
    // La cuenta va a nombre de la empresa: el titular no se pregunta.
    banco: d.banco, cuenta_titular: d.razon_social, cuenta_numero: d.cuenta_numero, cuenta_cci: d.cuenta_cci ?? null, cuenta_moneda: d.cuenta_moneda,
    cuenta_detracciones: si(d.sin_detracciones) ? null : d.cuenta_detracciones, estado: 'En revisión' }
  if (!invitacion) return insertar(tx, 'fabricantes', { ...datos, plan_id: await planInicial(tx, 'fabricante'), fecha_alta: hoy(), codigo_referido: await codigoReferido(tx, 'fabricante') })
  await actualizar(tx, 'fabricantes', invitacion.fabricante_id, datos)
  await actualizar(tx, 'invitaciones', invitacion.id, { usada_at: paraBase() })
  return invitacion.fabricante_id
}

/** Recomienda y gana: el código de quien lo recomendó deja el referido en «Registrado». */
async function registrarReferido(tx: Base, c: Actor, tipo: Tipo, nueva: Fila, codigo: string): Promise<void> {
  const quien = await tx.una(`SELECT 'comprador' AS tipo, id, razon_social FROM compradores WHERE codigo_referido = $1 AND deleted_at IS NULL
    UNION ALL SELECT 'fabricante', id, razon_social FROM fabricantes WHERE codigo_referido = $1 AND deleted_at IS NULL LIMIT 1`, [codigo])
  if (!quien || (quien.tipo === tipo && quien.id === nueva.id)) return
  const previo = await tx.una(`SELECT id FROM referidos WHERE referente_type = $1 AND referente_id = $2 AND estado = 'Invitado' AND lower(nombre) = lower($3) AND deleted_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE`, [quien.tipo, quien.id, nueva.razon_social])
  const datos = { estado: 'Registrado', empresa_type: tipo, empresa_id: nueva.id }
  if (previo) await actualizar(tx, 'referidos', previo.id, datos)
  const id = previo?.id ?? await insertar(tx, 'referidos', { referente_type: quien.tipo, referente_id: quien.id, nombre: nueva.razon_social, tipo: ENTIDAD[tipo], ...datos })
  await anotar(tx, c, `«${nueva.razon_social}» se registró con el código de ${quien.razon_social}`, 'Referidos', ['Referido', id])
}
