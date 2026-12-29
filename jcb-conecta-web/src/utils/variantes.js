export const listaSeparada = (texto) => [...new Set(texto.split(',').map((x) => x.trim()).filter(Boolean))]

/** Convierte el estado del editor de variantes en la lista que espera la API. */
export function variantesParaApi(valor) {
  const colores = listaSeparada(valor.colores)
  const tallas = listaSeparada(valor.tallas)
  return colores.flatMap((c) => tallas.map((t) => ({ color: c, talla: t, stock: Number(valor.stock[`${c}|${t}`] ?? 0) || 0 })))
}

/** Muestra de los colores más comunes de las prendas; los demás se ven sin muestra. */
const COLORES = {
  negro: '#111827', blanco: '#ffffff', gris: '#9ca3af', plomo: '#6b7280', azul: '#1d4ed8', celeste: '#7dd3fc', marino: '#1e3a5f', rojo: '#dc2626',
  vino: '#7f1d1d', guinda: '#7f1d1d', rosado: '#f9a8d4', rosa: '#f9a8d4', fucsia: '#db2777', verde: '#15803d', amarillo: '#facc15', mostaza: '#ca8a04',
  naranja: '#f97316', morado: '#7e22ce', lila: '#c4b5fd', beige: '#e7d8c0', crema: '#f5efe0', marron: '#78350f', camel: '#c19a6b',
}
export const colorPrenda = (nombre) => {
  const palabras = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)
  return COLORES[palabras.findLast((p) => COLORES[p])] ?? null
}
