import { base, type Base } from './base.ts'
import { cifrar, descifrar } from './cifrado.ts'
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'
import { paraBase } from './fechas.ts'
import { contar, intentos, olvidar, segundosRestantes } from './limites.ts'
import { cerrarTemporales } from './sesion.ts'
import { direccionQr, nuevoSecreto, verificarCodigo } from './totp.ts'
import type { Usuario } from './usuario.ts'

/** Crea el secreto, o reutiliza el que todavía no se confirmó, y devuelve los datos para configurar la app. */
export async function prepararConfiguracion(u: Usuario) {
  let secreto = u.two_factor_secret && !u.two_factor_confirmado_at ? descifrar(u.two_factor_secret) : null
  if (!secreto) {
    secreto = nuevoSecreto()
    await base.ejecutar('UPDATE users SET two_factor_secret = $2, two_factor_confirmado_at = NULL, updated_at = $3 WHERE id = $1', [u.id, cifrar(secreto), paraBase()])
  }
  return { secreto, otpauth: direccionQr(config.nombre, u.email, secreto) }
}

/** E11: tras 5 fallos se bloquea un tiempo y se anulan los tokens temporales; un código aceptado no sirve otra vez. */
export async function verificar(u: Usuario, codigo: string): Promise<boolean> {
  const clave = `dos-pasos:${u.id}`
  const { dosPasosMaxIntentos: max, dosPasosBloqueoMinutos: minutos } = config.seguridad
  if ((await intentos(clave)) >= max) {
    throw new ErrorApi(429, `Demasiados códigos incorrectos. Espera ${Math.ceil((await segundosRestantes(clave)) / 60)} minutos e ingresa de nuevo.`)
  }
  const limpio = codigo.replace(/\s+/g, '')
  const paso = u.two_factor_secret && /^\d{6}$/.test(limpio) ? verificarCodigo(descifrar(u.two_factor_secret), limpio, u.two_factor_ultimo_paso) : null
  // La condición evita que dos envíos simultáneos usen el mismo código.
  const usado = paso !== null && (await base.ejecutar(
    'UPDATE users SET two_factor_ultimo_paso = $2 WHERE id = $1 AND (two_factor_ultimo_paso IS NULL OR two_factor_ultimo_paso < $2)', [u.id, paso])) === 1
  if (!usado) {
    if ((await contar(clave, minutos * 60)) >= max) await cerrarTemporales(u.id)
    return false
  }
  await olvidar(clave)
  return true
}

export const confirmar = (tx: Base, u: Usuario) => tx.ejecutar('UPDATE users SET two_factor_confirmado_at = $2, updated_at = $2 WHERE id = $1', [u.id, paraBase()])
export const desactivar = (tx: Base, u: Usuario) =>
  tx.ejecutar('UPDATE users SET two_factor_secret = NULL, two_factor_confirmado_at = NULL, updated_at = $2 WHERE id = $1', [u.id, paraBase()])
