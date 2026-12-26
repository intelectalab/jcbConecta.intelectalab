import { useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/empresas'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

export default function useCompradores() {
  const recurso = useRecurso(api.listarCompradores)
  const [documentos, setDocumentos] = useState(null)
  const [subiendo, setSubiendo] = useState(false)

  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); await recurso.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }

  return {
    ...recurso, documentos,
    accion: (id, a) => ejecutar(() => api.accionComprador(id, a)),
    cambiarPlan: (id, planId) => ejecutar(() => api.planComprador(id, planId)),
    verDocumentos: (id) => api.documentosComprador(id).then(setDocumentos).catch((e) => toast.error(mensajeError(e))),
    subiendo,
    subir: async (tipo, archivo) => {
      setSubiendo(true)
      try {
        setDocumentos(await api.subirDocumentoComprador(documentos.comprador.id, tipo, archivo))
        toast.success('Documento adjuntado. Revísalo y márcalo como verificado.')
      } catch (e) { toast.error(mensajeError(e)) } finally { setSubiendo(false) }
    },
    cerrarDocumentos: () => setDocumentos(null),
    verificar: (docId, v) => api.verificarDocumentoComprador(documentos.comprador.id, docId, v).then(setDocumentos).catch((e) => toast.error(mensajeError(e))),
  }
}
