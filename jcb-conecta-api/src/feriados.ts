import type { Base } from './base.ts'
import { sumarDias } from './fechas.ts'

const habil = (fecha: string, feriados: Set<string>) => ![0, 6].includes(new Date(fecha).getUTCDay()) && !feriados.has(fecha)
/** Cuenta los días hábiles que quedan después de una fecha. Lee los feriados una sola vez para toda una lista. */
export async function contadorHabiles(tx: Base, desde: string): Promise<(hasta: string) => number> {
  const feriados = new Set((await tx.filas('SELECT fecha FROM feriados WHERE deleted_at IS NULL AND fecha > $1', [desde])).map((f) => f.fecha as string))
  return (hasta) => {
    let n = 0
    for (let f = sumarDias(desde, 1); f <= hasta; f = sumarDias(f, 1)) if (habil(f, feriados)) n++
    return n
  }
}
/** P-60: días hábiles = lunes a viernes sin los feriados registrados en Configuración. El día de inicio no cuenta. */
export async function sumarHabiles(tx: Base, desde: string, dias: number): Promise<string> {
  const feriados = new Set((await tx.filas('SELECT fecha FROM feriados WHERE deleted_at IS NULL AND fecha BETWEEN $1 AND $2', [desde, sumarDias(desde, dias * 2 + 30)])).map((f) => f.fecha as string))
  let fecha = desde
  while (dias > 0) {
    fecha = sumarDias(fecha, 1)
    if (habil(fecha, feriados)) dias--
  }
  return fecha
}
