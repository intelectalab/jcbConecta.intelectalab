import * as api from '../services/paneles'
import useOperacion from './useOperacion'

/** Ayuda y soporte: primeros pasos y tickets (abrir, responder y cerrar). */
export function useAyuda() {
  const { lista, ejecutar } = useOperacion(api.obtenerAyuda)
  return {
    lista,
    alternarPaso: (paso) => ejecutar(() => api.alternarPaso(paso)),
    abrirTicket: (datos) => ejecutar(() => api.abrirTicket(datos)),
    responderTicket: (id, mensaje) => ejecutar(() => api.responderTicket(id, mensaje)),
    cerrarTicket: (id) => ejecutar(() => api.cerrarTicket(id)),
  }
}

/** Comunicados (JCB): historial y envío de avisos a la red. */
export function useComunicados() {
  const { lista, ejecutar } = useOperacion(api.obtenerComunicados)
  return { lista, enviar: (datos) => ejecutar(() => api.enviarComunicado(datos)) }
}
