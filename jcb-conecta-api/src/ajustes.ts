import { actualizar, base, transaccion, type Base } from './base.ts'
import { anotar } from './bitacora.ts'
import { errorValidacion } from './errores.ts'
import type { Contexto } from './ruta.ts'
import { esNumero } from './validar.ts'

/** Parámetros de negocio de «Configuración» y «Recomendaciones» (regla 5). Se leen de la base en cada solicitud. */
export interface Ajustes { numero(clave: string, porDefecto: number): number; decimal(clave: string, porDefecto: string): string; si(clave: string, porDefecto: boolean): boolean }

export async function ajustes(tx: Base = base): Promise<Ajustes> {
  const v = new Map((await tx.filas<{ clave: string; valor: string }>('SELECT clave, valor FROM configuracion')).map((f) => [f.clave, f.valor]))
  return {
    numero: (clave, d) => (v.has(clave) ? Number(v.get(clave)) : d),
    decimal: (clave, d) => v.get(clave) ?? d,
    si: (clave, d) => (v.has(clave) ? Number(v.get(clave)) !== 0 : d),
  }
}

const tipado = (tipo: string, valor: string) => (tipo === 'booleano' ? Number(valor) !== 0 : tipo === 'texto' ? valor : Number(valor))
/** Parámetros de una pantalla, agrupados. */
export async function agrupados(pantalla: string) {
  const grupos = new Map<string, object[]>()
  for (const { tipo, valor, minimo, maximo, ...p } of await base.filas(`SELECT c.clave, c.valor, c.tipo, c.grupo, c.etiqueta, c.descripcion, c.minimo, c.maximo, c.basico, u.name AS cambiado_por, CASE WHEN u.id IS NOT NULL THEN c.updated_at END AS cambiado_at
      FROM configuracion c LEFT JOIN users u ON u.id = c.updated_by WHERE c.pantalla = $1 ORDER BY c.orden, c.id`, [pantalla])) {
    grupos.set(p.grupo, [...(grupos.get(p.grupo) ?? []), { ...p, tipo, valor: tipado(tipo, valor), minimo: minimo === null ? null : Number(minimo), maximo: maximo === null ? null : Number(maximo) }])
  }
  return [...grupos].map(([grupo, parametros]) => ({ grupo, parametros }))
}

/** Parámetros que deben quedar en orden: el primero menor que el segundo, con los valores nuevos o los vigentes. */
const MENOR_QUE = [['capacidad_umbral_medio', 'capacidad_umbral_alto']] as const
/** Cambia varios parámetros a la vez: si uno no es válido no se guarda ninguno. Cada cambio queda en la bitácora. */
export async function guardarAjustes(tx: Base, c: Contexto, pantalla: string, valores: Record<string, unknown>): Promise<void> {
  const claves = Object.keys(valores)
  const p = new Map((await tx.filas('SELECT * FROM configuracion WHERE clave = ANY($1) ORDER BY id FOR UPDATE', [[...claves, ...MENOR_QUE.flat()]])).map((f) => [f.clave as string, f]))
  const errores: Record<string, string> = {}
  for (const [clave, v] of Object.entries(valores)) {
    const f = p.get(clave)
    const falla = (texto: string) => { errores[`valores.${clave}`] = texto }
    // E97: cada pantalla cambia solo sus parámetros.
    if (!f || f.pantalla !== pantalla) falla('El parámetro no existe.')
    else if (f.tipo === 'booleano') { if (![true, false, 0, 1, '0', '1'].includes(v as never)) falla(`El valor de «${f.etiqueta}» debe ser verdadero o falso.`) }
    else if (f.tipo === 'texto') { if (v !== null && typeof v === 'object') falla(`El valor de «${f.etiqueta}» debe ser un texto.`) }
    else if (!esNumero(v) || (f.tipo === 'entero' && !Number.isInteger(Number(v)))) falla(`El valor de «${f.etiqueta}» debe ser un número${f.tipo === 'entero' ? ' entero.' : '.'}`)
    else if ((f.minimo !== null && Number(v) < Number(f.minimo)) || (f.maximo !== null && Number(v) > Number(f.maximo))) falla(`El valor de «${f.etiqueta}» debe estar entre ${Number(f.minimo)} y ${Number(f.maximo)}.`)
  }
  for (const [menor, mayor] of MENOR_QUE) {
    const [a, b] = [p.get(menor), p.get(mayor)]
    if (!a || !b || !(menor in valores || mayor in valores)) continue
    if (Number(valores[menor] ?? a.valor) >= Number(valores[mayor] ?? b.valor)) errores[`valores.${menor in valores ? menor : mayor}`] ??= `«${a.etiqueta}» debe ser menor que «${b.etiqueta}».`
  }
  if (Object.keys(errores).length) throw errorValidacion(errores)
  const enPalabras = (v: string | number | boolean) => (v === true ? 'activado' : v === false ? 'desactivado' : String(v))
  for (const [clave, v] of Object.entries(valores)) {
    const f = p.get(clave)!
    const nuevo = f.tipo === 'booleano' ? String(Number(v)) : String(v ?? '')
    if (nuevo === f.valor) continue
    await actualizar(tx, 'configuracion', f.id, { valor: nuevo, updated_by: c.usuario.id })
    await anotar(tx, c, `Cambió «${f.etiqueta}» de ${enPalabras(tipado(f.tipo, f.valor))} a ${enPalabras(tipado(f.tipo, nuevo))}`, 'Configuración', ['Configuracion', f.id])
  }
}
export async function cambiarAjustes(c: Contexto, pantalla: string, valores: Record<string, unknown>): Promise<void> {
  await transaccion((tx) => guardarAjustes(tx, c, pantalla, valores))
}
