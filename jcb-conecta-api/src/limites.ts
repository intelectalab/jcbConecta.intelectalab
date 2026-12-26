import { Redis } from 'ioredis'
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'

export const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2, keyPrefix: 'conecta:' })
redis.on('error', (e) => console.error('Redis:', e.message))

/** Cuenta un intento. El plazo empieza con el primero y no se alarga con los siguientes. */
export async function contar(clave: string, segundos: number): Promise<number> {
  const r = await redis.multi().set(clave, 0, 'EX', segundos, 'NX').incr(clave).exec()
  return Number(r![1]![1])
}
export const intentos = async (clave: string) => Number((await redis.get(clave)) ?? 0)
export const segundosRestantes = async (clave: string) => Math.max(0, await redis.ttl(clave))
export const olvidar = (clave: string) => redis.del(clave)

/** Límite por minuto y por conexión. */
export async function limitePorMinuto(nombre: string, ip: string, maximo: number, mensaje: string): Promise<void> {
  if ((await contar(`minuto:${nombre}:${ip}`, 60)) > maximo) throw new ErrorApi(429, mensaje)
}
