import * as api from '../services/catalogo'
import { celebrar } from '../utils/celebrar'
import useListaPaginada from './useListaPaginada'
import useOperacion, { useAcciones } from './useOperacion'

/** Moderación del catálogo (JCB): pendientes, todos los productos y publicar o rechazar. */
export function useModeracion(config) {
  const lista = useListaPaginada(api.listarModeracion, config)
  const { ejecutar } = useAcciones(lista.recargar)
  /** Publica o rechaza el producto. Devuelve true si salió bien. */
  const moderar = async (id, decision, motivo) => {
    const { ok } = await ejecutar(() => api.moderarProducto(id, decision, motivo))
    if (ok && decision === 'publicar') celebrar()
    return ok
  }
  return { ...lista, moderar }
}

/** Sistema de recomendaciones (JCB): pesos del algoritmo y vista previa para un comprador. */
export function useRecomendacionesAdmin(compradorId) {
  const { lista, ejecutar } = useOperacion(() => api.obtenerRecomendaciones(compradorId), [compradorId])
  /** Guarda los pesos editados. Devuelve true si salió bien. */
  const guardarPesos = async (valores) => (await ejecutar(() => api.guardarPesos(valores))).ok
  return { ...lista, guardarPesos }
}
