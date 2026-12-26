import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { limitePorMinuto } from './limites.ts'
import { exigirPermiso, RUTAS } from './permisos.ts'
import { autenticar, type Sesion } from './sesion.ts'

export interface Contexto extends Sesion { r: FastifyRequest; respuesta: FastifyReply; id: number; ids: string[] }
export type Publico = Pick<Contexto, 'r' | 'respuesta' | 'id' | 'ids'>
type Atender<C> = (c: C) => Promise<unknown>
interface Opciones { limite?: keyof typeof LIMITES; dosPasos?: boolean; formas?: Record<string, string> }

const LIMITES = {
  login: [20, 'Demasiados intentos de ingreso desde esta conexión. Espera un minuto.'],
  publica: [10, 'Demasiadas solicitudes. Espera un momento.'],
} as const

/** Nombres de las rutas publicadas. */
export const migradas = new Set<string>()
/** Método y forma de cada dirección, para distinguir la que no existe de la que se pide con otro método. */
export const direcciones = new Map<string, { metodo: string; forma: RegExp }>()

/**
 * Registra una ruta con el método, la dirección y el permiso que declara el contrato: no se puede publicar una ruta
 * sin permiso ni con otra dirección por error.
 */
export function creadorDeRutas(app: FastifyInstance) {
  const registrar = (nombre: string, publica: boolean, atender: Atender<any>, o: Opciones) => {
    const ruta = RUTAS.get(nombre)
    if (!ruta) throw new Error(`La ruta «${nombre}» no está en el contrato.`)
    if (publica !== (ruta.permiso === 'publica') && !o.dosPasos) throw new Error(`La ruta «${nombre}» no declara el mismo acceso que el contrato.`)
    const forma = (n: string) => o.formas?.[n] ?? '^\\d{1,15}$'
    migradas.add(nombre)
    direcciones.set(nombre, { metodo: ruta.metodo, forma: new RegExp(`^${ruta.ruta.replace(/\{(\w+)\}/g, (_, n) => `(?:${forma(n).replace(/^\^|\$$/g, '')})`)}/?$`) })
    app.route({
      method: ruta.metodo as 'GET',
      // Los identificadores son números; con otra cosa la ruta no existe, igual que en Laravel.
      url: ruta.ruta.replace(/\{(\w+)\}/g, (_, n) => `:${n}(${forma(n)})`),
      handler: async (r, respuesta) => {
        const sesion = publica ? undefined : await autenticar(r, o.dosPasos ? 'dos-pasos' : 'acceso', ruta)
        if (o.limite) await limitePorMinuto(o.limite, r.ip, LIMITES[o.limite][0], LIMITES[o.limite][1])
        await exigirPermiso(ruta, sesion?.usuario)
        const ids = Object.values((r.params as Record<string, string>) ?? {})
        return atender({ r, respuesta, id: Number(ids[0] ?? 0), ids, ...sesion })
      },
    })
  }
  return {
    publica: (nombre: string, atender: Atender<Publico>, o: Opciones = {}) => registrar(nombre, true, atender, o),
    privada: (nombre: string, atender: Atender<Contexto>, o: Opciones = {}) => registrar(nombre, false, atender, o),
  }
}
