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

/** Día en Lima («2026-12-25») de un momento ISO, o el mismo texto si ya es solo una fecha. */
export const dia = (v: string): string => (v.length === 10 ? v : paraBase(new Date(v)).slice(0, 10))
export const diaONulo = (v: string | null | undefined): string | null => (v ? dia(v) : null)
export const hoy = () => paraBase().slice(0, 10)
export const sumarDias = (fecha: string, n: number) => new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10)
/** Días de una fecha a otra; negativo si la segunda es anterior. */
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
/** «25/12/2026» */
export const enTexto = (fecha: string) => dia(fecha).split('-').reverse().join('/')
/** «2026-12-25T14:00:28-05:00» */
export const conZona = (iso: string) => `${paraBase(new Date(iso)).replace(' ', 'T')}-05:00`
/** Meses calendario sin pasarse de mes: del 31 de enero, un mes después es el 28 de febrero. */
export function sumarMeses(fecha: string, n: number): string {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number]
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10)
}
