import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/**
 * Acciones de una pantalla: ejecutar(fn) avisa, recarga y devuelve { ok, errores } para que el formulario muestre
 * los errores por campo. recargar debe ser estable, para no perder la memoria de ejecutar en cada render.
 */
export function useAcciones(recargar) {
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
  return { ejecutar, abrir }
}

/** Pantalla con datos y acciones: carga con useRecurso. */
export default function useOperacion(cargador, dependencias = []) {
  const lista = useRecurso(cargador, dependencias)
  return { lista, ...useAcciones(lista.recargar) }
}
