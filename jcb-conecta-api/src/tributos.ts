import { ajustes, type Ajustes } from './ajustes.ts'
import { base } from './base.ts'
import { aEntero, aMonto, centavos, cociente, porciento } from './dinero.ts'

export const BASES: Record<string, string> = { mercaderia: 'Valor de la mercadería', cif: 'Valor en aduana (mercadería, flete y seguro)', cif_tributos: 'Valor en aduana más los tributos anteriores del país' }

/** Peso, flete y seguro referenciales (parámetros de costeo). El peso va en kilos; los montos, en centavos. */
export function logistica(cantidad: number, valor: number, a: Ajustes) {
  const gramos = centavos(cociente(BigInt(cantidad) * aEntero(a.decimal('costeo_kg_prenda', '0.28')), 10_000, 2))
  return { kg: gramos / 100, flete: centavos(cociente(BigInt(gramos) * aEntero(a.decimal('costeo_flete_kg', '4.2')), 1_000_000, 2)), seguro: porciento(valor, a.decimal('costeo_seguro_pct', '0.5')) }
}

/**
 * D-36 (V9): estimado de los impuestos de Perú y Venezuela con las tasas que define JCB. Es informativo: no cambia el total
 * de la orden ni lo que se paga a JCB. Sin tasas activas no hay estimado. El valor llega en centavos.
 */
export async function estimarImpuestos(valor: number, cantidad: number) {
  const tributos = await base.filas('SELECT * FROM tributos WHERE activo AND tasa IS NOT NULL ORDER BY pais, orden, id')
  if (!tributos.length || valor <= 0) return null
  const l = logistica(cantidad, valor, await ajustes())
  const cif = valor + l.flete + l.seguro
  const previos: Record<string, number> = {}
  let total = 0
  const lineas = tributos.map((t) => {
    const sobre = t.base === 'mercaderia' ? valor : t.base === 'cif' ? cif : cif + (previos[t.pais] ?? 0)
    const monto = porciento(sobre, t.tasa)
    previos[t.pais] = (previos[t.pais] ?? 0) + monto
    total += monto
    return { pais: t.pais, nombre: t.nombre, tasa: Number(t.tasa), base: aMonto(sobre), sobre: BASES[t.base], monto: aMonto(monto) }
  })
  return { mercaderia: aMonto(valor), flete: aMonto(l.flete), seguro: aMonto(l.seguro), valor_aduana: aMonto(cif), lineas, total: aMonto(total) }
}
