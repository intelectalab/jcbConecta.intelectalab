import type { Base } from './base.ts'
import { sumarDias } from './fechas.ts'

/** P-60: días hábiles = lunes a viernes sin los feriados registrados en Configuración. El día de inicio no cuenta. */
export async function sumarHabiles(tx: Base, desde: string, dias: number): Promise<string> {
  const feriados = new Set((await tx.filas('SELECT fecha FROM feriados WHERE deleted_at IS NULL AND fecha BETWEEN $1 AND $2', [desde, sumarDias(desde, dias * 2 + 30)])).map((f) => f.fecha))
  let fecha = desde
  while (dias > 0) {
    fecha = sumarDias(fecha, 1)
    const semana = new Date(fecha).getUTCDay()
    if (semana !== 0 && semana !== 6 && !feriados.has(fecha)) dias--
  }
  return fecha
}
