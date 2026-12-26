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
