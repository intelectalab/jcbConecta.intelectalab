import * as api from '../services/paneles'
import useListaPaginada from './useListaPaginada'
import useRecurso from './useRecurso'

/** Centro de control (JCB): indicadores y alertas de la operación, por páginas. */
export function useCentroControl(config) {
  return useListaPaginada(api.obtenerCentroControl, config)
}

/** Inicio del usuario: resumen según su tipo de empresa. */
export function useInicio() {
  return useRecurso(api.obtenerInicio)
}

/** Reportes del rango de fechas indicado (vacío = sin límite). */
export function useReportes(desde, hasta) {
  const r = useRecurso(() => api.obtenerReportes(desde, hasta), [desde, hasta])
  return { ...r, conDetalle: () => api.obtenerReportes(desde, hasta, true) }
}
