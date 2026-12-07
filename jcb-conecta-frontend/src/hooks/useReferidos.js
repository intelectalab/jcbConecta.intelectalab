import * as api from '../services/paneles'
import useOperacion from './useOperacion'

/** Programa de referidos (JCB): avance de cada referido y configuración de puntos y premios. */
export function useProgramaReferidos() {
  const { lista, ejecutar } = useOperacion(api.obtenerReferidos)
  return {
    lista,
    avanzar: (id, estado) => ejecutar(() => api.avanzarReferido(id, estado)),
    configurar: (datos) => ejecutar(() => api.configurarReferidos(datos)),
  }
}

/** Recomienda y gana (comprador y fabricante): recomendar empresas y canjear premios. */
export function useRecomienda() {
  const { lista, ejecutar } = useOperacion(api.obtenerRecomienda)
  return {
    lista,
    recomendar: (datos) => ejecutar(() => api.recomendarEmpresa(datos)),
    canjear: (premioId) => ejecutar(() => api.canjearPremio(premioId)),
  }
}
