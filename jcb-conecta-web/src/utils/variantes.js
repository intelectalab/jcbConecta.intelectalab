export const listaSeparada = (texto) => [...new Set(texto.split(',').map((x) => x.trim()).filter(Boolean))]

/** Convierte el estado del editor de variantes en la lista que espera la API. */
export function variantesParaApi(valor) {
  const colores = listaSeparada(valor.colores)
  const tallas = listaSeparada(valor.tallas)
  return colores.flatMap((c) => tallas.map((t) => ({ color: c, talla: t, stock: Number(valor.stock[`${c}|${t}`] ?? 0) || 0 })))
}
