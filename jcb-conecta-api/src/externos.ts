import { createSign } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { actualizar, base, insertar, type Fila } from './base.ts'
import { config } from './config.ts'
import { redis } from './limites.ts'

/** Mensajes a servicios externos (Firebase y Meta). Salen después de responder y un fallo nunca rompe la acción. */
const plazo = () => AbortSignal.timeout(15_000)
const corto = (t: string, n: number) => [...t].slice(0, n).join('')

export async function push(usuarioId: number, texto: string, enlace: string | null, notificacionId: number): Promise<void> {
  if (config.push.modo === 'apagado') return
  const telefonos = await base.filas<{ id: number; token_push: string }>('SELECT id, token_push FROM dispositivos WHERE user_id = $1', [usuarioId])
  // La app abre el módulo; el registro exacto (?abrir=) lo usa solo la web.
  const destino = enlace?.split('?')[0]
  for (const t of telefonos) {
    if (config.push.modo !== 'firebase') { if (process.env.NODE_ENV !== 'test') console.info(`Push sin enviar (modo log): dispositivo ${t.id}`); continue }
    const cuenta = JSON.parse(await readFile(config.push.credenciales, 'utf8')) as { project_id: string; client_email: string; private_key: string; token_uri?: string }
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`, {
      method: 'POST', signal: plazo(), headers: { authorization: `Bearer ${await tokenGoogle(cuenta)}`, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token: t.token_push, notification: { title: 'JCB CONECTA', body: texto },
        data: { ...(destino ? { enlace: destino } : {}), notificacion_id: String(notificacionId) },
        android: { priority: 'high', notification: { channel_id: 'avisos' } }, apns: { payload: { aps: { sound: 'default' } } } } }),
    })
    if (r.ok) continue
    const e = (await r.json().catch(() => ({}))) as { error?: { status?: string; details?: { errorCode?: string }[] } }
    const codigo = e.error?.details?.[0]?.errorCode ?? e.error?.status ?? ''
    // El teléfono desinstaló la app o el código ya no vale: se olvida.
    if (r.status === 404 || ['UNREGISTERED', 'INVALID_ARGUMENT'].includes(codigo)) await base.ejecutar('DELETE FROM dispositivos WHERE id = $1', [t.id])
    else console.error(`Firebase rechazó un aviso: ${r.status} ${codigo}`)
  }
}

async function tokenGoogle(c: { client_email: string; private_key: string; token_uri?: string }): Promise<string> {
  const guardado = await redis.get('fcm_token')
  if (guardado) return guardado
  const uri = c.token_uri ?? 'https://oauth2.googleapis.com/token'
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const ahora = Math.floor(Date.now() / 1000)
  const datos = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: uri, iat: ahora, exp: ahora + 3600 })}`
  const r = await fetch(uri, { method: 'POST', signal: plazo(), body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${datos}.${createSign('RSA-SHA256').update(datos).sign(c.private_key, 'base64url')}` }) })
  if (!r.ok) throw new Error(`Google no entregó el permiso de envío (${r.status}).`)
  const { access_token: token } = await r.json() as { access_token: string }
  await redis.set('fcm_token', token, 'EX', 55 * 60)
  return token
}

export const FORMATO_WHATSAPP = /^\+[1-9]\d{7,14}$/
export const normalizarNumero = (n: string) => n.replace(/[^\d+]/g, '').replace(/^00/, '+')
export const componer = (plantilla: string, nombre: string, aviso: string) => plantilla.replace(/\{(nombre|aviso)\}/g, (_, k) => (k === 'nombre' ? nombre : aviso))

/** Aviso por WhatsApp con la plantilla del evento (D-19 a D-21), si la persona lo aceptó. */
export async function whatsapp(u: { id: number; name: string; whatsapp: string | null; whatsapp_aceptado_at: string | null }, evento: string, aviso: string): Promise<void> {
  if (config.whatsappModo === 'apagado' || !u.whatsapp || !u.whatsapp_aceptado_at) return
  const plantilla = await base.una('SELECT evento, nombre_meta, idioma, texto FROM plantillas_whatsapp WHERE evento = $1 AND activo ORDER BY id LIMIT 1', [evento])
  if (plantilla) await enviarWhatsapp({ telefono: u.whatsapp, nombre: u.name, aviso, plantilla, prueba: false, user_id: u.id })
}
interface MensajeWhatsapp { telefono: string; nombre: string; aviso: string; plantilla: Fila; prueba: boolean; user_id?: number; enviado_por?: number }
/** Registra el mensaje y lo envía sin hacer esperar a nadie. En modo «prueba» solo queda registrado como simulado. */
export async function enviarWhatsapp(m: MensajeWhatsapp): Promise<{ id: number; estado: string }> {
  const nombre = m.nombre.trim().split(' ')[0]!
  const meta = config.whatsappModo === 'meta'
  const listo = Boolean(config.whatsapp.token && config.whatsapp.numeroId)
  const estado = meta ? 'Fallido' : 'Simulado'
  const id = await insertar(base, 'mensajes_whatsapp', { user_id: m.user_id, telefono: m.telefono, evento: m.plantilla.evento, texto: corto(componer(m.plantilla.texto, nombre, m.aviso), 1200), prueba: m.prueba, enviado_por: m.enviado_por, estado,
    error: !meta ? null : listo ? 'Enviando…' : 'Faltan WHATSAPP_TOKEN o WHATSAPP_NUMERO_ID en el servidor.' })
  if (meta && listo) void enviarMeta(id, m, nombre).catch((e: Error) => console.error('No se pudo guardar el resultado de WhatsApp:', e.message))
  return { id, estado }
}
/** Cloud API de Meta: mensaje de plantilla con dos parámetros, {nombre} y {aviso}. */
async function enviarMeta(id: number, m: MensajeWhatsapp, nombre: string): Promise<void> {
  const { token, numeroId, version } = config.whatsapp
  const parametros = [nombre, m.aviso].map((text) => ({ type: 'text', text }))
  let resultado: Fila
  try {
    const r = await fetch(`https://graph.facebook.com/${version}/${numeroId}/messages`, { method: 'POST', signal: plazo(), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: m.telefono.replace(/^\+/, ''), type: 'template', template: { name: m.plantilla.nombre_meta, language: { code: m.plantilla.idioma }, components: [{ type: 'body', parameters: parametros }] } }) })
    const d = await r.json() as { messages?: { id: string }[]; error?: { message?: string } }
    resultado = r.ok ? { estado: 'Enviado', error: null, id_meta: d.messages?.[0]?.id } : { error: corto(d.error?.message ?? `Error ${r.status}`, 500) }
  } catch (e) {
    resultado = { error: corto((e as Error).message, 500) }
  }
  await actualizar(base, 'mensajes_whatsapp', id, resultado)
}
