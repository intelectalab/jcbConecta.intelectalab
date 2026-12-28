import contrato from './contrato.json' with { type: 'json' }
import { errorValidacion } from './errores.ts'
import { hoy } from './fechas.ts'
import { Archivo } from './formulario.ts'

/**
 * Validación con los mismos mensajes que Laravel (contrato.json los trae de lang/es/validation.php).
 * Cada regla devuelve la clave del mensaje que falló (o un texto propio), o null si el valor es correcto.
 */
export type Datos = Record<string, any>
type Fallo = { clave: string; valores?: Record<string, string | number> } | { texto: string } | null
export type Regla = (valor: unknown, datos: Datos, campo: string) => Fallo | Promise<Fallo>
export interface Opciones { mensajes?: Record<string, string>; nombres?: Record<string, string> }

export const vacio = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && !v.length)
export const esNumero = (v: unknown) => typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,3})?$/i.test(v.trim())
export const si = (v: unknown) => [true, 1, '1'].includes(v as never)
const largo = (v: unknown) => (typeof v === 'string' ? [...v].length : Array.isArray(v) ? v.length : 0)

/** E83: una lista también puede llegar como objeto («{0: …, 1: …}»): se cuentan igual sus elementos. */
const elementos = (v: unknown) => (typeof v === 'object' && v !== null ? Object.keys(v).length : null)

/** Reglas que también se revisan cuando el dato no llega. */
const SIN_DATO = new WeakSet<Regla>()
const sinDato = (r: Regla): Regla => { SIN_DATO.add(r); return r }

export const obligatorio = sinDato((v) => (vacio(v) ? { clave: 'required' } : null))
export const obligatorioSi = (condicion: (d: Datos) => boolean) => sinDato((v, d) => (vacio(v) && condicion(d) ? { clave: 'required' } : null))
export const obligatorioCuando = (otro: string, valor: string) => sinDato((v, d) => (vacio(v) && d[otro] === valor ? { clave: 'required_if', valores: { other: nombre(otro), value: valor } } : null))
/** Obligatorio si llegó alguno de los otros campos. */
export const obligatorioCon = (...otros: string[]) => sinDato((v, d) => (vacio(v) && otros.some((o) => !vacio(d[o])) ? { clave: 'required_with', valores: { values: otros.map((o) => nombre(o)).join(' / ') } } : null))
/** Obligatorio si falta el otro campo. */
export const obligatorioSin = (otro: string) => sinDato((v, d) => (vacio(v) && vacio(d[otro]) ? { clave: 'required_without', valores: { values: nombre(otro) } } : null))
export const aceptado = sinDato((v) => (['yes', 'on', '1', 1, true, 'true'].includes(v as never) ? null : { clave: 'accepted' }))
export const prohibido: Regla = () => ({ clave: 'prohibited' })
export const texto: Regla = (v) => (typeof v === 'string' ? null : { clave: 'string' })
export const lista: Regla = (v) => (typeof v === 'object' && v !== null && !(v instanceof Archivo) ? null : { clave: 'array' })
export const booleano: Regla = (v) => ([true, false, 0, 1, '0', '1'].includes(v as never) ? null : { clave: 'boolean' })
export const numerico: Regla = (v) => (esNumero(v) ? null : { clave: 'numeric' })
export const entero: Regla = (v) => ((typeof v === 'number' || (typeof v === 'string' && /^[+-]?(0|[1-9]\d*)$/.test(v))) && Number.isSafeInteger(Number(v)) ? null : { clave: 'integer' })
export const correo: Regla = (v) => (typeof v === 'string' && /^[^\s@,;<>()[\]\\]+@[^\s@,;<>()[\]\\]+$/.test(v) && !/\.\.|^\.|\.@/.test(v) ? null : { clave: 'email' })
export const confirmado: Regla = (v, d, campo) => (d[`${campo}_confirmation`] === v ? null : { clave: 'confirmed' })
export const maximo = (n: number): Regla => (v) => {
  if (v instanceof Archivo) return v.tamano > n * 1024 ? { clave: 'max.file', valores: { max: n } } : null
  const cuantos = elementos(v)
  return (cuantos ?? largo(v)) > n ? { clave: cuantos === null ? 'max.string' : 'max.array', valores: { max: n } } : null
}
/** Mínimo de letras de un texto o de elementos de una lista. */
export const minimo = (n: number): Regla => (v) => (largo(v) < n ? { clave: Array.isArray(v) ? 'min.array' : 'min.string', valores: { min: n } } : null)
const esFecha = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(`${v.slice(0, 10)}T00:00:00Z`).toISOString().startsWith(v.slice(0, 10))
export const fecha: Regla = (v) => (esFecha(v) ? null : { clave: 'date' })
export const desdeHoy: Regla = (v) => (esFecha(v) && v.slice(0, 10) >= hoy() ? null : { clave: 'after_or_equal', valores: { date: 'today' } })
export const hastaHoy: Regla = (v) => (esFecha(v) && v.slice(0, 10) <= hoy() ? null : { clave: 'before_or_equal', valores: { date: 'today' } })
/** No anterior a otro campo de fecha; sin ese otro dato no hay nada que comparar. */
export const noAntesDe = (otro: string): Regla => (v, d) => (!esFecha(d[otro]) || (esFecha(v) && v >= d[otro]) ? null : { clave: 'after_or_equal', valores: { date: nombre(otro) } })
export const noCero: Regla = (v) => (Number(v) === 0 ? { clave: 'not_in' } : null)
const medida = (v: unknown) => (esNumero(v) ? Number(v) : largo(v))
export const hasta = (n: number): Regla => (v) => (medida(v) > n ? { clave: 'max.numeric', valores: { max: n } } : null)
export const desde = (n: number): Regla => (v) => (medida(v) < n ? { clave: 'min.numeric', valores: { min: n } } : null)
export const entre = (min: number, max: number): Regla => (v) => (medida(v) < min || medida(v) > max ? { clave: 'between.numeric', valores: { min, max } } : null)
export const mayorQue = (n: number): Regla => (v) => (esNumero(v) && Number(v) > n ? null : { clave: 'gt.numeric', valores: { value: n } })
/** E95: menos de un centavo se redondea a cero. */
export const montoMinimo: Regla = (v) => (!esNumero(v) || Number(v) <= 0 ? { clave: 'gt.numeric', valores: { value: 0 } } : Number(v) < 0.01 ? { texto: 'El monto mínimo es US$ 0.01.' } : null)
export const formato = (r: RegExp): Regla => (v) => ((typeof v === 'string' || typeof v === 'number') && r.test(String(v)) ? null : { clave: 'regex' })
export const uno = (valores: readonly string[]): Regla => (v) => (typeof v !== 'object' && valores.includes(String(v)) ? null : { clave: 'in' })
export const distinto = (otro: string): Regla => (v, d) => (v !== d[otro] ? null : { clave: 'different', valores: { other: nombre(otro) } })
/** El valor debe existir (o no estar repetido) según una consulta. */
export const existe = (buscar: (v: any) => Promise<unknown>): Regla => async (v) => (typeof v !== 'object' && await buscar(v) ? null : { clave: 'exists' })
export const unico = (buscar: (v: any) => Promise<unknown>): Regla => async (v) => (typeof v === 'string' && await buscar(v) ? { clave: 'unique' } : null)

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

function nombre(campo: string, propios: Record<string, string> = {}, patron = campo): string {
  return propios[campo] ?? propios[patron] ?? (contrato.validacion.nombres as Record<string, string>)[campo] ?? campo.replaceAll('_', ' ')
}

export function mensaje(campo: string, fallo: NonNullable<Fallo>, o: Opciones = {}, patron = campo): string {
  if ('texto' in fallo) return fallo.texto
  const regla = fallo.clave.split('.')[0]
  const plantilla = o.mensajes?.[`${campo}.${regla}`] ?? o.mensajes?.[`${patron}.${regla}`] ?? (contrato.validacion.mensajes as Record<string, string>)[fallo.clave]
  if (!plantilla) throw new Error(`Falta el mensaje de validación «${fallo.clave}».`)
  return Object.entries({ attribute: nombre(campo, o.nombres, patron), ...fallo.valores }).reduce((t, [k, v]) => t.replaceAll(`:${k}`, String(v)), plantilla)
}

/** Igual que Laravel: se quitan los espacios de los extremos, salvo en las contraseñas, y el texto vacío es «sin dato». */
function limpiar(v: unknown, campo = ''): unknown {
  if (typeof v === 'string') return (campo.startsWith('password') ? v : v.trim()) || null
  if (Array.isArray(v)) return v.map((x) => limpiar(x))
  if (v && typeof v === 'object' && !(v instanceof Archivo)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpiar(x, k)]))
  return v
}

/** «variantes.*.color» se revisa en cada elemento de la lista; sin lista no hay nada que revisar. */
function valores(datos: Datos, patron: string): [campo: string, valor: unknown][] {
  const [raiz, , sub] = patron.split('.')
  if (!patron.includes('*')) return [[patron, datos[patron]]]
  const de = datos[raiz!]
  if (!de || typeof de !== 'object' || de instanceof Archivo) return []
  return Object.entries(de).map(([i, x]) => (sub ? [`${raiz}.${i}.${sub}`, x && typeof x === 'object' ? (x as Datos)[sub] : undefined] : [`${raiz}.${i}`, x]))
}

/** Revisa los campos y devuelve solo los declarados. Lanza 422 con todos los errores a la vez. */
export async function validar(cuerpo: unknown, reglas: Record<string, Regla[]>, o: Opciones & { clave?: string } = {}): Promise<Datos> {
  const datos = (cuerpo && typeof cuerpo === 'object' && !Array.isArray(cuerpo) ? limpiar(cuerpo) : {}) as Datos
  const errores: Record<string, string[]> = {}
  const limpios: Datos = {}
  for (const [patron, suyas] of Object.entries(reglas)) {
    for (const [campo, v] of valores(datos, patron)) {
      const fallos: NonNullable<Fallo>[] = []
      const faltaObligatorio = vacio(v) && suyas.includes(obligatorio)
      const aplican = faltaObligatorio ? [obligatorio] : vacio(v) && !Array.isArray(v) ? suyas.filter((r) => SIN_DATO.has(r)) : suyas
      for (const r of aplican) { const f = await r(v, datos, campo); if (f) fallos.push(f) }
      if (o.clave === campo && !vacio(v)) fallos.push(...faltasDeClave(v).filter((f) => f !== null))
      if (fallos.length) errores[campo] = fallos.map((f) => mensaje(campo, f, o, patron))
      else if (v !== undefined && campo === patron) limpios[campo] = v
    }
  }
  if (Object.keys(errores).length) throw errorValidacion(errores)
  return limpios
}
