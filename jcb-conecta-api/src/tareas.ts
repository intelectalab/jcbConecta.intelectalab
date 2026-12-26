import { aparte, base, transaccion, type Base } from './base.ts'
import type { Actor } from './bitacora.ts'
import { vencerCotizaciones } from './cotizaciones.ts'
import { paraBase } from './fechas.ts'
import { vencerPlanes } from './membresias.ts'
import { vencerPublicidad } from './publicidad.ts'
import { vencerPremios } from './referidos.ts'

/**
 * Tareas programadas, en hora de Lima. Cada una corre una vez por hora o por día aunque haya varios servidores: el turno queda anotado en
 * la base. Si el servidor estuvo apagado a su hora, corre al encenderse. Si falla, no se anota y se intenta de nuevo al minuto siguiente.
 */
const SISTEMA: Actor = { r: { ip: '127.0.0.1' } }
export interface Tarea { clave: string; cada: 'hora' | 'dia'; desde?: string; hacer: () => Promise<unknown> }
export const TAREAS: Tarea[] = [
  { clave: 'cotizaciones', cada: 'hora', hacer: () => vencerCotizaciones(SISTEMA) },
  { clave: 'premios', cada: 'dia', desde: '00:10', hacer: () => vencerPremios(SISTEMA) },
  // Después de los premios, para que un premio vencido no se cruce con el plan pagado.
  { clave: 'membresias', cada: 'dia', desde: '00:20', hacer: () => vencerPlanes(SISTEMA) },
  { clave: 'publicidad', cada: 'dia', desde: '00:20', hacer: () => vencerPublicidad() },
]

/** Corre las tareas que tocan y devuelve sus claves. */
export async function correrTareas(ahora = paraBase(), tareas = TAREAS): Promise<string[]> {
  const hechas: string[] = []
  for (const t of tareas) {
    if (t.desde && ahora.slice(11, 16) < t.desde) continue
    const turno = ahora.slice(0, t.cada === 'dia' ? 10 : 13)
    try {
      if (await conTurno(t.clave, turno, t.hacer)) hechas.push(t.clave)
    } catch (e) {
      console.error(`La tarea «${t.clave}» falló:`, (e as Error).message)
    }
  }
  return hechas
}
const anotado = (tx: Base, clave: string, turno: string) => tx.una('SELECT 1 FROM tareas_hechas WHERE clave = $1 AND turno = $2', [clave, turno])
async function conTurno(clave: string, turno: string, hacer: () => Promise<unknown>): Promise<boolean> {
  if (await anotado(base, clave, turno)) return false
  return transaccion(async (tx) => {
    // El bloqueo se suelta al terminar: otro servidor no la corre a la vez.
    const { libre } = (await tx.una('SELECT pg_try_advisory_xact_lock(hashtext($1)) AS libre', [`tarea:${clave}`]))!
    if (!libre || await anotado(tx, clave, turno)) return false
    await aparte(hacer)
    await tx.ejecutar('INSERT INTO tareas_hechas (clave, turno, hecha_at) VALUES ($1, $2, $3)', [clave, turno, paraBase()])
    return true
  })
}

/** Revisa cada minuto. Devuelve cómo detenerlas. */
export function programarTareas(): () => Promise<void> {
  let enCurso: Promise<unknown> = Promise.resolve()
  let libre = true
  const revisar = () => {
    if (!libre) return
    libre = false
    enCurso = correrTareas().finally(() => { libre = true })
  }
  revisar()
  const reloj = setInterval(revisar, 60_000)
  return async () => { clearInterval(reloj); await enCurso }
}
