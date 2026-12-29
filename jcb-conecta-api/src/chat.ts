import type { FastifyRequest } from 'fastify'
import { ajustes } from './ajustes.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { tasaImpuesto } from './catalogo.ts'
import { filaCotizacion, lasDe } from './cotizaciones.ts'
import { solo } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { paraBase } from './fechas.ts'
import { revisar as filtrar } from './filtro.ts'
import type { Contexto } from './ruta.ts'
import type { Usuario } from './usuario.ts'

/** Chat protegido: conversaciones comprador-fabricante con retención de datos de contacto y revisión de JCB. */
const HILOS = 'SELECT h.*, c.razon_social AS comprador, f.razon_social AS fabricante FROM chat_hilos h JOIN compradores c ON c.id = h.comprador_id JOIN fabricantes f ON f.id = h.fabricante_id WHERE h.deleted_at IS NULL'
const VISIBLES = "('Publicado', 'Aprobado')"
const MODULO = 'Chat protegido'
const parteDe = (u: Usuario) => u.empresa?.tipo ?? null
/** Los de su empresa; JCB los ve todos. */
const suyos = (u: Usuario) => (u.empresa ? `h.${u.empresa.tipo}_id = ${Number(u.empresa.id)}` : 'true')
const ajena = (h: Fila, parte: string | null) => (parte === 'comprador' ? h.fabricante : h.comprador)

/** De qué trata cada conversación abierta desde una cotización, con el precio que ve esa parte. */
async function pedidos(r: FastifyRequest, u: Usuario, hilos: Fila[]): Promise<Map<number, object>> {
  const ids = hilos.filter((h) => h.referencia_tipo === 'cotizacion').map((h) => h.referencia_id as number)
  if (!ids.length) return new Map()
  const [filas, tasa] = await Promise.all([lasDe(u, ids), tasaImpuesto()])
  return new Map(filas.map((q) => [q.id, solo(filaCotizacion(r, q, u.empresa?.tipo === 'comprador', tasa), ['id', 'codigo', 'estado', 'producto', 'producto_id', 'imagen', 'cantidad', 'precio', 'orden', 'orden_id'])]))
}
const contraparteId = (h: Fila, parte: string | null) => (parte === 'comprador' ? h.fabricante_id : h.comprador_id)

export async function listarHilos(r: FastifyRequest, u: Usuario) {
  const parte = parteDe(u)
  // El último mensaje que esta parte puede ver: los propios con su texto y los de la otra parte ya publicados.
  const hilos = await base.filas(`${HILOS.replace('f.razon_social AS fabricante', 'f.razon_social AS fabricante, m.ultimo, m.emisor AS ultimo_emisor')
    .replace(' WHERE', ` LEFT JOIN LATERAL (SELECT CASE WHEN m.emisor = $1 THEN m.texto ELSE m.texto_publicado END AS ultimo, m.emisor FROM chat_mensajes m WHERE m.hilo_id = h.id AND m.deleted_at IS NULL
      AND (m.emisor = $1 OR m.estado IN ${VISIBLES}) ORDER BY m.id DESC LIMIT 1) m ON true WHERE`)} AND ${suyos(u)} ORDER BY h.ultimo_mensaje_at DESC NULLS LAST, h.id DESC`, [parte])
  const de = await pedidos(r, u, hilos)
  return hilos.map((h) => ({ id: h.id, referencia: h.referencia, contraparte: ajena(h, parte), contraparte_id: contraparteId(h, parte), ultimo: h.ultimo, fecha: h.ultimo_mensaje_at,
    te_toca: parte !== null && h.ultimo_emisor !== null && h.ultimo_emisor !== parte, cotizacion: de.get(h.referencia_id) ?? null }))
}
export async function hiloPropio(u: Usuario, id: number): Promise<Fila> {
  const h = await base.una(`${HILOS} AND ${suyos(u)} AND h.id = $1`, [id])
  if (!h) throw new ErrorApi(404, 'La conversación no existe.')
  return h
}
export async function hiloPorId(id: number, tx: Base = base): Promise<Fila> {
  const h = await tx.una(`${HILOS} AND h.id = $1`, [id])
  if (!h) throw new ErrorApi(404, 'El registro no existe.')
  return h
}
/** Abre (o reutiliza) la conversación con la otra parte: general, o sobre una cotización. */
export async function abrirHilo(u: Usuario, fabricanteId: number | null, cotizacionId: number | null): Promise<number> {
  let d: Fila
  if (cotizacionId) {
    const q = await base.una('SELECT id, codigo, comprador_id, fabricante_id FROM cotizaciones WHERE id = $1 AND deleted_at IS NULL', [cotizacionId])
    if (!q) throw new ErrorApi(404, 'La cotización no existe.')
    if (!u.empresa || q[`${u.empresa.tipo}_id`] !== u.empresa.id) throw new ErrorApi(404, 'La referencia no existe.')
    d = { comprador_id: q.comprador_id, fabricante_id: q.fabricante_id, referencia_tipo: 'cotizacion', referencia_id: q.id, referencia: q.codigo }
  } else {
    if (u.empresa?.tipo !== 'comprador') throw errorValidacion({ fabricante_id: 'Solo el comprador inicia una consulta general.' })
    if (!(await base.una("SELECT 1 FROM fabricantes WHERE id = $1 AND estado = 'Aprobado' AND deleted_at IS NULL", [fabricanteId]))) throw new ErrorApi(404, 'El fabricante no existe.')
    d = { comprador_id: u.empresa.id, fabricante_id: fabricanteId, referencia_tipo: 'consulta', referencia_id: null, referencia: 'Consulta' }
  }
  return transaccion(async (tx) => {
    // Dos clics a la vez abren una sola conversación.
    await tx.una('SELECT id FROM compradores WHERE id = $1 FOR UPDATE', [d.comprador_id])
    const h = await tx.una('SELECT id FROM chat_hilos WHERE comprador_id = $1 AND fabricante_id = $2 AND referencia_tipo = $3 AND referencia_id IS NOT DISTINCT FROM $4 AND deleted_at IS NULL', [d.comprador_id, d.fabricante_id, d.referencia_tipo, d.referencia_id])
    return h?.id ?? insertar(tx, 'chat_hilos', d)
  })
}

/** Lo que ve cada parte: todo lo propio (con su estado) y lo publicado de la otra. JCB ve todo. */
export async function mensajes(h: Fila, u: Usuario) {
  const parte = parteDe(u)
  const lista = await base.filas(`SELECT m.*, a.estado AS apelacion FROM chat_mensajes m LEFT JOIN chat_apelaciones a ON a.mensaje_id = m.id
    WHERE m.hilo_id = $1 AND m.deleted_at IS NULL AND ($2::text IS NULL OR m.emisor = $2 OR m.estado IN ${VISIBLES}) ORDER BY m.id`, [h.id, parte])
  return lista.map((m) => {
    const completo = parte === null || m.emisor === parte
    return { id: m.id, emisor: m.emisor, propio: m.emisor === parte, texto: completo ? m.texto : m.texto_publicado ?? m.texto, texto_publicado: parte === null ? m.texto_publicado : null,
      estado: m.estado, motivo: completo ? m.motivo : null, apelacion: m.apelacion, fecha: m.created_at }
  })
}
export async function presentarHilo(r: FastifyRequest, h: Fila, u: Usuario) {
  const [lista, de] = await Promise.all([mensajes(h, u), pedidos(r, u, [h])])
  return { id: h.id, referencia: h.referencia, contraparte: ajena(h, parteDe(u)), contraparte_id: contraparteId(h, parteDe(u)), cotizacion: de.get(h.referencia_id) ?? null, mensajes: lista }
}
/** Avisa antes de enviar, con el mismo filtro que retiene: qué se detectó y el texto sin ese dato. No guarda nada. */
export async function revisarTexto(texto: string): Promise<{ motivo: string | null; limpio: string }> {
  const r = (await ajustes()).si('filtro_chat', true) ? filtrar(texto) : { motivo: null, texto }
  return { motivo: r.motivo, limpio: r.motivo ? r.texto.replaceAll('[dato oculto]', '').replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:!?])/g, '$1').trim() : texto }
}
const avisarMensaje = (h: Fila, emisor: string) => {
  const tipo = emisor === 'comprador' ? 'fabricante' : 'comprador'
  return avisarEmpresa({ tipo, id: h[`${tipo}_id`] }, 'mensaje_chat', `Nuevo mensaje en ${h.referencia}`, `/chat?hilo=${h.id}`)
}
/** Devuelve el motivo si el mensaje quedó retenido. */
export async function enviarMensaje(c: Contexto, h: Fila, texto: string): Promise<string | null> {
  const emisor = parteDe(c.usuario)
  if (!emisor) throw errorValidacion({ texto: 'JCB supervisa las conversaciones en modo lectura.' })
  const motivo = (await ajustes()).si('filtro_chat', true) ? filtrar(texto).motivo : null
  await transaccion(async (tx) => {
    const id = await insertar(tx, 'chat_mensajes', { hilo_id: h.id, emisor, user_id: c.usuario.id, texto, texto_publicado: motivo ? null : texto, estado: motivo ? 'Pendiente' : 'Publicado', motivo })
    await actualizar(tx, 'chat_hilos', h.id, { ultimo_mensaje_at: paraBase() })
    if (motivo) await anotar(tx, c, `Retuvo un mensaje (${motivo}) en ${h.referencia}`, MODULO, ['ChatMensaje', id])
  })
  if (motivo) await avisarModulo('chat_revision', 'Mensaje retenido por datos de contacto', '/chat-revision')
  else await avisarMensaje(h, emisor)
  return motivo
}
/** El autor apela una retención o un bloqueo (P-37), una sola vez. */
export async function apelar(c: Contexto, id: number, motivo: () => Promise<string>): Promise<void> {
  const m = await base.una('SELECT hilo_id FROM chat_mensajes WHERE id = $1 AND deleted_at IS NULL', [id])
  if (!m) throw new ErrorApi(404, 'El mensaje no existe.')
  const h = await hiloPropio(c.usuario, m.hilo_id)
  const texto = await motivo()
  await transaccion(async (tx) => {
    const actual = (await tx.una('SELECT user_id, estado FROM chat_mensajes WHERE id = $1 FOR UPDATE', [id]))!
    if (actual.user_id !== c.usuario.id) throw new ErrorApi(404, 'El mensaje no existe.')
    if (!['Pendiente', 'Bloqueado'].includes(actual.estado) || await tx.una('SELECT 1 FROM chat_apelaciones WHERE mensaje_id = $1', [id])) throw errorValidacion({ motivo: 'Este mensaje no se puede apelar.' })
    await insertar(tx, 'chat_apelaciones', { mensaje_id: id, motivo: texto, estado: 'Pendiente' })
    await anotar(tx, c, `Apeló la retención de un mensaje en ${h.referencia}`, MODULO, ['ChatMensaje', id])
  })
  await avisarModulo('chat_revision', 'Nueva apelación de un mensaje retenido', '/chat-revision')
}

// --- Revisión de JCB --------------------------------------------------------------------------------------------

async function resolver(tx: Base, c: Contexto, m: Fila, aprobar: boolean, porApelacion: boolean): Promise<Fila> {
  await actualizar(tx, 'chat_mensajes', m.id, { estado: aprobar ? 'Aprobado' : 'Bloqueado', texto_publicado: aprobar ? filtrar(m.texto).texto : undefined, revisado_por: c.usuario.id, revisado_at: paraBase() })
  const h = await hiloPorId(m.hilo_id, tx)
  await anotar(tx, c, `${aprobar ? 'Aprobó (con datos ocultos)' : 'Bloqueó'} un mensaje retenido${porApelacion ? ' por apelación' : ''} en ${h.referencia}`, MODULO, ['ChatMensaje', m.id])
  return h
}
const cerrarApelacion = (tx: Base, c: Contexto, id: number, aceptar: boolean) => actualizar(tx, 'chat_apelaciones', id, { estado: aceptar ? 'Aceptada' : 'Rechazada', resuelta_por: c.usuario.id, resuelta_at: paraBase() })
const mensajeBloqueado = async (tx: Base, id: number): Promise<Fila> => {
  const m = await tx.una('SELECT * FROM chat_mensajes WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id])
  if (!m) throw new ErrorApi(404, 'El registro no existe.')
  return m
}
/** Aprueba (publica con los datos ocultos) o bloquea un mensaje retenido. */
export async function revisarMensaje(c: Contexto, id: number, aprobar: boolean): Promise<void> {
  const r = await transaccion(async (tx) => {
    const m = await mensajeBloqueado(tx, id)
    if (m.estado !== 'Pendiente') throw errorValidacion({ mensaje: 'El mensaje ya fue revisado.' })
    const h = await resolver(tx, c, m, aprobar, false)
    const a = await tx.una("SELECT id FROM chat_apelaciones WHERE mensaje_id = $1 AND estado = 'Pendiente'", [id])
    if (a) await cerrarApelacion(tx, c, a.id, aprobar)
    return { h, m }
  })
  if (aprobar) await avisarMensaje(r.h, r.m.emisor)
}
/** Aceptar la apelación publica el mensaje con los datos ocultos; rechazarla lo deja bloqueado. */
export async function resolverApelacion(c: Contexto, id: number, aceptar: boolean): Promise<void> {
  const previa = await base.una('SELECT mensaje_id FROM chat_apelaciones WHERE id = $1', [id])
  if (!previa) throw new ErrorApi(404, 'El registro no existe.')
  const r = await transaccion(async (tx) => {
    const m = await mensajeBloqueado(tx, previa.mensaje_id)
    if ((await tx.una('SELECT estado FROM chat_apelaciones WHERE id = $1', [id]))!.estado !== 'Pendiente') throw errorValidacion({ apelacion: 'La apelación ya fue resuelta.' })
    await cerrarApelacion(tx, c, id, aceptar)
    return { m, h: await resolver(tx, c, m, aceptar, true) }
  })
  if (aceptar) await avisarMensaje(r.h, r.m.emisor)
}
const EMISOR = "CASE WHEN m.emisor = 'comprador' THEN 'Comprador' ELSE 'Fabricante' END AS emisor"
export async function pantallaRevision() {
  const [filas, apelaciones, conversaciones] = await Promise.all([
    base.filas(`SELECT m.id, ${EMISOR}, CASE WHEN m.emisor = 'comprador' THEN c.razon_social ELSE f.razon_social END AS empresa, CASE WHEN m.emisor = 'comprador' THEN f.razon_social ELSE c.razon_social END AS para,
        CASE WHEN m.emisor = 'comprador' THEN c.id ELSE f.id END AS empresa_id, CASE WHEN m.emisor = 'comprador' THEN f.id ELSE c.id END AS para_id, h.id AS hilo_id, h.referencia, m.motivo, m.texto, m.estado, m.created_at AS fecha,
        CASE WHEN a.id IS NOT NULL THEN json_build_object('id', a.id, 'motivo', a.motivo, 'estado', a.estado) END AS apelacion
      FROM chat_mensajes m JOIN chat_hilos h ON h.id = m.hilo_id JOIN compradores c ON c.id = h.comprador_id JOIN fabricantes f ON f.id = h.fabricante_id LEFT JOIN chat_apelaciones a ON a.mensaje_id = m.id
      WHERE m.motivo IS NOT NULL AND m.deleted_at IS NULL ORDER BY (m.estado = 'Pendiente') DESC, m.id DESC LIMIT 100`),
    base.filas(`SELECT a.id, a.estado, a.motivo, m.texto, ${EMISOR}, h.referencia, m.motivo AS motivo_retencion FROM chat_apelaciones a JOIN chat_mensajes m ON m.id = a.mensaje_id JOIN chat_hilos h ON h.id = m.hilo_id ORDER BY a.id DESC LIMIT 100`),
    base.filas(`${HILOS.replace('h.*,', 'h.id, h.comprador_id, h.fabricante_id, h.referencia, (SELECT count(*) FROM chat_mensajes m WHERE m.hilo_id = h.id AND m.deleted_at IS NULL) AS mensajes,')} ORDER BY h.ultimo_mensaje_at DESC NULLS LAST LIMIT 100`)])
  // Lo que recibiría la otra parte si se entrega.
  const retenidos = filas.map((m) => ({ ...m, texto_oculto: filtrar(m.texto).texto }))
  return { retenidos, apelaciones, conversaciones }
}
/** E30: cada lectura de una conversación por JCB queda en la bitácora. */
export async function leerHilo(c: Contexto, id: number) {
  const h = await hiloPorId(id)
  await anotar(base, c, `Revisó la conversación ${h.comprador} · ${h.fabricante}${h.referencia ? ` (${h.referencia})` : ''}`, 'Chat', ['ChatHilo', id])
  return { id: h.id, referencia: h.referencia, comprador: h.comprador, comprador_id: h.comprador_id, fabricante: h.fabricante, fabricante_id: h.fabricante_id, mensajes: await mensajes(h, c.usuario) }
}
