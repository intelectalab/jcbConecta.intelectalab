import { listarOrdenes, obtenerPlanificacion } from '../services/ordenes'
import useListaPaginada from './useListaPaginada'

/**
 * Órdenes que ve la persona, por páginas, con desplegables, búsqueda, tarjetas y orden por columna.
 * tablero: en vez de una página trae las primeras de cada etapa y cuántas hay en total (`por_etapa`).
 */
export default function useOrdenes(config, tablero) {
  const lista = useListaPaginada(listarOrdenes, config, { tablero: tablero ? 1 : undefined })
  return { lista, f: lista.f }
}

/** Planificación de la producción: carga de los fabricantes y órdenes en curso, de la entrega más próxima a la más lejana. */
export function usePlanificacion(config) {
  return useListaPaginada(obtenerPlanificacion, config)
}
