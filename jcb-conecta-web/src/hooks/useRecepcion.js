import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { listarRecepcion, registrarRecepcion } from '../services/ordenes'
import { erroresCampos, mensajeError } from '../utils/errores'
import useListaPaginada from './useListaPaginada'

/** Recepción e inspección (F2-3): lista y registro de la recepción. registrar devuelve { ok, errores }. */
export default function useRecepcion(config) {
  const lista = useListaPaginada(listarRecepcion, config)
  const { recargar } = lista
  const registrar = useCallback(async (id, datos) => {
    try {
      const r = await registrarRecepcion(id, datos)
      toast.success(r.message)
      await recargar()
      return { ok: true, errores: {} }
    } catch (e) {
      toast.error(mensajeError(e))
      return { ok: false, errores: erroresCampos(e) }
    }
  }, [recargar])
  return { lista, registrar }
}
