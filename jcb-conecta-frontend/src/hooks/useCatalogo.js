import { useState } from 'react'
import { buscarCatalogo, listarFabricantesVerificados, listarFavoritos, listarRecomendados } from '../services/catalogo'
import useBuscador from './useBuscador'
import useRecurso from './useRecurso'

const INICIAL = { categoria_id: '', fabricante_id: '', precio_max: '', solo_favoritos: false, orden: 'recomendados' }

/** Catálogo con filtros del prototipo. */
export default function useCatalogo() {
  const buscador = useBuscador()
  const [filtros, setFiltros] = useState(INICIAL)
  const params = { ...filtros, q: buscador.aplicado || undefined, solo_favoritos: filtros.solo_favoritos ? 1 : undefined }
  const clave = JSON.stringify(params)
  const recurso = useRecurso(() => buscarCatalogo(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined))), [clave])

  const marcarFavorito = (id, valor) => recurso.setDatos((d) => d && ({
    ...d,
    productos: filtros.solo_favoritos && !valor ? d.productos.filter((p) => p.id !== id) : d.productos.map((p) => (p.id === id ? { ...p, favorito: valor } : p)),
  }))

  return { ...recurso, buscador, filtros, productos: recurso.datos?.productos ?? [], cambiar: (k, v) => setFiltros((f) => ({ ...f, [k]: v })), marcarFavorito }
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
