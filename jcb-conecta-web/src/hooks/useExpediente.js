import { useCallback } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/ordenes'
import { celebrar } from '../utils/celebrar'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Expediente 360° de una orden y sus acciones. Cada acción recarga el expediente. */
export default function useExpediente(id) {
  const exp = useRecurso(() => api.detalleOrden(id), [id])

  /** Ejecuta la acción, avisa y recarga. Devuelve true si salió bien (los modales se cierran con eso). */
  const ejecutar = useCallback(async (fn) => {
    try {
      const r = await fn()
      toast.success(r.message)
      await exp.recargar()
      return true
    } catch (e) {
      toast.error(mensajeError(e))
      return false
    }
  }, [exp])

  return {
    exp,
    marcarHito: async (numero) => { const ok = await ejecutar(() => api.marcarHito(id, numero)); if (ok && numero === 6) celebrar(); return ok },
    aceptarTerminos: () => ejecutar(() => api.aceptarTerminos(id)),
    subirEvidencia: (archivo) => ejecutar(() => api.subirEvidencia(id, archivo)),
    calificar: (estrellas, comentario) => ejecutar(() => api.calificarOrden(id, estrellas, comentario)),
    registrarSaldo: (datos) => ejecutar(() => api.registrarSaldo(id, datos)),
    resolverSaldo: (accion, motivo) => ejecutar(() => api.resolverSaldo(id, accion, motivo)),
    registrarAnticipo: (datos) => ejecutar(() => api.registrarAnticipo({ ...datos, orden_id: id })),
    abrirDocumento: async (doc) => {
      try {
        if (doc.tipo === 'anticipo') await api.abrirComprobante(doc.anticipo_id, doc.nombre)
        else await api.abrirDocumentoOrden(id, doc.clave, doc.nombre)
      } catch (e) { toast.error(mensajeError(e)) }
    },
  }
}
