import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/empresas'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Evaluación de fabricantes: lista, expediente del seleccionado, puntajes y decisión. */
export default function useEvaluacion(inicial) {
  const lista = useRecurso(api.listarEvaluacion)
  const [seleccionado, setSeleccionado] = useState(inicial ?? null)
  const [detalle, setDetalle] = useState(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!seleccionado) return
    let vigente = true
    api.detalleEvaluacion(seleccionado).then((d) => vigente && setDetalle(d)).catch((e) => toast.error(mensajeError(e)))
    return () => { vigente = false }
  }, [seleccionado])

  const ejecutar = useCallback(async (accion, exito) => {
    setOcupado(true)
    try {
      const d = await accion()
      setDetalle(d)
      if (exito || d.message) toast.success(d.message ?? exito)
      lista.recargar()
    } catch (e) { toast.error(mensajeError(e)) } finally { setOcupado(false) }
  }, [lista])

  return {
    lista, seleccionado, seleccionar: (id) => { setDetalle(null); setSeleccionado(id) }, detalle, ocupado,
    verificar: (docId, v) => ejecutar(() => api.verificarDocumentoFabricante(seleccionado, docId, v)),
    puntuar: (criterioId, puntaje) => ejecutar(() => api.guardarPuntajes(seleccionado, { [criterioId]: puntaje })),
    decidir: (decision) => ejecutar(() => api.decidirFabricante(seleccionado, decision)),
  }
}
