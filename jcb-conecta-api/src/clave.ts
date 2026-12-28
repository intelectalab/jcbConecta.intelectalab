import { comprobarClave } from './cifrado.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { contar, olvidar, segundosRestantes } from './limites.ts'
import type { Contexto } from './ruta.ts'

const INTENTOS = 5
const MINUTOS = 15
/**
 * E93: comprueba la contraseña de quien ya ingresó, con un tope de fallos por cuenta: una sesión robada no sirve para adivinarla.
 * Se cuenta antes de comparar para que varios envíos a la vez no pasen del tope.
 */
export async function claveCorrecta(c: Contexto, clave: unknown): Promise<boolean> {
  if (typeof clave !== 'string' || !clave) return false
  const contador = `clave-actual:${c.usuario.id}`
  if (await contar(contador, MINUTOS * 60) > INTENTOS) throw new ErrorApi(429, `Demasiados intentos con una contraseña incorrecta. Espera ${Math.max(1, Math.ceil((await segundosRestantes(contador)) / 60))} minutos.`)
  if (!(await comprobarClave(clave, c.usuario.password))) return false
  await olvidar(contador)
  return true
}
/** Para acciones delicadas: lee «password_actual» del cuerpo. */
export async function exigirClave(c: Contexto, falta: string): Promise<void> {
  const clave = (c.r.body as { password_actual?: unknown } | undefined)?.password_actual
  if (typeof clave !== 'string' || !clave) throw errorValidacion({ password_actual: falta })
  if (!(await claveCorrecta(c, clave))) throw errorValidacion({ password_actual: 'La contraseña no es correcta.' })
}
