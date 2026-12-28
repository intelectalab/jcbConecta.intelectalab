import { useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/empresas'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

export default function useCompradores() {
  const recurso = useRecurso(api.listarCompradores)
  const [documentos, setDocumentos] = useState(null)

  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); await recurso.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }

  return {
    ...recurso, documentos,
    accion: (id, a) => ejecutar(() => api.accionComprador(id, a)),
    /** Devuelve los errores por campo; vacío si se guardó. */
    cambiarPlan: async (id, datos) => {
      try { toast.success((await api.planComprador(id, datos)).message); await recurso.recargar(); return null } catch (e) { toast.error(mensajeError(e)); return erroresCampos(e) }
    },
    verDocumentos: (id) => api.documentosComprador(id).then(setDocumentos).catch((e) => toast.error(mensajeError(e))),
    cerrarDocumentos: () => setDocumentos(null),
    verificar: (docId, v) => api.verificarDocumentoComprador(documentos.comprador.id, docId, v).then(setDocumentos).catch((e) => toast.error(mensajeError(e))),
  }
}
