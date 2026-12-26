import { request as pedir } from 'node:http'
import { request as pedirSeguro } from 'node:https'
import type { FastifyInstance } from 'fastify'
import { config } from './config.ts'

/**
 * Lo que todavía no se migra se entrega a Laravel tal como llega (también archivos y videos), sin guardarlo en memoria.
 * Se conserva el nombre del sitio, porque los enlaces firmados de fotos y videos dependen de él.
 */
const PROPIAS_DEL_TRAMO = ['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-authorization', 'te', 'trailer']

export async function puente(app: FastifyInstance): Promise<void> {
  app.removeAllContentTypeParsers()
  app.addContentTypeParser('*', (_r, cuerpo, listo) => listo(null, cuerpo))
  const destino = new URL(config.laravelUrl)
  const enviar = destino.protocol === 'https:' ? pedirSeguro : pedir

  // OPTIONS lo responde el permiso de origen (cors).
  app.route({ method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], url: '/*', handler: (r, respuesta) => {
    const cabeceras = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !PROPIAS_DEL_TRAMO.includes(k)))
    respuesta.hijack()
    const ida = enviar({
      host: destino.hostname, port: destino.port || (destino.protocol === 'https:' ? 443 : 80), method: r.method, path: r.raw.url,
      headers: { ...cabeceras, 'x-forwarded-for': r.ip, 'x-forwarded-proto': r.protocol, 'x-forwarded-host': r.host },
    }, (vuelta) => {
      const salida = { ...vuelta.headers }
      for (const k of PROPIAS_DEL_TRAMO) delete salida[k]
      // El permiso de origen lo da este servidor, igual para todas las rutas.
      for (const [k, v] of Object.entries(respuesta.getHeaders())) if (v !== undefined) salida[k] = v as string
      respuesta.raw.writeHead(vuelta.statusCode ?? 502, salida)
      vuelta.pipe(respuesta.raw)
      vuelta.on('error', () => respuesta.raw.destroy())
    })
    ida.setTimeout(120_000, () => ida.destroy(new Error('tiempo agotado')))
    ida.on('error', (e) => {
      r.log.error({ ruta: r.url.split('?')[0], error: e.message }, 'Laravel no respondió')
      if (respuesta.raw.headersSent) return void respuesta.raw.destroy()
      respuesta.raw.writeHead(503, { ...(respuesta.getHeaders() as Record<string, string>), 'content-type': 'application/json; charset=utf-8' })
      respuesta.raw.end(JSON.stringify({ message: 'La plataforma está en mantenimiento. Vuelve a intentarlo en unos minutos.' }))
    })
    respuesta.raw.on('close', () => { if (!respuesta.raw.writableEnded) ida.destroy() })
    r.raw.pipe(ida)
  } })
}
