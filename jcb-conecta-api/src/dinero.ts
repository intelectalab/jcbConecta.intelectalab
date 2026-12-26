/** Cálculos de dinero en enteros exactos, nunca en flotante. Los montos llegan de la base como texto («12.50»). */
const ESCALA = 10_000n
const CIEN = 100n * ESCALA

/** «18.5» a 185000 (cuatro decimales). */
export function aEntero(valor: string | number, decimales = 4): bigint {
  const [, signo, enteros, resto = ''] = /^([+-]?)(\d*)\.?(\d*)$/.exec(String(valor).trim()) ?? []
  if (enteros === undefined) throw new Error(`Monto no válido: ${valor}`)
  const n = BigInt((enteros || '0') + resto.slice(0, decimales).padEnd(decimales, '0'))
  return signo === '-' ? -n : n
}
/** División con redondeo de mitad hacia arriba, para montos positivos. */
const dividir = (a: bigint, b: bigint) => (2n * a + b) / (2n * b)
const aNumero = (centavos: bigint) => Number(centavos) / 100

/** Regla 7: el precio se muestra siempre sin impuesto. */
export const sinImpuesto = (precio: string, incluye: boolean, tasa: string): number =>
  aNumero(incluye ? dividir(aEntero(precio, 2) * CIEN, CIEN + aEntero(tasa)) : aEntero(precio, 2))
export const conDescuento = (precio: number, porcentaje: string): number =>
  aNumero(dividir(aEntero(precio.toFixed(2), 2) * (CIEN - aEntero(porcentaje)), CIEN))
export const miles = (n: number) => n.toLocaleString('en-US')

/** Montos en centavos enteros: así se suman y comparan sin error de redondeo. «12.50» es 1250. */
export function centavos(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0
  return /e/i.test(String(v)) ? Math.round(Number(v) * 100) : Number(redondear(String(v)))
}
/** Texto con más de dos decimales: mitad hacia arriba. */
function redondear(v: string): bigint {
  const n = aEntero(v, 6)
  return n < 0n ? -dividir(-n, ESCALA) : dividir(n, ESCALA)
}
export const aMonto = (c: number) => c / 100
/** Suma en centavos de un campo de varias filas. */
export const sumar = <T>(filas: T[], campo: (f: T) => string | number | null) => filas.reduce((t, f) => t + centavos(campo(f)), 0)
/** Porcentaje de un monto en centavos. El porcentaje admite cuatro decimales. */
export const porciento = (c: number, porcentaje: string | number): number => Number(dividir(BigInt(c) * aEntero(porcentaje), CIEN))
/** a / b con los decimales pedidos. Los dos deben ser enteros y b mayor que cero. */
export function cociente(a: number | bigint, b: number | bigint, decimales: number): number {
  const n = BigInt(a) * 10n ** BigInt(decimales)
  const r = n < 0n ? -dividir(-n, BigInt(b)) : dividir(n, BigInt(b))
  return Number(r) / 10 ** decimales
}
/** «US$ 1,234.50», igual en avisos, bitácora y mensajes (E25). */
export const dolares = (c: number) => `US$ ${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
/** Porcentaje como número para la pantalla. */
export const numero = (v: string | number | null) => (v === null ? null : Number(v))
