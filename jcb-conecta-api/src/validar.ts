import contrato from './contrato.json' with { type: 'json' }
import { errorValidacion } from './errores.ts'

/**
 * Validación con los mismos mensajes que Laravel (contrato.json los trae de lang/es/validation.php).
 * Cada regla devuelve la clave del mensaje que falló, o null si el valor es correcto.
 */
type Datos = Record<string, unknown>
type Fallo = { clave: string; valores?: Record<string, string | number> } | null
export type Regla = (valor: unknown, datos: Datos, campo: string) => Fallo | Promise<Fallo>
export interface Opciones { mensajes?: Record<string, string>; nombres?: Record<string, string> }

const vacio = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && !v.length)

export const obligatorio: Regla = (v) => (vacio(v) ? { clave: 'required' } : null)
export const texto: Regla = (v) => (typeof v === 'string' ? null : { clave: 'string' })
export const lista: Regla = (v) => (Array.isArray(v) || (typeof v === 'object' && v !== null) ? null : { clave: 'array' })
export const booleano: Regla = (v) => ([true, false, 0, 1, '0', '1'].includes(v as never) ? null : { clave: 'boolean' })
export const aceptado: Regla = (v) => (['yes', 'on', '1', 1, true, 'true'].includes(v as never) ? null : { clave: 'accepted' })
export const correo: Regla = (v) => (typeof v === 'string' && /^[^\s@,;<>()[\]\\]+@[^\s@,;<>()[\]\\]+$/.test(v) && !/\.\.|^\.|\.@/.test(v) ? null : { clave: 'email' })
export const confirmado: Regla = (v, d, campo) => (d[`${campo}_confirmation`] === v ? null : { clave: 'confirmed' })
export const maximo = (n: number): Regla => (v) => (typeof v === 'string' && [...v].length > n ? { clave: 'max.string', valores: { max: n } } : null)
export const uno = (valores: readonly string[]): Regla => (v) => (valores.includes(String(v)) ? null : { clave: 'in' })
export const distinto = (otro: string): Regla => (v, d) => (v !== d[otro] ? null : { clave: 'different', valores: { other: nombre(otro) } })

/** Contraseña nueva: 10 caracteres o más, con letras, números y símbolos. */
export const claveNueva: Regla[] = [obligatorio, texto, confirmado]
export function faltasDeClave(v: unknown): Fallo[] {
  if (typeof v !== 'string') return []
  const f: Fallo[] = []
  if ([...v].length < 10) f.push({ clave: 'min.string', valores: { min: 10 } })
  if (!/\p{L}/u.test(v)) f.push({ clave: 'password.letters' })
  if (!/[\p{Z}\p{S}\p{P}]/u.test(v)) f.push({ clave: 'password.symbols' })
  if (!/\p{N}/u.test(v)) f.push({ clave: 'password.numbers' })
  return f
}

function nombre(campo: string, propios: Record<string, string> = {}): string {
  return propios[campo] ?? (contrato.validacion.nombres as Record<string, string>)[campo] ?? campo.replaceAll('_', ' ')
}

export function mensaje(campo: string, fallo: NonNullable<Fallo>, o: Opciones = {}): string {
  const plantilla = o.mensajes?.[`${campo}.${fallo.clave.split('.')[0]}`] ?? (contrato.validacion.mensajes as Record<string, string>)[fallo.clave]
  if (!plantilla) throw new Error(`Falta el mensaje de validación «${fallo.clave}».`)
  return Object.entries({ attribute: nombre(campo, o.nombres), ...fallo.valores }).reduce((t, [k, v]) => t.replaceAll(`:${k}`, String(v)), plantilla)
}

/** Revisa los campos y devuelve solo los declarados. Lanza 422 con todos los errores a la vez. */
export async function validar(cuerpo: unknown, reglas: Record<string, Regla[]>, o: Opciones & { clave?: string } = {}): Promise<Datos> {
  const datos: Datos = cuerpo && typeof cuerpo === 'object' && !Array.isArray(cuerpo) ? { ...(cuerpo as Datos) } : {}
  // Igual que Laravel: se quitan los espacios de los extremos, salvo en las contraseñas, y el texto vacío es «sin dato».
  for (const [k, v] of Object.entries(datos)) {
    if (typeof v !== 'string') continue
    const limpio = k.startsWith('password') ? v : v.trim()
    datos[k] = limpio === '' ? null : limpio
  }
  const errores: Record<string, string[]> = {}
  const limpios: Datos = {}
  for (const [campo, suyas] of Object.entries(reglas)) {
    const v = datos[campo]
    const fallos: NonNullable<Fallo>[] = []
    if (vacio(v) && suyas.includes(obligatorio)) fallos.push({ clave: 'required' })
    else if (!vacio(v) || suyas.includes(aceptado)) {
      for (const r of suyas) { const f = await r(v, datos, campo); if (f) fallos.push(f) }
      if (o.clave === campo) fallos.push(...faltasDeClave(v).filter((f) => f !== null))
    }
    if (fallos.length) errores[campo] = fallos.map((f) => mensaje(campo, f, o))
    else if (v !== undefined) limpios[campo] = v
  }
  if (Object.keys(errores).length) throw errorValidacion(errores)
  return limpios
}
