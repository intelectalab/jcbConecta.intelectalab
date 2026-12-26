import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import Fastify, { type FastifyInstance } from 'fastify'
import { base } from './base.ts'
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'
import { redis } from './limites.ts'
import { RUTAS } from './permisos.ts'
import { creadorDeRutas, direcciones, migradas } from './ruta.ts'
import { rutasAcceso } from './rutas/acceso.ts'
import { rutasCatalogo } from './rutas/catalogo.ts'
import { rutasComunicacion } from './rutas/comunicacion.ts'
import { rutasCotizaciones } from './rutas/cotizaciones.ts'
import { rutasCuenta } from './rutas/cuenta.ts'
import { rutasEmpresas } from './rutas/empresas.ts'
import { rutasInicio } from './rutas/inicio.ts'
import { rutasLogistica } from './rutas/logistica.ts'
import { rutasMembresias } from './rutas/membresias.ts'
import { rutasOrdenes } from './rutas/ordenes.ts'
import { rutasPagos } from './rutas/pagos.ts'
import { rutasPaneles } from './rutas/paneles.ts'
import { rutasProductos } from './rutas/productos.ts'
import { rutasRegistro } from './rutas/registro.ts'
import { rutasSistema } from './rutas/sistema.ts'

const MENSAJES: Record<number, string> = {
  405: 'Esta acción no está disponible.', 413: 'El archivo es demasiado grande.', 429: 'Demasiadas solicitudes. Espera un momento.',
  503: 'La plataforma está en mantenimiento. Vuelve a intentarlo en unos minutos.',
}

export async function crearApp(o: { registro?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: o.registro === false ? false : { level: 'warn', redact: ['req.headers.authorization'] },
    trustProxy: config.proxy, bodyLimit: 1024 * 1024, forceCloseConnections: 'idle',
  })
  await app.register(cors, { origin: config.frontend, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  await app.register(multipart, { defParamCharset: 'utf8' } as object)
  app.addHook('onSend', async (_r, respuesta) => {
    respuesta.header('X-Content-Type-Options', 'nosniff')
    if (!respuesta.hasHeader('Cache-Control')) respuesta.header('Cache-Control', 'no-cache, private')
  })
  app.setErrorHandler((e: Error & { statusCode?: number; code?: string }, r, respuesta) => {
    if (e instanceof ErrorApi) return respuesta.code(e.estado).send(e.cuerpo)
    // E26: dos envíos simultáneos de la misma acción; la base impide el duplicado.
    if (e.code === '23505') return respuesta.code(422).send({ message: 'Esta acción ya se registró. Actualiza la pantalla para ver el estado actual.' })
    const estado = e.statusCode ?? 500
    if (estado >= 500) r.log.error({ ruta: r.routeOptions.url, error: e.message, pila: e.stack }, 'Error inesperado')
    return respuesta.code(estado).send({ message: MENSAJES[estado]
      ?? (estado >= 500 ? 'Ocurrió un error inesperado. Inténtalo de nuevo; si continúa, escribe a soporte.' : 'La solicitud no es válida.') })
  })
  // Un cuerpo vacío con tipo JSON es «sin datos», no un error.
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_r, texto, listo) => {
    if (!String(texto).trim()) return listo(null, {})
    try { listo(null, JSON.parse(String(texto))) } catch { listo(Object.assign(new Error('JSON no válido'), { statusCode: 400 })) }
  })

  app.get('/salud', async (_r, respuesta) => {
    const [bd, cache] = await Promise.all([base.una('SELECT 1').then(() => true, () => false), redis.ping().then(() => true, () => false)])
    return respuesta.code(bd && cache ? 200 : 503).send({ base: bd, cache, rutas: migradas.size })
  })
  const rutas = creadorDeRutas(app)
  rutasAcceso(rutas)
  rutasInicio(rutas)
  rutasCuenta(rutas)
  rutasEmpresas(rutas)
  rutasRegistro(rutas)
  rutasProductos(rutas)
  rutasCatalogo(rutas)
  rutasCotizaciones(rutas)
  rutasOrdenes(rutas)
  rutasPagos(rutas)
  rutasMembresias(rutas)
  rutasLogistica(rutas)
  rutasComunicacion(rutas)
  rutasPaneles(rutas)
  rutasSistema(rutas)
  const faltan = [...RUTAS.keys()].filter((nombre) => !migradas.has(nombre))
  if (faltan.length) throw new Error(`Rutas del contrato sin escribir: ${faltan.join(', ')}`)
  app.setNotFoundHandler((r, respuesta) => {
    // La dirección existe, pero con otro método.
    const suyas = [...direcciones.values()].filter((d) => d.forma.test(r.url.split('?')[0]!))
    if (suyas.length && !suyas.some((d) => d.metodo === r.method)) return respuesta.code(405).send({ message: MENSAJES[405] })
    return respuesta.code(404).send({ message: 'La dirección no existe o está incompleta.' })
  })
  return app
}
