import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcrypt'
import { config } from './config.ts'

/** Cifrado compatible con el de Laravel (AES-256-CBC con firma), para leer los secretos que ya existen. */
export function cifrar(texto: string): string {
  const iv = randomBytes(16)
  const c = createCipheriv('aes-256-cbc', config.llave, iv)
  const value = Buffer.concat([c.update(texto, 'utf8'), c.final()]).toString('base64')
  const iv64 = iv.toString('base64')
  return Buffer.from(JSON.stringify({ iv: iv64, value, mac: firma(iv64 + value), tag: '' })).toString('base64')
}

export function descifrar(cifrado: string): string {
  const { iv, value, mac } = JSON.parse(Buffer.from(cifrado, 'base64').toString('utf8'))
  const esperada = Buffer.from(firma(iv + value))
  const recibida = Buffer.from(String(mac))
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) throw new Error('El dato cifrado fue alterado o usa otra APP_KEY.')
  const d = createDecipheriv('aes-256-cbc', config.llave, Buffer.from(iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(value, 'base64')), d.final()]).toString('utf8')
}

const firma = (texto: string) => createHmac('sha256', config.llave).update(texto).digest('hex')
export const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex')

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
export const aleatorio = (largo: number) => Array.from({ length: largo }, () => LETRAS[randomInt(LETRAS.length)]).join('')
/** Código del enlace de contraseña; en la base solo se guarda su huella. */
export const codigoEnlace = () => firma(aleatorio(40))

/**
 * E76: las contraseñas se calculan en hilos aparte y de a dos: quien navega no espera a quien ingresa, y quedan procesador e hilos libres
 * para lo demás.
 */
const CLAVES_A_LA_VEZ = 2
let calculando = 0
const enEspera: (() => void)[] = []
async function porTurno<T>(calcular: () => Promise<T>): Promise<T> {
  if (calculando >= CLAVES_A_LA_VEZ) await new Promise<void>((seguir) => enEspera.push(seguir))
  else calculando++
  // Quien termina le deja su lugar al siguiente.
  try { return await calcular() } finally { const sigue = enEspera.shift(); if (sigue) sigue(); else calculando-- }
}
export const crearHuella = (clave: string) => porTurno(() => bcrypt.hash(clave, config.seguridad.rondasClave)).then((h) => h.replace(/^\$2[ab]\$/, '$2y$'))
export const comprobarClave = (clave: string, huella: string) => porTurno(() => bcrypt.compare(clave, huella.replace(/^\$2y\$/, '$2b$')))
