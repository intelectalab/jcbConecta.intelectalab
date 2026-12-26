import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { abrirDocumento } from '../services/archivos'
import { mensajeError } from '../utils/errores'

/** Abre un documento de empresa en una pestaña nueva. Si falla avisa. */
export function useVerDocumento() {
  return useCallback((doc) => abrirDocumento(doc.id, doc.nombre).catch((e) => toast.error(mensajeError(e))), [])
}
