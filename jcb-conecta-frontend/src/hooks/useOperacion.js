import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/**
 * Pantalla con datos y acciones: carga con useRecurso y ejecutar(fn) avisa, recarga y devuelve
 * { ok, errores } para que el formulario muestre los errores por campo.
 */
export default function useOperacion(cargador, dependencias = []) {
  const lista = useRecurso(cargador, dependencias)
  const { recargar } = lista // estable: la memoria de ejecutar no se pierde en cada render
  const ejecutar = useCallback(async (fn) => {
    try {
      const r = await fn()
      toast.success(r.message)
      await recargar()
      return { ok: true, errores: {}, respuesta: r }
    } catch (e) {
      toast.error(mensajeError(e))
      return { ok: false, errores: erroresCampos(e) }
    }
  }, [recargar])
  const abrir = useCallback((fn) => fn().catch((e) => toast.error(mensajeError(e))), [])
  return { lista, ejecutar, abrir }
}
