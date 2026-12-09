import { useState } from 'react'
import { buscarCatalogo, listarFabricantesVerificados, listarFavoritos, listarRecomendados } from '../services/catalogo'
import useBuscador from './useBuscador'
import useRecurso from './useRecurso'

const INICIAL = { categoria_id: '', fabricante_id: '', precio_max: '', orden: 'recomendados' }

/**
 * Catálogo con los filtros del servidor: texto, categoría, fabricante, precio máximo y orden.
 * Los favoritos se filtran en la pantalla con una tarjeta (cada producto trae «favorito»).
 */
export default function useCatalogo() {
  const buscador = useBuscador()
  const [filtros, setFiltros] = useState(INICIAL)
  const params = { ...filtros, q: buscador.aplicado || undefined }
  const clave = JSON.stringify(params)
  const recurso = useRecurso(() => buscarCatalogo(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined))), [clave])

  const marcarFavorito = (id, valor) => recurso.setDatos((d) => d && ({ ...d, productos: d.productos.map((p) => (p.id === id ? { ...p, favorito: valor } : p)) }))
  // Filtros del servidor en uso (el orden no cuenta como filtro).
  const activos = ['categoria_id', 'fabricante_id', 'precio_max'].filter((k) => filtros[k] !== '').length + (buscador.texto.trim() ? 1 : 0)

  return {
    ...recurso, buscador, filtros, productos: recurso.datos?.productos ?? [], activos, marcarFavorito,
    cambiar: (k, v) => setFiltros((f) => ({ ...f, [k]: v })),
    limpiar: () => { setFiltros((f) => ({ ...INICIAL, orden: f.orden })); buscador.setTexto('') },
  }
}

/** Favoritos del comprador. */
export function useFavoritos() {
  return useRecurso(listarFavoritos)
}

/** Productos recomendados para el comprador. */
export function useRecomendados() {
  return useRecurso(listarRecomendados)
}

/** Fabricantes verificados por JCB. */
export function useFabricantesVerificados() {
  return useRecurso(listarFabricantesVerificados)
}
