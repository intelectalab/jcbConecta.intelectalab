import { base, insertar } from './base.ts'
import { config } from './config.ts'
import { enviarCorreo } from './correo.ts'
import { push, whatsapp } from './externos.ts'
import type { Empresa } from './usuario.ts'

const DATOS = 'SELECT u.id, u.name, u.email, u.whatsapp, u.whatsapp_aceptado_at FROM users u'
interface Destino { id: number; name: string; email: string; whatsapp: string | null; whatsapp_aceptado_at: string | null }
const sinRomper = (p: Promise<void>) => void p.catch((e: Error) => console.error('No se pudo enviar un aviso:', e.message))

/**
 * Avisa según las preferencias de cada persona. Se llama después de guardar la acción, nunca dentro de su transacción.
 * Los avisos sin evento configurable (null) siempre se muestran en la app y no van por correo.
 */
async function avisar(personas: Destino[], evento: string | null, texto: string, enlace: string | null): Promise<void> {
  if (!personas.length) return
  const prefs = new Map(evento ? (await base.filas('SELECT user_id, app, correo, whatsapp FROM preferencias_notificacion WHERE evento = $1 AND user_id = ANY($2)', [evento, personas.map((p) => p.id)])).map((p) => [p.user_id, p]) : [])
  for (const u of personas) {
    const p = prefs.get(u.id)
    if (p?.app ?? true) {
      const id = await insertar(base, 'notificaciones', { user_id: u.id, evento, texto, enlace })
      sinRomper(push(u.id, texto, enlace, id))
    }
    if (evento && (p?.correo ?? true)) {
      sinRomper(enviarCorreo({ para: u.email, asunto: `${config.nombre}: ${[...texto].slice(0, 80).join('')}`, nombre: u.name, lineas: [texto],
        ...(enlace ? { boton: { texto: `Ver en ${config.nombre}`, url: config.frontend[0] + enlace } } : {}) }))
    }
    if (evento && p?.whatsapp) sinRomper(whatsapp(u, evento, texto))
  }
}

/** A todos los usuarios de una empresa. */
export const avisarEmpresa = async (e: Pick<Empresa, 'tipo' | 'id'>, evento: string, texto: string, enlace: string | null = null) =>
  avisar(await base.filas<Destino>(`${DATOS} WHERE u.${e.tipo}_id = $1 AND u.deleted_at IS NULL ORDER BY u.id`, [e.id]), evento, texto, enlace)

/** Al personal activo de JCB que tiene acceso a un módulo. */
export const avisarModulo = async (modulo: string, texto: string, enlace: string | null = null) =>
  avisar(await base.filas<Destino>(`${DATOS} JOIN roles r ON r.id = u.rol_id AND r.tipo = 'interno'
    WHERE u.activo AND u.deleted_at IS NULL AND EXISTS (SELECT 1 FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id WHERE rm.rol_id = r.id AND m.clave = $1) ORDER BY u.id`, [modulo]), null, texto, enlace)
