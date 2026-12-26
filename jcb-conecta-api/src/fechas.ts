/**
 * Mientras conviven los dos sistemas, la base guarda la hora de Lima sin zona, como la escribe Laravel (D-40).
 * Perú no cambia de hora en el año: siempre son 5 horas menos que UTC.
 */
const DESFASE_LIMA = 5 * 3600_000

/** Texto de la base («2026-12-25 21:40:00») a ISO en UTC, con el mismo formato que responde Laravel. */
export function desdeBase(valor: string): string {
  const [fecha, resto = '00:00:00'] = valor.split(/[ T]/)
  const ms = Date.parse(`${fecha}T${resto.slice(0, 8)}Z`) + DESFASE_LIMA
  return new Date(ms).toISOString().replace(/\.\d+Z$/, '.000000Z')
}

/** Momento a texto en hora de Lima para guardarlo en la base. */
export function paraBase(momento: Date = new Date()): string {
  return new Date(momento.getTime() - DESFASE_LIMA).toISOString().slice(0, 19).replace('T', ' ')
}

export const enMinutos = (minutos: number) => new Date(Date.now() + minutos * 60_000)
